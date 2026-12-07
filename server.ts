import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface FirebaseAppletConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId: string;
}

const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
const firebaseConfig: FirebaseAppletConfig = JSON.parse(fs.readFileSync(configPath, 'utf-8'));

const PORT = Number(process.env.PORT || 3000);
const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents`;

// -------------------------------------------------------------
// GOOGLE PUBLIC KEY CACHE & FIREBASE ID TOKEN VERIFICATION
// -------------------------------------------------------------
let cachedCerts: Record<string, string> = {};
let certsExpiryMs = 0;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  if (Date.now() < certsExpiryMs && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error(`Failed to fetch Firebase public keys (${resp.status})`);
  }
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedCerts = (await resp.json()) as Record<string, string>;
  certsExpiryMs = Date.now() + maxAgeSec * 1000;
  return cachedCerts;
}

function decodeBase64Url(segment: string): Buffer {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64');
}

interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  idToken: string;
}

async function verifyFirebaseIdToken(authHeader?: string): Promise<VerifiedFirebaseUser> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new Error('UNAUTHORIZED: Missing Authorization Bearer token');
  }
  const idToken = authHeader.slice(7).trim();
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('UNAUTHORIZED: Malformed JWT');
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  let header: { alg?: string; kid?: string };
  let payload: {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  };
  try {
    header = JSON.parse(decodeBase64Url(headerB64).toString('utf-8'));
    payload = JSON.parse(decodeBase64Url(payloadB64).toString('utf-8'));
  } catch {
    throw new Error('UNAUTHORIZED: Malformed JWT token encoding');
  }

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('UNAUTHORIZED: Unsupported token algorithm');
  }

  const certs = await getGooglePublicCerts();
  const cert = certs[header.kid];
  if (!cert) {
    throw new Error('UNAUTHORIZED: Unknown signing key');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const sigBuf = decodeBase64Url(signatureB64);
  if (!verifier.verify(cert, sigBuf)) {
    throw new Error('UNAUTHORIZED: Invalid token signature');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.aud !== firebaseConfig.projectId) {
    throw new Error('UNAUTHORIZED: Token audience mismatch');
  }
  if (payload.iss !== `https://securetoken.google.com/${firebaseConfig.projectId}`) {
    throw new Error('UNAUTHORIZED: Token issuer mismatch');
  }
  if (!payload.sub || typeof payload.sub !== 'string') {
    throw new Error('UNAUTHORIZED: Missing token subject');
  }
  if (!payload.exp || payload.exp <= nowSec) {
    throw new Error('UNAUTHORIZED: Token expired');
  }
  if (payload.email_verified !== true) {
    throw new Error('FORBIDDEN: Email verification is required before performing operations');
  }

  return {
    uid: payload.sub,
    email: (payload.email || '').toLowerCase(),
    emailVerified: true,
    idToken,
  };
}

// -------------------------------------------------------------
// FIRESTORE REST API HELPERS (FORWARDING CALLER ID TOKEN)
// -------------------------------------------------------------
type FirestoreValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { timestampValue: string }
  | { nullValue: null }
  | { arrayValue: { values?: FirestoreValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreValue> } };

function toFirestoreValue(val: unknown): FirestoreValue {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'string') return { stringValue: val };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map((item) => toFirestoreValue(item)) } };
  }
  if (typeof val === 'object') {
    const fields: Record<string, FirestoreValue> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        fields[k] = toFirestoreValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function fromFirestoreValue(v: FirestoreValue | undefined): unknown {
  if (!v) return undefined;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return v.timestampValue;
  if ('nullValue' in v) return null;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map((item) => fromFirestoreValue(item));
  if ('mapValue' in v) {
    const out: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(v.mapValue.fields || {})) {
      out[k] = fromFirestoreValue(val);
    }
    return out;
  }
  return undefined;
}

function parseFirestoreDoc(doc: { name?: string; fields?: Record<string, FirestoreValue> }): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(doc.fields || {})) {
    out[k] = fromFirestoreValue(v);
  }
  return out;
}

