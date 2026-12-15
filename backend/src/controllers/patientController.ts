import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { AppError, asyncHandler } from '../utils/errors';
import { generateUhid } from '../utils/sequence';

export const listPatients = asyncHandler(async (req: Request, res: Response) => {
  const q = String(req.query.q || '').trim();
  const patients = await prisma.patient.findMany({
    where: q
      ? {
          OR: [
            { uhid: { contains: q, mode: 'insensitive' } },
            { fullName: { contains: q, mode: 'insensitive' } },
            { phone: { contains: q, mode: 'insensitive' } },
          ],
        }
      : undefined,
    orderBy: { createdAt: 'desc' },
    include: {
      _count: {
        select: { appointments: true, admissions: true, bills: true },
      },
    },
  });

  res.json({ success: true, patients });
});

export const getPatientById = asyncHandler(async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const patient = await prisma.patient.findUnique({
    where: { id },
    include: {
      appointments: {
        include: {
          doctor: { select: { id: true, name: true, department: true, speciality: true } },
          consultation: true,
        },
        orderBy: { scheduledAt: 'desc' },
      },
      admissions: {
        include: {
          doctor: { select: { id: true, name: true, department: true } },
          bed: true,
          discharge: true,
        },
        orderBy: { admittedAt: 'desc' },
      },
      bills: {
        include: {
          items: true,
          payments: true,
        },
        orderBy: { createdAt: 'desc' },
      },
    },
  });

  if (!patient) {
    throw new AppError('Patient not found', 404);
  }

  res.json({ success: true, patient });
});

export const createPatient = asyncHandler(async (req: Request, res: Response) => {
  const data = req.body;

  const patient = await prisma.$transaction(async (tx) => {
    const uhid = await generateUhid(tx);
    return tx.patient.create({
      data: {
        uhid,
        fullName: data.fullName.trim(),
        dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
        age: data.age,
        gender: data.gender,
        bloodGroup: data.bloodGroup || null,
        phone: data.phone.trim(),
        email: data.email || null,
        address: data.address.trim(),
        emergencyContactName: data.emergencyContactName.trim(),
        emergencyContactPhone: data.emergencyContactPhone.trim(),
        allergies: data.allergies || null,
      },
    });
  });

  res.status(201).json({ success: true, patient });
});

export const updatePatient = asyncHandler(async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const data = req.body;

  const existing = await prisma.patient.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('Patient not found', 404);
  }

  const patient = await prisma.patient.update({
    where: { id },
    data: {
      fullName: data.fullName.trim(),
      dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
      age: data.age,
      gender: data.gender,
      bloodGroup: data.bloodGroup || null,
      phone: data.phone.trim(),
      email: data.email || null,
      address: data.address.trim(),
      emergencyContactName: data.emergencyContactName.trim(),
      emergencyContactPhone: data.emergencyContactPhone.trim(),
      allergies: data.allergies || null,
    },
  });

  res.json({ success: true, patient });
});
