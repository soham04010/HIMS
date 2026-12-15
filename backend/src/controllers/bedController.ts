import { AdmissionStatus, BedStatus, BedType } from '@prisma/client';
import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { AppError, asyncHandler } from '../utils/errors';

export const listBeds = asyncHandler(async (req: Request, res: Response) => {
  const status = req.query.status ? String(req.query.status) : undefined;
  const wardName = req.query.wardName ? String(req.query.wardName) : undefined;
  const bedType = req.query.bedType ? String(req.query.bedType) : undefined;

  const beds = await prisma.bed.findMany({
    where: {
      ...(status ? { status: status as BedStatus } : {}),
      ...(wardName ? { wardName: { equals: wardName, mode: 'insensitive' } } : {}),
      ...(bedType ? { bedType: bedType as BedType } : {}),
    },
    include: {
      admissions: {
        where: { status: AdmissionStatus.ADMITTED },
        take: 1,
        include: {
          patient: { select: { id: true, uhid: true, fullName: true } },
          doctor: { select: { id: true, name: true, department: true } },
        },
      },
    },
    orderBy: [{ wardName: 'asc' }, { roomNumber: 'asc' }, { bedNumber: 'asc' }],
  });

  res.json({ success: true, beds });
});

export const createBed = asyncHandler(async (req: Request, res: Response) => {
  const data = req.body;
  const bed = await prisma.bed.create({
    data: {
      wardName: data.wardName.trim(),
      roomNumber: data.roomNumber.trim(),
      bedNumber: data.bedNumber.trim(),
      bedType: data.bedType,
      dailyRate: data.dailyRate,
      status: data.status ?? BedStatus.AVAILABLE,
      notes: data.notes || null,
    },
  });

  res.status(201).json({ success: true, bed });
});

export const updateBedStatus = asyncHandler(async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const { status, notes } = req.body as { status: BedStatus; notes?: string | null };

  const bed = await prisma.bed.findUnique({
    where: { id },
    include: {
      admissions: { where: { status: AdmissionStatus.ADMITTED }, take: 1 },
    },
  });

  if (!bed) {
    throw new AppError('Bed not found', 404);
  }

  if (bed.admissions.length > 0 && status !== BedStatus.OCCUPIED) {
    throw new AppError(
      'Cannot change status of a bed with an active inpatient admission. Discharge the patient first.',
      409
    );
  }

  if (bed.admissions.length === 0 && status === BedStatus.OCCUPIED) {
    throw new AppError(
      'A bed can only become Occupied through an IPD patient admission.',
      400
    );
  }

  const updated = await prisma.bed.update({
    where: { id },
    data: {
      status,
      ...(notes !== undefined ? { notes } : {}),
    },
  });

  res.json({ success: true, bed: updated });
});
