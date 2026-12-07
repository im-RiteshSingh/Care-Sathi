import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  validateEmail,
  validateGSTIN,
  validateIndianPhone,
  validateIndianPincode,
  calculateEndTime,
} from '../src/services/validation';
import { checkAppointmentConflict } from '../src/services/storageService';
import { isSafeImageDataUrl } from '../src/services/imageUtils';
import type { Appointment, StaffMember } from '../src/types';

const SAMPLE_STAFF: StaffMember[] = [
  {
    id: 'stf-1',
    agencyId: 'ag-1',
    name: 'Nurse Ananya',
    email: 'ananya@agency.in',
    phone: '+91 98450 11111',
    type: 'Nurse',
    skills: ['Wound Care'],
    status: 'Active',
    experienceYears: 5,
    rating: 4.9,
    shift: 'Morning (08:00 - 14:00)',
    joinedDate: '2026-01-01',
    leaveDates: ['2026-12-25'],
    assignedAppointmentsCount: 1,
    city: 'Bengaluru',
  },
  {
    id: 'stf-inactive',
    agencyId: 'ag-1',
    name: 'Deactivated Caregiver',
    email: 'old@agency.in',
    phone: '+91 98450 22222',
    type: 'Caregiver',
    skills: ['Elderly Care'],
    status: 'Inactive',
    experienceYears: 2,
    rating: 4.5,
    shift: 'Full Day (08:00 - 20:00)',
    joinedDate: '2026-01-01',
    leaveDates: [],
    assignedAppointmentsCount: 0,
    city: 'Bengaluru',
  },
  {
    id: 'stf-night',
    agencyId: 'ag-1',
    name: 'Night Attendant Ravi',
    email: 'ravi@agency.in',
    phone: '+91 98450 33333',
    type: 'Patient attendant',
    skills: ['Bedside Care'],
    status: 'Active',
    experienceYears: 3,
    rating: 4.7,
    shift: 'Night (20:00 - 08:00)',
    joinedDate: '2026-01-01',
    leaveDates: [],
    assignedAppointmentsCount: 0,
    city: 'Bengaluru',
  },
];

const SAMPLE_APPOINTMENTS: Appointment[] = [
  {
    id: 'apt-1',
    agencyId: 'ag-1',
    patientId: 'pat-1',
    patientName: 'Ramesh Rao',
    patientPhone: '+91 98450 99999',
    patientAddress: 'Indiranagar, Bengaluru',
    serviceId: 'srv-1',
    serviceName: 'Home Nursing',
    caregiverId: 'stf-1',
    caregiverName: 'Nurse Ananya',
    caregiverPhone: '+91 98450 11111',
    date: '2026-12-20',
    startTime: '09:00',
    durationMinutes: 60,
    endTime: '10:00',
    status: 'Confirmed',
    isRecurring: false,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  },
  {
    id: 'apt-cancelled',
    agencyId: 'ag-1',
    patientId: 'pat-2',
    patientName: 'Meera Nair',
    patientPhone: '+91 98450 88888',
    patientAddress: 'Koramangala, Bengaluru',
    serviceId: 'srv-1',
    serviceName: 'Home Nursing',
    caregiverId: 'stf-1',
    caregiverName: 'Nurse Ananya',
    caregiverPhone: '+91 98450 11111',
    date: '2026-12-20',
    startTime: '11:00',
    durationMinutes: 60,
    endTime: '12:00',
    status: 'Cancelled',
    isRecurring: false,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  },
];

test('Input validation enforces Indian mobile numbers, emails, pincodes, and GSTIN', () => {
  assert.equal(validateIndianPhone('9845012345').valid, true);
  assert.equal(validateIndianPhone('+91 98450 12345').formatted, '+91 98450 12345');
  assert.equal(validateIndianPhone('12345').valid, false);
  assert.equal(validateIndianPhone('5123456789').valid, false);

  assert.equal(validateIndianPincode('560034').valid, true);
  assert.equal(validateIndianPincode('060034').valid, false);
  assert.equal(validateIndianPincode('5600').valid, false);

  assert.equal(validateEmail('owner@caresaathi.in').valid, true);
  assert.equal(validateEmail('bad-email').valid, false);

  assert.equal(validateGSTIN('').valid, true);
  assert.equal(validateGSTIN('29ABCDE1234F1Z5').valid, true);
  assert.equal(validateGSTIN('INVALIDGST').valid, false);
  assert.equal(calculateEndTime('09:30', 90), '11:00');
});