async function getFirestoreDoc(
  collection: string,
  docId: string,
  idToken: string
): Promise<Record<string, unknown> | null> {
  const resp = await fetch(`${FIRESTORE_BASE}/${collection}/${docId}`, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (resp.status === 404) return null;
  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`Firestore GET ${collection}/${docId} failed (${resp.status}): ${text}`);
  }
  const json = (await resp.json()) as { name?: string; fields?: Record<string, FirestoreValue> };
  return parseFirestoreDoc(json);
}

async function queryAgencyCollection(
  collection: string,
  agencyId: string,
  idToken: string
): Promise<Record<string, unknown>[]> {
  const resp = await fetch(`${FIRESTORE_BASE}:runQuery`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: collection }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'agencyId' },
            op: 'EQUAL',
            value: { stringValue: agencyId },
          },
        },
      },
    }),
  });
  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`Firestore query ${collection} failed (${resp.status}): ${text}`);
  }
  const rows = (await resp.json()) as Array<{
    document?: { name?: string; fields?: Record<string, FirestoreValue> };
  }>;
  return rows.filter((r) => Boolean(r.document)).map((r) => parseFirestoreDoc(r.document!));
}

function buildFields(obj: Record<string, unknown>): Record<string, FirestoreValue> {
  const fields: Record<string, FirestoreValue> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      fields[k] = toFirestoreValue(v);
    }
  }
  return fields;
}

const DOC_PATH_PREFIX = `projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents`;

async function commitFirestoreWrites(writes: unknown[], idToken: string): Promise<void> {
  const resp = await fetch(`${FIRESTORE_BASE}:commit`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ writes }),
  });
  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`Firestore commit failed (${resp.status}): ${text}`);
  }
}

// -------------------------------------------------------------
// TIME & AVAILABILITY CONFLICT VALIDATORS (SERVER AUTHORITATIVE)
// -------------------------------------------------------------
function timeToMinutes(timeStr: string): number {
  const [hours, minutes] = timeStr.split(':').map(Number);
  return (hours || 0) * 60 + (minutes || 0);
}

function minutesToTime(totalMinutes: number): string {
  const wrapped = ((totalMinutes % 1440) + 1440) % 1440;
  const hrs = Math.floor(wrapped / 60);
  const mins = wrapped % 60;
  return `${hrs < 10 ? '0' : ''}${hrs}:${mins < 10 ? '0' : ''}${mins}`;
}

function calculateEndTime(startTime: string, durationMinutes: number): string {
  return minutesToTime(timeToMinutes(startTime) + durationMinutes);
}

function parseShiftHours(shiftStr: string): { startMinutes: number; endMinutes: number } | null {
  const match = shiftStr.match(/(\d{2}:\d{2})\s*-\s*(\d{2}:\d{2})/);
  if (!match) return null;
  const start = timeToMinutes(match[1]);
  let end = timeToMinutes(match[2]);
  if (end <= start) end += 1440;
  return { startMinutes: start, endMinutes: end };
}

function isValidDateStr(d: unknown): d is string {
  return typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
}

function isValidTimeStr(t: unknown): t is string {
  return typeof t === 'string' && /^\d{2}:\d{2}$/.test(t);
}

interface AvailabilityCheckInput {
  agencyId: string;
  patientId: string;
  caregiverId?: string;
  date: string;
  startTime: string;
  durationMinutes: number;
  excludeAppointmentId?: string;
  appointments: Record<string, unknown>[];
  staffList: Record<string, unknown>[];
  leaves: Record<string, unknown>[];
}

