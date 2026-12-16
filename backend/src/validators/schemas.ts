import {
  AppointmentStatus,
  BedStatus,
  BedType,
  BillItemCategory,
  Gender,
  PaymentMode,
  UserRole,
} from '@prisma/client';
import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  role: z.nativeEnum(UserRole).optional(),
});

export const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().email('Valid email is required'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain an uppercase letter')
    .regex(/[a-z]/, 'Password must contain a lowercase letter')
    .regex(/\d/, 'Password must contain a number')
    .regex(/[^A-Za-z0-9]/, 'Password must contain a special character'),
  role: z.enum(['RECEPTION', 'DOCTOR', 'BILLING']),
  department: z.string().max(100).optional(),
  speciality: z.string().max(120).optional(),
});

export const createUserSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(6).max(100),
  role: z.nativeEnum(UserRole),
  active: z.boolean().optional(),
});

export const patientSchema = z.object({
  fullName: z.string().min(2, 'Full name is required').max(120),
  dateOfBirth: z.string().optional().nullable(),
  age: z.coerce.number().int().min(0).max(130),
  gender: z.nativeEnum(Gender),
  bloodGroup: z.string().max(10).optional().nullable(),
  phone: z.string().min(7, 'Valid phone number is required').max(25),
  email: z.string().email().optional().or(z.literal('')).nullable(),
  address: z.string().min(3, 'Address is required').max(300),
  emergencyContactName: z.string().min(2, 'Emergency contact name is required').max(120),
  emergencyContactPhone: z.string().min(7, 'Emergency contact phone is required').max(25),
  allergies: z.string().max(300).optional().nullable(),
});

export const doctorSchema = z.object({
  name: z.string().min(2).max(120),
  department: z.string().min(2).max(100),
  speciality: z.string().min(2).max(120),
  qualification: z.string().max(120).optional().nullable(),
  phone: z.string().max(25).optional().nullable(),
  consultationFee: z.coerce.number().min(0).default(500),
  availability: z.object({
    days: z.array(z.string()).min(1),
    startTime: z.string().regex(/^\d{2}:\d{2}$/),
    endTime: z.string().regex(/^\d{2}:\d{2}$/),
    slotMinutes: z.coerce.number().int().min(10).max(120).default(30),
  }),
  active: z.boolean().optional(),
  userId: z.string().optional().nullable(),
});

export const createAppointmentSchema = z.object({
  patientId: z.string().min(1, 'Patient is required'),
  doctorId: z.string().min(1, 'Doctor is required'),
  department: z.string().min(2).max(100).optional(),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  timeSlot: z.string().regex(/^\d{2}:\d{2}$/, 'Time slot must be HH:mm'),
  reason: z.string().min(2, 'Reason for visit is required').max(500),
});

export const updateAppointmentStatusSchema = z.object({
  status: z.nativeEnum(AppointmentStatus),
});

export const consultationSchema = z.object({
  appointmentId: z.string().min(1),
  vitals: z
    .object({
      bp: z.string().optional(),
      pulse: z.string().optional(),
      temp: z.string().optional(),
      spo2: z.string().optional(),
      weight: z.string().optional(),
    })
    .optional()
    .nullable(),
  symptoms: z.string().min(2, 'Symptoms are required'),
  diagnosis: z.string().min(2, 'Diagnosis is required'),
  notes: z.string().default(''),
  advice: z.string().default(''),
  prescription: z
    .array(
      z.object({
        medicine: z.string().min(1),
        dosage: z.string().min(1),
        frequency: z.string().min(1),
        duration: z.string().min(1),
        instructions: z.string().optional(),
      })
    )
    .default([]),
  markCompleted: z.boolean().optional().default(true),
});

export const bedSchema = z.object({
  wardName: z.string().min(2).max(80),
  roomNumber: z.string().min(1).max(30),
  bedNumber: z.string().min(1).max(30),
  bedType: z.nativeEnum(BedType).default(BedType.GENERAL),
  dailyRate: z.coerce.number().min(0).default(1500),
  status: z.nativeEnum(BedStatus).optional(),
  notes: z.string().max(300).optional().nullable(),
});

export const updateBedStatusSchema = z.object({
  status: z.nativeEnum(BedStatus),
  notes: z.string().max(300).optional().nullable(),
});

export const createAdmissionSchema = z.object({
  patientId: z.string().min(1, 'Patient is required'),
  doctorId: z.string().min(1, 'Attending doctor is required'),
  bedId: z.string().min(1, 'Bed is required'),
  department: z.string().min(2).max(100),
  reason: z.string().min(2, 'Admission reason is required').max(500),
  admittedAt: z.string().optional(),
  autoAddInitialBedCharge: z.boolean().optional().default(false),
});

export const createBillSchema = z.object({
  patientId: z.string().min(1),
  admissionId: z.string().optional().nullable(),
  appointmentId: z.string().optional().nullable(),
  discount: z.coerce.number().min(0).default(0),
  taxPercent: z.coerce.number().min(0).max(50).default(0),
  notes: z.string().max(500).optional().nullable(),
  items: z
    .array(
      z.object({
        category: z.nativeEnum(BillItemCategory),
        description: z.string().min(1),
        quantity: z.coerce.number().int().min(1).default(1),
        unitPrice: z.coerce.number().min(0),
      })
    )
    .optional()
    .default([]),
});

export const addBillItemSchema = z.object({
  category: z.nativeEnum(BillItemCategory),
  description: z.string().min(1, 'Description is required'),
  quantity: z.coerce.number().int().min(1).default(1),
  unitPrice: z.coerce.number().min(0),
});

export const updateBillMetaSchema = z.object({
  discount: z.coerce.number().min(0).optional(),
  taxPercent: z.coerce.number().min(0).max(50).optional(),
  notes: z.string().max(500).optional().nullable(),
});

export const createPaymentSchema = z.object({
  amount: z.coerce.number().positive('Payment amount must be greater than zero'),
  mode: z.nativeEnum(PaymentMode),
  reference: z.string().max(120).optional().nullable(),
  notes: z.string().max(300).optional().nullable(),
});

export const createDischargeSchema = z.object({
  admissionId: z.string().min(1),
  dischargeAt: z.string().optional(),
  finalDiagnosis: z.string().min(2, 'Final diagnosis is required'),
  summary: z.string().min(5, 'Discharge summary is required'),
  advice: z.string().min(2, 'Discharge advice is required'),
  followUpDate: z.string().optional().nullable(),
  overrideDue: z.boolean().optional().default(false),
  overrideReason: z.string().optional().nullable(),
});