test('Caregiver & patient double-booking prevention rules', () => {
  // Overlapping caregiver time
  const overlap = checkAppointmentConflict(
    SAMPLE_APPOINTMENTS,
    SAMPLE_STAFF,
    'stf-1',
    '2026-12-20',
    '09:30',
    60,
    undefined,
    'pat-other'
  );
  assert.equal(overlap.hasConflict, true);
  assert.match(overlap.reason || '', /overlapping visit/i);

  // Back-to-back touching boundary (10:00 - 11:00) is valid
  const backToBack = checkAppointmentConflict(
    SAMPLE_APPOINTMENTS,
    SAMPLE_STAFF,
    'stf-1',
    '2026-12-20',
    '10:00',
    60,
    undefined,
    'pat-other'
  );
  assert.equal(backToBack.hasConflict, false);

  // Cancelled appointment slot does not block
  const cancelledSlot = checkAppointmentConflict(
    SAMPLE_APPOINTMENTS,
    SAMPLE_STAFF,
    'stf-1',
    '2026-12-20',
    '11:00',
    60,
    undefined,
    'pat-other'
  );
  assert.equal(cancelledSlot.hasConflict, false);

  // On-leave date blocked
  const onLeave = checkAppointmentConflict(
    SAMPLE_APPOINTMENTS,
    SAMPLE_STAFF,
    'stf-1',
    '2026-12-25',
    '09:00',
    60,
    undefined,
    'pat-other'
  );
  assert.equal(onLeave.hasConflict, true);
  assert.match(onLeave.reason || '', /On Leave/i);

  // Out of shift window blocked
  const outOfShift = checkAppointmentConflict(
    SAMPLE_APPOINTMENTS,
    SAMPLE_STAFF,
    'stf-1',
    '2026-12-20',
    '16:00',
    60,
    undefined,
    'pat-other'
  );
  assert.equal(outOfShift.hasConflict, true);
  assert.match(outOfShift.reason || '', /Out of Shift/i);

  // Inactive staff blocked
  const inactive = checkAppointmentConflict(
    SAMPLE_APPOINTMENTS,
    SAMPLE_STAFF,
    'stf-inactive',
    '2026-12-20',
    '10:00',
    60,
    undefined,
    'pat-other'
  );
  assert.equal(inactive.hasConflict, true);
  assert.match(inactive.reason || '', /Inactive/i);

  // Patient conflict even when caregiver unassigned
  const patientDoubleBooked = checkAppointmentConflict(
    SAMPLE_APPOINTMENTS,
    SAMPLE_STAFF,
    '',
    '2026-12-20',
    '09:15',
    30,
    undefined,
    'pat-1'
  );
  assert.equal(patientDoubleBooked.hasConflict, true);
  assert.match(patientDoubleBooked.reason || '', /Patient Schedule Conflict/i);
});

