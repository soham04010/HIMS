/**
 * End-to-End 8-Step Workflow Verification Script
 * Usage: npx tsx scripts/verify-e2e.ts (with backend server + DB running)
 */
const BASE_URL = process.env.API_URL || 'http://localhost:5000/api';

async function req(path: string, options: RequestInit = {}, token?: string) {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await res.json();
  return { status: res.status, data };
}

function assert(cond: boolean, message: string) {
  if (!cond) throw new Error(`Assertion failed: ${message}`);
}

async function run() {
  console.log(`Running 8-step E2E verification against ${BASE_URL}`);

  // Login as Reception & Doctor & Admin
  const recLogin = await req('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'reception@hims.demo', password: 'Demo@123' }),
  });
  assert(recLogin.status === 200 && recLogin.data.token, 'Reception login');
  const recToken = recLogin.data.token as string;

  const docLogin = await req('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'doctor@hims.demo', password: 'Demo@123' }),
  });
  assert(docLogin.status === 200 && docLogin.data.token, 'Doctor login');
  const docToken = docLogin.data.token as string;

  // Step 1: Register patient & verify auto-UHID
  const patRes = await req(
    '/patients',
    {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'E2E Test Patient',
        age: 35,
        gender: 'FEMALE',
        phone: '+91-9900112233',
        address: '101 Demo Lane',
        emergencyContactName: 'Guardian Demo',
        emergencyContactPhone: '+91-9900112244',
      }),
    },
    recToken
  );
  assert(patRes.status === 201 && patRes.data.patient.uhid.startsWith('UHID-'), 'Step 1: UHID generated');
  const patient = patRes.data.patient;
  console.log(`Step 1 passed: ${patient.uhid}`);

  // Fetch doctor & available bed
  const docsRes = await req('/doctors?active=true', {}, recToken);
  const doctor = docsRes.data.doctors[0];
  const bedsRes = await req('/beds?status=AVAILABLE', {}, recToken);
  const bed = bedsRes.data.beds[0];
  assert(doctor && bed, 'Seeded doctor & available bed present');

  // Step 2: Book appointment + verify duplicate slot blocked
  const offsetDays = Math.floor(Math.random() * 300) + 5;
  const dateStr = new Date(Date.now() + offsetDays * 86400000).toISOString().slice(0, 10);
  const slot = '15:30';
  const aptRes = await req(
    '/appointments',
    {
      method: 'POST',
      body: JSON.stringify({
        patientId: patient.id,
        doctorId: doctor.id,
        appointmentDate: dateStr,
        timeSlot: slot,
        reason: 'E2E Fever checkup',
      }),
    },
    recToken
  );
  assert(aptRes.status === 201, 'Step 2: Appointment booked');
  const dupRes = await req(
    '/appointments',
    {
      method: 'POST',
      body: JSON.stringify({
        patientId: patient.id,
        doctorId: doctor.id,
        appointmentDate: dateStr,
        timeSlot: slot,
        reason: 'Duplicate slot test',
      }),
    },
    recToken
  );
  assert(dupRes.status === 409, 'Step 2b: Duplicate slot rejected with 409');
  console.log('Step 2 passed: Appointment booked & duplicate slot prevented');

  // Step 3: Consultation by Doctor -> marks appointment COMPLETED
  const consRes = await req(
    '/consultations',
    {
      method: 'POST',
      body: JSON.stringify({
        appointmentId: aptRes.data.appointment.id,
        symptoms: 'High fever',
        diagnosis: 'Acute febrile illness',
        notes: 'Needs IPD observation',
        advice: 'Monitor vitals',
        prescription: [
          { medicine: 'Paracetamol 650', dosage: '1 tab', frequency: 'SOS', duration: '3 days' },
        ],
        markCompleted: true,
      }),
    },
    docToken
  );
  assert(consRes.status === 201, 'Step 3: Consultation recorded');
  console.log('Step 3 passed: Consultation saved & appointment completed');

  // Step 4 & 5: Admit patient & verify bed Occupied + double allocation rejected
  const admRes = await req(
    '/admissions',
    {
      method: 'POST',
      body: JSON.stringify({
        patientId: patient.id,
        doctorId: doctor.id,
        bedId: bed.id,
        department: doctor.department,
        reason: 'IPD Observation',
      }),
    },
    recToken
  );
  assert(admRes.status === 201 && admRes.data.admission.bed.status === 'OCCUPIED', 'Step 4/5: Bed locked Occupied');
  const admission = admRes.data.admission;
  const bill = admission.bills[0];

  const badBeds = await req('/beds?status=OCCUPIED', {}, recToken);
  assert(badBeds.data.beds.some((b: { id: string }) => b.id === bed.id), 'Step 5: Bed listed Occupied');

  // Verify allocating the same occupied bed fails with 409
  const secondPatRes = await req(
    '/patients',
    {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'E2E Second Patient',
        age: 40,
        gender: 'MALE',
        phone: '+91-9900112299',
        address: '102 Demo Lane',
        emergencyContactName: 'Guardian Two',
        emergencyContactPhone: '+91-9900112288',
      }),
    },
    recToken
  );
  const dupBedRes = await req(
    '/admissions',
    {
      method: 'POST',
      body: JSON.stringify({
        patientId: secondPatRes.data.patient.id,
        doctorId: doctor.id,
        bedId: bed.id,
        department: doctor.department,
        reason: 'Occupied bed test',
      }),
    },
    recToken
  );
  assert(dupBedRes.status === 409, 'Step 5b: Allocating occupied bed rejected with 409');
  console.log('Step 4 & 5 passed: Patient admitted, bed locked, and duplicate bed allocation rejected');

  // Step 6: Add room/bed + lab charge & verify totals
  await req(
    `/bills/${bill.id}/items`,
    {
      method: 'POST',
      body: JSON.stringify({
        category: 'ROOM_BED',
        description: 'Room charge 1 day',
        quantity: 1,
        unitPrice: bed.dailyRate,
      }),
    },
    recToken
  );
  const billRes = await req(
    `/bills/${bill.id}/items`,
    {
      method: 'POST',
      body: JSON.stringify({
        category: 'LAB',
        description: 'CBC Panel',
        quantity: 1,
        unitPrice: 500,
      }),
    },
    recToken
  );
  const expectedTotal = bed.dailyRate + 500;
  assert(billRes.data.bill.grandTotal === expectedTotal && billRes.data.bill.balance === expectedTotal, 'Step 6: Totals verified');
  console.log(`Step 6 passed: Bill total = ${billRes.data.bill.grandTotal}`);

  // Step 7: Attempt discharge with pending dues -> blocked; then pay & complete discharge
  const blockedRes = await req(
    '/discharges',
    {
      method: 'POST',
      body: JSON.stringify({
        admissionId: admission.id,
        finalDiagnosis: 'Recovered',
        summary: 'Stable for discharge',
        advice: 'Rest',
      }),
    },
    recToken
  );
  assert(blockedRes.status === 400, 'Step 7a: Discharge blocked while dues pending');

  const payRes = await req(
    `/bills/${bill.id}/payments`,
    {
      method: 'POST',
      body: JSON.stringify({
        amount: expectedTotal,
        mode: 'UPI',
        reference: 'E2E-UPI-001',
      }),
    },
    recToken
  );
  assert(payRes.status === 201 && payRes.data.bill.paymentStatus === 'PAID', 'Step 7b: Bill settled');

  const disRes = await req(
    '/discharges',
    {
      method: 'POST',
      body: JSON.stringify({
        admissionId: admission.id,
        finalDiagnosis: 'Recovered',
        summary: 'Stable for discharge after observation',
        advice: 'Hydration and follow-up in 5 days',
      }),
    },
    recToken
  );
  assert(disRes.status === 201 && disRes.data.discharge.admission.status === 'DISCHARGED', 'Step 7c: Discharged');
  assert(disRes.data.discharge.admission.bed.status === 'AVAILABLE', 'Step 8: Bed released to AVAILABLE');
  console.log('Step 7 & 8 passed: Discharge finalized and bed released to Available!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
