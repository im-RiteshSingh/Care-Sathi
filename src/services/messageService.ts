import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  Timestamp,
  Unsubscribe,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { AgencyMembership, ChatMessage, UserRole } from '../types';
import { CompressedPhotoResult, isSafeImageDataUrl } from './imageUtils';

const MAX_TEXT_LENGTH = 2000;
const MAX_MEDIA_CACHE_SIZE = 120;
const SEEN_BATCH_CHUNK_SIZE = 25;

// Session-scoped LRU cache for immutable message photos so each image is fetched at most once
const mediaCache = new Map<string, string>();
const inFlightMedia = new Map<string, Promise<string | null>>();

function cacheMedia(mediaId: string, dataUrl: string) {
  if (mediaCache.has(mediaId)) {
    mediaCache.delete(mediaId);
  } else if (mediaCache.size >= MAX_MEDIA_CACHE_SIZE) {
    const oldestKey = mediaCache.keys().next().value;
    if (oldestKey) mediaCache.delete(oldestKey);
  }
  mediaCache.set(mediaId, dataUrl);
}

export function getCachedMessageMedia(mediaId: string): string | undefined {
  return mediaCache.get(mediaId);
}

export function clearMessageMediaCache() {
  mediaCache.clear();
  inFlightMedia.clear();
}

/**
 * Generates an ID sorted reverse-chronologically by Firestore's default __name__ ascending index,
 * allowing bounded `limit(...)` queries to return the newest messages without a manual composite index.
 */
function makeReverseChronId(prefix: 'msg' | 'med'): string {
  const inverted = Math.max(0, 9_999_999_999_999 - Date.now())
    .toString(36)
    .padStart(9, '0');
  const rand = Math.random().toString(36).slice(2, 10).padEnd(8, '0');
  return `${prefix}-${inverted}-${rand}`;
}

function toIsoOrNow(val: unknown): string {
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

function toOptionalIso(val: unknown): string | undefined {
  if (!val) return undefined;
  return toIsoOrNow(val);
}

function parseMessageDoc(id: string, d: Record<string, unknown>): ChatMessage {
  return {
    id,
    agencyId: String(d.agencyId || ''),
    threadId: String(d.threadId || ''),
    staffName: String(d.staffName || ''),
    staffRole: d.staffRole === 'ADMIN' ? 'ADMIN' : 'STAFF',
    senderUid: String(d.senderUid || ''),
    senderName: String(d.senderName || ''),
    senderRole: (d.senderRole as UserRole) || 'STAFF',
    text: String(d.text || ''),
    hasPhoto: Boolean(d.hasPhoto),
    mediaId: d.mediaId ? String(d.mediaId) : undefined,
    mediaMimeType: d.mediaMimeType as ChatMessage['mediaMimeType'],
    mediaFileName: d.mediaFileName ? String(d.mediaFileName) : undefined,
    mediaSizeBytes: typeof d.mediaSizeBytes === 'number' ? d.mediaSizeBytes : undefined,
    seen: Boolean(d.seen),
    seenAt: toOptionalIso(d.seenAt),
    seenByUid: d.seenByUid ? String(d.seenByUid) : undefined,
    seenByName: d.seenByName ? String(d.seenByName) : undefined,
    createdAt: toIsoOrNow(d.createdAt),
    updatedAt: toIsoOrNow(d.updatedAt),
  };
}

export function subscribeAgencyMessages(
  membership: AgencyMembership,
  onMessages: (messages: ChatMessage[]) => void,
  onError: (message: string) => void
): Unsubscribe {
  if (!auth.currentUser || membership.status !== 'Active') {
    onMessages([]);
    return () => {};
  }

  let msgQuery;
  if (membership.role === 'OWNER') {
    msgQuery = query(
      collection(db, 'messages'),
      where('agencyId', '==', membership.agencyId),
      limit(300)
    );
  } else if (membership.role === 'STAFF') {
    if (!membership.staffId) {
      onMessages([]);
      return () => {};
    }
    msgQuery = query(
      collection(db, 'messages'),
      where('agencyId', '==', membership.agencyId),
      where('threadId', '==', membership.staffId),
      limit(200)
    );
  } else {
    msgQuery = query(
      collection(db, 'messages'),
      where('agencyId', '==', membership.agencyId),
      where('threadId', '==', membership.userId),
      limit(200)
    );
  }

  return onSnapshot(
    msgQuery,
    (snap) => {
      const list = snap.docs.map((docSnap) =>
        parseMessageDoc(docSnap.id, docSnap.data() as Record<string, unknown>)
      );
      // Chronological ascending order (oldest -> newest); tie-break with inverted ID descending
      list.sort((a, b) => {
        const cmp = a.createdAt.localeCompare(b.createdAt);
        if (cmp !== 0) return cmp;
        return b.id.localeCompare(a.id);
      });
      onMessages(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, 'messages');
      } catch {
        onError('Unable to sync messages right now. Please refresh or check permissions.');
      }
    }
  );
}

