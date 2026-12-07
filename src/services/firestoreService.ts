import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  DocumentReference,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  Timestamp,
  where,
  writeBatch,
  setDoc,
  updateDoc,
  Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  ActivityLogEntry,
  AgencyMembership,
  AgencySettings,
  Appointment,
  AppointmentStatus,
  DeletePatientOptions,
  DeletePatientSummary,
  EmployeeInvitation,
  Patient,
  ServiceItem,
  StaffMember,
  StaffType,
  UserRole,
} from '../types';
import { getTodayDateStr, slugifyId } from './validation';

const PENDING_ONBOARDING_KEY = 'caresaathi_pending_owner_setup';

export interface PendingOwnerSetup {
  agencyName: string;
  city: string;
  phone: string;
  ownerName: string;
}

export function savePendingOwnerSetup(data: PendingOwnerSetup) {
  if (typeof window !== 'undefined') {
    sessionStorage.setItem(PENDING_ONBOARDING_KEY, JSON.stringify(data));
  }
}

export function getPendingOwnerSetup(): PendingOwnerSetup | null {
  if (typeof window === 'undefined') return null;
  const raw = sessionStorage.getItem(PENDING_ONBOARDING_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as PendingOwnerSetup;
  } catch {
    return null;
  }
}

export function clearPendingOwnerSetup() {
  if (typeof window !== 'undefined') {
    sessionStorage.removeItem(PENDING_ONBOARDING_KEY);
  }
}

function toIsoString(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'object' && val !== null && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

export function formatFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  const msg = err instanceof Error ? err.message : String(err);

  if (code === 'auth/email-already-in-use') return 'An account with this email already exists. Please sign in instead.';
  if (code === 'auth/invalid-email') return 'Please enter a valid email address.';
  if (code === 'auth/weak-password') return 'Password is too weak. Use at least 8 characters with letters and numbers.';
  if (code === 'auth/user-not-found' || code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
    return 'Invalid email or password. Please verify your credentials.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many attempts. Please wait a few minutes before trying again.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication -> Sign-in method -> Email/Password). Please enable it first.';
  }
  return msg;
}

const DEFAULT_AGENCY_SERVICES: Array<Omit<ServiceItem, 'id' | 'agencyId'>> = [
  {
    name: 'Home Nursing & Wound Care',
    category: 'Clinical Nursing',
    durationMinutes: 60,
    baseRateINR: 850,
    billingType: 'per_visit',
    description: 'Post-surgical dressing support, routine vitals monitoring, and nursing care visits.',
    requiredStaffType: 'Nurse',
    isActive: true,
  },
  {
    name: 'Elderly Care Attendant (12 Hours)',
    category: 'Elderly Care',
    durationMinutes: 720,
    baseRateINR: 1400,
    billingType: 'daily',
    description: 'Daytime or nighttime bedside assistance, mobility support, feeding, and hygiene care.',
    requiredStaffType: 'Caregiver',
    isActive: true,
  },
  {
    name: 'Neuro & Ortho Physiotherapy',
    category: 'Rehabilitation',
    durationMinutes: 60,
    baseRateINR: 950,
    billingType: 'per_visit',
    description: 'Home mobility exercises, post-joint replacement rehab, and balance training.',
    requiredStaffType: 'Physiotherapist',
    isActive: true,
  },
  {
    name: 'General Patient Bedside Care',
    category: 'Patient Attendant',
    durationMinutes: 480,
    baseRateINR: 1100,
    billingType: 'daily',
    description: 'Assisted transfers, personal hygiene, meal support, and scheduled reminders.',
    requiredStaffType: 'Patient attendant',
    isActive: true,
  },
];

// -------------------------------------------------------------
// 1. AUTHENTICATION & REGISTRATION
// -------------------------------------------------------------
export async function registerAgencyOwner(params: {
  ownerName: string;
  email: string;
  password: string;
  agencyName: string;
  city: string;
  phone: string;
}): Promise<User> {
  const cred = await createUserWithEmailAndPassword(auth, params.email.trim().toLowerCase(), params.password);
  await updateProfile(cred.user, { displayName: params.ownerName.trim() });
  savePendingOwnerSetup({
    agencyName: params.agencyName.trim(),
    city: params.city.trim(),
    phone: params.phone.trim(),
    ownerName: params.ownerName.trim(),
  });
  await sendEmailVerification(cred.user);
  return cred.user;
}

export async function loginWithEmail(email: string, password: string): Promise<User> {
  const cred = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
  return cred.user;
}

export async function resendVerificationEmail(): Promise<void> {
  if (!auth.currentUser) throw new Error('No authenticated user found.');
  await sendEmailVerification(auth.currentUser);
}

export async function refreshVerifiedUser(): Promise<User | null> {
  if (!auth.currentUser) return null;
  await auth.currentUser.reload();
  await auth.currentUser.getIdToken(true);
  return auth.currentUser;
}

export async function sendPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim().toLowerCase());
}

export async function logoutFirebase(membership?: AgencyMembership | null): Promise<void> {
  if (auth.currentUser && auth.currentUser.emailVerified && membership?.status === 'Active') {
    try {
      const logId = slugifyId('audit', 'logout');
      await setDoc(doc(db, 'audit_logs', logId), {
        id: logId,
        agencyId: membership.agencyId,
        actorUid: auth.currentUser.uid,
        actorName: membership.name || auth.currentUser.email || 'User',
        actorRole: membership.role,
        type: 'SECURITY',
        action: `User signed out: ${membership.name} (${membership.role})`,
        details: 'Firebase Auth session terminated.',
        createdAt: serverTimestamp(),
      });
    } catch {
      // Non-blocking audit log on sign-out
    }
  }
  clearPendingOwnerSetup();
  await signOut(auth);
}

