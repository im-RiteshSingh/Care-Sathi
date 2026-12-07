import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AgencyMembership,
  AgencySettings,
  ChatMessage,
  StaffMember,
} from '../../types';
import {
  broadcastChatMessage,
  markMessagesAsSeen,
  sendChatMessage,
} from '../../services/messageService';
import {
  CompressedPhotoResult,
  compressPhotoForMessage,
  formatFileSize,
  isSafeImageDataUrl,
} from '../../services/imageUtils';
import { MessagePhoto } from './MessagePhoto';
import {
  ArrowLeft,
  Camera,
  Check,
  CheckCheck,
  Download,
  ImagePlus,
  Loader2,
  Megaphone,
  MessageSquare,
  Phone,
  Search,
  Send,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';

interface MessagesViewProps {
  membership: AgencyMembership;
  agencySettings: AgencySettings;
  staffList: StaffMember[];
  memberships: AgencyMembership[];
  messages: ChatMessage[];
}

interface ThreadContact {
  threadId: string;
  name: string;
  staffRole: 'STAFF' | 'ADMIN';
  roleLabel: string;
  phone?: string;
  shift?: string;
  accountActive: boolean;
  rosterStatus: string;
  lastMessage?: ChatMessage;
  unreadCount: number;
  totalCount: number;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CS';
  return parts
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

function formatMessageTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function formatDateHeading(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  if (sameDay(d, today)) return 'Today';
  if (sameDay(d, yesterday)) return 'Yesterday';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatListTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const today = new Date();
  const sameDay =
    d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() &&
    d.getDate() === today.getDate();

  if (sameDay) return formatMessageTime(iso);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function formatFullTimestamp(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export const MessagesView: React.FC<MessagesViewProps> = ({
  membership,
  agencySettings,
  staffList,
  memberships,
  messages,
}) => {
  const isOwner = membership.role === 'OWNER';
  const myThreadId =
    membership.role === 'STAFF'
      ? membership.staffId || ''
      : membership.role === 'ADMIN'
      ? membership.userId
      : '';

  // Navigation & filtering state (Owner 2-pane)
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedThreadId, setSelectedThreadId] = useState<string>('');
  const [mobileShowThread, setMobileShowThread] = useState<boolean>(false);
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [isPageVisible, setIsPageVisible] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.visibilityState === 'visible' : true
  );

  // Composer state
  const [draftText, setDraftText] = useState('');
  const [pendingPhoto, setPendingPhoto] = useState<CompressedPhotoResult | null>(null);
  const [compressingPhoto, setCompressingPhoto] = useState(false);
  const [sending, setSending] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  // Broadcast modal state (Owner only)
  const [showBroadcastModal, setShowBroadcastModal] = useState(false);
  const [broadcastSelectedIds, setBroadcastSelectedIds] = useState<string[]>([]);
  const [broadcastText, setBroadcastText] = useState('');
  const [broadcastPhoto, setBroadcastPhoto] = useState<CompressedPhotoResult | null>(null);
  const [broadcastCompressing, setBroadcastCompressing] = useState(false);
  const [broadcastSending, setBroadcastSending] = useState(false);
  const [broadcastError, setBroadcastError] = useState<string | null>(null);

  // Full-size photo lightbox
  const [lightbox, setLightbox] = useState<{ dataUrl: string; fileName: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const broadcastFileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inFlightSeenRef = useRef<Set<string>>(new Set());

  // Track desktop breakpoint & page visibility so seen receipts fire only when actually viewed
  useEffect(() => {
    const handleResize = () => setIsDesktop(window.innerWidth >= 768);
    const handleVisibility = () => setIsPageVisible(document.visibilityState === 'visible');
    window.addEventListener('resize', handleResize);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  // Group messages by threadId
  const messagesByThread = useMemo(() => {
    const grouped: Record<string, ChatMessage[]> = {};
    messages.forEach((m) => {
      if (!grouped[m.threadId]) grouped[m.threadId] = [];
      grouped[m.threadId].push(m);
    });
    return grouped;
  }, [messages]);

  // Build Owner's directory of staff & admin threads
  const ownerThreads = useMemo<ThreadContact[]>(() => {
    if (!isOwner) return [];
    const map = new Map<string, ThreadContact>();

    staffList.forEach((st) => {
      const threadMsgs = messagesByThread[st.id] || [];
      const unreadCount = threadMsgs.filter(
        (m) => m.senderUid !== membership.userId && !m.seen
      ).length;
      map.set(st.id, {
        threadId: st.id,
        name: st.name,
        staffRole: 'STAFF',
        roleLabel: st.type,
        phone: st.phone,
        shift: st.shift,
        accountActive: Boolean(st.userId) && st.status !== 'Inactive',
        rosterStatus: st.status,
        lastMessage: threadMsgs[threadMsgs.length - 1],
        unreadCount,
        totalCount: threadMsgs.length,
      });
    });

    memberships
      .filter((m) => m.role === 'ADMIN')
      .forEach((adm) => {
        const threadMsgs = messagesByThread[adm.userId] || [];
        const unreadCount = threadMsgs.filter(
          (m) => m.senderUid !== membership.userId && !m.seen
        ).length;
        map.set(adm.userId, {
          threadId: adm.userId,
          name: adm.name,
          staffRole: 'ADMIN',
          roleLabel: 'Operations Admin',
          accountActive: adm.status === 'Active',
          rosterStatus: adm.status,
          lastMessage: threadMsgs[threadMsgs.length - 1],
          unreadCount,
          totalCount: threadMsgs.length,
        });
      });

    // Include any thread present in message history whose roster doc may not be listed yet
    Object.entries(messagesByThread).forEach(([tid, threadMsgs]) => {
      if (map.has(tid) || threadMsgs.length === 0) return;
      const latest = threadMsgs[threadMsgs.length - 1];
      const unreadCount = threadMsgs.filter(
        (m) => m.senderUid !== membership.userId && !m.seen
      ).length;
      map.set(tid, {
        threadId: tid,
        name: latest.staffName || 'Staff Member',
        staffRole: latest.staffRole,
        roleLabel: latest.staffRole === 'ADMIN' ? 'Admin' : 'Staff',
        accountActive: true,
        rosterStatus: 'Active',
        lastMessage: latest,
        unreadCount,
        totalCount: threadMsgs.length,
      });
    });

    const list = Array.from(map.values());
    list.sort((a, b) => {
      if (a.unreadCount !== b.unreadCount) return b.unreadCount - a.unreadCount;
      const aTime = a.lastMessage?.createdAt || '';
      const bTime = b.lastMessage?.createdAt || '';
      if (aTime !== bTime) return bTime.localeCompare(aTime);
      if (a.accountActive !== b.accountActive) return a.accountActive ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    return list;
  }, [isOwner, staffList, memberships, messagesByThread, membership.userId]);

  // Keep selectedThreadId populated on desktop for Owner
  useEffect(() => {
    if (!isOwner) return;
    if (selectedThreadId && ownerThreads.some((t) => t.threadId === selectedThreadId)) return;
    if (ownerThreads.length > 0) {
      setSelectedThreadId(ownerThreads[0].threadId);
    } else {
      setSelectedThreadId('');
    }
  }, [isOwner, ownerThreads, selectedThreadId]);

  const filteredThreads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return ownerThreads;
    return ownerThreads.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.roleLabel.toLowerCase().includes(q) ||
        (t.phone && t.phone.toLowerCase().includes(q))
    );
  }, [ownerThreads, searchQuery]);

  const activeThreadId = isOwner ? selectedThreadId : myThreadId;
  const activeContact = isOwner
    ? ownerThreads.find((t) => t.threadId === selectedThreadId) || null
    : null;

  const activeMessages = useMemo(
    () => (activeThreadId ? messagesByThread[activeThreadId] || [] : []),
    [activeThreadId, messagesByThread]
  );

  // Auto-scroll to latest message when opening a thread or receiving/sending a new message
  const lastMessageId = activeMessages[activeMessages.length - 1]?.id || '';
  useEffect(() => {
    if (!activeThreadId) return;
    if (isOwner && !isDesktop && !mobileShowThread) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeThreadId, lastMessageId, isOwner, isDesktop, mobileShowThread]);

  // Automatically mark incoming unread messages in the actively viewed thread as SEEN
  const isThreadActivelyViewed =
    Boolean(activeThreadId) &&
    isPageVisible &&
    (!isOwner || isDesktop || mobileShowThread);

  useEffect(() => {
    if (!isThreadActivelyViewed) return;
    const toMark = activeMessages
      .filter(
        (m) =>
          m.senderUid !== membership.userId &&
          !m.seen &&
          !inFlightSeenRef.current.has(m.id)
      )
      .map((m) => m.id);

    if (toMark.length === 0) return;

    toMark.forEach((id) => inFlightSeenRef.current.add(id));

    markMessagesAsSeen(toMark, membership).catch(() => {
      // Allow retry if transient error occurred
      toMark.forEach((id) => inFlightSeenRef.current.delete(id));
    });
  }, [isThreadActivelyViewed, activeMessages, membership]);

  // Clean up in-flight seen IDs once Firestore reflects seen === true
  useEffect(() => {
    messages.forEach((m) => {
      if (m.seen && inFlightSeenRef.current.has(m.id)) {
        inFlightSeenRef.current.delete(m.id);
      }
    });
  }, [messages]);

  // Auto-dismiss transient success banner
  useEffect(() => {
    if (!successBanner) return;
    const timer = window.setTimeout(() => setSuccessBanner(null), 4500);
    return () => window.clearTimeout(timer);
  }, [successBanner]);

  const handleSelectPhotoFile = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'thread' | 'broadcast'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (target === 'thread') {
      setErrorBanner(null);
      setCompressingPhoto(true);
      try {
        const compressed = await compressPhotoForMessage(file);
        setPendingPhoto(compressed);
      } catch (err) {
        setErrorBanner(err instanceof Error ? err.message : 'Unable to process photo.');
      } finally {
        setCompressingPhoto(false);
      }
    } else {
      setBroadcastError(null);
      setBroadcastCompressing(true);
      try {
        const compressed = await compressPhotoForMessage(file);
        setBroadcastPhoto(compressed);
      } catch (err) {
        setBroadcastError(err instanceof Error ? err.message : 'Unable to process photo.');
      } finally {
        setBroadcastCompressing(false);
      }
    }
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (sending || compressingPhoto) return;
    if (!activeThreadId) return;

    const cleanText = draftText.trim();
    if (!cleanText && !pendingPhoto) return;

    setErrorBanner(null);
    setSending(true);
    try {
      await sendChatMessage(
        {
          threadId: activeThreadId,
          staffName: isOwner ? activeContact?.name || 'Staff Member' : membership.name,
          staffRole: isOwner
            ? activeContact?.staffRole || 'STAFF'
            : membership.role === 'ADMIN'
            ? 'ADMIN'
            : 'STAFF',
          text: cleanText,
          photo: pendingPhoto,
        },
        membership
      );
      setDraftText('');
      setPendingPhoto(null);
    } catch (err) {
      setErrorBanner(
        err instanceof Error
          ? err.message.startsWith('{')
            ? 'Permission denied or network error while sending message. Please try again.'
            : err.message
          : 'Failed to send message.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleOpenBroadcast = () => {
    const defaultIds = ownerThreads
      .filter((t) => t.rosterStatus !== 'Inactive')
      .map((t) => t.threadId);
    setBroadcastSelectedIds(defaultIds);
    setBroadcastText('');
    setBroadcastPhoto(null);
    setBroadcastError(null);
    setShowBroadcastModal(true);
  };

  const handleToggleBroadcastRecipient = (threadId: string) => {
    setBroadcastSelectedIds((prev) =>
      prev.includes(threadId) ? prev.filter((id) => id !== threadId) : [...prev, threadId]
    );
  };

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (broadcastSending || broadcastCompressing) return;

    const cleanText = broadcastText.trim();
    if (!cleanText && !broadcastPhoto) {
      setBroadcastError('Enter a message or attach a photo before sending.');
      return;
    }

    const recipients = ownerThreads
      .filter((t) => broadcastSelectedIds.includes(t.threadId))
      .map((t) => ({
        threadId: t.threadId,
        staffName: t.name,
        staffRole: t.staffRole,
      }));

    if (recipients.length === 0) {
      setBroadcastError('Select at least one staff member.');
      return;
    }

    setBroadcastError(null);
    setBroadcastSending(true);
    try {
      const result = await broadcastChatMessage(
        {
          recipients,
          text: cleanText,
          photo: broadcastPhoto,
        },
        membership
      );
      setShowBroadcastModal(false);
      setBroadcastText('');
      setBroadcastPhoto(null);
      if (result.failedNames.length > 0) {
        setErrorBanner(
          `Sent to ${result.sentCount} staff. Could not deliver to: ${result.failedNames.join(', ')}.`
        );
      } else {
        setSuccessBanner(
          `Message delivered to ${result.sentCount} ${
            result.sentCount === 1 ? 'staff member' : 'staff members'
          }. You can track who has seen it in each chat.`
        );
      }
    } catch (err) {
      setBroadcastError(err instanceof Error ? err.message : 'Unable to send broadcast message.');
    } finally {
      setBroadcastSending(false);
    }
  };

  const handleComposerKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && isDesktop) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  // Group active thread messages with date dividers
  const groupedMessages = useMemo(() => {
    const items: Array<
      | { kind: 'date'; key: string; label: string }
      | { kind: 'msg'; key: string; message: ChatMessage }
    > = [];
    let lastHeading = '';
    activeMessages.forEach((m) => {
      const heading = formatDateHeading(m.createdAt);
      if (heading && heading !== lastHeading) {
        items.push({ kind: 'date', key: `date-${heading}-${m.id}`, label: heading });
        lastHeading = heading;
      }
      items.push({ kind: 'msg', key: m.id, message: m });
    });
    return items;
  }, [activeMessages]);

  const totalUnread = useMemo(
    () => messages.filter((m) => m.senderUid !== membership.userId && !m.seen).length,
    [messages, membership.userId]
  );

  // Staff edge case: unlinked staff profile
  if (!isOwner && !myThreadId) {
    return (
      <div className="max-w-xl mx-auto p-8 bg-white border border-neutral-200 rounded-2xl text-center space-y-2">
        <MessageSquare className="w-8 h-8 text-neutral-300 mx-auto" />
        <h2 className="text-sm font-bold text-neutral-900">Messaging Profile Not Linked</h2>
        <p className="text-xs text-neutral-500">
          Your account is not yet linked to a staff roster profile. Please contact your Agency Owner.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 overflow-x-hidden">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-bold text-neutral-900 tracking-tight flex items-center gap-2">
            <span>{isOwner ? 'Staff Messages' : 'Message Agency Owner'}</span>
            {totalUnread > 0 && (
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-teal-800 text-white tabular-nums">
                {totalUnread} unread
              </span>
            )}
          </h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            {isOwner
              ? 'Send and receive direct text messages or photos with your staff. Seen status updates live.'
              : `Private two-way chat with ${agencySettings.agencyName || membership.agencyName} owner. Share updates or photos anytime.`}
          </p>
        </div>

        {isOwner && ownerThreads.length > 0 && (
          <button
            type="button"
            onClick={handleOpenBroadcast}
            className="min-h-[40px] px-3.5 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-xl shadow-xs transition-colors flex items-center gap-2 cursor-pointer shrink-0"
          >
            <Megaphone className="w-3.5 h-3.5" />
            <span>Send to All Staff</span>
          </button>
        )}
      </div>

      {successBanner && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 text-xs flex items-center justify-between gap-2">
          <span className="font-medium">{successBanner}</span>
          <button
            type="button"
            onClick={() => setSuccessBanner(null)}
            className="text-emerald-700 hover:text-emerald-950 font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {errorBanner && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-center justify-between gap-2">
          <span className="font-medium">{errorBanner}</span>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            className="text-rose-600 hover:text-rose-900 font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Main Chat Container */}
      <div
        className={`bg-white border border-neutral-200 rounded-2xl shadow-xs overflow-hidden flex h-[calc(100vh-225px)] min-h-[480px] max-h-[780px] ${
          isOwner ? '' : 'max-w-3xl mx-auto'
        }`}
      >
        {/* LEFT PANE: Owner's Staff Conversation Directory */}
        {isOwner && (
          <div
            className={`${
              mobileShowThread ? 'hidden md:flex' : 'flex'
            } w-full md:w-80 lg:w-96 flex-col border-r border-neutral-200 bg-neutral-50/40 shrink-0 min-w-0`}
          >
            {/* Search bar */}
            <div className="p-3 border-b border-neutral-200 bg-white">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search staff by name, role, or phone..."
                  className="w-full pl-8 pr-3 py-2 text-xs bg-neutral-50 border border-neutral-200 rounded-lg focus:outline-hidden focus:ring-1 focus:ring-teal-700 focus:bg-white"
                />
              </div>
            </div>

            {/* Thread List */}
            <div className="flex-1 overflow-y-auto divide-y divide-neutral-100">
              {filteredThreads.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <Users className="w-7 h-7 text-neutral-300 mx-auto" />
                  <div className="text-xs font-semibold text-neutral-700">
                    {ownerThreads.length === 0 ? 'No staff added yet' : 'No matching staff found'}
                  </div>
                  <p className="text-[11px] text-neutral-500">
                    {ownerThreads.length === 0
                      ? 'Add or invite caregivers from Staff & Roster to start messaging.'
                      : 'Try searching with a different name or role.'}
                  </p>
                </div>
              ) : (
                filteredThreads.map((thread) => {
                  const isSelected = thread.threadId === selectedThreadId;
                  const last = thread.lastMessage;
                  const lastFromMe = last && last.senderUid === membership.userId;

                  return (
                    <button
                      key={thread.threadId}
                      type="button"
                      onClick={() => {
                        setSelectedThreadId(thread.threadId);
                        setMobileShowThread(true);
                        setErrorBanner(null);
                      }}
                      className={`w-full text-left p-3.5 transition-colors flex items-start gap-3 cursor-pointer ${
                        isSelected
                          ? 'bg-teal-50/90 border-l-3 border-l-teal-800'
                          : 'bg-white hover:bg-neutral-50 border-l-3 border-l-transparent'
                      }`}
                    >
                      <div className="relative shrink-0">
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold ${
                            isSelected
                              ? 'bg-teal-800 text-white'
                              : 'bg-neutral-200 text-neutral-700'
                          }`}
                        >
                          {getInitials(thread.name)}
                        </div>
                        {thread.accountActive && (
                          <span
                            className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white"
                            title="Account activated"
                          />
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-neutral-900 truncate">
                            {thread.name}
                          </span>
                          {last && (
                            <span
                              className={`text-[10px] shrink-0 tabular-nums ${
                                thread.unreadCount > 0
                                  ? 'text-teal-800 font-bold'
                                  : 'text-neutral-400'
                              }`}
                            >
                              {formatListTime(last.createdAt)}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-[10px] font-medium text-teal-800 bg-teal-50 border border-teal-100 px-1.5 py-0.2 rounded">
                            {thread.roleLabel}
                          </span>
                          {!thread.accountActive && thread.rosterStatus !== 'Inactive' && (
                            <span className="text-[10px] text-amber-700 truncate">
                              Invite pending
                            </span>
                          )}
                          {thread.rosterStatus === 'Inactive' && (
                            <span className="text-[10px] text-neutral-400">Inactive</span>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 mt-1.5">
                          <div className="flex items-center gap-1 min-w-0 text-[11px] text-neutral-500">
                            {lastFromMe &&
                              (last.seen ? (
                                <CheckCheck
                                  className="w-3.5 h-3.5 text-teal-700 shrink-0"
                                  aria-label="Seen"
                                />
                              ) : (
                                <Check
                                  className="w-3.5 h-3.5 text-neutral-400 shrink-0"
                                  aria-label="Sent"
                                />
                              ))}
                            <span
                              className={`truncate ${
                                thread.unreadCount > 0 ? 'font-semibold text-neutral-900' : ''
                              }`}
                            >
                              {last
                                ? last.hasPhoto && !last.text
                                  ? 'Photo attachment'
                                  : last.hasPhoto
                                  ? `Photo · ${last.text}`
                                  : last.text
                                : 'No messages yet — tap to start'}
                            </span>
                          </div>

                          {thread.unreadCount > 0 && (
                            <span className="px-1.5 py-0.5 min-w-[20px] text-center text-[10px] font-bold rounded-full bg-teal-800 text-white tabular-nums shrink-0">
                              {thread.unreadCount}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* RIGHT PANE: Active Conversation Thread */}
        <div
          className={`${
            isOwner && !mobileShowThread ? 'hidden md:flex' : 'flex'
          } flex-1 flex-col min-w-0 bg-neutral-50/50`}
        >
          {isOwner && !activeContact ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-100 flex items-center justify-center">
                <MessageSquare className="w-6 h-6 text-teal-800" />
              </div>
              <h2 className="text-sm font-bold text-neutral-900">Select a Staff Member</h2>
              <p className="text-xs text-neutral-500 max-w-xs">
                Choose a caregiver or admin from the list to view photos, send instructions, and
                track seen status.
              </p>
            </div>
          ) : (
            <>
              {/* Thread Header */}
              <div className="px-4 py-3 bg-white border-b border-neutral-200 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => setMobileShowThread(false)}
                      className="md:hidden p-1.5 -ml-1 text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 rounded-lg cursor-pointer shrink-0"
                      aria-label="Back to staff list"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                  )}

                  <div className="w-9 h-9 rounded-full bg-teal-800 text-white flex items-center justify-center text-xs font-bold shrink-0">
                    {isOwner
                      ? getInitials(activeContact?.name || 'ST')
                      : getInitials(agencySettings.agencyName || 'CS')}
                  </div>

                  <div className="min-w-0">
                    <div className="text-sm font-bold text-neutral-900 truncate flex items-center gap-1.5">
                      <span>
                        {isOwner
                          ? activeContact?.name
                          : `${agencySettings.agencyName || membership.agencyName} Owner`}
                      </span>
                    </div>
                    <div className="text-[11px] text-neutral-500 truncate flex items-center gap-1.5">
                      {isOwner ? (
                        <>
                          <span className="text-teal-800 font-medium">
                            {activeContact?.roleLabel}
                          </span>
                          {activeContact?.shift && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{activeContact.shift}</span>
                            </>
                          )}
                          {!activeContact?.accountActive &&
                            activeContact?.rosterStatus !== 'Inactive' && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-amber-700 font-medium">
                                  Will see once invite accepted
                                </span>
                              </>
                            )}
                        </>
                      ) : (
                        <span className="flex items-center gap-1 text-teal-800 font-medium">
                          <ShieldCheck className="w-3 h-3 shrink-0" />
                          <span>Private direct chat · Seen status enabled</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Quick Call Action */}
                {isOwner && activeContact?.phone && (
                  <a
                    href={`tel:${activeContact.phone}`}
                    className="px-3 py-1.5 text-xs font-semibold text-teal-900 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg flex items-center gap-1.5 shrink-0 transition-colors"
                  >
                    <Phone className="w-3.5 h-3.5 text-teal-800" />
                    <span className="hidden sm:inline">{activeContact.phone}</span>
                    <span className="sm:hidden">Call</span>
                  </a>
                )}

                {!isOwner && agencySettings.emergencyHotline && (
                  <a
                    href={`tel:${agencySettings.emergencyHotline}`}
                    className="px-3 py-1.5 text-xs font-semibold text-teal-900 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg flex items-center gap-1.5 shrink-0 transition-colors"
                  >
                    <Phone className="w-3.5 h-3.5 text-teal-800" />
                    <span className="hidden sm:inline">Hotline</span>
                  </a>
                )}
              </div>

              {/* Scrollable Messages Area */}
              <div className="flex-1 overflow-y-auto px-3 sm:px-5 py-4 space-y-3">
                {groupedMessages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center py-10 space-y-2.5">
                    <div className="w-12 h-12 rounded-2xl bg-white border border-neutral-200 flex items-center justify-center shadow-2xs">
                      <MessageSquare className="w-5 h-5 text-teal-800" />
                    </div>
                    <div className="text-xs font-bold text-neutral-800">
                      {isOwner
                        ? `Start a conversation with ${activeContact?.name}`
                        : 'Send a message or photo to the Owner'}
                    </div>
                    <p className="text-[11px] text-neutral-500 max-w-xs leading-relaxed">
                      Share operational updates, visit photos, receipts, or quick instructions.
                      Messages automatically show when the recipient has seen them.
                    </p>
                  </div>
                ) : (
                  groupedMessages.map((item) => {
                    if (item.kind === 'date') {
                      return (
                        <div key={item.key} className="flex items-center justify-center py-1.5">
                          <span className="px-2.5 py-0.5 text-[10px] font-semibold text-neutral-500 bg-neutral-200/70 rounded-md">
                            {item.label}
                          </span>
                        </div>
                      );
                    }

                    const msg = item.message;
                    const isOutgoing = msg.senderUid === membership.userId;

                    return (
                      <div
                        key={item.key}
                        className={`flex flex-col ${isOutgoing ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[85%] sm:max-w-[74%] rounded-2xl px-3.5 py-2.5 shadow-2xs space-y-2 ${
                            isOutgoing
                              ? 'bg-teal-800 text-white rounded-br-md'
                              : 'bg-white border border-neutral-200 text-neutral-900 rounded-bl-md'
                          }`}
                        >
                          {!isOutgoing && (
                            <div className="text-[10px] font-bold text-teal-800 flex items-center gap-1">
                              <span>{msg.senderName}</span>
                              <span className="text-neutral-400 font-normal">
                                ({msg.senderRole === 'OWNER' ? 'Owner' : msg.senderRole === 'ADMIN' ? 'Admin' : 'Staff'})
                              </span>
                            </div>
                          )}

                          {msg.hasPhoto && msg.mediaId && (
                            <MessagePhoto
                              mediaId={msg.mediaId}
                              fileName={msg.mediaFileName}
                              sizeBytes={msg.mediaSizeBytes}
                              isOutgoing={isOutgoing}
                              onOpenLightbox={(dataUrl, fileName) =>
                                setLightbox({ dataUrl, fileName })
                              }
                            />
                          )}

                          {msg.text && (
                            <p className="text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap break-words">
                              {msg.text}
                            </p>
                          )}

                          {/* Timestamp + Seen Status Row */}
                          <div
                            className={`flex items-center justify-end gap-1.5 text-[10px] tabular-nums ${
                              isOutgoing ? 'text-teal-100/90' : 'text-neutral-400'
                            }`}
                          >
                            <span>{formatMessageTime(msg.createdAt)}</span>

                            {isOutgoing &&
                              (msg.seen ? (
                                <span
                                  className="inline-flex items-center gap-1 text-emerald-200 font-semibold"
                                  title={
                                    msg.seenAt
                                      ? `Seen by ${msg.seenByName || 'recipient'} on ${formatFullTimestamp(msg.seenAt)}`
                                      : 'Seen'
                                  }
                                >
                                  <CheckCheck className="w-3.5 h-3.5" />
                                  <span>
                                    Seen{msg.seenAt ? ` · ${formatMessageTime(msg.seenAt)}` : ''}
                                  </span>
                                </span>
                              ) : (
                                <span
                                  className="inline-flex items-center gap-0.5 text-teal-200/80"
                                  title="Delivered — waiting to be seen"
                                >
                                  <Check className="w-3 h-3" />
                                  <span>Sent</span>
                                </span>
                              ))}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Pending Photo Preview Strip */}
              {(compressingPhoto || pendingPhoto) && (
                <div className="px-4 py-2.5 bg-teal-50/80 border-t border-teal-200/80 flex items-center justify-between gap-3">
                  {compressingPhoto ? (
                    <div className="flex items-center gap-2 text-xs text-teal-900">
                      <Loader2 className="w-4 h-4 animate-spin text-teal-800" />
                      <span>Optimizing photo for fast sending...</span>
                    </div>
                  ) : pendingPhoto ? (
                    <>
                      <div className="flex items-center gap-3 min-w-0">
                        {isSafeImageDataUrl(pendingPhoto.dataUrl) && (
                          <img
                            src={pendingPhoto.dataUrl}
                            alt={pendingPhoto.fileName}
                            className="w-12 h-12 rounded-lg object-cover border border-teal-200 shrink-0"
                          />
                        )}
                        <div className="min-w-0 text-xs">
                          <div className="font-semibold text-teal-950 truncate">
                            {pendingPhoto.fileName}
                          </div>
                          <div className="text-[11px] text-teal-800 tabular-nums">
                            {pendingPhoto.width}×{pendingPhoto.height} ·{' '}
                            {formatFileSize(pendingPhoto.sizeBytes)} ready to send
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPendingPhoto(null)}
                        className="p-1.5 text-teal-800 hover:text-rose-700 hover:bg-white rounded-lg transition-colors cursor-pointer shrink-0"
                        title="Remove photo"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </>
                  ) : null}
                </div>
              )}

              {/* Message Composer Bar */}
              <form
                onSubmit={handleSendMessage}
                className="p-3 bg-white border-t border-neutral-200 flex items-end gap-2 shrink-0"
              >
                {/* Hidden File Inputs */}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/*"
                  onChange={(e) => handleSelectPhotoFile(e, 'thread')}
                  className="hidden"
                />
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => handleSelectPhotoFile(e, 'thread')}
                  className="hidden"
                />

                <button
                  type="button"
                  disabled={compressingPhoto || sending}
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center text-neutral-600 hover:text-teal-800 hover:bg-teal-50 border border-neutral-200 rounded-xl transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                  title="Attach photo from gallery"
                >
                  <ImagePlus className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  disabled={compressingPhoto || sending}
                  onClick={() => cameraInputRef.current?.click()}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center text-neutral-600 hover:text-teal-800 hover:bg-teal-50 border border-neutral-200 rounded-xl transition-colors cursor-pointer disabled:opacity-50 shrink-0 sm:hidden"
                  title="Take a photo with camera"
                >
                  <Camera className="w-4 h-4" />
                </button>

                <div className="flex-1 min-w-0">
                  <textarea
                    rows={1}
                    maxLength={2000}
                    value={draftText}
                    onChange={(e) => setDraftText(e.target.value)}
                    onKeyDown={handleComposerKeyDown}
                    placeholder={
                      pendingPhoto
                        ? 'Add a caption (optional)...'
                        : isOwner
                        ? `Message ${activeContact?.name || 'staff'}...`
                        : 'Write a message to the owner...'
                    }
                    className="w-full min-h-[44px] max-h-28 px-3.5 py-2.5 text-xs sm:text-sm border border-neutral-200 bg-neutral-50 focus:bg-white rounded-xl resize-none focus:outline-hidden focus:ring-1 focus:ring-teal-700 leading-snug"
                  />
                </div>

                <button
                  type="submit"
                  disabled={
                    sending || compressingPhoto || (!draftText.trim() && !pendingPhoto)
                  }
                  className="min-h-[44px] px-4 py-2.5 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
                >
                  {sending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span className="hidden sm:inline">Send</span>
                    </>
                  )}
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      {/* ============================================================ */}
      {/* FULL-SIZE PHOTO LIGHTBOX MODAL                               */}
      {/* ============================================================ */}
      {lightbox && isSafeImageDataUrl(lightbox.dataUrl) && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex flex-col p-4"
          onClick={() => setLightbox(null)}
        >
          <div
            className="flex items-center justify-between gap-3 max-w-5xl w-full mx-auto pb-3"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="text-xs font-medium text-white truncate">
              {lightbox.fileName}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={lightbox.dataUrl}
                download={lightbox.fileName}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-600 rounded-lg flex items-center gap-1.5 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </a>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                className="p-1.5 text-neutral-300 hover:text-white hover:bg-white/10 rounded-lg cursor-pointer"
                aria-label="Close photo preview"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
          <div className="flex-1 flex items-center justify-center min-h-0">
            <img
              src={lightbox.dataUrl}
              alt={lightbox.fileName}
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-[82vh] object-contain rounded-xl shadow-2xl"
            />
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* OWNER BROADCAST TO MULTIPLE / ALL STAFF MODAL                */}
      {/* ============================================================ */}
      {isOwner && showBroadcastModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white border border-neutral-200 rounded-2xl shadow-xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-100">
              <div className="flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-teal-800" />
                <div>
                  <h3 className="text-sm font-bold text-neutral-900">Send to Staff</h3>
                  <p className="text-[11px] text-neutral-500">
                    Each staff member receives a private message with individual Seen tracking.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowBroadcastModal(false)}
                className="p-1.5 text-neutral-400 hover:text-neutral-700 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSendBroadcast}
              className="p-5 space-y-4 overflow-y-auto text-xs"
            >
              {broadcastError && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-[11px]">
                  {broadcastError}
                </div>
              )}

              {/* Recipient Checklist */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-neutral-800">
                    Recipients ({broadcastSelectedIds.length} of {ownerThreads.length})
                  </label>
                  <div className="flex items-center gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() =>
                        setBroadcastSelectedIds(ownerThreads.map((t) => t.threadId))
                      }
                      className="text-teal-800 font-semibold hover:underline cursor-pointer"
                    >
                      Select all
                    </button>
                    <span className="text-neutral-300">|</span>
                    <button
                      type="button"
                      onClick={() => setBroadcastSelectedIds([])}
                      className="text-neutral-500 hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                <div className="max-h-40 overflow-y-auto border border-neutral-200 rounded-xl divide-y divide-neutral-100">
                  {ownerThreads.map((t) => {
                    const checked = broadcastSelectedIds.includes(t.threadId);
                    return (
                      <label
                        key={t.threadId}
                        className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-neutral-50 cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => handleToggleBroadcastRecipient(t.threadId)}
                            className="accent-teal-800 rounded"
                          />
                          <span className="font-medium text-neutral-900 truncate">
                            {t.name}
                          </span>
                          <span className="text-[10px] text-neutral-500 shrink-0">
                            {t.roleLabel}
                          </span>
                        </div>
                        {t.accountActive ? (
                          <UserCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        ) : (
                          <span className="text-[10px] text-amber-700 shrink-0">Pending</span>
                        )}
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Message text */}
              <div className="space-y-1.5">
                <label className="font-semibold text-neutral-800 block">Message</label>
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={broadcastText}
                  onChange={(e) => setBroadcastText(e.target.value)}
                  placeholder="Write an announcement, shift reminder, or photo caption..."
                  className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl focus:outline-hidden focus:ring-1 focus:ring-teal-700"
                />
              </div>

              {/* Optional Photo */}
              <div className="space-y-2">
                <input
                  ref={broadcastFileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/*"
                  onChange={(e) => handleSelectPhotoFile(e, 'broadcast')}
                  className="hidden"
                />

                {broadcastPhoto ? (
                  <div className="p-2.5 bg-teal-50 border border-teal-200 rounded-xl flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {isSafeImageDataUrl(broadcastPhoto.dataUrl) && (
                        <img
                          src={broadcastPhoto.dataUrl}
                          alt={broadcastPhoto.fileName}
                          className="w-11 h-11 rounded-lg object-cover border border-teal-200 shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="font-semibold text-teal-950 truncate">
                          {broadcastPhoto.fileName}
                        </div>
                        <div className="text-[10px] text-teal-800 tabular-nums">
                          {formatFileSize(broadcastPhoto.sizeBytes)}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setBroadcastPhoto(null)}
                      className="p-1 text-teal-800 hover:text-rose-700 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={broadcastCompressing}
                    onClick={() => broadcastFileInputRef.current?.click()}
                    className="w-full py-2.5 px-3 border border-dashed border-neutral-300 hover:border-teal-700 hover:bg-teal-50/40 rounded-xl text-neutral-700 font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    {broadcastCompressing ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-teal-800" />
                        <span>Optimizing photo...</span>
                      </>
                    ) : (
                      <>
                        <ImagePlus className="w-4 h-4 text-teal-800" />
                        <span>Attach Photo (Optional)</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowBroadcastModal(false)}
                  className="px-4 py-2 text-xs font-medium text-neutral-600 hover:text-neutral-900 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    broadcastSending ||
                    broadcastCompressing ||
                    broadcastSelectedIds.length === 0 ||
                    (!broadcastText.trim() && !broadcastPhoto)
                  }
                  className="px-4 py-2.5 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-xl flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
                >
                  {broadcastSending ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Sending...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>
                        Send to {broadcastSelectedIds.length}{' '}
                        {broadcastSelectedIds.length === 1 ? 'Person' : 'People'}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
