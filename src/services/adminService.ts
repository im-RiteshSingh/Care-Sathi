import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  where,
  writeBatch,
  DocumentReference,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  isPlatformAdminUser,
  OperationType,
} from '../lib/firebase';
import {
  ActivityLogEntry,
  AgencyMembership,
  EmployeeInvitation,
  EraseEmployeeOptions,
  EraseEmployeeSummary,
  EraseEmployeeTarget,
  PlatformAgencyRecord,
  StaffMember,
} from '../types';
import { clearMessageMediaCache } from './messageService';

function toIsoString(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (
    typeof val === 'object' &&
    val !== null &&
    'toDate' in val &&
    typeof (val as { toDate: () => Date }).toDate === 'function'
  ) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

function makeClientId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 12);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

async function commitBatchedDeletes(refs: DocumentReference[], pathLabel: string): Promise<number> {
  if (refs.length === 0) return 0;
  const CHUNK_SIZE = 80;
  let deleted = 0;
  for (let i = 0; i < refs.length; i += CHUNK_SIZE) {
    const chunk = refs.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    chunk.forEach((ref) => batch.delete(ref));
    try {
      await batch.commit();
      deleted += chunk.length;
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, pathLabel);
    }
  }
  return deleted;
}

async function commitBatchedUpdates(
  items: { ref: DocumentReference; data: Record<string, unknown> }[],
  pathLabel: string
): Promise<number> {
  if (items.length === 0) return 0;
  const CHUNK_SIZE = 80;
  let updated = 0;
  for (let i = 0; i < items.length; i += CHUNK_SIZE) {
    const chunk = items.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    chunk.forEach((item) => batch.update(item.ref, item.data));
    try {
      await batch.commit();
      updated += chunk.length;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, pathLabel);
    }
  }
  return updated;
}