export async function fetchMembership(uid: string): Promise<AgencyMembership | null> {
  const path = `memberships/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'memberships', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      userId: String(d.userId),
      agencyId: String(d.agencyId),
      agencyName: String(d.agencyName),
      email: String(d.email),
      name: String(d.name),
      role: d.role as UserRole,
      staffId: d.staffId ? String(d.staffId) : undefined,
      invitationId: d.invitationId ? String(d.invitationId) : undefined,
      status: d.status as 'Active' | 'Inactive',
      createdAt: toIsoString(d.createdAt),
      updatedAt: toIsoString(d.updatedAt),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function completeOwnerOnboarding(setup: {
  agencyName: string;
  city: string;
  phone: string;
  ownerName: string;
}): Promise<AgencyMembership> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in first.');
  await user.reload();
  await user.getIdToken(true);
  if (!user.emailVerified) {
    throw new Error('Please verify your email address before creating your agency.');
  }

  const existing = await fetchMembership(user.uid);
  if (existing) {
    clearPendingOwnerSetup();
    return existing;
  }

  const agencyId = slugifyId('ag', setup.agencyName);
  const email = (user.email || '').toLowerCase();
  const displayName = setup.ownerName.trim() || user.displayName || email;

  // Atomic batch creating Agency + User + Owner Membership simultaneously
  const batch = writeBatch(db);
  batch.set(doc(db, 'agencies', agencyId), {
    agencyId,
    agencyName: setup.agencyName.trim(),
    tagline: 'Care, organised. People, connected.',
    registrationNumber: '',
    gstin: '',
    contactEmail: email,
    contactPhone: setup.phone.trim(),
    emergencyHotline: setup.phone.trim(),
    headquarters: setup.city.trim(),
    city: setup.city.trim(),
    currency: 'INR (₹)',
    autoConfirmOnline: false,
    smsNotifications: false,
    whatsappAlerts: false,
    ownerUid: user.uid,
    status: 'Active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'users', user.uid), {
    uid: user.uid,
    email,
    name: displayName,
    agencyId,
    agencyName: setup.agencyName.trim(),
    role: 'OWNER',
    status: 'Active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'memberships', user.uid), {
    userId: user.uid,
    agencyId,
    agencyName: setup.agencyName.trim(),
    email,
    name: displayName,
    role: 'OWNER',
    status: 'Active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `agencies/${agencyId}`);
  }

  clearPendingOwnerSetup();

  // Seed default agency services & initial audit log once active membership exists
  const postBatch = writeBatch(db);
  DEFAULT_AGENCY_SERVICES.forEach((srv, idx) => {
    const srvId = slugifyId('srv', `${idx + 1}`);
    postBatch.set(doc(db, 'services', srvId), {
      ...srv,
      id: srvId,
      agencyId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  const auditId = slugifyId('audit', 'agency-created');
  postBatch.set(doc(db, 'audit_logs', auditId), {
    id: auditId,
    agencyId,
    actorUid: user.uid,
    actorName: displayName,
    actorRole: 'OWNER',
    type: 'SECURITY',
    action: `Agency registered and Owner account verified: ${setup.agencyName.trim()}`,
    details: `City: ${setup.city.trim()} · Owner: ${email}`,
    createdAt: serverTimestamp(),
  });

  await postBatch.commit().catch((err) => {
    console.warn('Default services seed warning:', err);
  });

  return (await fetchMembership(user.uid))!;
}

// -------------------------------------------------------------
// 2. EMPLOYEE INVITATIONS & USER ACTIVATION / DEACTIVATION
// -------------------------------------------------------------
export async function createEmployeeInvitation(
  params: {
    email: string;
    name: string;
    role: 'ADMIN' | 'STAFF';
    staffType?: StaffType;
    phone?: string;
    shift?: string;
    skills?: string[];
    city?: string;
  },
  membership: AgencyMembership
): Promise<{ invitationId: string; inviteUrl: string }> {
  const user = auth.currentUser;
  if (!user) throw new Error('Authentication required.');
  if (membership.role !== 'OWNER' && membership.role !== 'ADMIN') {
    throw new Error('Permission Denied: Only Owner or Admin can invite employees.');
  }

  const normalizedEmail = params.email.trim().toLowerCase();
  const invitationId = slugifyId('inv', params.role.toLowerCase());
  const expiresAt = Timestamp.fromMillis(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const batch = writeBatch(db);

  let staffId: string | undefined;
  if (params.role === 'STAFF') {
    staffId = slugifyId('stf', params.name);
    batch.set(doc(db, 'staff', staffId), {
      id: staffId,
      agencyId: membership.agencyId,
      name: params.name.trim(),
      email: normalizedEmail,
      phone: params.phone?.trim() || '+91 90000 00000',
      type: params.staffType || 'Caregiver',
      skills: (params.skills && params.skills.length > 0 ? params.skills : ['Home Care']).slice(0, 20),
      status: 'Active',
      experienceYears: 1,
      rating: 5.0,
      shift: params.shift || 'Flexible (09:00 - 18:00)',
      joinedDate: getTodayDateStr(),
      leaveDates: [],
      assignedAppointmentsCount: 0,
      city: params.city || 'Bengaluru',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const inviteDoc: Record<string, unknown> = {
    id: invitationId,
    agencyId: membership.agencyId,
    agencyName: membership.agencyName,
    email: normalizedEmail,
    name: params.name.trim(),
    role: params.role,
    status: 'Pending',
    invitedByUid: user.uid,
    invitedByName: membership.name,
    expiresAt,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (staffId) inviteDoc.staffId = staffId;
  if (params.staffType) inviteDoc.staffType = params.staffType;
  if (params.phone?.trim()) inviteDoc.phone = params.phone.trim();
  if (params.shift?.trim()) inviteDoc.shift = params.shift.trim();

  batch.set(doc(db, 'invitations', invitationId), inviteDoc);

  const auditId = slugifyId('audit', 'invite');
  batch.set(doc(db, 'audit_logs', auditId), {
    id: auditId,
    agencyId: membership.agencyId,
    actorUid: user.uid,
    actorName: membership.name,
    actorRole: membership.role,
    type: 'SECURITY',
    action: `Invitation sent to ${params.name.trim()} (${normalizedEmail}) as ${
      params.role === 'STAFF' ? 'CAREGIVER' : params.role
    }`,
    details: `Invitation ID: ${invitationId}`,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `invitations/${invitationId}`);
  }

  const inviteUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/?invite=${invitationId}` : `/?invite=${invitationId}`;
  return { invitationId, inviteUrl };
}

