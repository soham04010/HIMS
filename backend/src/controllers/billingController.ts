import { PaymentStatus } from '@prisma/client';
import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { recalculateBillTx } from '../utils/billing';
import { AppError, asyncHandler } from '../utils/errors';
import { generateBillNumber } from '../utils/sequence';

export const listBills = asyncHandler(async (req: Request, res: Response) => {
  const paymentStatus = req.query.paymentStatus ? String(req.query.paymentStatus) : undefined;
  const q = String(req.query.q || '').trim();

  const bills = await prisma.bill.findMany({
    where: {
      ...(paymentStatus ? { paymentStatus: paymentStatus as PaymentStatus } : {}),
      ...(q
        ? {
            OR: [
              { billNumber: { contains: q, mode: 'insensitive' } },
              { patient: { fullName: { contains: q, mode: 'insensitive' } } },
              { patient: { uhid: { contains: q, mode: 'insensitive' } } },
            ],
          }
        : {}),
    },
    include: {
      patient: { select: { id: true, uhid: true, fullName: true, phone: true } },
      admission: {
        select: { id: true, status: true, bed: { select: { wardName: true, bedNumber: true } } },
      },
      _count: { select: { items: true, payments: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  res.json({ success: true, bills });
});

export const getBillById = asyncHandler(async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const bill = await prisma.bill.findUnique({
    where: { id },
    include: {
      patient: true,
      admission: { include: { bed: true, doctor: true } },
      appointment: { include: { doctor: true } },
      items: { orderBy: { createdAt: 'asc' } },
      payments: {
        orderBy: { paidAt: 'desc' },
        include: { recordedBy: { select: { id: true, name: true, role: true } } },
      },
    },
  });

  if (!bill) {
    throw new AppError('Bill not found', 404);
  }

  res.json({ success: true, bill });
});

export const createBill = asyncHandler(async (req: Request, res: Response) => {
  const { patientId, admissionId, appointmentId, discount, taxPercent, notes, items } = req.body;

  const bill = await prisma.$transaction(async (tx) => {
    const patient = await tx.patient.findUnique({ where: { id: patientId } });
    if (!patient) throw new AppError('Patient not found', 404);

    if (admissionId) {
      const admission = await tx.admission.findUnique({ where: { id: admissionId } });
      if (!admission) throw new AppError('Admission not found', 404);
    }

    const billNumber = await generateBillNumber(tx);
    const created = await tx.bill.create({
      data: {
        billNumber,
        patientId,
        admissionId: admissionId || null,
        appointmentId: appointmentId || null,
        createdById: req.user?.id || null,
        discount: discount || 0,
        taxPercent: taxPercent || 0,
        notes: notes || null,
      },
    });

    if (Array.isArray(items) && items.length > 0) {
      await tx.billItem.createMany({
        data: items.map((item: { category: any; description: string; quantity: number; unitPrice: number }) => ({
          billId: created.id,
          category: item.category,
          description: item.description.trim(),
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          total: Math.round(item.quantity * item.unitPrice * 100) / 100,
        })),
      });
    }

    return recalculateBillTx(tx, created.id);
  });

  res.status(201).json({ success: true, bill });
});

export const addBillItem = asyncHandler(async (req: Request, res: Response) => {
  const billId = String(req.params.id);
  const { category, description, quantity, unitPrice } = req.body;

  const bill = await prisma.$transaction(async (tx) => {
    const existing = await tx.bill.findUnique({ where: { id: billId } });
    if (!existing) throw new AppError('Bill not found', 404);

    const total = Math.round(quantity * unitPrice * 100) / 100;
    await tx.billItem.create({
      data: {
        billId,
        category,
        description: description.trim(),
        quantity,
        unitPrice,
        total,
      },
    });

    return recalculateBillTx(tx, billId);
  });

  res.status(201).json({ success: true, bill });
});

export const removeBillItem = asyncHandler(async (req: Request, res: Response) => {
  const billId = String(req.params.id);
  const itemId = String(req.params.itemId);

  const bill = await prisma.$transaction(async (tx) => {
    const item = await tx.billItem.findFirst({ where: { id: itemId, billId } });
    if (!item) throw new AppError('Bill item not found', 404);

    await tx.billItem.delete({ where: { id: itemId } });
    return recalculateBillTx(tx, billId);
  });

  res.json({ success: true, bill });
});

export const updateBillMeta = asyncHandler(async (req: Request, res: Response) => {
  const billId = String(req.params.id);
  const { discount, taxPercent, notes } = req.body;

  const bill = await prisma.$transaction(async (tx) => {
    const existing = await tx.bill.findUnique({ where: { id: billId } });
    if (!existing) throw new AppError('Bill not found', 404);

    await tx.bill.update({
      where: { id: billId },
      data: {
        ...(discount !== undefined ? { discount } : {}),
        ...(taxPercent !== undefined ? { taxPercent } : {}),
        ...(notes !== undefined ? { notes } : {}),
      },
    });

    return recalculateBillTx(tx, billId);
  });

  res.json({ success: true, bill });
});

export const recordPayment = asyncHandler(async (req: Request, res: Response) => {
  const billId = String(req.params.id);
  const { amount, mode, reference, notes } = req.body;

  const bill = await prisma.$transaction(async (tx) => {
    const existing = await tx.bill.findUnique({ where: { id: billId } });
    if (!existing) throw new AppError('Bill not found', 404);

    if (existing.balance <= 0) {
      throw new AppError('This bill is already fully paid', 400);
    }

    if (amount > existing.balance + 0.01) {
      throw new AppError(
        `Payment amount (${amount}) exceeds outstanding balance (${existing.balance})`,
        400
      );
    }

    await tx.payment.create({
      data: {
        billId,
        amount,
        mode,
        reference: reference || null,
        notes: notes || null,
        recordedById: req.user?.id || null,
      },
    });

    return recalculateBillTx(tx, billId);
  });

  res.status(201).json({ success: true, bill });
});