// ---------------------------------------------------------------------------
// 1. OWNER: PERMANENT EMPLOYEE DATA ERASURE (STRICTLY SCOPED TO OWNER AGENCY)
// ---------------------------------------------------------------------------
export async function eraseEmployeeDataFirestore(
  target: EraseEmployeeTarget,
  options: EraseEmployeeOptions,
  actor: AgencyMembership
): Promise<EraseEmployeeSummary> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) {
    throw new Error('A verified signed-in Agency Owner account is required.');
  }
  if (actor.role !== 'OWNER' || actor.status !== 'Active') {
    throw new Error('Only an active Agency Owner may permanently erase employee data.');
  }
  if ((target.role as string) === 'OWNER') {
    throw new Error('Agency Owner accounts cannot be erased from this tool.');
  }
  if (target.userId && target.userId === actor.userId) {
    throw new Error('You cannot erase your own active Owner account.');
  }

  const agencyId = actor.agencyId;
  const normalizedEmail = target.email.trim().toLowerCase();

  // Check existence of core identity/roster records first so batch delete never touches missing/foreign docs
  let memberExists = false;
  let userExists = false;
  let staffExists = false;

  if (target.userId) {
    try {
      const mSnap = await getDoc(doc(db, 'memberships', target.userId));
      if (mSnap.exists()) {
        const mData = mSnap.data();
        if (mData.agencyId !== agencyId) {
          throw new Error('Cannot erase a member belonging to another agency.');
        }
        if (mData.role === 'OWNER') {
          throw new Error('Agency Owner memberships cannot be erased.');
        }
        memberExists = true;
      }
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('Cannot erase')) throw err;
      if (err instanceof Error && err.message.startsWith('Agency Owner')) throw err;
      handleFirestoreError(err, OperationType.GET, `memberships/${target.userId}`);
    }

    try {
      const uSnap = await getDoc(doc(db, 'users', target.userId));
      if (uSnap.exists()) {
        const uData = uSnap.data();
        if (uData.agencyId === agencyId && uData.role !== 'OWNER') {
          userExists = true;
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `users/${target.userId}`);
    }
  }

  if (target.staffId) {
    try {
      const sSnap = await getDoc(doc(db, 'staff', target.staffId));
      if (sSnap.exists()) {
        const sData = sSnap.data();
        if (sData.agencyId !== agencyId) {
          throw new Error('Cannot erase a staff record belonging to another agency.');
        }
        staffExists = true;
      }
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('Cannot erase')) throw err;
      handleFirestoreError(err, OperationType.GET, `staff/${target.staffId}`);
    }
  }

  // Gather related operational records before removing core docs
  const messageRefsMap = new Map<string, DocumentReference>();
  const mediaIds = new Set<string>();

  if (options.deleteMessagesAndPhotos) {
    const threadIds = Array.from(
      new Set([target.staffId, target.userId].filter((v): v is string => Boolean(v && v.trim())))
    );
    for (const threadId of threadIds) {
      try {
        const msgSnap = await getDocs(
          query(
            collection(db, 'messages'),
            where('agencyId', '==', agencyId),
            where('threadId', '==', threadId)
          )
        );
        msgSnap.docs.forEach((d) => {
          messageRefsMap.set(d.id, d.ref);
          const data = d.data();
          if (data.hasPhoto && typeof data.mediaId === 'string' && data.mediaId.trim()) {
            mediaIds.add(data.mediaId.trim());
          }
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, `messages (thread ${threadId})`);
      }
    }
  }

  const invitationRefs: DocumentReference[] = [];
  if (options.deleteInvitations) {
    try {
      const invSnap = await getDocs(
        query(collection(db, 'invitations'), where('agencyId', '==', agencyId))
      );
      invSnap.docs.forEach((d) => {
        const data = d.data();
        const invEmail = typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';
        const matchesEmail = Boolean(normalizedEmail && invEmail === normalizedEmail);
        const matchesStaff = Boolean(target.staffId && data.staffId === target.staffId);
        const matchesUser = Boolean(target.userId && data.acceptedByUid === target.userId);
        if (matchesEmail || matchesStaff || matchesUser) {
          invitationRefs.push(d.ref);
        }
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'invitations');
    }
  }

  const leaveRefs: DocumentReference[] = [];
  if (options.deleteLeaveRecords && target.staffId) {
    try {
      const leaveSnap = await getDocs(
        query(
          collection(db, 'staff_leaves'),
          where('agencyId', '==', agencyId),
          where('staffId', '==', target.staffId)
        )
      );
      leaveSnap.docs.forEach((d) => leaveRefs.push(d.ref));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'staff_leaves');
    }
  }

  const upcomingApptUpdates: { ref: DocumentReference; data: Record<string, unknown> }[] = [];
  const pastApptUpdates: { ref: DocumentReference; data: Record<string, unknown> }[] = [];

  if ((options.unassignUpcomingVisits || options.anonymizePastVisits) && target.staffId) {
    try {
      const apptSnap = await getDocs(
        query(
          collection(db, 'appointments'),
          where('agencyId', '==', agencyId),
          where('caregiverId', '==', target.staffId)
        )
      );
      apptSnap.docs.forEach((d) => {
        const data = d.data();
        const status = String(data.status || '');
        const isActiveVisit =
          status === 'Scheduled' || status === 'Confirmed' || status === 'In Progress';
        const isPastVisit =
          status === 'Completed' || status === 'Cancelled' || status === 'No-show';

        if (isActiveVisit && options.unassignUpcomingVisits) {
          const updatePayload: Record<string, unknown> = {
            caregiverId: '',
            caregiverName: '',
            caregiverPhone: '',
            updatedAt: serverTimestamp(),
          };
          if (status === 'Confirmed') {
            updatePayload.status = 'Scheduled';
          }
          upcomingApptUpdates.push({ ref: d.ref, data: updatePayload });
        } else if (isPastVisit && options.anonymizePastVisits) {
          pastApptUpdates.push({
            ref: d.ref,
            data: {
              caregiverId: '',
              caregiverName: 'Former Staff (Removed)',
              caregiverPhone: '',
              updatedAt: serverTimestamp(),
            },
          });
        }
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'appointments');
    }
  }

  // Step A: Immediately revoke access & delete core identity/roster records in one atomic batch
  const coreBatch = writeBatch(db);
  let coreOps = 0;
  if (memberExists && target.userId) {
    coreBatch.delete(doc(db, 'memberships', target.userId));
    coreOps++;
  }
  if (userExists && target.userId) {
    coreBatch.delete(doc(db, 'users', target.userId));
    coreOps++;
  }
  if (staffExists && target.staffId) {
    coreBatch.delete(doc(db, 'staff', target.staffId));
    coreOps++;
  }
  if (coreOps > 0) {
    try {
      await coreBatch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'memberships/users/staff');
    }
  }

  // Step B: Verify and delete split photo attachments (message_media) & messages
  const verifiedMediaRefs: DocumentReference[] = [];
  if (mediaIds.size > 0) {
    const idList = Array.from(mediaIds);
    const CHECK_CHUNK = 20;
    for (let i = 0; i < idList.length; i += CHECK_CHUNK) {
      const slice = idList.slice(i, i + CHECK_CHUNK);
      const snaps = await Promise.all(
        slice.map(async (mId) => {
          try {
            return await getDoc(doc(db, 'message_media', mId));
          } catch {
            return null;
          }
        })
      );
      snaps.forEach((snap) => {
        if (snap && snap.exists() && snap.data().agencyId === agencyId) {
          verifiedMediaRefs.push(snap.ref);
        }
      });
    }
  }

  const deletedPhotos = await commitBatchedDeletes(verifiedMediaRefs, 'message_media');
  const deletedMessages = await commitBatchedDeletes(
    Array.from(messageRefsMap.values()),
    'messages'
  );
  if (deletedPhotos > 0 || deletedMessages > 0) {
    clearMessageMediaCache();
  }

  // Step C: Delete leave records & invitations
  const deletedLeaveRecords = await commitBatchedDeletes(leaveRefs, 'staff_leaves');
  const deletedInvitations = await commitBatchedDeletes(invitationRefs, 'invitations');

  // Step D: Unassign upcoming visits & optionally anonymize historical visits
  const unassignedUpcomingVisits = await commitBatchedUpdates(
    upcomingApptUpdates,
    'appointments (unassign)'
  );
  const anonymizedPastVisits = await commitBatchedUpdates(
    pastApptUpdates,
    'appointments (anonymize)'
  );

  // Step E: Write immutable SECURITY audit log entry
  const logId = makeClientId('audit');
  const detailParts = [
    `Role: ${target.role}`,
    `Email: ${target.email || 'n/a'}`,
    memberExists ? 'membership removed' : null,
    staffExists ? 'roster removed' : null,
    deletedMessages > 0 ? `${deletedMessages} messages deleted` : null,
    deletedPhotos > 0 ? `${deletedPhotos} photos deleted` : null,
    deletedLeaveRecords > 0 ? `${deletedLeaveRecords} leave records deleted` : null,
    deletedInvitations > 0 ? `${deletedInvitations} invitations deleted` : null,
    unassignedUpcomingVisits > 0 ? `${unassignedUpcomingVisits} upcoming visits unassigned` : null,
    anonymizedPastVisits > 0 ? `${anonymizedPastVisits} past visits anonymized` : null,
  ].filter(Boolean);

  try {
    await setDoc(doc(db, 'audit_logs', logId), {
      id: logId,
      agencyId,
      actorUid: actor.userId,
      actorName: actor.name,
      actorRole: 'OWNER',
      type: 'SECURITY',
      action: `Permanently erased employee data for ${target.name}`.slice(0, 240),
      details: detailParts.join(' · ').slice(0, 600),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `audit_logs/${logId}`);
  }

  return {
    employeeName: target.name,
    employeeEmail: target.email,
    employeeRole: target.role,
    deletedMembership: memberExists,
    deletedUserProfile: userExists,
    deletedStaffRecord: staffExists,
    deletedMessages,
    deletedPhotos,
    deletedInvitations,
    deletedLeaveRecords,
    unassignedUpcomingVisits,
    anonymizedPastVisits,
    hadAuthAccount: Boolean(target.userId && (memberExists || userExists)),
  };
}

// ---------------------------------------------------------------------------
// 2. DEVELOPER PLATFORM ADMIN: BOUNDED CROSS-AGENCY SUBSCRIPTIONS & ACTIONS
// ---------------------------------------------------------------------------
export interface PlatformAdminCallbacks {
  onAgencies: (agencies: PlatformAgencyRecord[]) => void;
  onMemberships: (memberships: AgencyMembership[]) => void;
  onStaff: (staff: StaffMember[]) => void;
  onInvitations: (invitations: EmployeeInvitation[]) => void;
  onAuditLogs: (logs: ActivityLogEntry[]) => void;
  onError?: (err: Error) => void;
}

export function subscribePlatformAdminData(callbacks: PlatformAdminCallbacks): Unsubscribe {
  if (!isPlatformAdminUser(auth.currentUser)) {
    return () => {};
  }

  const reportErr = (err: unknown, op: OperationType, path: string) => {
    try {
      handleFirestoreError(err, op, path);
    } catch (wrapped) {
      callbacks.onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
    }
  };

  const unsubs: Unsubscribe[] = [];

  unsubs.push(
    onSnapshot(
      query(collection(db, 'agencies'), limit(150)),
      (snap) => {
        const items: PlatformAgencyRecord[] = snap.docs
          .map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              agencyId: String(raw.agencyId || d.id),
              ownerUid: String(raw.ownerUid || ''),
              status: raw.status === 'Suspended' ? 'Suspended' : 'Active',
              agencyName: String(raw.agencyName || 'Unnamed Agency'),
              tagline: String(raw.tagline || ''),
              registrationNumber: String(raw.registrationNumber || ''),
              gstin: String(raw.gstin || ''),
              contactEmail: String(raw.contactEmail || ''),
              contactPhone: String(raw.contactPhone || ''),
              emergencyHotline: String(raw.emergencyHotline || ''),
              headquarters: String(raw.headquarters || ''),
              city: String(raw.city || ''),
              currency: String(raw.currency || 'INR (₹)'),
              autoConfirmOnline: Boolean(raw.autoConfirmOnline),
              smsNotifications: Boolean(raw.smsNotifications),
              whatsappAlerts: Boolean(raw.whatsappAlerts),
              createdAt: toIsoString(raw.createdAt),
              updatedAt: toIsoString(raw.updatedAt),
            } as PlatformAgencyRecord;
          })
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        callbacks.onAgencies(items);
      },
      (err) => reportErr(err, OperationType.LIST, 'agencies (platform admin)')
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'memberships'), limit(200)),
      (snap) => {
        const items: AgencyMembership[] = snap.docs
          .map((d) => {
            const raw = d.data();
            return {
              userId: String(raw.userId || d.id),
              agencyId: String(raw.agencyId || ''),
              agencyName: String(raw.agencyName || ''),
              email: String(raw.email || ''),
              name: String(raw.name || ''),
              role: raw.role as AgencyMembership['role'],
              staffId: raw.staffId ? String(raw.staffId) : undefined,
              invitationId: raw.invitationId ? String(raw.invitationId) : undefined,
              status: raw.status === 'Inactive' ? 'Inactive' : 'Active',
              createdAt: toIsoString(raw.createdAt),
              updatedAt: toIsoString(raw.updatedAt),
            } as AgencyMembership;
          })
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        callbacks.onMemberships(items);
      },
      (err) => reportErr(err, OperationType.LIST, 'memberships (platform admin)')
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'staff'), limit(200)),
      (snap) => {
        const items: StaffMember[] = snap.docs.map((d) => {
          const raw = d.data();
          return {
            id: String(raw.id || d.id),
            agencyId: String(raw.agencyId || ''),
            userId: raw.userId ? String(raw.userId) : undefined,
            name: String(raw.name || ''),
            email: String(raw.email || ''),
            phone: String(raw.phone || ''),
            type: raw.type,
            skills: Array.isArray(raw.skills) ? raw.skills : [],
            status: raw.status || 'Active',
            experienceYears: Number(raw.experienceYears || 0),
            rating: Number(raw.rating || 0),
            shift: String(raw.shift || ''),
            joinedDate: String(raw.joinedDate || ''),
            leaveDates: Array.isArray(raw.leaveDates) ? raw.leaveDates : [],
            assignedAppointmentsCount: Number(raw.assignedAppointmentsCount || 0),
            city: String(raw.city || ''),
          } as StaffMember;
        });
        callbacks.onStaff(items);
      },
      (err) => reportErr(err, OperationType.LIST, 'staff (platform admin)')
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'invitations'), limit(200)),
      (snap) => {
        const items: EmployeeInvitation[] = snap.docs
          .map((d) => {
            const raw = d.data();
            return {
              id: String(raw.id || d.id),
              agencyId: String(raw.agencyId || ''),
              agencyName: String(raw.agencyName || ''),
              email: String(raw.email || ''),
              name: String(raw.name || ''),
              role: raw.role === 'ADMIN' ? 'ADMIN' : 'STAFF',
              staffId: raw.staffId ? String(raw.staffId) : undefined,
              staffType: raw.staffType,
              phone: raw.phone ? String(raw.phone) : undefined,
              shift: raw.shift ? String(raw.shift) : undefined,
              status: raw.status || 'Pending',
              invitedByUid: String(raw.invitedByUid || ''),
              invitedByName: String(raw.invitedByName || ''),
              acceptedByUid: raw.acceptedByUid ? String(raw.acceptedByUid) : undefined,
              expiresAt: toIsoString(raw.expiresAt),
              createdAt: toIsoString(raw.createdAt),
              updatedAt: toIsoString(raw.updatedAt),
            } as EmployeeInvitation;
          })
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        callbacks.onInvitations(items);
      },
      (err) => reportErr(err, OperationType.LIST, 'invitations (platform admin)')
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'audit_logs'), limit(200)),
      (snap) => {
        const items: ActivityLogEntry[] = snap.docs
          .map((d) => {
            const raw = d.data();
            return {
              id: String(raw.id || d.id),
              agencyId: String(raw.agencyId || ''),
              actorUid: String(raw.actorUid || ''),
              actor: String(raw.actorName || 'System'),
              actorRole: raw.actorRole,
              type: raw.type || 'SECURITY',
              action: String(raw.action || ''),
              details: raw.details ? String(raw.details) : undefined,
              timestamp: toIsoString(raw.createdAt),
            } as ActivityLogEntry;
          })
          .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
        callbacks.onAuditLogs(items);
      },
      (err) => reportErr(err, OperationType.LIST, 'audit_logs (platform admin)')
    )
  );

  return () => {
    unsubs.forEach((u) => u());
  };
}