export async function revokeEmployeeInvitation(
  invitation: EmployeeInvitation,
  membership: AgencyMembership
): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Authentication required.');
  const batch = writeBatch(db);
  batch.update(doc(db, 'invitations', invitation.id), {
    status: 'Revoked',
    updatedAt: serverTimestamp(),
  });
  const auditId = slugifyId('audit', 'revoke-invite');
  batch.set(doc(db, 'audit_logs', auditId), {
    id: auditId,
    agencyId: membership.agencyId,
    actorUid: user.uid,
    actorName: membership.name,
    actorRole: membership.role,
    type: 'SECURITY',
    action: `Invitation revoked for ${invitation.email}`,
    details: `Invitation ID: ${invitation.id}`,
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `invitations/${invitation.id}`);
  }
}

export async function registerInvitedEmployeeAccount(params: {
  email: string;
  password: string;
  name: string;
}): Promise<User> {
  const cred = await createUserWithEmailAndPassword(auth, params.email.trim().toLowerCase(), params.password);
  await updateProfile(cred.user, { displayName: params.name.trim() });
  await sendEmailVerification(cred.user);
  return cred.user;
}

export async function acceptInvitation(invitationId: string): Promise<AgencyMembership> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in or register with your invited email first.');
  await user.reload();
  await user.getIdToken(true);
  if (!user.emailVerified) {
    throw new Error('Please verify your email address first before activating your invitation.');
  }

  const inviteRef = doc(db, 'invitations', invitationId);
  let snap;
  try {
    snap = await getDoc(inviteRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `invitations/${invitationId}`);
  }

  if (!snap.exists()) {
    throw new Error('Invitation not found or you do not have permission (ensure you signed in with the exact invited email).');
  }

  const inv = snap.data();
  if (inv.status !== 'Pending') {
    throw new Error(`This invitation is no longer valid (status: ${inv.status}).`);
  }
  const expiresAtIso = toIsoString(inv.expiresAt);
  if (new Date(expiresAtIso).getTime() < Date.now()) {
    throw new Error('This invitation link has expired. Ask your Agency Owner or Admin for a new invitation.');
  }
  if ((inv.email || '').toLowerCase() !== (user.email || '').toLowerCase()) {
    throw new Error(`This invitation was issued for ${inv.email}, not ${user.email}.`);
  }

  const existingMembership = await fetchMembership(user.uid);
  if (existingMembership) {
    throw new Error(`Your account is already linked to ${existingMembership.agencyName}.`);
  }

  const displayName = user.displayName || String(inv.name);
  const email = (user.email || String(inv.email)).toLowerCase();
  const batch = writeBatch(db);

  batch.update(inviteRef, {
    status: 'Accepted',
    acceptedByUid: user.uid,
    updatedAt: serverTimestamp(),
  });

  const userPayload: Record<string, unknown> = {
    uid: user.uid,
    email,
    name: displayName,
    agencyId: inv.agencyId,
    agencyName: inv.agencyName,
    role: inv.role,
    status: 'Active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (inv.staffId) userPayload.staffId = String(inv.staffId);
  batch.set(doc(db, 'users', user.uid), userPayload);

  const memberPayload: Record<string, unknown> = {
    userId: user.uid,
    agencyId: inv.agencyId,
    agencyName: inv.agencyName,
    email,
    name: displayName,
    role: inv.role,
    invitationId,
    status: 'Active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (inv.staffId) memberPayload.staffId = String(inv.staffId);
  batch.set(doc(db, 'memberships', user.uid), memberPayload);

  if (inv.staffId) {
    batch.update(doc(db, 'staff', String(inv.staffId)), {
      userId: user.uid,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `memberships/${user.uid}`);
  }

  // Record acceptance audit log
  const auditId = slugifyId('audit', 'invite-accepted');
  await setDoc(doc(db, 'audit_logs', auditId), {
    id: auditId,
    agencyId: inv.agencyId,
    actorUid: user.uid,
    actorName: displayName,
    actorRole: inv.role,
    type: 'SECURITY',
    action: `Invitation accepted: ${displayName} activated as ${inv.role === 'STAFF' ? 'CAREGIVER' : inv.role}`,
    details: `Email: ${email} · Invitation ID: ${invitationId}`,
    createdAt: serverTimestamp(),
  }).catch(() => {});

  return (await fetchMembership(user.uid))!;
}

export async function updateMemberStatus(
  target: AgencyMembership,
  nextStatus: 'Active' | 'Inactive',
  actor: AgencyMembership
): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Authentication required.');
  if (actor.role !== 'OWNER') {
    throw new Error('Permission Denied: Only Agency Owner can activate or deactivate employee accounts.');
  }
  if (target.role === 'OWNER' || target.userId === actor.userId) {
    throw new Error('Cannot deactivate the Agency Owner account.');
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'memberships', target.userId), {
    status: nextStatus,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'users', target.userId), {
    status: nextStatus,
    updatedAt: serverTimestamp(),
  });
  if (target.staffId) {
    batch.update(doc(db, 'staff', target.staffId), {
      status: nextStatus === 'Inactive' ? 'Inactive' : 'Active',
      updatedAt: serverTimestamp(),
    });
  }
  const auditId = slugifyId('audit', 'member-status');
  batch.set(doc(db, 'audit_logs', auditId), {
    id: auditId,
    agencyId: actor.agencyId,
    actorUid: user.uid,
    actorName: actor.name,
    actorRole: actor.role,
    type: 'SECURITY',
    action: `${nextStatus === 'Inactive' ? 'Deactivated' : 'Reactivated'} employee account: ${target.name}`,
    details: `Role: ${target.role} · Email: ${target.email}`,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `memberships/${target.userId}`);
  }
}