test('Firestore Security Rules define strict multi-tenant & RBAC protections across all 13 collections', () => {
  const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf-8');
  const requiredCollections = [
    'agencies',
    'users',
    'memberships',
    'patients',
    'staff',
    'services',
    'appointments',
    'staff_leaves',
    'appointment_events',
    'audit_logs',
    'invitations',
    'messages',
    'message_media',
  ];
  for (const col of requiredCollections) {
    assert.ok(
      rulesText.includes(`match /${col}/`),
      `firestore.rules missing collection match block for ${col}`
    );
  }
  assert.ok(rulesText.includes('email_verified == true'), 'Must require verified email');
  assert.ok(!rulesText.includes('allow read, write: if true'), 'Must not contain open rules');
  assert.ok(!rulesText.includes('allow read: if true'), 'Must not expose public read rules');
  assert.ok(
    rulesText.includes('isValidMessage(incoming())'),
    'messages rules must validate incoming payloads via isValidMessage'
  );
  assert.ok(
    rulesText.includes('isValidMessageMedia(incoming())'),
    'message_media rules must validate incoming payloads via isValidMessageMedia'
  );
  assert.ok(
    rulesText.includes('existing().senderUid != request.auth.uid'),
    'messages update must prevent senders from marking their own messages seen'
  );
  assert.ok(
    rulesText.includes('existing().seen == false') && rulesText.includes('incoming().seen == true'),
    'messages seen status must be a one-way false -> true transition'
  );

  // Platform Admin, agency suspension, and permanent employee erasure guards
  assert.ok(
    rulesText.includes("function isPlatformAdmin()") &&
      rulesText.includes("isVerified()") &&
      rulesText.includes("request.auth.token.email == 'riteshlalganj4@gmail.com'"),
    'isPlatformAdmin must strictly lock to verified bootstrapped developer email'
  );
  assert.ok(
    rulesText.includes('function isAgencyActive()') &&
      rulesText.includes(".data.status == 'Active'"),
    'isAgencyActive must check agency document status == Active'
  );
  assert.ok(
    rulesText.includes("'PLATFORM_ADMIN'"),
    'audit_logs must support PLATFORM_ADMIN actorRole'
  );
  assert.ok(
    rulesText.includes('request.query.limit <= 250'),
    'Platform Admin list queries must enforce an explicit upper limit'
  );
  assert.ok(
    rulesText.includes('userId != request.auth.uid') &&
      rulesText.includes("existing().role != 'OWNER'"),
    'users/memberships deletion must forbid self-deletion and OWNER deletion'
  );

  // Ensure private tenant collections do NOT leak to Platform Admin
  const patientsBlock = rulesText.slice(
    rulesText.indexOf('match /patients/{patientId}'),
    rulesText.indexOf('match /staff/{staffId}')
  );
  assert.ok(!patientsBlock.includes('isPlatformAdmin'), 'patients must stay isolated from Platform Admin');
  assert.ok(
    patientsBlock.includes(
      'allow delete: if isValidId(patientId) && isOwner() && isAgencyActive() && existing().agencyId == memberAgencyId();'
    ),
    'patients delete must be restricted to active agency OWNER'
  );

  const servicesBlock = rulesText.slice(
    rulesText.indexOf('match /services/{serviceId}'),
    rulesText.indexOf('match /appointments/{appointmentId}')
  );
  assert.ok(
    servicesBlock.includes('allow create:') &&
      servicesBlock.includes('allow update:') &&
      servicesBlock.includes('isAgencyManager()') &&
      servicesBlock.includes('isAgencyActive()') &&
      servicesBlock.includes('isValidService(incoming())'),
    'services create/update must allow active agency managers with schema validation'
  );

  const messagesBlock = rulesText.slice(rulesText.indexOf('match /messages/{messageId}'));
  assert.ok(
    !messagesBlock.includes('isPlatformAdmin'),
    'messages and message_media must stay isolated from Platform Admin'
  );
  assert.ok(
    messagesBlock.includes('allow delete: if isVerified()') &&
      messagesBlock.includes('isOwner()') &&
      messagesBlock.includes('isAgencyActive()'),
    'Owner of active agency must be authorized to erase messages and message_media'
  );

  // Server middleware suspension enforcement check
  const serverText = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf-8');
  assert.ok(
    serverText.includes("agency.status === 'Suspended'"),
    'server.ts requireAgencyManager must reject requests from suspended agencies'
  );
});

test('Safe image data URL validator allows valid JPEG/PNG/WebP and rejects SVG/HTML/JS', () => {
  assert.equal(isSafeImageDataUrl('data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD='), true);
  assert.equal(isSafeImageDataUrl('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAUA'), true);
  assert.equal(isSafeImageDataUrl('data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAv'), true);
  assert.equal(isSafeImageDataUrl('data:image/svg+xml;base64,PHN2Zy8+'), false);
  assert.equal(isSafeImageDataUrl('data:text/html;base64,PHNjcmlwdD4='), false);
  assert.equal(isSafeImageDataUrl('javascript:alert(1)'), false);
  assert.equal(isSafeImageDataUrl('https://evil.example/a.jpg'), false);
});

test('Live Express server enforces Firebase authentication on protected API endpoints', async () => {
  const baseUrl = 'http://127.0.0.1:3000';
  const healthResp = await fetch(`${baseUrl}/api/health`);
  assert.equal(healthResp.status, 200);
  const healthJson = (await healthResp.json()) as { status: string; service: string };
  assert.equal(healthJson.status, 'ok');
  assert.equal(healthJson.service, 'caresaathi-backend');

  const protectedPaths = [
    '/api/appointments/create',
    '/api/appointments/assign',
    '/api/appointments/reschedule',
    '/api/staff/toggle-leave',
  ];

  for (const endpoint of protectedPaths) {
    const unauthResp = await fetch(`${baseUrl}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(unauthResp.status, 401, `${endpoint} must reject unauthenticated POST with 401`);

    const forgedResp = await fetch(`${baseUrl}${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer forged.jwt.token',
      },
      body: JSON.stringify({}),
    });
    assert.equal(forgedResp.status, 401, `${endpoint} must reject forged JWT with 401`);
  }
});
