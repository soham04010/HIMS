import { AdmissionStatus, BedStatus, UserRole } from '@prisma/client';
import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { AppError, asyncHandler } from '../utils/errors';

export const listDischarges = asyncHandler(async (_req: Request, res: Response) => {
  const discharges = await prisma.discharge.findMany({
    include: {
      admission: {
        include: {
          patient: { select: { id: true, uhid: true, fullName: true, phone: true } },
          doctor: { select: { id: true, name: true, department: true } },
          bed: true,
        },
      },
      dischargedBy: { select: { id: true, name: true, role: true } },
    },
    orderBy: { dischargeAt: 'desc' },
  });

  res.json({ success: true, discharges });
});

export const createDischarge = asyncHandler(async (req: Request, res: Response) => {
  const {
    admissionId,
    dischargeAt,
    finalDiagnosis,
    summary,
    advice,
    followUpDate,
    overrideDue,
    overrideReason,
  } = req.body;

  const discharge = await prisma.$transaction(async (tx) => {
    const admission = await tx.admission.findUnique({
      where: { id: admissionId },
      include: {
        bed: true,
        bills: true,
        discharge: true,
      },
    });

    if (!admission) {
      throw new AppError('Admission record not found', 404);
    }

    if (admission.status === AdmissionStatus.DISCHARGED || admission.discharge) {
      throw new AppError('This patient has already been discharged', 409);
    }

    const totalOutstanding =
      Math.round(admission.bills.reduce((sum, b) => sum + b.balance, 0) * 100) / 100;

    let usedAdminOverride = false;
    let cleanedOverrideReason: string | null = null;

    if (totalOutstanding > 0) {
      if (!overrideDue) {
        throw new AppError(
          `Discharge blocked: outstanding bill balance of ${totalOutstanding.toFixed(2)} must be settled before discharge (or overridden by an Admin).`,
          400,
          { pendingBalance: totalOutstanding, requiresAdminOverride: true }
        );
      }

      if (req.user?.role !== UserRole.ADMIN) {
        throw new AppError(
          'Only an Admin user can override pending dues for discharge',
          403
        );
      }

      if (!overrideReason || overrideReason.trim().length < 5) {
        throw new AppError(
          'A clear override reason (minimum 5 characters) is required when overriding pending dues',
          400
        );
      }

      usedAdminOverride = true;
      cleanedOverrideReason = overrideReason.trim();

      await tx.auditLog.create({
        data: {
          userId: req.user.id,
          action: 'DISCHARGE_DUE_OVERRIDE',
          entity: 'Admission',
          entityId: admission.id,
          details: {
            pendingBalance: totalOutstanding,
            overrideReason: cleanedOverrideReason,
            patientId: admission.patientId,
          },
        },
      });
    }

    const createdDischarge = await tx.discharge.create({
      data: {
        admissionId,
        dischargeAt: dischargeAt ? new Date(dischargeAt) : new Date(),
        finalDiagnosis: finalDiagnosis.trim(),
        summary: summary.trim(),
        advice: advice.trim(),
        followUpDate: followUpDate ? new Date(followUpDate) : null,
        adminOverride: usedAdminOverride,
        overrideReason: cleanedOverrideReason,
        finalStatus: usedAdminOverride ? 'DISCHARGED_WITH_DUES_OVERRIDE' : 'DISCHARGED',
        dischargedById: req.user?.id || null,
      },
    });

    await tx.admission.update({
      where: { id: admissionId },
      data: { status: AdmissionStatus.DISCHARGED },
    });

    // Release bed back to Available as required
    await tx.bed.update({
      where: { id: admission.bedId },
      data: { status: BedStatus.AVAILABLE },
    });

    return tx.discharge.findUniqueOrThrow({
      where: { id: createdDischarge.id },
      include: {
        admission: {
          include: {
            patient: true,
            doctor: true,
            bed: true,
            bills: true,
          },
        },
        dischargedBy: { select: { id: true, name: true, role: true } },
      },
    });
  });

  res.status(201).json({ success: true, discharge });
});