// -------------------------------------------------------------
// 3. REAL-TIME MULTI-TENANT FIRESTORE SUBSCRIPTIONS
// -------------------------------------------------------------
export interface WorkspaceSubscriptionCallbacks {
  onSettings: (settings: AgencySettings) => void;
  onPatients: (patients: Patient[]) => void;
  onStaff: (staff: StaffMember[]) => void;
  onServices: (services: ServiceItem[]) => void;
  onAppointments: (appointments: Appointment[]) => void;
  onAppointmentEvents: (eventsByAppointment: Record<string, ActivityLogEntry[]>) => void;
  onMemberships: (members: AgencyMembership[]) => void;
  onInvitations: (invites: EmployeeInvitation[]) => void;
  onAuditLogs: (logs: ActivityLogEntry[]) => void;
  onError: (message: string) => void;
}

export function subscribeAgencyWorkspace(
  membership: AgencyMembership,
  callbacks: WorkspaceSubscriptionCallbacks
): Unsubscribe {
  const unsubs: Unsubscribe[] = [];
  const isManager = membership.role === 'OWNER' || membership.role === 'ADMIN';
  const agencyId = membership.agencyId;

  // 1. Agency Profile & Settings
  unsubs.push(
    onSnapshot(
      doc(db, 'agencies', agencyId),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          callbacks.onSettings({
            id: snap.id,
            agencyId: String(d.agencyId),
            ownerUid: String(d.ownerUid),
            status: d.status as 'Active' | 'Suspended',
            agencyName: String(d.agencyName || ''),
            tagline: String(d.tagline || ''),
            registrationNumber: String(d.registrationNumber || ''),
            gstin: String(d.gstin || ''),
            contactEmail: String(d.contactEmail || ''),
            contactPhone: String(d.contactPhone || ''),
            emergencyHotline: String(d.emergencyHotline || ''),
            headquarters: String(d.headquarters || ''),
            city: String(d.city || ''),
            currency: String(d.currency || 'INR (₹)'),
            autoConfirmOnline: Boolean(d.autoConfirmOnline),
            smsNotifications: Boolean(d.smsNotifications),
            whatsappAlerts: Boolean(d.whatsappAlerts),
          });
        }
      },
      (err) => {
        callbacks.onError(err.message);
      }
    )
  );

  // 2. Services
  unsubs.push(
    onSnapshot(
      query(collection(db, 'services'), where('agencyId', '==', agencyId)),
      (snap) => {
        const list: ServiceItem[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            agencyId: String(d.agencyId),
            name: String(d.name),
            category: String(d.category),
            durationMinutes: Number(d.durationMinutes),
            baseRateINR: Number(d.baseRateINR),
            billingType: d.billingType as ServiceItem['billingType'],
            description: String(d.description || ''),
            requiredStaffType: d.requiredStaffType as StaffType,
            isActive: Boolean(d.isActive),
          };
        });
        callbacks.onServices(list);
      },
      (err) => callbacks.onError(err.message)
    )
  );

  // 3. Staff
  const staffQuery = isManager
    ? query(collection(db, 'staff'), where('agencyId', '==', agencyId))
    : query(
        collection(db, 'staff'),
        where('agencyId', '==', agencyId),
        where('userId', '==', membership.userId)
      );
  unsubs.push(
    onSnapshot(
      staffQuery,
      (snap) => {
        const list: StaffMember[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            agencyId: String(d.agencyId),
            userId: d.userId ? String(d.userId) : undefined,
            name: String(d.name),
            email: String(d.email),
            phone: String(d.phone),
            type: d.type as StaffType,
            skills: Array.isArray(d.skills) ? d.skills.map(String) : [],
            status: d.status as StaffMember['status'],
            experienceYears: Number(d.experienceYears || 0),
            rating: Number(d.rating || 5),
            shift: String(d.shift || ''),
            joinedDate: String(d.joinedDate || ''),
            leaveDates: Array.isArray(d.leaveDates) ? d.leaveDates.map(String) : [],
            assignedAppointmentsCount: Number(d.assignedAppointmentsCount || 0),
            city: String(d.city || ''),
          };
        });
        callbacks.onStaff(list);
      },
      (err) => callbacks.onError(err.message)
    )
  );

  // 4. Appointments
  const aptQuery = isManager
    ? query(collection(db, 'appointments'), where('agencyId', '==', agencyId))
    : query(
        collection(db, 'appointments'),
        where('agencyId', '==', agencyId),
        where('caregiverId', '==', membership.staffId || '__unassigned__')
      );
  unsubs.push(
    onSnapshot(
      aptQuery,
      (snap) => {
        const list: Appointment[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            agencyId: String(d.agencyId),
            patientId: String(d.patientId),
            patientName: String(d.patientName),
            patientPhone: String(d.patientPhone || ''),
            patientAddress: String(d.patientAddress || ''),
            serviceId: String(d.serviceId),
            serviceName: String(d.serviceName),
            caregiverId: d.caregiverId ? String(d.caregiverId) : undefined,
            caregiverName: d.caregiverName ? String(d.caregiverName) : undefined,
            caregiverPhone: d.caregiverPhone ? String(d.caregiverPhone) : undefined,
            date: String(d.date),
            startTime: String(d.startTime),
            durationMinutes: Number(d.durationMinutes),
            endTime: String(d.endTime),
            status: d.status as AppointmentStatus,
            isRecurring: Boolean(d.isRecurring),
            recurrenceConfig: d.recurrenceConfig as Appointment['recurrenceConfig'],
            parentRecurringId: d.parentRecurringId ? String(d.parentRecurringId) : undefined,
            notes: d.notes ? String(d.notes) : undefined,
            visitNotes: d.visitNotes ? String(d.visitNotes) : undefined,
            reportedIssue: d.reportedIssue ? String(d.reportedIssue) : undefined,
            reportedIssueAt: d.reportedIssueAt ? String(d.reportedIssueAt) : undefined,
            startedAt: d.startedAt ? String(d.startedAt) : undefined,
            completedAt: d.completedAt ? String(d.completedAt) : undefined,
            cancelledAt: d.cancelledAt ? String(d.cancelledAt) : undefined,
            noShowAt: d.noShowAt ? String(d.noShowAt) : undefined,
            createdByUid: d.createdByUid ? String(d.createdByUid) : undefined,
            createdAt: toIsoString(d.createdAt),
            updatedAt: toIsoString(d.updatedAt),
          };
        });
        list.sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));
        callbacks.onAppointments(list);
      },
      (err) => callbacks.onError(err.message)
    )
  );

  // 5. Appointment Events
  const eventsQuery = isManager
    ? query(collection(db, 'appointment_events'), where('agencyId', '==', agencyId))
    : query(
        collection(db, 'appointment_events'),
        where('agencyId', '==', agencyId),
        where('caregiverId', '==', membership.staffId || '__unassigned__')
      );
  unsubs.push(
    onSnapshot(
      eventsQuery,
      (snap) => {
        const grouped: Record<string, ActivityLogEntry[]> = {};
        snap.docs.forEach((docSnap) => {
          const d = docSnap.data();
          const aptId = String(d.appointmentId);
          if (!grouped[aptId]) grouped[aptId] = [];
          grouped[aptId].push({
            id: docSnap.id,
            agencyId: String(d.agencyId),
            actorUid: String(d.actorUid),
            actorRole: d.actorRole as UserRole,
            timestamp: toIsoString(d.createdAt),
            type: d.type as ActivityLogEntry['type'],
            action: String(d.action),
            actor: `${String(d.actorName)} (${String(d.actorRole)})`,
            details: d.details ? String(d.details) : undefined,
            previousValue: d.previousValue ? String(d.previousValue) : undefined,
            newValue: d.newValue ? String(d.newValue) : undefined,
          });
        });
        callbacks.onAppointmentEvents(grouped);
      },
      (err) => callbacks.onError(err.message)
    )
  );

  // 6. Manager-only collections (Patients, Memberships, Invitations, Audit Logs)
  if (isManager) {
    unsubs.push(
      onSnapshot(
        query(collection(db, 'patients'), where('agencyId', '==', agencyId)),
        (snap) => {
          const list: Patient[] = snap.docs.map((docSnap) => {
            const d = docSnap.data();
            const ec = (d.emergencyContact as Record<string, unknown>) || {};
            return {
              id: docSnap.id,
              agencyId: String(d.agencyId),
              name: String(d.name),
              phone: String(d.phone),
              contactPerson: String(d.contactPerson),
              contactPersonPhone: String(d.contactPersonPhone || ''),
              contactPersonRelation: String(d.contactPersonRelation || ''),
              address: String(d.address),
              locality: String(d.locality || ''),
              city: String(d.city || ''),
              pincode: String(d.pincode || ''),
              landmark: d.landmark ? String(d.landmark) : undefined,
              servicesRequested: Array.isArray(d.servicesRequested) ? d.servicesRequested.map(String) : [],
              status: d.status as Patient['status'],
              registeredDate: String(d.registeredDate || ''),
              notes: d.notes ? String(d.notes) : undefined,
              emergencyContact: {
                name: String(ec.name || ''),
                relation: String(ec.relation || ''),
                phone: String(ec.phone || ''),
              },
            };
          });
          callbacks.onPatients(list);
        },
        (err) => callbacks.onError(err.message)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'memberships'), where('agencyId', '==', agencyId)),
        (snap) => {
          const list: AgencyMembership[] = snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              userId: String(d.userId),
              agencyId: String(d.agencyId),
              agencyName: String(d.agencyName),
              email: String(d.email),
              name: String(d.name),
              role: d.role as UserRole,
              staffId: d.staffId ? String(d.staffId) : undefined,
              invitationId: d.invitationId ? String(d.invitationId) : undefined,
              status: d.status as 'Active' | 'Inactive',
              createdAt: toIsoString(d.createdAt),
              updatedAt: toIsoString(d.updatedAt),
            };
          });
          callbacks.onMemberships(list);
        },
        (err) => callbacks.onError(err.message)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'invitations'), where('agencyId', '==', agencyId)),
        (snap) => {
          const list: EmployeeInvitation[] = snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              agencyId: String(d.agencyId),
              agencyName: String(d.agencyName),
              email: String(d.email),
              name: String(d.name),
              role: d.role as 'ADMIN' | 'STAFF',
              staffId: d.staffId ? String(d.staffId) : undefined,
              staffType: d.staffType as StaffType | undefined,
              phone: d.phone ? String(d.phone) : undefined,
              shift: d.shift ? String(d.shift) : undefined,
              status: d.status as EmployeeInvitation['status'],
              invitedByUid: String(d.invitedByUid),
              invitedByName: String(d.invitedByName),
              acceptedByUid: d.acceptedByUid ? String(d.acceptedByUid) : undefined,
              expiresAt: toIsoString(d.expiresAt),
              createdAt: toIsoString(d.createdAt),
              updatedAt: toIsoString(d.updatedAt),
            };
          });
          list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          callbacks.onInvitations(list);
        },
        (err) => callbacks.onError(err.message)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'audit_logs'), where('agencyId', '==', agencyId)),
        (snap) => {
          const list: ActivityLogEntry[] = snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              agencyId: String(d.agencyId),
              actorUid: String(d.actorUid),
              actorRole: d.actorRole as UserRole,
              timestamp: toIsoString(d.createdAt),
              type: d.type as ActivityLogEntry['type'],
              action: String(d.action),
              actor: `${String(d.actorName)} (${String(d.actorRole)})`,
              details: d.details ? String(d.details) : undefined,
            };
          });
          list.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
          callbacks.onAuditLogs(list);
        },
        (err) => callbacks.onError(err.message)
      )
    );
  } else {
    callbacks.onPatients([]);
    callbacks.onMemberships([]);
    callbacks.onInvitations([]);
    callbacks.onAuditLogs([]);
  }

  return () => {
    unsubs.forEach((fn) => fn());
  };
}