export async function sendChatMessage(
  params: {
    threadId: string;
    staffName: string;
    staffRole: 'STAFF' | 'ADMIN';
    text: string;
    photo?: CompressedPhotoResult | null;
  },
  membership: AgencyMembership
): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Authentication required to send messages.');
  if (membership.status !== 'Active') throw new Error('Your account is inactive.');

  const cleanText = params.text.trim().slice(0, MAX_TEXT_LENGTH);
  const photo = params.photo || null;

  if (!cleanText && !photo) {
    throw new Error('Enter a message or attach a photo before sending.');
  }

  const threadId = params.threadId.trim();
  if (!threadId || !/^[a-zA-Z0-9_\-]+$/.test(threadId)) {
    throw new Error('Invalid conversation thread.');
  }

  const messageId = makeReverseChronId('msg');
  const senderName = (membership.name || user.displayName || user.email || 'Member')
    .trim()
    .slice(0, 120);
  const staffName = (params.staffName || 'Staff Member').trim().slice(0, 120);

  const batch = writeBatch(db);
  const messagePayload: Record<string, unknown> = {
    id: messageId,
    agencyId: membership.agencyId,
    threadId,
    staffName,
    staffRole: params.staffRole,
    senderUid: user.uid,
    senderName,
    senderRole: membership.role,
    text: cleanText,
    hasPhoto: Boolean(photo),
    seen: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  let mediaId: string | undefined;
  if (photo) {
    if (!isSafeImageDataUrl(photo.dataUrl)) {
      throw new Error('Invalid photo format. Please attach a JPEG, PNG, or WebP image.');
    }
    mediaId = makeReverseChronId('med');
    messagePayload.mediaId = mediaId;
    messagePayload.mediaMimeType = photo.mimeType;
    messagePayload.mediaFileName = photo.fileName.slice(0, 140);
    messagePayload.mediaSizeBytes = photo.sizeBytes;

    batch.set(doc(db, 'message_media', mediaId), {
      id: mediaId,
      agencyId: membership.agencyId,
      threadId,
      messageId,
      senderUid: user.uid,
      mimeType: photo.mimeType,
      fileName: photo.fileName.slice(0, 140),
      width: photo.width,
      height: photo.height,
      sizeBytes: photo.sizeBytes,
      dataUrl: photo.dataUrl,
      createdAt: serverTimestamp(),
    });
  }

  batch.set(doc(db, 'messages', messageId), messagePayload);

  try {
    await batch.commit();
    if (mediaId && photo) {
      cacheMedia(mediaId, photo.dataUrl);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `messages/${messageId}`);
  }
}

export async function broadcastChatMessage(
  params: {
    recipients: Array<{ threadId: string; staffName: string; staffRole: 'STAFF' | 'ADMIN' }>;
    text: string;
    photo?: CompressedPhotoResult | null;
  },
  membership: AgencyMembership
): Promise<{ sentCount: number; failedNames: string[] }> {
  if (membership.role !== 'OWNER') {
    throw new Error('Only the Agency Owner can broadcast messages to staff.');
  }
  if (params.recipients.length === 0) {
    throw new Error('Select at least one staff member to send to.');
  }

  let sentCount = 0;
  const failedNames: string[] = [];
  const waveSize = 4;

  // Send in small concurrent waves so each batch remains tiny (well under Firestore's 20-doc-access rule cap)
  for (let i = 0; i < params.recipients.length; i += waveSize) {
    const wave = params.recipients.slice(i, i + waveSize);
    const results = await Promise.allSettled(
      wave.map((recipient) =>
        sendChatMessage(
          {
            threadId: recipient.threadId,
            staffName: recipient.staffName,
            staffRole: recipient.staffRole,
            text: params.text,
            photo: params.photo,
          },
          membership
        )
      )
    );
    results.forEach((res, idx) => {
      if (res.status === 'fulfilled') {
        sentCount += 1;
      } else {
        failedNames.push(wave[idx].staffName);
      }
    });
  }

  return { sentCount, failedNames };
}

export async function markMessagesAsSeen(
  messageIds: string[],
  membership: AgencyMembership
): Promise<void> {
  const user = auth.currentUser;
  if (!user || membership.status !== 'Active' || messageIds.length === 0) return;

  const uniqueIds = Array.from(new Set(messageIds));
  const seenByName = (membership.name || user.displayName || user.email || 'Member')
    .trim()
    .slice(0, 120);

  for (let i = 0; i < uniqueIds.length; i += SEEN_BATCH_CHUNK_SIZE) {
    const chunk = uniqueIds.slice(i, i + SEEN_BATCH_CHUNK_SIZE);
    const batch = writeBatch(db);
    chunk.forEach((id) => {
      batch.update(doc(db, 'messages', id), {
        seen: true,
        seenAt: serverTimestamp(),
        seenByUid: user.uid,
        seenByName,
        updatedAt: serverTimestamp(),
      });
    });

    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `messages/${chunk[0]}`);
    }
  }
}

export async function fetchMessageMedia(mediaId: string): Promise<string | null> {
  if (!mediaId) return null;
  const cached = mediaCache.get(mediaId);
  if (cached) return cached;

  const pending = inFlightMedia.get(mediaId);
  if (pending) return pending;

  const loader = (async () => {
    try {
      const snap = await getDoc(doc(db, 'message_media', mediaId));
      if (!snap.exists()) return null;
      const d = snap.data();
      if (!isSafeImageDataUrl(d.dataUrl)) return null;
      cacheMedia(mediaId, d.dataUrl);
      return d.dataUrl;
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `message_media/${mediaId}`);
    } finally {
      inFlightMedia.delete(mediaId);
    }
  })();

  inFlightMedia.set(mediaId, loader);
  return loader;
}