function checkServerAvailability(input: AvailabilityCheckInput): { ok: boolean; reason?: string } {
  const proposedStart = timeToMinutes(input.startTime);
  const proposedEnd = proposedStart + input.durationMinutes;

  // 1. Patient double-booking check
  const patientOverlap = input.appointments.find((apt) => {
    if (apt.id === input.excludeAppointmentId) return false;
    if (apt.patientId !== input.patientId) return false;
    if (apt.date !== input.date) return false;
    if (apt.status === 'Cancelled' || apt.status === 'No-show') return false;
    const aptStart = timeToMinutes(String(apt.startTime));
    const aptEnd = aptStart + Number(apt.durationMinutes || 60);
    return Math.max(proposedStart, aptStart) < Math.min(proposedEnd, aptEnd);
  });

  if (patientOverlap) {
    return {
      ok: false,
      reason: `Patient Schedule Conflict: ${String(patientOverlap.patientName)} already has a visit (${String(
        patientOverlap.startTime
      )} - ${String(patientOverlap.endTime)}) on ${input.date}.`,
    };
  }

  // 2. Caregiver checks if assigned
  if (input.caregiverId) {
    const staff = input.staffList.find((s) => s.id === input.caregiverId);
    if (!staff || staff.agencyId !== input.agencyId) {
      return { ok: false, reason: 'Selected caregiver does not belong to your agency.' };
    }
    if (staff.status === 'Inactive') {
      return { ok: false, reason: `${String(staff.name)} has an Inactive account and cannot be assigned.` };
    }

    const leaveDates = Array.isArray(staff.leaveDates) ? (staff.leaveDates as string[]) : [];
    const onApprovedLeaveDoc = input.leaves.some(
      (l) => l.staffId === input.caregiverId && l.date === input.date && l.status === 'Approved'
    );
    if (leaveDates.includes(input.date) || onApprovedLeaveDoc) {
      return { ok: false, reason: `${String(staff.name)} is marked On Leave on ${input.date}.` };
    }

    // Shift boundary check
    if (typeof staff.shift === 'string') {
      const shiftWindow = parseShiftHours(staff.shift);
      if (shiftWindow) {
        if (proposedStart < shiftWindow.startMinutes || proposedEnd > shiftWindow.endMinutes) {
          return {
            ok: false,
            reason: `Out of Shift: ${input.startTime} - ${minutesToTime(proposedEnd)} is outside ${String(
              staff.name
            )}'s shift (${minutesToTime(shiftWindow.startMinutes)} - ${minutesToTime(shiftWindow.endMinutes)}).`,
          };
        }
      }
    }

    // Overlapping caregiver bookings check
    const caregiverOverlap = input.appointments.find((apt) => {
      if (apt.id === input.excludeAppointmentId) return false;
      if (apt.caregiverId !== input.caregiverId) return false;
      if (apt.date !== input.date) return false;
      if (apt.status === 'Cancelled' || apt.status === 'No-show') return false;
      const aptStart = timeToMinutes(String(apt.startTime));
      const aptEnd = aptStart + Number(apt.durationMinutes || 60);
      return Math.max(proposedStart, aptStart) < Math.min(proposedEnd, aptEnd);
    });

    if (caregiverOverlap) {
      return {
        ok: false,
        reason: `Double-Booking Blocked: ${String(staff.name)} already has a visit with ${String(
          caregiverOverlap.patientName
        )} (${String(caregiverOverlap.startTime)} - ${String(caregiverOverlap.endTime)}) on ${input.date}.`,
      };
    }
  }

  return { ok: true };
}