// -------------------------------------------------------------
// 4. OPERATIONAL CRUD & SERVER-VALIDATED SCHEDULING CALLS
// -------------------------------------------------------------
async function callProtectedApi<T>(url: string, body: unknown): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw new Error('Authentication required.');
  const idToken = await user.getIdToken();
  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(body),
  });
  const json = (await resp.json().catch(() => ({}))) as { error?: string } & T;
  if (!resp.ok) {
    throw new Error(json.error || `Server validation failed (${resp.status})`);
  }
  return json;
}

export async function createAppointmentServer(
  payload: Omit<Appointment, 'id' | 'createdAt' | 'updatedAt' | 'endTime'> & { endTime?: string }
): Promise<{ appointmentIds: string[] }> {
  return callProtectedApi('/api/appointments/create', payload);
}

export async function assignCaregiverServer(
  appointmentId: string,
  caregiverId: string | null
): Promise<void> {
  await callProtectedApi('/api/appointments/assign', { appointmentId, caregiverId });
}

export async function rescheduleAppointmentServer(
  appointmentId: string,
  date: string,
  startTime: string,
  durationMinutes: number
): Promise<void> {
  await callProtectedApi('/api/appointments/reschedule', {
    appointmentId,
    date,
    startTime,
    durationMinutes,
  });
}

