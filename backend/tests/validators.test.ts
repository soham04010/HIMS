import { describe, expect, it } from 'vitest';
import {
  createAdmissionSchema,
  createAppointmentSchema,
  createDischargeSchema,
  patientSchema,
} from '../src/validators/schemas';

describe('HIMS Zod Validators', () => {
  it('validates patient registration fields', () => {
    const valid = patientSchema.safeParse({
      fullName: 'Riya Kapoor',
      age: 34,
      gender: 'FEMALE',
      phone: '+91-9811122233',
      address: '45 Park Street, Kolkata',
      emergencyContactName: 'Arjun Kapoor',
      emergencyContactPhone: '+91-9811122244',
    });
    expect(valid.success).toBe(true);

    const invalid = patientSchema.safeParse({ fullName: 'A', age: -5 });
    expect(invalid.success).toBe(false);
  });

  it('enforces YYYY-MM-DD date and HH:mm slot on appointments', () => {
    const valid = createAppointmentSchema.safeParse({
      patientId: 'pat_1',
      doctorId: 'doc_1',
      appointmentDate: '2026-12-16',
      timeSlot: '10:30',
      reason: 'Follow-up consultation',
    });
    expect(valid.success).toBe(true);

    const badSlot = createAppointmentSchema.safeParse({
      patientId: 'pat_1',
      doctorId: 'doc_1',
      appointmentDate: '16-12-2026',
      timeSlot: '10am',
      reason: 'Checkup',
    });
    expect(badSlot.success).toBe(false);
  });

  it('validates admission and discharge payloads', () => {
    expect(
      createAdmissionSchema.safeParse({
        patientId: 'p1',
        doctorId: 'd1',
        bedId: 'b1',
        department: 'Cardiology',
        reason: 'Observation',
      }).success
    ).toBe(true);

    expect(
      createDischargeSchema.safeParse({
        admissionId: 'adm_1',
        finalDiagnosis: 'Viral fever recovered',
        summary: 'Patient afebrile for 48 hours and hemodynamically stable.',
        advice: 'Continue hydration and rest for 3 days.',
      }).success
    ).toBe(true);
  });
});