export async function setAgencyStatusByPlatformAdmin(
  agency: PlatformAgencyRecord,
  nextStatus: 'Active' | 'Suspended'
): Promise<void> {
  const user = auth.currentUser;
  if (!isPlatformAdminUser(user) || !user) {
    throw new Error('Only the verified platform administrator can change agency status.');
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'agencies', agency.agencyId), {
    status: nextStatus,
    updatedAt: serverTimestamp(),
  });

  const logId = makeClientId('audit');
  const actorName = (user.displayName || user.email || 'Platform Admin').slice(0, 120);
  batch.set(doc(db, 'audit_logs', logId), {
    id: logId,
    agencyId: agency.agencyId,
    actorUid: user.uid,
    actorName,
    actorRole: 'PLATFORM_ADMIN',
    type: 'SECURITY',
    action: `${nextStatus === 'Suspended' ? 'Suspended' : 'Reactivated'} agency workspace: ${agency.agencyName}`.slice(
      0,
      240
    ),
    details: `Status changed from ${agency.status} to ${nextStatus} via Developer Console`.slice(0, 600),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `agencies/${agency.agencyId}`);
  }
}

export async function setMemberStatusByPlatformAdmin(
  target: AgencyMembership,
  nextStatus: 'Active' | 'Inactive'
): Promise<void> {
  const user = auth.currentUser;
  if (!isPlatformAdminUser(user) || !user) {
    throw new Error('Only the verified platform administrator can change account status.');
  }
  if (target.userId === user.uid) {
    throw new Error('You cannot deactivate your own developer account.');
  }

  let userDocExists = false;
  try {
    const uSnap = await getDoc(doc(db, 'users', target.userId));
    userDocExists = uSnap.exists();
  } catch {
    userDocExists = false;
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'memberships', target.userId), {
    status: nextStatus,
    updatedAt: serverTimestamp(),
  });
  if (userDocExists) {
    batch.update(doc(db, 'users', target.userId), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  }

  const logId = makeClientId('audit');
  const actorName = (user.displayName || user.email || 'Platform Admin').slice(0, 120);
  batch.set(doc(db, 'audit_logs', logId), {
    id: logId,
    agencyId: target.agencyId,
    actorUid: user.uid,
    actorName,
    actorRole: 'PLATFORM_ADMIN',
    type: 'SECURITY',
    action: `${nextStatus === 'Inactive' ? 'Deactivated' : 'Reactivated'} ${target.role} account: ${target.name}`.slice(
      0,
      240
    ),
    details: `Email: ${target.email} · Agency: ${target.agencyName || target.agencyId}`.slice(0, 600),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `memberships/${target.userId}`);
  }
}

