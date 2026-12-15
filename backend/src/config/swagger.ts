export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'HIMS - Hospital Information Management System API',
    version: '1.0.0',
    description:
      'Role-aware REST API covering Authentication, Patients, Doctors, OPD Appointments, Consultations, IPD Admissions & Beds, Billing & Payments, and Discharge.',
  },
  servers: [{ url: '/api', description: 'API Base Path' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    '/auth/login': {
      post: {
        tags: ['Auth'],
        security: [],
        summary: 'Login and obtain JWT token',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', example: 'admin@hims.demo' },
                  password: { type: 'string', example: 'Demo@123' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'JWT token and user profile' }, 401: { description: 'Invalid credentials' } },
      },
    },
    '/auth/me': {
      get: { tags: ['Auth'], summary: 'Get authenticated user profile', responses: { 200: { description: 'User profile' } } },
    },
    '/dashboard': {
      get: { tags: ['Dashboard'], summary: 'Get live KPI summary and recent activity', responses: { 200: { description: 'Dashboard metrics' } } },
    },
    '/patients': {
      get: { tags: ['Patients'], summary: 'Search/list patients', parameters: [{ name: 'q', in: 'query', schema: { type: 'string' } }], responses: { 200: { description: 'Patient list' } } },
      post: { tags: ['Patients'], summary: 'Register new patient with auto UHID (Admin/Reception)', responses: { 201: { description: 'Created patient' } } },
    },
    '/patients/{id}': {
      get: { tags: ['Patients'], summary: 'Get patient 360 profile (appointments, admissions, bills, discharges)', responses: { 200: { description: 'Patient record' } } },
      put: { tags: ['Patients'], summary: 'Update patient record (Admin/Reception)', responses: { 200: { description: 'Updated patient' } } },
    },
    '/doctors': {
      get: { tags: ['Doctors'], summary: 'List doctors', responses: { 200: { description: 'Doctor list' } } },
      post: { tags: ['Doctors'], summary: 'Create doctor profile (Admin)', responses: { 201: { description: 'Created doctor' } } },
    },
    '/appointments': {
      get: { tags: ['OPD'], summary: 'List appointments with filters', responses: { 200: { description: 'Appointments' } } },
      post: { tags: ['OPD'], summary: 'Book appointment (rejects duplicate doctor+date+slot)', responses: { 201: { description: 'Booked' }, 409: { description: 'Slot conflict' } } },
    },
    '/appointments/{id}/status': {
      patch: { tags: ['OPD'], summary: 'Transition appointment status', responses: { 200: { description: 'Updated status' } } },
    },
    '/consultations': {
      post: { tags: ['Consultation'], summary: 'Save clinical notes, diagnosis, prescription & mark completed (Doctor/Admin)', responses: { 201: { description: 'Consultation saved' } } },
    },
    '/beds': {
      get: { tags: ['IPD & Beds'], summary: 'List all ward beds and current status', responses: { 200: { description: 'Bed list' } } },
      post: { tags: ['IPD & Beds'], summary: 'Create bed (Admin)', responses: { 201: { description: 'Bed created' } } },
    },
    '/beds/{id}/status': {
      patch: { tags: ['IPD & Beds'], summary: 'Update bed status (Available/Cleaning/Maintenance)', responses: { 200: { description: 'Bed updated' } } },
    },
    '/admissions': {
      get: { tags: ['IPD & Beds'], summary: 'List inpatient admissions', responses: { 200: { description: 'Admissions' } } },
      post: { tags: ['IPD & Beds'], summary: 'Admit patient and atomically lock Available bed to Occupied', responses: { 201: { description: 'Admitted' }, 409: { description: 'Bed unavailable' } } },
    },
    '/bills': {
      get: { tags: ['Billing'], summary: 'List bills with payment status filter', responses: { 200: { description: 'Bills' } } },
      post: { tags: ['Billing'], summary: 'Create itemised bill', responses: { 201: { description: 'Bill created' } } },
    },
    '/bills/{id}/items': {
      post: { tags: ['Billing'], summary: 'Add charge item and recalculate totals', responses: { 201: { description: 'Item added' } } },
    },
    '/bills/{id}/payments': {
      post: { tags: ['Billing'], summary: 'Record payment and update balance/status', responses: { 201: { description: 'Payment recorded' } } },
    },
    '/discharges': {
      get: { tags: ['Discharge'], summary: 'List completed discharges', responses: { 200: { description: 'Discharges' } } },
      post: { tags: ['Discharge'], summary: 'Finalize discharge (blocks if dues pending unless Admin override) and release bed to Available', responses: { 201: { description: 'Discharged' }, 400: { description: 'Blocked by pending dues' } } },
    },
  },
};
