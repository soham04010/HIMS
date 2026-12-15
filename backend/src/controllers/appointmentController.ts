import { AppointmentStatus } from '@prisma/client';
import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { AppError, asyncHandler } from '../utils/errors';

const ALLOWED_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  BOOKED: [AppointmentStatus.CONFIRMED, AppointmentStatus.CHECKED_IN, AppointmentStatus.CANCELLED],
  CONFIRMED: [AppointmentStatus.CHECKED_IN, AppointmentStatus.COMPLETED, AppointmentStatus.CANCELLED],
  CHECKED_IN: [AppointmentStatus.COMPLETED, AppointmentStatus.CANCELLED],
  COMPLETED: [],
  CANCELLED: [],
};

export const listAppointments = asyncHandler(async (req: Request, res: Response) => {
  const status = req.query.status ? String(req.query.status) : undefined;
  const doctorId = req.query.doctorId ? String(req.query.doctorId) : undefined;
  const date = req.query.date ? String(req.query.date) : undefined;
  const q = String(req.query.q || '').trim();

  // If logged-in user is a Doctor with a linked doctorProfile and requests `mine=true`
  let effectiveDoctorId = doctorId;
  if (req.query.mine === 'true' && req.user?.role === 'DOCTOR') {
    const profile = await prisma.doctor.findUnique({ where: { userId: req.user.id } });
    if (profile) effectiveDoctorId = profile.id;
  }

  const appointments = await prisma.appointment.findMany({
    where: {
      ...(status ? { status: status as AppointmentStatus } : {}),
      ...(effectiveDoctorId ? { doctorId: effectiveDoctorId } : {}),
      ...(date ? { appointmentDate: date } : {}),
      ...(q
        ? {
            OR: [
              { patient: { fullName: { contains: q, mode: 'insensitive' } } },
              { patient: { uhid: { contains: q, mode: 'insensitive' } } },
              { doctor: { name: { contains: q, mode: 'insensitive' } } },
              { department: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
    include: {
      patient: {
        select: { id: true, uhid: true, fullName: true, phone: true, age: true, gender: true },
      },
      doctor: {
        select: { id: true, name: true, department: true, speciality: true, consultationFee: true },
      },
      consultation: { select: { id: true, diagnosis: true, createdAt: true } },
    },
    orderBy: [{ appointmentDate: 'desc' }, { timeSlot: 'asc' }],
  });

  res.json({ success: true, appointments });
});

export const getAppointmentById = asyncHandler(async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const appointment = await prisma.appointment.findUnique({
    where: { id },
    include: {
      patient: true,
      doctor: true,
      consultation: true,
      bills: { include: { items: true, payments: true } },
    },
  });

  if (!appointment) {
    throw new AppError('Appointment not found', 404);
  }

  res.json({ success: true, appointment });
});

export const createAppointment = asyncHandler(async (req: Request, res: Response) => {
  const { patientId, doctorId, department, appointmentDate, timeSlot, reason } = req.body;

  const appointment = await prisma.$transaction(async (tx) => {
    const [patient, doctor] = await Promise.all([
      tx.patient.findUnique({ where: { id: patientId } }),
      tx.doctor.findUnique({ where: { id: doctorId } }),
    ]);

    if (!patient) throw new AppError('Patient not found', 404);
    if (!doctor || !doctor.active) throw new AppError('Active doctor not found', 404);

    const conflict = await tx.appointment.findFirst({
      where: {
        doctorId,
        appointmentDate,
        timeSlot,
        status: { not: AppointmentStatus.CANCELLED },
      },
    });

    if (conflict) {
      throw new AppError(
        `Dr. ${doctor.name} already has a booking on ${appointmentDate} at ${timeSlot}`,
        409
      );
    }

    const scheduledAt = new Date(`${appointmentDate}T${timeSlot}:00`);

    return tx.appointment.create({
      data: {
        patientId,
        doctorId,
        department: department?.trim() || doctor.department,
        appointmentDate,
        timeSlot,
        scheduledAt: Number.isNaN(scheduledAt.getTime()) ? new Date() : scheduledAt,
        status: AppointmentStatus.BOOKED,
        reason: reason.trim(),
      },
      include: {
        patient: { select: { id: true, uhid: true, fullName: true, phone: true } },
        doctor: { select: { id: true, name: true, department: true, speciality: true } },
      },
    });
  });

  res.status(201).json({ success: true, appointment });
});

export const updateAppointmentStatus = asyncHandler(async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const { status } = req.body as { status: AppointmentStatus };

  const existing = await prisma.appointment.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('Appointment not found', 404);
  }

  if (existing.status === status) {
    return res.json({ success: true, appointment: existing });
  }

  const allowed = ALLOWED_TRANSITIONS[existing.status];
  if (!allowed.includes(status)) {
    throw new AppError(
      `Invalid status transition from ${existing.status} to ${status}`,
      400
    );
  }

  const appointment = await prisma.appointment.update({
    where: { id },
    data: { status },
    include: {
      patient: { select: { id: true, uhid: true, fullName: true, phone: true } },
      doctor: { select: { id: true, name: true, department: true, speciality: true } },
    },
  });

  res.json({ success: true, appointment });
});
