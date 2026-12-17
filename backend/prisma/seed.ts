import 'dotenv/config';
import {
  AdmissionStatus,
  AppointmentStatus,
  BedStatus,
  BedType,
  BillItemCategory,
  Gender,
  PaymentMode,
  PrismaClient,
  UserRole,
} from '@prisma/client';
import bcrypt from 'bcryptjs';
import { recalculateBillTx } from '../src/utils/billing';
import { generateBillNumber, generateUhid } from '../src/utils/sequence';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding HIMS database with realistic demo data...');

  const demoPasswordHash = await bcrypt.hash('Demo@123', 10);

  // 1. Users for all 4 roles
  const usersData = [
    { name: 'Dr. Vikram Mehta (Admin)', email: 'admin@hims.demo', role: UserRole.ADMIN },
    { name: 'Priya Nair (Reception)', email: 'reception@hims.demo', role: UserRole.RECEPTION },
    { name: 'Dr. Ananya Sharma', email: 'doctor@hims.demo', role: UserRole.DOCTOR },
    { name: 'Rohan Kulkarni (Billing)', email: 'billing@hims.demo', role: UserRole.BILLING },
  ];

  const users: Record<string, { id: string; email: string; role: UserRole }> = {};
  for (const u of usersData) {
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: { name: u.name, role: u.role, passwordHash: demoPasswordHash, active: true },
      create: {
        name: u.name,
        email: u.email,
        passwordHash: demoPasswordHash,
        role: u.role,
        active: true,
      },
    });
    users[u.role] = user;
  }

  // 2. Doctors (skip if already seeded)
  let doctors = await prisma.doctor.findMany();
  if (doctors.length === 0) {
    await prisma.doctor.createMany({
      data: [
        {
          userId: users[UserRole.DOCTOR].id,
          name: 'Dr. Ananya Sharma',
          department: 'General Medicine',
          speciality: 'Internal Medicine',
          qualification: 'MD (Internal Medicine)',
          phone: '+91-9810011223',
          consultationFee: 600,
          availability: { days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], startTime: '09:00', endTime: '17:00', slotMinutes: 30 },
        },
        {
          name: 'Dr. Rajeshwar Rao',
          department: 'Cardiology',
          speciality: 'Interventional Cardiology',
          qualification: 'DM (Cardiology)',
          phone: '+91-9810011224',
          consultationFee: 1200,
          availability: { days: ['Mon', 'Wed', 'Fri'], startTime: '10:00', endTime: '16:00', slotMinutes: 30 },
        },
        {
          name: 'Dr. Meera Iyer',
          department: 'Orthopedics',
          speciality: 'Joint & Trauma Surgery',
          qualification: 'MS (Ortho)',
          phone: '+91-9810011225',
          consultationFee: 900,
          availability: { days: ['Tue', 'Thu', 'Sat'], startTime: '09:30', endTime: '15:30', slotMinutes: 30 },
        },
        {
          name: 'Dr. Kabir Verma',
          department: 'Pediatrics',
          speciality: 'Neonatology & Child Care',
          qualification: 'MD (Pediatrics)',
          phone: '+91-9810011226',
          consultationFee: 700,
          availability: { days: ['Mon', 'Tue', 'Thu', 'Fri'], startTime: '10:00', endTime: '18:00', slotMinutes: 30 },
        },
      ],
    });
    doctors = await prisma.doctor.findMany({ orderBy: { createdAt: 'asc' } });
  }

  // 3. Wards & Beds
  const existingBeds = await prisma.bed.count();
  if (existingBeds === 0) {
    await prisma.bed.createMany({
      data: [
        // General Ward
        { wardName: 'General Ward A', roomNumber: '101', bedNumber: 'GW-101-A', bedType: BedType.GENERAL, dailyRate: 1500, status: BedStatus.AVAILABLE },
        { wardName: 'General Ward A', roomNumber: '101', bedNumber: 'GW-101-B', bedType: BedType.GENERAL, dailyRate: 1500, status: BedStatus.AVAILABLE },
        { wardName: 'General Ward A', roomNumber: '102', bedNumber: 'GW-102-A', bedType: BedType.GENERAL, dailyRate: 1500, status: BedStatus.AVAILABLE },
        { wardName: 'General Ward A', roomNumber: '102', bedNumber: 'GW-102-B', bedType: BedType.GENERAL, dailyRate: 1500, status: BedStatus.CLEANING, notes: 'Scheduled sanitization' },
        // Semi-Private Ward
        { wardName: 'Semi-Private Wing', roomNumber: '201', bedNumber: 'SP-201-A', bedType: BedType.SEMI_PRIVATE, dailyRate: 3000, status: BedStatus.AVAILABLE },
        { wardName: 'Semi-Private Wing', roomNumber: '201', bedNumber: 'SP-201-B', bedType: BedType.SEMI_PRIVATE, dailyRate: 3000, status: BedStatus.AVAILABLE },
        { wardName: 'Semi-Private Wing', roomNumber: '202', bedNumber: 'SP-202-A', bedType: BedType.SEMI_PRIVATE, dailyRate: 3000, status: BedStatus.MAINTENANCE, notes: 'AC unit servicing' },
        // Private Suites
        { wardName: 'Private Deluxe', roomNumber: '301', bedNumber: 'PV-301', bedType: BedType.PRIVATE, dailyRate: 5500, status: BedStatus.AVAILABLE },
        { wardName: 'Private Deluxe', roomNumber: '302', bedNumber: 'PV-302', bedType: BedType.PRIVATE, dailyRate: 5500, status: BedStatus.AVAILABLE },
        // ICU
        { wardName: 'Intensive Care Unit', roomNumber: 'ICU-1', bedNumber: 'ICU-01', bedType: BedType.ICU, dailyRate: 9500, status: BedStatus.AVAILABLE },
        { wardName: 'Intensive Care Unit', roomNumber: 'ICU-1', bedNumber: 'ICU-02', bedType: BedType.ICU, dailyRate: 9500, status: BedStatus.AVAILABLE },
      ],
    });
  }

  // 4. Demo Patients, Appointment, Admission & Bill (only if no patients exist yet)
  const existingPatients = await prisma.patient.count();
  if (existingPatients === 0) {
    const todayStr = new Date().toISOString().slice(0, 10);

    await prisma.$transaction(async (tx) => {
      const uhid1 = await generateUhid(tx);
      const uhid2 = await generateUhid(tx);
      const uhid3 = await generateUhid(tx);

      const p1 = await tx.patient.create({
        data: {
          uhid: uhid1,
          fullName: 'Aarav Patel',
          age: 42,
          gender: Gender.MALE,
          bloodGroup: 'B+',
          phone: '+91-9876543210',
          email: 'aarav.patel@demo.local',
          address: '14 Satellite Road, Ahmedabad',
          emergencyContactName: 'Neha Patel',
          emergencyContactPhone: '+91-9876543211',
          allergies: 'Penicillin',
        },
      });

      const p2 = await tx.patient.create({
        data: {
          uhid: uhid2,
          fullName: 'Sunita Deshmukh',
          age: 58,
          gender: Gender.FEMALE,
          bloodGroup: 'O+',
          phone: '+91-9822334455',
          email: 'sunita.d@demo.local',
          address: '22 Koregaon Park, Pune',
          emergencyContactName: 'Amit Deshmukh',
          emergencyContactPhone: '+91-9822334456',
        },
      });

      const p3 = await tx.patient.create({
        data: {
          uhid: uhid3,
          fullName: 'Karan Malhotra',
          age: 29,
          gender: Gender.MALE,
          bloodGroup: 'A+',
          phone: '+91-9911223344',
          address: '88 Indiranagar, Bengaluru',
          emergencyContactName: 'Ritu Malhotra',
          emergencyContactPhone: '+91-9911223345',
        },
      });

      const doc0 = doctors[0];
      const doc1 = doctors[1] || doctors[0];

      // Today's checked-in appointment ready for consultation demo
      await tx.appointment.create({
        data: {
          patientId: p1.id,
          doctorId: doc0.id,
          department: doc0.department,
          appointmentDate: todayStr,
          timeSlot: '10:00',
          scheduledAt: new Date(`${todayStr}T10:00:00`),
          status: AppointmentStatus.CHECKED_IN,
          reason: 'Persistent fever and fatigue for 3 days',
        },
      });

      await tx.appointment.create({
        data: {
          patientId: p3.id,
          doctorId: doc1.id,
          department: doc1.department,
          appointmentDate: todayStr,
          timeSlot: '11:30',
          scheduledAt: new Date(`${todayStr}T11:30:00`),
          status: AppointmentStatus.CONFIRMED,
          reason: 'Routine cardiac evaluation and ECG review',
        },
      });

      // Sample inpatient admission for Sunita Deshmukh
      const sampleBed = await tx.bed.findFirst({
        where: { bedNumber: 'SP-201-A', status: BedStatus.AVAILABLE },
      });

      if (sampleBed) {
        await tx.bed.update({
          where: { id: sampleBed.id },
          data: { status: BedStatus.OCCUPIED },
        });

        const admission = await tx.admission.create({
          data: {
            patientId: p2.id,
            doctorId: doc1.id,
            bedId: sampleBed.id,
            department: doc1.department,
            reason: 'Hypertensive episode requiring 48h observation',
            status: AdmissionStatus.ADMITTED,
          },
        });

        const billNumber = await generateBillNumber(tx);
        const bill = await tx.bill.create({
          data: {
            billNumber,
            patientId: p2.id,
            admissionId: admission.id,
            createdById: users[UserRole.BILLING].id,
            taxPercent: 5,
            notes: 'IPD Admission Running Bill',
          },
        });

        await tx.billItem.createMany({
          data: [
            {
              billId: bill.id,
              category: BillItemCategory.ROOM_BED,
              description: `Semi-Private Bed (${sampleBed.bedNumber}) - 2 Days`,
              quantity: 2,
              unitPrice: sampleBed.dailyRate,
              total: sampleBed.dailyRate * 2,
            },
            {
              billId: bill.id,
              category: BillItemCategory.CONSULTATION,
              description: `${doc1.name} Inpatient Consultation`,
              quantity: 1,
              unitPrice: doc1.consultationFee,
              total: doc1.consultationFee,
            },
            {
              billId: bill.id,
              category: BillItemCategory.LAB,
              description: 'Lipid Profile + ECG + Troponin-I Panel',
              quantity: 1,
              unitPrice: 1800,
              total: 1800,
            },
          ],
        });

        await tx.payment.create({
          data: {
            billId: bill.id,
            amount: 5000,
            mode: PaymentMode.UPI,
            reference: 'UPI-DEMO-90412',
            notes: 'Admission advance deposit',
            recordedById: users[UserRole.BILLING].id,
          },
        });

        await recalculateBillTx(tx, bill.id);
      }
    }, { maxWait: 10000, timeout: 30000 });
  }

  console.log('Seed completed successfully.');
}

main()
  .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
