import { AppointmentStatus } from '@prisma/client';
import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { AppError, asyncHandler } from '../utils/errors';

export const getConsultationByAppointment = asyncHandler(async (req: Request, res: Response) => {
  const appointmentId = String(req.params.appointmentId);

  const appointment = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    include: {
      patient: true,
      doctor: true,
      consultation: true,
    },
  });

  if (!appointment) {
    throw new AppError('Appointment not found', 404);
  }

  res.json({ success: true, appointment, consultation: appointment.consultation });
});

export const upsertConsultation = asyncHandler(async (req: Request, res: Response) => {
  const { appointmentId, vitals, symptoms, diagnosis, notes, advice, prescription, markCompleted } =
    req.body;

  const result = await prisma.$transaction(async (tx) => {
    const appointment = await tx.appointment.findUnique({
      where: { id: appointmentId },
    });

    if (!appointment) {
      throw new AppError('Appointment not found', 404);
    }

    if (appointment.status === AppointmentStatus.CANCELLED) {
      throw new AppError('Cannot record consultation for a cancelled appointment', 400);
    }

    const consultation = await tx.consultation.upsert({
      where: { appointmentId },
      create: {
        appointmentId,
        patientId: appointment.patientId,
        doctorId: appointment.doctorId,
        vitals: vitals ?? undefined,
        symptoms: symptoms.trim(),
        diagnosis: diagnosis.trim(),
        notes: (notes || '').trim(),
        advice: (advice || '').trim(),
        prescription: prescription || [],
      },
      update: {
        vitals: vitals ?? undefined,
        symptoms: symptoms.trim(),
        diagnosis: diagnosis.trim(),
        notes: (notes || '').trim(),
        advice: (advice || '').trim(),
        prescription: prescription || [],
      },
    });

    if (markCompleted) {
      await tx.appointment.update({
        where: { id: appointmentId },
        data: { status: AppointmentStatus.COMPLETED },
      });
    }

    return consultation;
  });

  res.status(201).json({ success: true, consultation: result });
});
