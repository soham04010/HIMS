import { AdmissionStatus, BedStatus, BillItemCategory } from '@prisma/client';
import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { recalculateBillTx } from '../utils/billing';
import { AppError, asyncHandler } from '../utils/errors';
import { generateBillNumber } from '../utils/sequence';

export const listAdmissions = asyncHandler(async (req: Request, res: Response) => {
  const status = req.query.status ? String(req.query.status) : undefined;
  const q = String(req.query.q || '').trim();

  const admissions = await prisma.admission.findMany({
    where: {
      ...(status ? { status: status as AdmissionStatus } : {}),
      ...(q
        ? {
            OR: [
              { patient: { fullName: { contains: q, mode: 'insensitive' } } },
              { patient: { uhid: { contains: q, mode: 'insensitive' } } },
              { doctor: { name: { contains: q, mode: 'insensitive' } } },
              { bed: { bedNumber: { contains: q, mode: 'insensitive' } } },
              { bed: { wardName: { contains: q, mode: 'insensitive' } } },
            ],
          }
        : {}),
    },
    include: {
      patient: { select: { id: true, uhid: true, fullName: true, phone: true, age: true, gender: true } },
      doctor: { select: { id: true, name: true, department: true, speciality: true } },
      bed: true,
      bills: {
        select: {
          id: true,
          billNumber: true,
          grandTotal: true,
          paidAmount: true,
          balance: true,
          paymentStatus: true,
        },
      },
      discharge: true,
    },
    orderBy: { admittedAt: 'desc' },
  });

  res.json({ success: true, admissions });
});

export const getAdmissionById = asyncHandler(async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const admission = await prisma.admission.findUnique({
    where: { id },
    include: {
      patient: true,
      doctor: true,
      bed: true,
      bills: {
        include: {
          items: { orderBy: { createdAt: 'asc' } },
          payments: { orderBy: { paidAt: 'desc' } },
        },
      },
      discharge: {
        include: { dischargedBy: { select: { id: true, name: true, role: true } } },
      },
    },
  });

  if (!admission) {
    throw new AppError('Admission not found', 404);
  }

  res.json({ success: true, admission });
});

export const createAdmission = asyncHandler(async (req: Request, res: Response) => {
  const { patientId, doctorId, bedId, department, reason, admittedAt, autoAddInitialBedCharge } =
    req.body;

  const admission = await prisma.$transaction(async (tx) => {
    const [patient, doctor, bed] = await Promise.all([
      tx.patient.findUnique({ where: { id: patientId } }),
      tx.doctor.findUnique({ where: { id: doctorId } }),
      tx.bed.findUnique({ where: { id: bedId } }),
    ]);

    if (!patient) throw new AppError('Patient not found', 404);
    if (!doctor || !doctor.active) throw new AppError('Active doctor not found', 404);
    if (!bed) throw new AppError('Bed not found', 404);

    const activeAdmission = await tx.admission.findFirst({
      where: { patientId, status: AdmissionStatus.ADMITTED },
    });
    if (activeAdmission) {
      throw new AppError('Patient already has an active inpatient admission', 409);
    }

    // Atomic conditional bed lock to prevent double allocation
    const bedLock = await tx.bed.updateMany({
      where: { id: bedId, status: BedStatus.AVAILABLE },
      data: { status: BedStatus.OCCUPIED },
    });

    if (bedLock.count === 0) {
      throw new AppError(
        `Bed ${bed.wardName} / ${bed.bedNumber} is currently ${bed.status} and cannot be allocated`,
        409
      );
    }

    const createdAdmission = await tx.admission.create({
      data: {
        patientId,
        doctorId,
        bedId,
        department: department.trim(),
        reason: reason.trim(),
        admittedAt: admittedAt ? new Date(admittedAt) : new Date(),
        status: AdmissionStatus.ADMITTED,
      },
    });

    // Create an IPD bill shell linked to this admission
    const billNumber = await generateBillNumber(tx);
    const createdBill = await tx.bill.create({
      data: {
        billNumber,
        patientId,
        admissionId: createdAdmission.id,
        createdById: req.user?.id || null,
        notes: `IPD Bill for ${bed.wardName} (${bed.bedNumber})`,
      },
    });

    if (autoAddInitialBedCharge) {
      await tx.billItem.create({
        data: {
          billId: createdBill.id,
          category: BillItemCategory.ROOM_BED,
          description: `Bed Charge - ${bed.wardName} / ${bed.bedNumber} (${bed.bedType}) - Day 1`,
          quantity: 1,
          unitPrice: bed.dailyRate,
          total: bed.dailyRate,
        },
      });
      await recalculateBillTx(tx, createdBill.id);
    }

    return tx.admission.findUniqueOrThrow({
      where: { id: createdAdmission.id },
      include: {
        patient: { select: { id: true, uhid: true, fullName: true, phone: true } },
        doctor: { select: { id: true, name: true, department: true } },
        bed: true,
        bills: { include: { items: true, payments: true } },
      },
    });
  });

  res.status(201).json({ success: true, admission });
});
