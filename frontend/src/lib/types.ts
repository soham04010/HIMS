export type UserRole = 'ADMIN' | 'RECEPTION' | 'DOCTOR' | 'BILLING';
export type Gender = 'MALE' | 'FEMALE' | 'OTHER';
export type AppointmentStatus = 'BOOKED' | 'CONFIRMED' | 'CHECKED_IN' | 'COMPLETED' | 'CANCELLED';
export type BedType = 'GENERAL' | 'SEMI_PRIVATE' | 'PRIVATE' | 'ICU';
export type BedStatus = 'AVAILABLE' | 'OCCUPIED' | 'CLEANING' | 'MAINTENANCE';
export type AdmissionStatus = 'ADMITTED' | 'DISCHARGED';
export type BillItemCategory = 'CONSULTATION' | 'ROOM_BED' | 'PROCEDURE' | 'LAB' | 'PHARMACY' | 'OTHER';
export type PaymentStatus = 'UNPAID' | 'PARTIALLY_PAID' | 'PAID';
export type PaymentMode = 'CASH' | 'CARD' | 'UPI' | 'INSURANCE' | 'OTHER';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  active?: boolean;
  doctorProfile?: { id: string; department: string; speciality: string } | null;
}

export interface Patient {
  id: string;
  uhid: string;
  fullName: string;
  dateOfBirth?: string | null;
  age: number;
  gender: Gender;
  bloodGroup?: string | null;
  phone: string;
  email?: string | null;
  address: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  allergies?: string | null;
  createdAt: string;
  _count?: { appointments: number; admissions: number; bills: number };
  appointments?: Appointment[];
  admissions?: Admission[];
  bills?: Bill[];
}

export interface Doctor {
  id: string;
  userId?: string | null;
  name: string;
  department: string;
  speciality: string;
  qualification?: string | null;
  phone?: string | null;
  consultationFee: number;
  availability: {
    days: string[];
    startTime: string;
    endTime: string;
    slotMinutes: number;
  };
  active: boolean;
  _count?: { appointments: number; admissions: number };
}

export interface PrescriptionItem {
  medicine: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions?: string;
}

export interface Consultation {
  id: string;
  appointmentId: string;
  patientId: string;
  doctorId: string;
  vitals?: { bp?: string; pulse?: string; temp?: string; spo2?: string; weight?: string } | null;
  symptoms: string;
  diagnosis: string;
  notes: string;
  advice: string;
  prescription: PrescriptionItem[];
  createdAt: string;
}

export interface Appointment {
  id: string;
  patientId: string;
  doctorId: string;
  department: string;
  appointmentDate: string;
  timeSlot: string;
  scheduledAt: string;
  status: AppointmentStatus;
  reason: string;
  patient?: Patient;
  doctor?: Doctor;
  consultation?: Consultation | null;
}

export interface Bed {
  id: string;
  wardName: string;
  roomNumber: string;
  bedNumber: string;
  bedType: BedType;
  dailyRate: number;
  status: BedStatus;
  notes?: string | null;
  admissions?: Array<{
    id: string;
    patient: { id: string; uhid: string; fullName: string };
    doctor: { id: string; name: string; department: string };
  }>;
}

export interface Admission {
  id: string;
  patientId: string;
  doctorId: string;
  bedId: string;
  department: string;
  reason: string;
  admittedAt: string;
  status: AdmissionStatus;
  patient?: Patient;
  doctor?: Doctor;
  bed?: Bed;
  bills?: Bill[];
  discharge?: Discharge | null;
}

export interface BillItem {
  id: string;
  billId: string;
  category: BillItemCategory;
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface Payment {
  id: string;
  billId: string;
  amount: number;
  mode: PaymentMode;
  reference?: string | null;
  notes?: string | null;
  paidAt: string;
  recordedBy?: { id: string; name: string; role: UserRole } | null;
}

export interface Bill {
  id: string;
  billNumber: string;
  patientId: string;
  admissionId?: string | null;
  appointmentId?: string | null;
  subtotal: number;
  discount: number;
  taxPercent: number;
  taxAmount: number;
  grandTotal: number;
  paidAmount: number;
  balance: number;
  paymentStatus: PaymentStatus;
  notes?: string | null;
  createdAt: string;
  patient?: Patient;
  admission?: Admission | null;
  appointment?: Appointment | null;
  items?: BillItem[];
  payments?: Payment[];
  _count?: { items: number; payments: number };
}

export interface Discharge {
  id: string;
  admissionId: string;
  dischargeAt: string;
  finalDiagnosis: string;
  summary: string;
  advice: string;
  followUpDate?: string | null;
  adminOverride: boolean;
  overrideReason?: string | null;
  finalStatus: string;
  admission?: Admission;
  dischargedBy?: { id: string; name: string; role: UserRole } | null;
}

export interface DashboardResponse {
  metrics: {
    totalPatients: number;
    todayAppointments: number;
    totalDoctors: number;
    activeAdmissions: number;
    beds: {
      total: number;
      available: number;
      occupied: number;
      cleaning: number;
      maintenance: number;
    };
    pendingDues: number;
    unpaidBillsCount: number;
  };
  recentAppointments: Appointment[];
  activeAdmissions: Admission[];
  pendingBills: Bill[];
}