export async function toggleStaffLeaveServer(
  staffId: string,
  date: string,
  reason?: string
): Promise<void> {
  await callProtectedApi('/api/staff/toggle-leave', { staffId, date, reason });
}

export async function updateAppointmentStatusFirestore(
  appointment: Appointment,
  status: AppointmentStatus,
  additional: Partial<Appointment> | undefined,
  membership: AgencyMembership
): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Authentication required.');

  const batch = writeBatch(db);
  const aptRef = doc(db, 'appointments', appointment.id);
  const updates: Record<string, unknown> = {
    status,
    updatedAt: serverTimestamp(),
  };
  if (additional?.startedAt) updates.startedAt = additional.startedAt;
  if (additional?.completedAt) updates.completedAt = additional.completedAt;
  if (additional?.cancelledAt) updates.cancelledAt = additional.cancelledAt;
  if (additional?.noShowAt) updates.noShowAt = additional.noShowAt;
  if (additional?.visitNotes !== undefined) updates.visitNotes = additional.visitNotes;
  if (additional?.reportedIssue !== undefined) updates.reportedIssue = additional.reportedIssue;
  if (additional?.reportedIssueAt) updates.reportedIssueAt = additional.reportedIssueAt;
  if (additional?.notes !== undefined) updates.notes = additional.notes;

  batch.update(aptRef, updates);

  const isIssueOnly = Boolean(additional?.reportedIssue && status === appointment.status);
  const evtId = slugifyId('evt', 'status');
  const evtPayload: Record<string, unknown> = {
    id: evtId,
    agencyId: membership.agencyId,
    appointmentId: appointment.id,
    type: isIssueOnly ? 'ISSUE_REPORTED' : 'STATUS_CHANGE',
    action: isIssueOnly
      ? 'Field issue reported'
      : `Status updated from ${appointment.status} to ${status}`,
    actorUid: user.uid,
    actorName: membership.name,
    actorRole: membership.role,
    previousValue: appointment.status,
    newValue: status,
    createdAt: serverTimestamp(),
  };
  if (appointment.caregiverId) evtPayload.caregiverId = appointment.caregiverId;
  if (additional?.reportedIssue) evtPayload.details = additional.reportedIssue;
  else if (additional?.visitNotes) evtPayload.details = additional.visitNotes;
  batch.set(doc(db, 'appointment_events', evtId), evtPayload);

  const auditId = slugifyId('audit', 'visit');
  batch.set(doc(db, 'audit_logs', auditId), {
    id: auditId,
    agencyId: membership.agencyId,
    actorUid: user.uid,
    actorName: membership.name,
    actorRole: membership.role,
    type: isIssueOnly ? 'ISSUE_REPORTED' : 'STATUS_CHANGE',
    action: isIssueOnly
      ? `Field issue logged for ${appointment.patientName}`
      : `Visit for ${appointment.patientName} marked ${status}`,
    details: additional?.reportedIssue || additional?.visitNotes || `Appointment ${appointment.id}`,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `appointments/${appointment.id}`);
  }
}

export async function addAppointmentNoteFirestore(
  appointment: Appointment,
  noteText: string,
  membership: AgencyMembership
): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Authentication required.');

  const evtId = slugifyId('evt', 'note');
  const payload: Record<string, unknown> = {
    id: evtId,
    agencyId: membership.agencyId,
    appointmentId: appointment.id,
    type: 'NOTE_ADDED',
    action: 'Operational note added',
    actorUid: user.uid,
    actorName: membership.name,
    actorRole: membership.role,
    details: noteText.trim().slice(0, 500),
    createdAt: serverTimestamp(),
  };
  if (appointment.caregiverId) payload.caregiverId = appointment.caregiverId;

  try {
    await setDoc(doc(db, 'appointment_events', evtId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `appointment_events/${evtId}`);
  }
}