export async function revokeOrDeleteInvitationByPlatformAdmin(
  inv: EmployeeInvitation,
  action: 'revoke' | 'delete'
): Promise<void> {
  const user = auth.currentUser;
  if (!isPlatformAdminUser(user) || !user) {
    throw new Error('Only the verified platform administrator can manage platform invitations.');
  }

  const batch = writeBatch(db);
  if (action === 'revoke') {
    batch.update(doc(db, 'invitations', inv.id), {
      status: 'Revoked',
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.delete(doc(db, 'invitations', inv.id));
  }

  const logId = makeClientId('audit');
  const actorName = (user.displayName || user.email || 'Platform Admin').slice(0, 120);
  batch.set(doc(db, 'audit_logs', logId), {
    id: logId,
    agencyId: inv.agencyId,
    actorUid: user.uid,
    actorName,
    actorRole: 'PLATFORM_ADMIN',
    type: 'SECURITY',
    action: `${action === 'revoke' ? 'Revoked' : 'Deleted'} ${inv.role} invitation for ${inv.email}`.slice(
      0,
      240
    ),
    details: `Invite ID: ${inv.id} · Name: ${inv.name}`.slice(0, 600),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(
      err,
      action === 'revoke' ? OperationType.UPDATE : OperationType.DELETE,
      `invitations/${inv.id}`
    );
  }
}
