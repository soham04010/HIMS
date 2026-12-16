import { UserRole } from '@prisma/client';
import { Router } from 'express';
import {
  createAdmission,
  getAdmissionById,
  listAdmissions,
} from '../controllers/admissionController';
import {
  createAppointment,
  getAppointmentById,
  listAppointments,
  updateAppointmentStatus,
} from '../controllers/appointmentController';
import {
  createUser,
  getMe,
  listAuditLogs,
  listUsers,
  login,
  register,
  toggleUserActive,
} from '../controllers/authController';
import { createBed, listBeds, updateBedStatus } from '../controllers/bedController';
import {
  addBillItem,
  createBill,
  getBillById,
  listBills,
  recordPayment,
  removeBillItem,
  updateBillMeta,
} from '../controllers/billingController';
import {
  getConsultationByAppointment,
  upsertConsultation,
} from '../controllers/consultationController';
import { getDashboardSummary } from '../controllers/dashboardController';
import { createDischarge, listDischarges } from '../controllers/dischargeController';
import {
  createDoctor,
  getDoctorById,
  listDoctors,
  updateDoctor,
} from '../controllers/doctorController';
import {
  createPatient,
  getPatientById,
  listPatients,
  updatePatient,
} from '../controllers/patientController';
import { authorize, protect } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import {
  addBillItemSchema,
  bedSchema,
  consultationSchema,
  createAdmissionSchema,
  createAppointmentSchema,
  createBillSchema,
  createDischargeSchema,
  createPaymentSchema,
  createUserSchema,
  doctorSchema,
  loginSchema,
  patientSchema,
  registerSchema,
  updateAppointmentStatusSchema,
  updateBedStatusSchema,
  updateBillMetaSchema,
} from '../validators/schemas';

const router = Router();

// Auth & User Management
router.post('/auth/login', validateBody(loginSchema), login);
router.post('/auth/register', validateBody(registerSchema), register);
router.get('/auth/me', protect, getMe);
router.get('/users', protect, authorize(UserRole.ADMIN), listUsers);
router.post('/users', protect, authorize(UserRole.ADMIN), validateBody(createUserSchema), createUser);
router.patch('/users/:id/toggle', protect, authorize(UserRole.ADMIN), toggleUserActive);
router.get('/audit-logs', protect, authorize(UserRole.ADMIN), listAuditLogs);

// Dashboard
router.get('/dashboard', protect, getDashboardSummary);

// Patients
router.get('/patients', protect, listPatients);
router.get('/patients/:id', protect, getPatientById);
router.post(
  '/patients',
  protect,
  authorize(UserRole.ADMIN, UserRole.RECEPTION),
  validateBody(patientSchema),
  createPatient
);
router.put(
  '/patients/:id',
  protect,
  authorize(UserRole.ADMIN, UserRole.RECEPTION),
  validateBody(patientSchema),
  updatePatient
);

// Doctors
router.get('/doctors', protect, listDoctors);
router.get('/doctors/:id', protect, getDoctorById);
router.post(
  '/doctors',
  protect,
  authorize(UserRole.ADMIN),
  validateBody(doctorSchema),
  createDoctor
);
router.put(
  '/doctors/:id',
  protect,
  authorize(UserRole.ADMIN),
  validateBody(doctorSchema),
  updateDoctor
);

// Appointments (OPD)
router.get(
  '/appointments',
  protect,
  authorize(UserRole.ADMIN, UserRole.RECEPTION, UserRole.DOCTOR),
  listAppointments
);
router.get(
  '/appointments/:id',
  protect,
  authorize(UserRole.ADMIN, UserRole.RECEPTION, UserRole.DOCTOR),
  getAppointmentById
);
router.post(
  '/appointments',
  protect,
  authorize(UserRole.ADMIN, UserRole.RECEPTION, UserRole.DOCTOR),
  validateBody(createAppointmentSchema),
  createAppointment
);
router.patch(
  '/appointments/:id/status',
  protect,
  authorize(UserRole.ADMIN, UserRole.RECEPTION, UserRole.DOCTOR),
  validateBody(updateAppointmentStatusSchema),
  updateAppointmentStatus
);

// Consultations
router.get(
  '/consultations/appointment/:appointmentId',
  protect,
  authorize(UserRole.ADMIN, UserRole.RECEPTION, UserRole.DOCTOR),
  getConsultationByAppointment
);
router.post(
  '/consultations',
  protect,
  authorize(UserRole.ADMIN, UserRole.DOCTOR),
  validateBody(consultationSchema),
  upsertConsultation
);

// Wards & Beds
router.get('/beds', protect, listBeds);
router.post('/beds', protect, authorize(UserRole.ADMIN), validateBody(bedSchema), createBed);
router.patch(
  '/beds/:id/status',
  protect,
  authorize(UserRole.ADMIN, UserRole.RECEPTION),
  validateBody(updateBedStatusSchema),
  updateBedStatus
);

// IPD Admissions
router.get('/admissions', protect, listAdmissions);
router.get('/admissions/:id', protect, getAdmissionById);
router.post(
  '/admissions',
  protect,
  authorize(UserRole.ADMIN, UserRole.RECEPTION, UserRole.DOCTOR),
  validateBody(createAdmissionSchema),
  createAdmission
);

// Billing & Payments
router.get(
  '/bills',
  protect,
  authorize(UserRole.ADMIN, UserRole.BILLING, UserRole.RECEPTION),
  listBills
);
router.get(
  '/bills/:id',
  protect,
  authorize(UserRole.ADMIN, UserRole.BILLING, UserRole.RECEPTION),
  getBillById
);
router.post(
  '/bills',
  protect,
  authorize(UserRole.ADMIN, UserRole.BILLING, UserRole.RECEPTION),
  validateBody(createBillSchema),
  createBill
);
router.post(
  '/bills/:id/items',
  protect,
  authorize(UserRole.ADMIN, UserRole.BILLING, UserRole.RECEPTION),
  validateBody(addBillItemSchema),
  addBillItem
);
router.delete(
  '/bills/:id/items/:itemId',
  protect,
  authorize(UserRole.ADMIN, UserRole.BILLING),
  removeBillItem
);
router.patch(
  '/bills/:id',
  protect,
  authorize(UserRole.ADMIN, UserRole.BILLING),
  validateBody(updateBillMetaSchema),
  updateBillMeta
);
router.post(
  '/bills/:id/payments',
  protect,
  authorize(UserRole.ADMIN, UserRole.BILLING, UserRole.RECEPTION),
  validateBody(createPaymentSchema),
  recordPayment
);

// Discharge
router.get('/discharges', protect, listDischarges);
router.post(
  '/discharges',
  protect,
  authorize(UserRole.ADMIN, UserRole.DOCTOR, UserRole.RECEPTION, UserRole.BILLING),
  validateBody(createDischargeSchema),
  createDischarge
);

export default router;