export async function savePatientFirestore(
  patientData: Omit<Patient, 'id' | 'registeredDate'> & { id?: string },
  membership: AgencyMembership
): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Authentication required.');

  const batch = writeBatch(db);
  const isUpdate = Boolean(patientData.id);
  const id = patientData.id || slugifyId('pat', patientData.name);

  const payload: Record<string, unknown> = {
    id,
    agencyId: membership.agencyId,
    name: patientData.name.trim(),
    phone: patientData.phone.trim(),
    contactPerson: patientData.contactPerson.trim(),
    contactPersonPhone: patientData.contactPersonPhone.trim(),
    contactPersonRelation: patientData.contactPersonRelation.trim(),
    address: patientData.address.trim(),
    locality: patientData.locality.trim(),
    city: patientData.city.trim(),
    pincode: patientData.pincode.trim(),
    servicesRequested: (patientData.servicesRequested || []).slice(0, 20),
    status: patientData.status,
    emergencyContact: {
      name: patientData.emergencyContact?.name?.trim() || patientData.contactPerson.trim(),
      relation: patientData.emergencyContact?.relation?.trim() || patientData.contactPersonRelation.trim(),
      phone: patientData.emergencyContact?.phone?.trim() || patientData.contactPersonPhone.trim(),
    },
    updatedAt: serverTimestamp(),
  };
  if (patientData.landmark !== undefined) payload.landmark = patientData.landmark.trim();
  if (patientData.notes !== undefined) payload.notes = patientData.notes.trim();

  if (isUpdate) {
    delete payload.id;
    delete payload.agencyId;
    batch.update(doc(db, 'patients', id), payload);
  } else {
    payload.registeredDate = getTodayDateStr();
    payload.createdAt = serverTimestamp();
    batch.set(doc(db, 'patients', id), payload);
  }

  const auditId = slugifyId('audit', 'patient');
  batch.set(doc(db, 'audit_logs', auditId), {
    id: auditId,
    agencyId: membership.agencyId,
    actorUid: user.uid,
    actorName: membership.name,
    actorRole: membership.role,
    type: isUpdate ? 'STATUS_CHANGE' : 'CREATED',
    action: isUpdate ? `Patient record updated: ${patientData.name}` : `New patient registered: ${patientData.name}`,
    details: `Locality: ${patientData.locality} · Status: ${patientData.status}`,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, isUpdate ? OperationType.UPDATE : OperationType.CREATE, `patients/${id}`);
  }
}

export async function deletePatientFirestore(
  patient: Patient,
  options: DeletePatientOptions,
  membership: AgencyMembership
): Promise<DeletePatientSummary> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('A verified signed-in Agency Owner account is required.');
  }
  if (membership.role !== 'OWNER' || membership.status !== 'Active') {
    throw new Error('Permission Denied: Only an active Agency Owner may permanently delete patient details.');
  }

  const agencyId = membership.agencyId;
  const patientRef = doc(db, 'patients', patient.id);

  let patientExists = false;
  try {
    const snap = await getDoc(patientRef);
    if (snap.exists()) {
      const data = snap.data();
      if (data.agencyId !== agencyId) {
        throw new Error('Cannot delete a patient record belonging to another agency.');
      }
      patientExists = true;
    }
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('Cannot delete')) throw err;
    handleFirestoreError(err, OperationType.GET, `patients/${patient.id}`);
  }

  const upcomingRefs: DocumentReference[] = [];
  const pastRefs: DocumentReference[] = [];

  if (options.deleteUpcomingAppointments || options.deletePastAppointments) {
    try {
      const apptSnap = await getDocs(
        query(
          collection(db, 'appointments'),
          where('agencyId', '==', agencyId),
          where('patientId', '==', patient.id)
        )
      );
      apptSnap.docs.forEach((d) => {
        const status = String(d.data().status || '');
        const isUpcoming =
          status === 'Scheduled' || status === 'Confirmed' || status === 'In Progress';
        if (isUpcoming && options.deleteUpcomingAppointments) {
          upcomingRefs.push(d.ref);
        } else if (!isUpcoming && options.deletePastAppointments) {
          pastRefs.push(d.ref);
        }
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `appointments (patient ${patient.id})`);
    }
  }

  const allDeleteRefs: DocumentReference[] = [
    ...(patientExists ? [patientRef] : []),
    ...upcomingRefs,
    ...pastRefs,
  ];

  const CHUNK_SIZE = 80;
  for (let i = 0; i < allDeleteRefs.length; i += CHUNK_SIZE) {
    const chunk = allDeleteRefs.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    chunk.forEach((ref) => batch.delete(ref));
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `patients/${patient.id}`);
    }
  }

  const auditId = slugifyId('audit', 'patient-del');
  const detailParts = [
    `Patient ID: ${patient.id}`,
    patient.locality ? `Locality: ${patient.locality}` : null,
    upcomingRefs.length > 0 ? `${upcomingRefs.length} upcoming appointment(s) deleted` : null,
    pastRefs.length > 0 ? `${pastRefs.length} past appointment(s) deleted` : null,
  ].filter(Boolean);

  try {
    await setDoc(doc(db, 'audit_logs', auditId), {
      id: auditId,
      agencyId,
      actorUid: user.uid,
      actorName: membership.name.slice(0, 120),
      actorRole: 'OWNER',
      type: 'SECURITY',
      action: `Permanently deleted patient record: ${patient.name}`.slice(0, 240),
      details: detailParts.join(' · ').slice(0, 600),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `audit_logs/${auditId}`);
  }

  return {
    patientName: patient.name,
    deletedPatientRecord: patientExists,
    deletedUpcomingAppointments: upcomingRefs.length,
    deletedPastAppointments: pastRefs.length,
  };
}