function makeServerId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`;
}

// -------------------------------------------------------------
// EXPRESS SERVER & PROTECTED API ROUTES
// -------------------------------------------------------------
async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'caresaathi-backend' });
  });

  // Helper: Verify auth + active agency manager membership
  async function requireAgencyManager(req: Request) {
    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    const membership = await getFirestoreDoc('memberships', authUser.uid, authUser.idToken);
    if (!membership || membership.status !== 'Active') {
      throw new Error('FORBIDDEN: Active agency membership required');
    }
    if (membership.role !== 'OWNER' && membership.role !== 'ADMIN') {
      throw new Error('FORBIDDEN: Only Agency Owner or Admin may perform scheduling operations');
    }
    const agency = await getFirestoreDoc('agencies', String(membership.agencyId), authUser.idToken);
    if (!agency) {
      throw new Error('FORBIDDEN: Associated agency workspace was not found');
    }
    if (agency.status === 'Suspended') {
      throw new Error('FORBIDDEN: This agency workspace has been suspended by the platform administrator.');
    }
    return { authUser, membership };
  }

  function sendRouteError(res: Response, err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.startsWith('UNAUTHORIZED:')) {
      res.status(401).json({ error: msg });
      return;
    }
    if (msg.startsWith('FORBIDDEN:')) {
      res.status(403).json({ error: msg });
      return;
    }
    if (msg.startsWith('CONFLICT:')) {
      res.status(409).json({ error: msg });
      return;
    }
    if (msg.startsWith('BAD_REQUEST:')) {
      res.status(400).json({ error: msg });
      return;
    }
    res.status(500).json({ error: msg });
  }

  // 1. Server-side availability validation + atomic appointment creation
  app.post('/api/appointments/create', async (req: Request, res: Response) => {
    try {
      const { authUser, membership } = await requireAgencyManager(req);
      const agencyId = String(membership.agencyId);
      const body = req.body as Record<string, unknown>;

      const patientId = String(body.patientId || '').trim();
      const serviceId = String(body.serviceId || '').trim();
      const caregiverId = body.caregiverId ? String(body.caregiverId).trim() : '';
      const date = String(body.date || '').trim();
      const startTime = String(body.startTime || '').trim();
      const durationMinutes = Number(body.durationMinutes || 60);
      const isRecurring = Boolean(body.isRecurring);
      const notes = body.notes ? String(body.notes).slice(0, 1000) : '';
      const recurrenceConfig = body.recurrenceConfig as
        | { frequency?: 'daily' | 'weekly'; daysOfWeek?: number[]; startDate?: string; endDate?: string }
        | undefined;

      if (!patientId || !serviceId) {
        throw new Error('BAD_REQUEST: patientId and serviceId are required');
      }
      if (!isValidDateStr(date) || !isValidTimeStr(startTime)) {
        throw new Error('BAD_REQUEST: Valid date (YYYY-MM-DD) and startTime (HH:mm) are required');
      }
      if (!Number.isFinite(durationMinutes) || durationMinutes < 15 || durationMinutes > 1440) {
        throw new Error('BAD_REQUEST: durationMinutes must be between 15 and 1440');
      }

      // Fetch authoritative tenant entities from Firestore using verified caller token
      const [patient, service, appointments, staffList, leaves] = await Promise.all([
        getFirestoreDoc('patients', patientId, authUser.idToken),
        getFirestoreDoc('services', serviceId, authUser.idToken),
        queryAgencyCollection('appointments', agencyId, authUser.idToken),
        queryAgencyCollection('staff', agencyId, authUser.idToken),
        queryAgencyCollection('staff_leaves', agencyId, authUser.idToken),
      ]);

      if (!patient || patient.agencyId !== agencyId) {
        throw new Error('FORBIDDEN: Patient not found in your agency');
      }
      if (!service || service.agencyId !== agencyId) {
        throw new Error('FORBIDDEN: Service not found in your agency');
      }

      const selectedCaregiver = caregiverId ? staffList.find((s) => s.id === caregiverId) : undefined;
      if (caregiverId && !selectedCaregiver) {
        throw new Error('FORBIDDEN: Caregiver not found in your agency');
      }

      // Compute dates (single or recurring, capped at 30 visits)
      const targetDates: string[] = [];
      if (isRecurring && recurrenceConfig?.startDate && recurrenceConfig?.endDate) {
        const start = new Date(recurrenceConfig.startDate);
        const end = new Date(recurrenceConfig.endDate);
        if (isNaN(start.getTime()) || isNaN(end.getTime()) || end < start) {
          throw new Error('BAD_REQUEST: Invalid recurrence date range');
        }
        const curr = new Date(start.getTime());
        while (curr <= end && targetDates.length < 30) {
          const day = curr.getUTCDay();
          const match =
            recurrenceConfig.frequency === 'daily' ||
            (Array.isArray(recurrenceConfig.daysOfWeek) && recurrenceConfig.daysOfWeek.includes(day));
          if (match) {
            targetDates.push(curr.toISOString().split('T')[0]);
          }
          curr.setUTCDate(curr.getUTCDate() + 1);
        }
      }
      if (targetDates.length === 0) {
        targetDates.push(date);
      }

      const endTime = calculateEndTime(startTime, durationMinutes);
      const parentRecurringId = targetDates.length > 1 ? makeServerId('rec') : undefined;

      // Validate EVERY date server-side before writing ANY document
      for (const d of targetDates) {
        const check = checkServerAvailability({
          agencyId,
          patientId,
          caregiverId: caregiverId || undefined,
          date: d,
          startTime,
          durationMinutes,
          appointments,
          staffList,
          leaves,
        });
        if (!check.ok) {
          throw new Error(`CONFLICT: ${check.reason}`);
        }
      }

      const writes: unknown[] = [];
      const createdIds: string[] = [];
      const actorName = String(membership.name || authUser.email);
      const actorRole = String(membership.role);

      for (const d of targetDates) {
        const aptId = makeServerId('apt');
        createdIds.push(aptId);
        const aptPayload: Record<string, unknown> = {
          id: aptId,
          agencyId,
          patientId,
          patientName: String(patient.name),
          patientPhone: String(patient.phone || ''),
          patientAddress: String(patient.address || ''),
          serviceId,
          serviceName: String(service.name),
          date: d,
          startTime,
          durationMinutes,
          endTime,
          status: selectedCaregiver ? 'Confirmed' : 'Scheduled',
          isRecurring: Boolean(isRecurring),
          createdByUid: authUser.uid,
        };
        if (selectedCaregiver) {
          aptPayload.caregiverId = String(selectedCaregiver.id);
          aptPayload.caregiverName = String(selectedCaregiver.name);
          aptPayload.caregiverPhone = String(selectedCaregiver.phone || '');
        }
        if (parentRecurringId) aptPayload.parentRecurringId = parentRecurringId;
        if (recurrenceConfig && isRecurring) aptPayload.recurrenceConfig = recurrenceConfig;
        if (notes) aptPayload.notes = notes;

        writes.push({
          update: {
            name: `${DOC_PATH_PREFIX}/appointments/${aptId}`,
            fields: buildFields(aptPayload),
          },
          currentDocument: { exists: false },
          updateTransforms: [
            { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
          ],
        });

        const evtId = makeServerId('evt');
        const evtPayload: Record<string, unknown> = {
          id: evtId,
          agencyId,
          appointmentId: aptId,
          type: 'CREATED',
          action: 'Appointment created & validated by server',
          actorUid: authUser.uid,
          actorName,
          actorRole,
          details: `Scheduled for ${d} (${startTime} - ${endTime})`,
        };
        if (selectedCaregiver) evtPayload.caregiverId = String(selectedCaregiver.id);

        writes.push({
          update: {
            name: `${DOC_PATH_PREFIX}/appointment_events/${evtId}`,
            fields: buildFields(evtPayload),
          },
          currentDocument: { exists: false },
          updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
        });
      }

      const auditId = makeServerId('audit');
      writes.push({
        update: {
          name: `${DOC_PATH_PREFIX}/audit_logs/${auditId}`,
          fields: buildFields({
            id: auditId,
            agencyId,
            actorUid: authUser.uid,
            actorName,
            actorRole,
            type: 'CREATED',
            action:
              createdIds.length > 1
                ? `Recurring visits created (${createdIds.length} visits) for ${String(patient.name)}`
                : `Appointment created for ${String(patient.name)}`,
            details: `Service: ${String(service.name)} · Staff: ${
              selectedCaregiver ? String(selectedCaregiver.name) : 'Unassigned'
            }`,
          }),
        },
        currentDocument: { exists: false },
        updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
      });

      await commitFirestoreWrites(writes, authUser.idToken);
      res.status(201).json({ success: true, appointmentIds: createdIds });
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  // 2. Server-side caregiver assignment / reassignment with conflict guard
  app.post('/api/appointments/assign', async (req: Request, res: Response) => {
    try {
      const { authUser, membership } = await requireAgencyManager(req);
      const agencyId = String(membership.agencyId);
      const body = req.body as { appointmentId?: string; caregiverId?: string | null };

      const appointmentId = String(body.appointmentId || '').trim();
      const caregiverId = body.caregiverId ? String(body.caregiverId).trim() : '';

      if (!appointmentId) {
        throw new Error('BAD_REQUEST: appointmentId is required');
      }

      const [appointment, appointments, staffList, leaves] = await Promise.all([
        getFirestoreDoc('appointments', appointmentId, authUser.idToken),
        queryAgencyCollection('appointments', agencyId, authUser.idToken),
        queryAgencyCollection('staff', agencyId, authUser.idToken),
        queryAgencyCollection('staff_leaves', agencyId, authUser.idToken),
      ]);

      if (!appointment || appointment.agencyId !== agencyId) {
        throw new Error('FORBIDDEN: Appointment not found in your agency');
      }

      let selectedCaregiver: Record<string, unknown> | undefined;
      if (caregiverId) {
        const check = checkServerAvailability({
          agencyId,
          patientId: String(appointment.patientId),
          caregiverId,
          date: String(appointment.date),
          startTime: String(appointment.startTime),
          durationMinutes: Number(appointment.durationMinutes || 60),
          excludeAppointmentId: appointmentId,
          appointments,
          staffList,
          leaves,
        });
        if (!check.ok) {
          throw new Error(`CONFLICT: ${check.reason}`);
        }
        selectedCaregiver = staffList.find((s) => s.id === caregiverId);
      }

      const nextStatus =
        selectedCaregiver && appointment.status === 'Scheduled' ? 'Confirmed' : String(appointment.status);

      const updateMaskPaths = [
        'caregiverId',
        'caregiverName',
        'caregiverPhone',
        'status',
        'updatedAt',
      ];
      const actorName = String(membership.name || authUser.email);
      const actorRole = String(membership.role);
      const evtId = makeServerId('evt');
      const auditId = makeServerId('audit');

      const writes: unknown[] = [
        {
          update: {
            name: `${DOC_PATH_PREFIX}/appointments/${appointmentId}`,
            fields: {
              caregiverId: toFirestoreValue(selectedCaregiver ? String(selectedCaregiver.id) : ''),
              caregiverName: toFirestoreValue(selectedCaregiver ? String(selectedCaregiver.name) : ''),
              caregiverPhone: toFirestoreValue(selectedCaregiver ? String(selectedCaregiver.phone || '') : ''),
              status: toFirestoreValue(nextStatus),
            },
          },
          updateMask: { fieldPaths: updateMaskPaths },
          currentDocument: { exists: true },
          updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
        },
        {
          update: {
            name: `${DOC_PATH_PREFIX}/appointment_events/${evtId}`,
            fields: buildFields({
              id: evtId,
              agencyId,
              appointmentId,
              caregiverId: selectedCaregiver ? String(selectedCaregiver.id) : '',
              type: 'ASSIGNMENT',
              action: selectedCaregiver
                ? `Caregiver assigned: ${String(selectedCaregiver.name)}`
                : 'Caregiver unassigned from visit',
              actorUid: authUser.uid,
              actorName,
              actorRole,
              previousValue: String(appointment.caregiverName || 'Unassigned'),
              newValue: selectedCaregiver ? String(selectedCaregiver.name) : 'Unassigned',
            }),
          },
          currentDocument: { exists: false },
          updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
        },
        {
          update: {
            name: `${DOC_PATH_PREFIX}/audit_logs/${auditId}`,
            fields: buildFields({
              id: auditId,
              agencyId,
              actorUid: authUser.uid,
              actorName,
              actorRole,
              type: 'ASSIGNMENT',
              action: selectedCaregiver
                ? `Assigned ${String(selectedCaregiver.name)} to ${String(appointment.patientName)}`
                : `Unassigned caregiver from ${String(appointment.patientName)}`,
              details: `Appointment ${appointmentId} · Date: ${String(appointment.date)} (${String(
                appointment.startTime
              )})`,
            }),
          },
          currentDocument: { exists: false },
          updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
        },
      ];

      await commitFirestoreWrites(writes, authUser.idToken);
      res.json({ success: true });
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  // 3. Server-side reschedule with conflict check
  app.post('/api/appointments/reschedule', async (req: Request, res: Response) => {
    try {
      const { authUser, membership } = await requireAgencyManager(req);
      const agencyId = String(membership.agencyId);
      const body = req.body as {
        appointmentId?: string;
        date?: string;
        startTime?: string;
        durationMinutes?: number;
      };

      const appointmentId = String(body.appointmentId || '').trim();
      const date = String(body.date || '').trim();
      const startTime = String(body.startTime || '').trim();
      const durationMinutes = Number(body.durationMinutes || 60);

      if (!appointmentId || !isValidDateStr(date) || !isValidTimeStr(startTime)) {
        throw new Error('BAD_REQUEST: Valid appointmentId, date, and startTime are required');
      }

      const [appointment, appointments, staffList, leaves] = await Promise.all([
        getFirestoreDoc('appointments', appointmentId, authUser.idToken),
        queryAgencyCollection('appointments', agencyId, authUser.idToken),
        queryAgencyCollection('staff', agencyId, authUser.idToken),
        queryAgencyCollection('staff_leaves', agencyId, authUser.idToken),
      ]);

      if (!appointment || appointment.agencyId !== agencyId) {
        throw new Error('FORBIDDEN: Appointment not found in your agency');
      }

      const check = checkServerAvailability({
        agencyId,
        patientId: String(appointment.patientId),
        caregiverId: appointment.caregiverId ? String(appointment.caregiverId) : undefined,
        date,
        startTime,
        durationMinutes,
        excludeAppointmentId: appointmentId,
        appointments,
        staffList,
        leaves,
      });

      if (!check.ok) {
        throw new Error(`CONFLICT: ${check.reason}`);
      }

      const endTime = calculateEndTime(startTime, durationMinutes);
      const actorName = String(membership.name || authUser.email);
      const actorRole = String(membership.role);
      const evtId = makeServerId('evt');
      const auditId = makeServerId('audit');

      await commitFirestoreWrites(
        [
          {
            update: {
              name: `${DOC_PATH_PREFIX}/appointments/${appointmentId}`,
              fields: {
                date: toFirestoreValue(date),
                startTime: toFirestoreValue(startTime),
                durationMinutes: toFirestoreValue(durationMinutes),
                endTime: toFirestoreValue(endTime),
              },
            },
            updateMask: { fieldPaths: ['date', 'startTime', 'durationMinutes', 'endTime', 'updatedAt'] },
            currentDocument: { exists: true },
            updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
          },
          {
            update: {
              name: `${DOC_PATH_PREFIX}/appointment_events/${evtId}`,
              fields: buildFields({
                id: evtId,
                agencyId,
                appointmentId,
                caregiverId: appointment.caregiverId ? String(appointment.caregiverId) : '',
                type: 'STATUS_CHANGE',
                action: `Appointment rescheduled to ${date} (${startTime} - ${endTime})`,
                actorUid: authUser.uid,
                actorName,
                actorRole,
                previousValue: `${String(appointment.date)} ${String(appointment.startTime)}`,
                newValue: `${date} ${startTime}`,
              }),
            },
            currentDocument: { exists: false },
            updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
          },
          {
            update: {
              name: `${DOC_PATH_PREFIX}/audit_logs/${auditId}`,
              fields: buildFields({
                id: auditId,
                agencyId,
                actorUid: authUser.uid,
                actorName,
                actorRole,
                type: 'STATUS_CHANGE',
                action: `Rescheduled visit for ${String(appointment.patientName)}`,
                details: `New slot: ${date} ${startTime} - ${endTime}`,
              }),
            },
            currentDocument: { exists: false },
            updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
          },
        ],
        authUser.idToken
      );

      res.json({ success: true });
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  // 4. Server-side staff leave toggle updating staff_leaves, staff, and audit_logs
  app.post('/api/staff/toggle-leave', async (req: Request, res: Response) => {
    try {
      const { authUser, membership } = await requireAgencyManager(req);
      const agencyId = String(membership.agencyId);
      const body = req.body as { staffId?: string; date?: string; reason?: string };

      const staffId = String(body.staffId || '').trim();
      const date = String(body.date || '').trim();
      if (!staffId || !isValidDateStr(date)) {
        throw new Error('BAD_REQUEST: staffId and valid date (YYYY-MM-DD) are required');
      }

      const staffDoc = await getFirestoreDoc('staff', staffId, authUser.idToken);
      if (!staffDoc || staffDoc.agencyId !== agencyId) {
        throw new Error('FORBIDDEN: Staff member not found in your agency');
      }

      const existingLeaves = Array.isArray(staffDoc.leaveDates) ? (staffDoc.leaveDates as string[]) : [];
      const leaveSet = new Set(existingLeaves);
      const removing = leaveSet.has(date);
      if (removing) {
        leaveSet.delete(date);
      } else {
        leaveSet.add(date);
      }
      const nextLeaveDates = Array.from(leaveSet).sort();
      const nextStatus =
        staffDoc.status === 'Inactive' ? 'Inactive' : nextLeaveDates.length > 0 ? 'On Leave' : 'Active';

      const leaveDocId = `leave_${staffId}_${date}`.replace(/[^a-zA-Z0-9_\-]/g, '_');
      const existingLeaveDoc = await getFirestoreDoc('staff_leaves', leaveDocId, authUser.idToken);
      const actorName = String(membership.name || authUser.email);
      const actorRole = String(membership.role);
      const auditId = makeServerId('audit');

      const writes: unknown[] = [
        {
          update: {
            name: `${DOC_PATH_PREFIX}/staff/${staffId}`,
            fields: {
              leaveDates: toFirestoreValue(nextLeaveDates),
              status: toFirestoreValue(nextStatus),
            },
          },
          updateMask: { fieldPaths: ['leaveDates', 'status', 'updatedAt'] },
          currentDocument: { exists: true },
          updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
        },
        {
          update: {
            name: `${DOC_PATH_PREFIX}/staff_leaves/${leaveDocId}`,
            fields: existingLeaveDoc
              ? {
                  reason: toFirestoreValue(
                    body.reason ? String(body.reason).slice(0, 300) : 'Roster leave update'
                  ),
                  status: toFirestoreValue(removing ? 'Cancelled' : 'Approved'),
                }
              : buildFields({
                  id: leaveDocId,
                  agencyId,
                  staffId,
                  staffName: String(staffDoc.name),
                  date,
                  reason: body.reason ? String(body.reason).slice(0, 300) : 'Roster leave update',
                  status: removing ? 'Cancelled' : 'Approved',
                  createdByUid: authUser.uid,
                }),
          },
          updateMask: existingLeaveDoc
            ? { fieldPaths: ['status', 'reason', 'updatedAt'] }
            : undefined,
          currentDocument: { exists: Boolean(existingLeaveDoc) },
          updateTransforms: existingLeaveDoc
            ? [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }]
            : [
                { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
                { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
              ],
        },
        {
          update: {
            name: `${DOC_PATH_PREFIX}/audit_logs/${auditId}`,
            fields: buildFields({
              id: auditId,
              agencyId,
              actorUid: authUser.uid,
              actorName,
              actorRole,
              type: 'STATUS_CHANGE',
              action: removing
                ? `Leave cancelled for ${String(staffDoc.name)} on ${date}`
                : `Leave approved for ${String(staffDoc.name)} on ${date}`,
              details: `Roster status: ${nextStatus}`,
            }),
          },
          currentDocument: { exists: false },
          updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
        },
      ];

      await commitFirestoreWrites(writes, authUser.idToken);
      res.json({ success: true, leaveDates: nextLeaveDates, status: nextStatus });
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  // Vite dev middleware OR production static hosting
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CareSaathi server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CareSaathi server:', err);
  process.exit(1);
});
