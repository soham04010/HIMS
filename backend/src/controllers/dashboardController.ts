import { AdmissionStatus, BedStatus, PaymentStatus } from '@prisma/client';
import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { asyncHandler } from '../utils/errors';

export const getDashboardSummary = asyncHandler(async (_req: Request, res: Response) => {
  const todayStr = new Date().toISOString().slice(0, 10);

  const [
    totalPatients,
    todayAppointmentsCount,
    totalDoctors,
    beds,
    activeAdmissionsCount,
    unpaidBillsAggregate,
    recentAppointments,
    activeAdmissions,
    pendingBills,
  ] = await Promise.all([
    prisma.patient.count(),
    prisma.appointment.count({
      where: { appointmentDate: todayStr, status: { not: 'CANCELLED' } },
    }),
    prisma.doctor.count({ where: { active: true } }),
    prisma.bed.groupBy({
      by: ['status'],
      _count: { status: true },
    }),
    prisma.admission.count({ where: { status: AdmissionStatus.ADMITTED } }),
    prisma.bill.aggregate({
      where: { paymentStatus: { in: [PaymentStatus.UNPAID, PaymentStatus.PARTIALLY_PAID] } },
      _sum: { balance: true },
      _count: { id: true },
    }),
    prisma.appointment.findMany({
      take: 8,
      orderBy: { createdAt: 'desc' },
      include: {
        patient: { select: { id: true, uhid: true, fullName: true } },
        doctor: { select: { id: true, name: true, department: true } },
      },
    }),
    prisma.admission.findMany({
      where: { status: AdmissionStatus.ADMITTED },
      take: 8,
      orderBy: { admittedAt: 'desc' },
      include: {
        patient: { select: { id: true, uhid: true, fullName: true } },
        doctor: { select: { id: true, name: true, department: true } },
        bed: { select: { id: true, wardName: true, bedNumber: true, bedType: true } },
      },
    }),
    prisma.bill.findMany({
      where: { balance: { gt: 0 } },
      take: 8,
      orderBy: { createdAt: 'desc' },
      include: {
        patient: { select: { id: true, uhid: true, fullName: true } },
      },
    }),
  ]);

  const bedCounts = {
    AVAILABLE: 0,
    OCCUPIED: 0,
    CLEANING: 0,
    MAINTENANCE: 0,
  };
  for (const row of beds) {
    bedCounts[row.status as BedStatus] = row._count.status;
  }
  const totalBeds =
    bedCounts.AVAILABLE + bedCounts.OCCUPIED + bedCounts.CLEANING + bedCounts.MAINTENANCE;

  res.json({
    success: true,
    metrics: {
      totalPatients,
      todayAppointments: todayAppointmentsCount,
      totalDoctors,
      activeAdmissions: activeAdmissionsCount,
      beds: {
        total: totalBeds,
        available: bedCounts.AVAILABLE,
        occupied: bedCounts.OCCUPIED,
        cleaning: bedCounts.CLEANING,
        maintenance: bedCounts.MAINTENANCE,
      },
      pendingDues: Math.round((unpaidBillsAggregate._sum.balance || 0) * 100) / 100,
      unpaidBillsCount: unpaidBillsAggregate._count.id,
    },
    recentAppointments,
    activeAdmissions,
    pendingBills,
  });
});
