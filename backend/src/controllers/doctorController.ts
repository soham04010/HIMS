import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { AppError, asyncHandler } from '../utils/errors';

export const listDoctors = asyncHandler(async (req: Request, res: Response) => {
  const department = req.query.department ? String(req.query.department) : undefined;
  const activeOnly = req.query.active === 'true';

  const doctors = await prisma.doctor.findMany({
    where: {
      ...(department ? { department: { equals: department, mode: 'insensitive' } } : {}),
      ...(activeOnly ? { active: true } : {}),
    },
    orderBy: { name: 'asc' },
    include: {
      _count: {
        select: { appointments: true, admissions: true },
      },
    },
  });

  res.json({ success: true, doctors });
});

export const getDoctorById = asyncHandler(async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const doctor = await prisma.doctor.findUnique({
    where: { id },
    include: {
      appointments: {
        take: 20,
        orderBy: { scheduledAt: 'desc' },
        include: { patient: { select: { id: true, uhid: true, fullName: true, phone: true } } },
      },
    },
  });

  if (!doctor) {
    throw new AppError('Doctor not found', 404);
  }

  res.json({ success: true, doctor });
});

export const createDoctor = asyncHandler(async (req: Request, res: Response) => {
  const data = req.body;
  const doctor = await prisma.doctor.create({
    data: {
      name: data.name.trim(),
      department: data.department.trim(),
      speciality: data.speciality.trim(),
      qualification: data.qualification || null,
      phone: data.phone || null,
      consultationFee: data.consultationFee,
      availability: data.availability,
      active: data.active ?? true,
      userId: data.userId || null,
    },
  });

  res.status(201).json({ success: true, doctor });
});

export const updateDoctor = asyncHandler(async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const data = req.body;

  const existing = await prisma.doctor.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('Doctor not found', 404);
  }

  const doctor = await prisma.doctor.update({
    where: { id },
    data: {
      name: data.name.trim(),
      department: data.department.trim(),
      speciality: data.speciality.trim(),
      qualification: data.qualification || null,
      phone: data.phone || null,
      consultationFee: data.consultationFee,
      availability: data.availability,
      active: data.active ?? existing.active,
      userId: data.userId ?? existing.userId,
    },
  });

  res.json({ success: true, doctor });
});