export async function saveStaffFirestore(
  staffData: Omit<StaffMember, 'id' | 'joinedDate' | 'assignedAppointmentsCount' | 'leaveDates'> & { id?: string },
  membership: AgencyMembership
): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Authentication required.');

  const batch = writeBatch(db);
  const isUpdate = Boolean(staffData.id);
  const id = staffData.id || slugifyId('stf', staffData.name);

  if (isUpdate) {
    batch.update(doc(db, 'staff', id), {
      name: staffData.name.trim(),
      email: staffData.email.trim().toLowerCase(),
      phone: staffData.phone.trim(),
      type: staffData.type,
      skills: (staffData.skills || []).slice(0, 25),
      status: staffData.status,
      experienceYears: Number(staffData.experienceYears) || 0,
      rating: Number(staffData.rating) || 4.8,
      shift: staffData.shift || 'Flexible (09:00 - 18:00)',
      city: staffData.city.trim() || 'Bengaluru',
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(doc(db, 'staff', id), {
      id,
      agencyId: membership.agencyId,
      name: staffData.name.trim(),
      email: staffData.email.trim().toLowerCase(),
      phone: staffData.phone.trim(),
      type: staffData.type,
      skills: (staffData.skills || []).slice(0, 25),
      status: staffData.status,
      experienceYears: Number(staffData.experienceYears) || 0,
      rating: Number(staffData.rating) || 4.8,
      shift: staffData.shift || 'Flexible (09:00 - 18:00)',
      joinedDate: getTodayDateStr(),
      leaveDates: [],
      assignedAppointmentsCount: 0,
      city: staffData.city.trim() || 'Bengaluru',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const auditId = slugifyId('audit', 'staff');
  batch.set(doc(db, 'audit_logs', auditId), {
    id: auditId,
    agencyId: membership.agencyId,
    actorUid: user.uid,
    actorName: membership.name,
    actorRole: membership.role,
    type: isUpdate ? 'STATUS_CHANGE' : 'CREATED',
    action: isUpdate ? `Staff profile updated: ${staffData.name}` : `Staff member added: ${staffData.name}`,
    details: `Role: ${staffData.type} · Status: ${staffData.status}`,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, isUpdate ? OperationType.UPDATE : OperationType.CREATE, `staff/${id}`);
  }
}

export async function saveServiceFirestore(
  serviceData: Omit<ServiceItem, 'id'> & { id?: string },
  membership: AgencyMembership
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Authentication required.');
  }
  if (membership.role !== 'OWNER' && membership.role !== 'ADMIN') {
    throw new Error('Permission Denied: Only Agency Owner or Admin can manage care services.');
  }

  const cleanName = serviceData.name.trim().slice(0, 140);
  const cleanCategory = (serviceData.category.trim() || 'General Care').slice(0, 80);
  const cleanDescription = serviceData.description.trim().slice(0, 600);
  const durationMinutes = Number(serviceData.durationMinutes);
  const baseRateINR = Number(serviceData.baseRateINR);

  if (!cleanName) {
    throw new Error('Service name is required.');
  }
  if (!Number.isFinite(durationMinutes) || durationMinutes < 15 || durationMinutes > 1440) {
    throw new Error('Duration must be between 15 and 1,440 minutes (24 hours).');
  }
  if (!Number.isFinite(baseRateINR) || baseRateINR < 0 || baseRateINR > 1000000) {
    throw new Error('Base rate must be between ₹0 and ₹10,00,000.');
  }

  const isUpdate = Boolean(serviceData.id);
  const id = serviceData.id || slugifyId('srv', cleanName);
  const batch = writeBatch(db);

  if (isUpdate) {
    batch.update(doc(db, 'services', id), {
      name: cleanName,
      category: cleanCategory,
      durationMinutes: Math.round(durationMinutes),
      baseRateINR: Math.round(baseRateINR * 100) / 100,
      billingType: serviceData.billingType,
      description: cleanDescription,
      requiredStaffType: serviceData.requiredStaffType,
      isActive: Boolean(serviceData.isActive),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(doc(db, 'services', id), {
      id,
      agencyId: membership.agencyId,
      name: cleanName,
      category: cleanCategory,
      durationMinutes: Math.round(durationMinutes),
      baseRateINR: Math.round(baseRateINR * 100) / 100,
      billingType: serviceData.billingType,
      description: cleanDescription,
      requiredStaffType: serviceData.requiredStaffType,
      isActive: Boolean(serviceData.isActive),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const auditId = slugifyId('audit', 'service');
  batch.set(doc(db, 'audit_logs', auditId), {
    id: auditId,
    agencyId: membership.agencyId,
    actorUid: user.uid,
    actorName: membership.name.slice(0, 120),
    actorRole: membership.role,
    type: isUpdate ? 'STATUS_CHANGE' : 'CREATED',
    action: `${isUpdate ? 'Updated' : 'Added'} care service: ${cleanName}`.slice(0, 240),
    details: `Category: ${cleanCategory} · Tariff: ₹${baseRateINR} (${serviceData.billingType}) · ${Math.round(durationMinutes)} mins · ${serviceData.isActive ? 'Active' : 'Inactive'}`.slice(
      0,
      600
    ),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, isUpdate ? OperationType.UPDATE : OperationType.CREATE, `services/${id}`);
  }
}

export async function saveAgencySettingsFirestore(
  settings: AgencySettings,
  membership: AgencyMembership
): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Authentication required.');
  if (membership.role !== 'OWNER') {
    throw new Error('Permission Denied: Only Agency Owner can update agency settings.');
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'agencies', membership.agencyId), {
    agencyName: settings.agencyName.trim(),
    tagline: settings.tagline.trim(),
    registrationNumber: settings.registrationNumber.trim(),
    gstin: settings.gstin.trim(),
    contactEmail: settings.contactEmail.trim(),
    contactPhone: settings.contactPhone.trim(),
    emergencyHotline: settings.emergencyHotline.trim(),
    headquarters: settings.headquarters.trim(),
    city: settings.city.trim(),
    currency: settings.currency,
    autoConfirmOnline: Boolean(settings.autoConfirmOnline),
    smsNotifications: Boolean(settings.smsNotifications),
    whatsappAlerts: Boolean(settings.whatsappAlerts),
    updatedAt: serverTimestamp(),
  });

  const auditId = slugifyId('audit', 'settings');
  batch.set(doc(db, 'audit_logs', auditId), {
    id: auditId,
    agencyId: membership.agencyId,
    actorUid: user.uid,
    actorName: membership.name,
    actorRole: membership.role,
    type: 'SECURITY',
    action: 'Agency profile and operational settings updated',
    details: `GSTIN: ${settings.gstin || 'N/A'} · Hotline: ${settings.emergencyHotline}`,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `agencies/${membership.agencyId}`);
  }
}
