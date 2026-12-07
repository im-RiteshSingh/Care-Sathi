import React, { useState } from 'react';
import { Appointment, StaffMember, AppointmentStatus } from '../../types';
import { getTodayDateStr, getDisplayTodayLabel } from '../../services/validation';
import { 
  Phone, 
  MapPin, 
  Clock, 
  CheckCircle2, 
  Play, 
  AlertTriangle, 
  FileText, 
  Navigation, 
  Calendar,
  X,
  ChevronRight,
  ShieldAlert,
  UserCheck,
  UserX,
  Check,
  ExternalLink,
  AlertCircle,
  MessageSquare,
  Send,
  History
} from 'lucide-react';

interface CaregiverPortalViewProps {
  appointments: Appointment[];
  staffList: StaffMember[];
  currentStaffId: string;
  onChangeActiveStaff?: (staffId: string) => void;
  onUpdateStatus: (id: string, status: AppointmentStatus, additional?: Partial<Appointment>) => Promise<void> | void;
  onOpenMessages?: () => void;
  unreadMessagesCount?: number;
}

type TabType = 'today' | 'upcoming' | 'completed';

export const CaregiverPortalView: React.FC<CaregiverPortalViewProps> = ({
  appointments,
  staffList,
  currentStaffId,
  onUpdateStatus,
  onOpenMessages,
  unreadMessagesCount = 0,
}) => {
  const TODAY_STR = getTodayDateStr();
  const [activeTab, setActiveTab] = useState<TabType>('today');
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Modal states for visit lifecycle
  const [completeModalApt, setCompleteModalApt] = useState<Appointment | null>(null);
  const [completionNote, setCompletionNote] = useState('');

  const [issueModalApt, setIssueModalApt] = useState<Appointment | null>(null);
  const [issueCategory, setIssueCategory] = useState('Traffic / Route Delay');
  const [issueDetail, setIssueDetail] = useState('');

  const [noShowModalApt, setNoShowModalApt] = useState<Appointment | null>(null);
  const [noShowType, setNoShowType] = useState<'No-show' | 'Cancelled'>('No-show');
  const [noShowReason, setNoShowReason] = useState('');

  // Identify authenticated staff member
  const currentStaff = staffList.find((s) => s.id === currentStaffId) || staffList[0];

  // Caregivers see ONLY appointments assigned to their authenticated account
  const myAppointments = currentStaff
    ? appointments
        .filter((a) => a.caregiverId === currentStaff.id)
        .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime))
    : [];

  // Partition visits for this caregiver
  const todayVisits = myAppointments.filter((a) => a.date === TODAY_STR);
  const upcomingVisits = myAppointments.filter((a) => a.date > TODAY_STR && a.status !== 'Cancelled');
  const pastCompletedVisits = myAppointments.filter(
    (a) => a.status === 'Completed' || (a.date < TODAY_STR && a.status !== 'Cancelled')
  );

  // Time formatters
  const formatTime12 = (timeStr: string) => {
    if (!timeStr) return '';
    const [h, m] = timeStr.split(':').map(Number);
    if (isNaN(h)) return timeStr;
    const ampm = h >= 12 ? 'PM' : 'AM';
    const hour12 = h % 12 || 12;
    return `${hour12}:${m < 10 ? '0' + m : m} ${ampm}`;
  };

  const formatIsoTime = (isoStr?: string) => {
    if (!isoStr) return '';
    try {
      const d = new Date(isoStr);
      return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
    } catch {
      return isoStr;
    }
  };

  // --- LIFECYCLE ACTION 1: START VISIT ---
  const handleStartVisit = async (apt: Appointment) => {
    setActionError(null);
    setSubmitting(true);
    try {
      const nowIso = new Date().toISOString();
      await onUpdateStatus(apt.id, 'In Progress', {
        startedAt: nowIso,
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to start visit.');
    } finally {
      setSubmitting(false);
    }
  };

  // --- LIFECYCLE ACTION 2: COMPLETE VISIT ---
  const handleOpenCompleteModal = (apt: Appointment) => {
    setCompleteModalApt(apt);
    setCompletionNote(apt.visitNotes || '');
  };

  const handleSaveComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completeModalApt) return;
    setActionError(null);
    setSubmitting(true);
    try {
      const nowIso = new Date().toISOString();
      const finalNote = completionNote.trim() || 'Visit completed as scheduled according to service directives.';
      await onUpdateStatus(completeModalApt.id, 'Completed', {
        completedAt: nowIso,
        visitNotes: finalNote,
      });
      setCompleteModalApt(null);
      setCompletionNote('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to complete visit.');
    } finally {
      setSubmitting(false);
    }
  };

  // Quick suggestion chips for operational completion notes
  const quickNotes = [
    'Care session completed smoothly',
    'Patient comfortable and resting',
    'Routine nursing care completed',
    'Next visit confirmed with family',
  ];

  const handleAppendQuickNote = (note: string) => {
    setCompletionNote((prev) => (prev ? `${prev}. ${note}` : note));
  };

  // --- LIFECYCLE ACTION 3: REPORT FIELD ISSUE ---
  const handleOpenIssueModal = (apt: Appointment) => {
    setIssueModalApt(apt);
    setIssueCategory('Traffic / Route Delay');
    setIssueDetail(apt.reportedIssue || '');
  };

  const handleSaveIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!issueModalApt) return;
    setActionError(null);
    setSubmitting(true);
    try {
      const nowIso = new Date().toISOString();
      const formattedIssue = `[${issueCategory}]: ${issueDetail.trim() || 'Operational delay noted.'}`;
      await onUpdateStatus(issueModalApt.id, issueModalApt.status, {
        reportedIssue: formattedIssue,
        reportedIssueAt: nowIso,
      });
      setIssueModalApt(null);
      setIssueDetail('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to submit field issue.');
    } finally {
      setSubmitting(false);
    }
  };

  // --- LIFECYCLE ACTION 4: NO-SHOW OR UNABLE TO COMPLETE ---
  const handleOpenNoShowModal = (apt: Appointment) => {
    setNoShowModalApt(apt);
    setNoShowType('No-show');
    setNoShowReason('');
  };

  const handleSaveNoShow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noShowModalApt) return;
    setActionError(null);
    setSubmitting(true);
    try {
      const nowIso = new Date().toISOString();
      const reasonText =
        noShowReason.trim() ||
        (noShowType === 'No-show'
          ? 'Patient was not present or reachable at residence.'
          : 'Visit could not be performed due to field obstacle.');

      if (noShowType === 'No-show') {
        await onUpdateStatus(noShowModalApt.id, 'No-show', {
          noShowAt: nowIso,
          notes: `${noShowModalApt.notes || ''} [NO-SHOW]: ${reasonText}`.trim(),
        });
      } else {
        await onUpdateStatus(noShowModalApt.id, 'Cancelled', {
          cancelledAt: nowIso,
          notes: `${noShowModalApt.notes || ''} [UNABLE TO COMPLETE]: ${reasonText}`.trim(),
        });
      }

      setNoShowModalApt(null);
      setNoShowReason('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update visit status.');
    } finally {
      setSubmitting(false);
    }
  };

  // Status visual styles
  const getStatusBadge = (status: AppointmentStatus) => {
    switch (status) {
      case 'Completed':
        return 'text-emerald-800 bg-emerald-50 border-emerald-200';
      case 'In Progress':
        return 'text-blue-800 bg-blue-50 border-blue-200';
      case 'Confirmed':
        return 'text-teal-800 bg-teal-50 border-teal-200';
      case 'Scheduled':
        return 'text-amber-800 bg-amber-50 border-amber-200';
      case 'Cancelled':
      case 'No-show':
        return 'text-rose-800 bg-rose-50 border-rose-200';
      default:
        return 'text-neutral-700 bg-neutral-100 border-neutral-200';
    }
  };

  return (
    <div className="w-full max-w-xl mx-auto space-y-4 pb-12">
      {actionError && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-center justify-between">
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError(null)} className="font-bold ml-2">
            ✕
          </button>
        </div>
      )}

      {/* Caregiver Authenticated Account Banner (Production Mode: No Simulated Dropdown) */}
      <div className="p-4 bg-teal-900 text-white rounded-2xl shadow-sm space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-teal-800 border-2 border-teal-700 flex items-center justify-center font-bold text-base text-white shrink-0">
            {currentStaff
              ? currentStaff.name
                  .split(' ')
                  .map((n) => n[0])
                  .slice(0, 2)
                  .join('')
              : 'CG'}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-[11px] text-teal-300 font-semibold tracking-wide uppercase">
              <UserCheck className="w-3.5 h-3.5 text-teal-300" />
              <span>Authenticated Field Account</span>
            </div>
            <h1 className="text-base sm:text-lg font-bold text-white truncate">
              {currentStaff?.name || 'Caregiver Profile Pending'}
            </h1>
            <div className="text-xs text-teal-200 truncate">
              {currentStaff ? `${currentStaff.type} · Shift: ${currentStaff.shift}` : 'Contact Agency Coordinator to assign staff profile'}
            </div>
          </div>
        </div>

        {/* Operational shift metrics strip */}
        <div className="pt-2.5 border-t border-teal-800 flex items-center justify-between gap-2 text-xs text-teal-200">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            <span className="truncate">Active Shift ({getDisplayTodayLabel()})</span>
          </div>
          <div className="font-semibold text-white shrink-0">
            {todayVisits.length} {todayVisits.length === 1 ? 'Visit' : 'Visits'} Assigned
          </div>
        </div>

        {/* One-tap Message / Send Photo to Owner shortcut */}
        {onOpenMessages && (
          <button
            type="button"
            onClick={onOpenMessages}
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-teal-700/90 text-white text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-teal-200 shrink-0" />
              <span>Message or Send Photo to Owner</span>
            </span>
            <span className="flex items-center gap-1.5 shrink-0">
              {unreadMessagesCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-amber-400 text-teal-950 text-[10px] font-bold tabular-nums">
                  {unreadMessagesCount} new
                </span>
              )}
              <ChevronRight className="w-4 h-4 text-teal-200" />
            </span>
          </button>
        )}
      </div>

      {/* Mobile-First Navigation Segmented Tab Bar */}
      <div className="flex items-center p-1 bg-neutral-200/80 rounded-xl text-xs font-semibold">
        <button
          type="button"
          onClick={() => setActiveTab('today')}
          className={`flex-1 py-2.5 px-3 rounded-lg text-center transition-all cursor-pointer ${
            activeTab === 'today'
              ? 'bg-white text-teal-900 shadow-xs'
              : 'text-neutral-600 hover:text-neutral-900'
          }`}
        >
          Today's Visits ({todayVisits.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('upcoming')}
          className={`flex-1 py-2.5 px-3 rounded-lg text-center transition-all cursor-pointer ${
            activeTab === 'upcoming'
              ? 'bg-white text-teal-900 shadow-xs'
              : 'text-neutral-600 hover:text-neutral-900'
          }`}
        >
          Upcoming ({upcomingVisits.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('completed')}
          className={`flex-1 py-2.5 px-3 rounded-lg text-center transition-all cursor-pointer ${
            activeTab === 'completed'
              ? 'bg-white text-teal-900 shadow-xs'
              : 'text-neutral-600 hover:text-neutral-900'
          }`}
        >
          Completed ({pastCompletedVisits.length})
        </button>
      </div>

      {/* ======================================================== */}
      {/* TAB 1: TODAY'S VISITS (ACTIVE WORKLOAD)                  */}
      {/* ======================================================== */}
      {activeTab === 'today' && (
        <div className="space-y-3">
          {todayVisits.length === 0 ? (
            <div className="p-8 text-center bg-white border border-neutral-200 rounded-2xl space-y-2">
              <Calendar className="w-8 h-8 text-neutral-300 mx-auto" />
              <div className="font-bold text-sm text-neutral-800">No visits assigned for today</div>
              <p className="text-xs text-neutral-500">
                You are currently on standby. Check upcoming schedule or contact operations desk.
              </p>
            </div>
          ) : (
            todayVisits.map((apt) => {
              const isInProgress = apt.status === 'In Progress';
              const isCompleted = apt.status === 'Completed';
              const isNoShow = apt.status === 'No-show';
              const isCancelled = apt.status === 'Cancelled';
              const isConfirmed = apt.status === 'Confirmed' || apt.status === 'Scheduled';

              return (
                <div
                  key={apt.id}
                  className={`p-4 bg-white border rounded-2xl shadow-xs space-y-3.5 transition-all ${
                    isInProgress
                      ? 'border-blue-500 ring-2 ring-blue-100 bg-blue-50/15'
                      : isCompleted
                      ? 'border-emerald-200 bg-emerald-50/10'
                      : isNoShow || isCancelled
                      ? 'border-neutral-200 bg-neutral-50/60 opacity-80'
                      : 'border-neutral-200'
                  }`}
                >
                  {/* Status & Time Bar */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs">
                      <Clock className="w-4 h-4 text-teal-800 shrink-0" />
                      <span className="font-mono font-bold text-neutral-900 tabular-nums">
                        {formatTime12(apt.startTime)} - {formatTime12(apt.endTime)}
                      </span>
                      <span className="text-[11px] text-neutral-500">({apt.durationMinutes}m)</span>
                    </div>

                    <span
                      className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-md border ${getStatusBadge(
                        apt.status
                      )}`}
                    >
                      {apt.status}
                    </span>
                  </div>

                  {/* Patient Name & Service Information */}
                  <div className="space-y-0.5">
                    <h2 className="text-base font-bold text-neutral-900 tracking-tight">
                      {apt.patientName}
                    </h2>
                    <div className="text-xs font-semibold text-teal-800">
                      {apt.serviceName}
                    </div>
                  </div>

                  {/* Administrative Address & Contact Details */}
                  <div className="p-3 bg-neutral-50 border border-neutral-200/80 rounded-xl space-y-2.5 text-xs">
                    <div className="flex items-start gap-2 text-neutral-800">
                      <MapPin className="w-4 h-4 text-teal-800 mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <div className="font-medium text-neutral-900">{apt.patientAddress}</div>
                      </div>
                    </div>

                    {/* Operational Access Notes */}
                    {apt.notes && (
                      <div className="pt-2 border-t border-neutral-200/60 text-[11px] text-neutral-600">
                        <span className="font-semibold text-neutral-700">Access Note: </span>
                        <span>{apt.notes}</span>
                      </div>
                    )}

                    {/* Action buttons: Call & Map Directions (Touch-Friendly) */}
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <a
                        href={`tel:${apt.patientPhone}`}
                        className="min-h-[44px] flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-teal-900 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors cursor-pointer"
                      >
                        <Phone className="w-3.5 h-3.5 text-teal-800" />
                        <span>Call ({apt.patientPhone.slice(-5)})</span>
                      </a>

                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(apt.patientAddress)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="min-h-[44px] flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-neutral-700 bg-white hover:bg-neutral-100 border border-neutral-200 rounded-lg transition-colors cursor-pointer"
                      >
                        <Navigation className="w-3.5 h-3.5 text-teal-800" />
                        <span>Open Maps</span>
                      </a>
                    </div>
                  </div>

                  {/* Reported Field Issue Banner (if any) */}
                  {apt.reportedIssue && (
                    <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-xs flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                      <div className="space-y-0.5 flex-1 min-w-0">
                        <div className="font-semibold text-[11px] text-amber-950">
                          Field Issue Reported {apt.reportedIssueAt && `at ${formatIsoTime(apt.reportedIssueAt)}`}:
                        </div>
                        <div className="text-[11px] text-amber-800 break-words">{apt.reportedIssue}</div>
                      </div>
                    </div>
                  )}

                  {/* Lifecycle Timestamps Status Strip */}
                  <div className="text-[11px] text-neutral-500 space-y-0.5 pt-1">
                    {isInProgress && (
                      <div className="flex items-center gap-1.5 text-blue-700 font-semibold">
                        <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
                        <span>Visit In Progress {apt.startedAt && `· Started at ${formatIsoTime(apt.startedAt)}`}</span>
                      </div>
                    )}
                    {isCompleted && (
                      <div className="flex items-center gap-1.5 text-emerald-700 font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Visit Completed {apt.completedAt && `at ${formatIsoTime(apt.completedAt)}`}</span>
                      </div>
                    )}
                    {isNoShow && (
                      <div className="flex items-center gap-1.5 text-rose-700 font-semibold">
                        <UserX className="w-3.5 h-3.5 text-rose-600" />
                        <span>Marked No-Show {apt.noShowAt && `at ${formatIsoTime(apt.noShowAt)}`}</span>
                      </div>
                    )}
                    {isCancelled && (
                      <div className="flex items-center gap-1.5 text-neutral-600 font-semibold">
                        <X className="w-3.5 h-3.5 text-neutral-500" />
                        <span>Visit Cancelled {apt.cancelledAt && `at ${formatIsoTime(apt.cancelledAt)}`}</span>
                      </div>
                    )}
                  </div>

                  {/* Operational Completion Notes (if completed) */}
                  {isCompleted && apt.visitNotes && (
                    <div className="p-2.5 bg-emerald-50/70 border border-emerald-200/80 rounded-xl text-xs space-y-1">
                      <div className="font-semibold text-emerald-900 text-[11px] flex items-center gap-1">
                        <Check className="w-3.5 h-3.5 text-emerald-700" />
                        <span>Caregiver Completion Summary:</span>
                      </div>
                      <p className="text-[11px] text-neutral-700 leading-relaxed">{apt.visitNotes}</p>
                    </div>
                  )}

                  {/* LIFECYCLE ACTION BUTTONS (Large Accessible Touch Targets) */}
                  {!isCompleted && !isNoShow && !isCancelled && (
                    <div className="space-y-2 pt-2 border-t border-neutral-100">
                      {/* Primary Action Button */}
                      {isConfirmed && (
                        <button
                          type="button"
                          onClick={() => handleStartVisit(apt)}
                          className="w-full min-h-[48px] py-3.5 px-4 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
                        >
                          <Play className="w-4 h-4 fill-white" />
                          <span>Start Visit</span>
                        </button>
                      )}

                      {isInProgress && (
                        <button
                          type="button"
                          onClick={() => handleOpenCompleteModal(apt)}
                          className="w-full min-h-[48px] py-3.5 px-4 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Complete Visit & Add Note</span>
                        </button>
                      )}

                      {/* Secondary Action Buttons */}
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleOpenIssueModal(apt)}
                          className="min-h-[44px] py-2.5 px-3 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-700" />
                          <span>Report Issue</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenNoShowModal(apt)}
                          className="min-h-[44px] py-2.5 px-3 text-xs font-semibold text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <UserX className="w-3.5 h-3.5 text-rose-700" />
                          <span>No-show / Cancel</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 2: UPCOMING VISITS                                   */}
      {/* ======================================================== */}
      {activeTab === 'upcoming' && (
        <div className="space-y-3">
          {upcomingVisits.length === 0 ? (
            <div className="p-8 text-center bg-white border border-neutral-200 rounded-2xl text-xs text-neutral-500">
              No upcoming appointments in your roster.
            </div>
          ) : (
            upcomingVisits.map((apt) => (
              <div
                key={apt.id}
                className="p-4 bg-white border border-neutral-200 rounded-2xl shadow-xs space-y-2 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-neutral-900 font-mono tabular-nums">
                    {apt.date} · {formatTime12(apt.startTime)} - {formatTime12(apt.endTime)}
                  </span>
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${getStatusBadge(apt.status)}`}>
                    {apt.status}
                  </span>
                </div>

                <div className="space-y-0.5">
                  <div className="font-bold text-sm text-neutral-900">{apt.patientName}</div>
                  <div className="text-teal-800 font-semibold">{apt.serviceName}</div>
                </div>

                <div className="text-neutral-600 truncate flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-neutral-400 shrink-0" />
                  <span>{apt.patientAddress}</span>
                </div>

                <div className="pt-2 border-t border-neutral-100 flex items-center justify-between text-[11px]">
                  <a
                    href={`tel:${apt.patientPhone}`}
                    className="text-teal-800 font-semibold hover:underline flex items-center gap-1"
                  >
                    <Phone className="w-3 h-3" />
                    <span>{apt.patientPhone}</span>
                  </a>
                  <span className="text-neutral-500 font-mono">{apt.durationMinutes} mins</span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 3: COMPLETED / HISTORY                               */}
      {/* ======================================================== */}
      {activeTab === 'completed' && (
        <div className="space-y-3">
          {pastCompletedVisits.length === 0 ? (
            <div className="p-8 text-center bg-white border border-neutral-200 rounded-2xl text-xs text-neutral-500">
              No completed visits recorded yet.
            </div>
          ) : (
            pastCompletedVisits.map((apt) => (
              <div
                key={apt.id}
                className="p-4 bg-white border border-neutral-200 rounded-2xl shadow-xs space-y-2 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-neutral-600 tabular-nums">
                    {apt.date} · {formatTime12(apt.startTime)}
                  </span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded border text-emerald-800 bg-emerald-50 border-emerald-200">
                    Completed
                  </span>
                </div>

                <div>
                  <div className="font-bold text-sm text-neutral-900">{apt.patientName}</div>
                  <div className="text-teal-800 font-medium">{apt.serviceName}</div>
                </div>

                {apt.completedAt && (
                  <div className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Concluded at {formatIsoTime(apt.completedAt)}</span>
                  </div>
                )}

                {apt.visitNotes && (
                  <div className="p-2 bg-neutral-50 rounded-lg text-neutral-700 text-[11px]">
                    <span className="font-semibold text-neutral-800">Operational Note: </span>
                    {apt.visitNotes}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 1: COMPLETE VISIT & ADD OPERATIONAL NOTE           */}
      {/* ======================================================== */}
      {completeModalApt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white border border-neutral-200 rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in">
            <div className="flex items-center justify-between p-4 border-b border-neutral-100">
              <div>
                <h3 className="text-sm font-bold text-neutral-900">
                  Complete Visit Sign-off
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Patient: {completeModalApt.patientName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCompleteModalApt(null)}
                className="p-1.5 text-neutral-400 hover:text-neutral-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveComplete} className="p-4 space-y-3.5 text-xs">
              <div className="p-3 bg-teal-50/70 border border-teal-200/80 rounded-xl space-y-1">
                <div className="font-semibold text-teal-900 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-teal-800" />
                  <span>Administrative Sign-off</span>
                </div>
                <p className="text-[11px] text-teal-800">
                  Confirming completion will record your timestamp ({new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}) and notify the dispatch coordinator.
                </p>
              </div>

              {/* Short Operational Note Field */}
              <div className="space-y-1.5">
                <label className="font-semibold text-neutral-800 block">
                  Caregiver Operational Summary Note <span className="text-neutral-400 font-normal">(Required)</span>
                </label>
                <textarea
                  rows={3}
                  value={completionNote}
                  onChange={(e) => setCompletionNote(e.target.value)}
                  placeholder="e.g. Care completed as scheduled. Patient resting comfortably in bed. Family briefed."
                  className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white focus:outline-hidden focus:ring-1 focus:ring-teal-700"
                />

                {/* Quick suggestion chips */}
                <div className="space-y-1 pt-1">
                  <div className="text-[10px] text-neutral-500 font-medium">Quick suggestions:</div>
                  <div className="flex flex-wrap gap-1.5">
                    {quickNotes.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => handleAppendQuickNote(chip)}
                        className="px-2 py-1 text-[10px] bg-neutral-100 hover:bg-neutral-200 text-neutral-700 rounded-md transition-colors cursor-pointer"
                      >
                        + {chip}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="pt-2 space-y-2">
                <button
                  type="submit"
                  className="w-full min-h-[48px] py-3 px-4 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Submit Completion Status & Sign Off</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCompleteModalApt(null)}
                  className="w-full py-2 text-xs text-neutral-600 hover:text-neutral-900 font-medium"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 2: REPORT FIELD ISSUE                              */}
      {/* ======================================================== */}
      {issueModalApt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white border border-neutral-200 rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in">
            <div className="flex items-center justify-between p-4 border-b border-neutral-100">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-700" />
                <h3 className="text-sm font-bold text-neutral-900">
                  Report Field Issue / Delay
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIssueModalApt(null)}
                className="p-1.5 text-neutral-400 hover:text-neutral-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveIssue} className="p-4 space-y-3.5 text-xs">
              <p className="text-neutral-600 text-[11px]">
                Notify operations dispatch regarding route delay, access impediment, or patient availability:
              </p>

              {/* Issue Category Select */}
              <div className="space-y-1">
                <label className="font-semibold text-neutral-800">
                  Issue Category
                </label>
                <select
                  value={issueCategory}
                  onChange={(e) => setIssueCategory(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white"
                >
                  <option value="Traffic / Route Delay">Traffic / Route Delay (15-30m)</option>
                  <option value="Patient Not Answering Door">Patient Not Answering Door / Phone</option>
                  <option value="Gate / Building Access Issue">Gate / Building Access Blocked</option>
                  <option value="Family Requested Reschedule">Family Requested Reschedule</option>
                  <option value="Supplies / Consumables Needed">Supplies / Consumables Needed</option>
                  <option value="Other Field Impediment">Other Field Impediment</option>
                </select>
              </div>

              {/* Detail textarea */}
              <div className="space-y-1">
                <label className="font-semibold text-neutral-800">
                  Operational Details
                </label>
                <textarea
                  rows={3}
                  value={issueDetail}
                  onChange={(e) => setIssueDetail(e.target.value)}
                  placeholder="e.g. Ring road water logging, reached building at 11:20 AM. Rang bell twice, trying phone."
                  className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white focus:outline-hidden focus:ring-1 focus:ring-teal-700"
                />
              </div>

              {/* Submit Buttons */}
              <div className="pt-2 space-y-2">
                <button
                  type="submit"
                  className="w-full min-h-[48px] py-3 px-4 text-xs font-semibold text-white bg-amber-800 hover:bg-amber-900 rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Field Alert to Operations</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIssueModalApt(null)}
                  className="w-full py-2 text-xs text-neutral-600 hover:text-neutral-900 font-medium"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 3: NO-SHOW OR UNABLE TO COMPLETE                   */}
      {/* ======================================================== */}
      {noShowModalApt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white border border-neutral-200 rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in">
            <div className="flex items-center justify-between p-4 border-b border-neutral-100">
              <div className="flex items-center gap-2">
                <UserX className="w-4 h-4 text-rose-700" />
                <h3 className="text-sm font-bold text-neutral-900">
                  Mark Visit as Unable to Complete
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setNoShowModalApt(null)}
                className="p-1.5 text-neutral-400 hover:text-neutral-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveNoShow} className="p-4 space-y-3.5 text-xs">
              <div className="space-y-2">
                <label className="font-semibold text-neutral-800 block">
                  Select Outcome:
                </label>

                <label
                  className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
                    noShowType === 'No-show'
                      ? 'bg-rose-50 border-rose-300 text-rose-900'
                      : 'border-neutral-200 hover:bg-neutral-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="noShowChoice"
                    checked={noShowType === 'No-show'}
                    onChange={() => setNoShowType('No-show')}
                    className="accent-rose-700 mt-0.5"
                  />
                  <div>
                    <div className="font-bold">Patient No-Show</div>
                    <div className="text-[11px] text-neutral-600">
                      Caregiver arrived at residence, but patient/family is unreachable after multiple attempts.
                    </div>
                  </div>
                </label>

                <label
                  className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
                    noShowType === 'Cancelled'
                      ? 'bg-amber-50 border-amber-300 text-amber-900'
                      : 'border-neutral-200 hover:bg-neutral-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="noShowChoice"
                    checked={noShowType === 'Cancelled'}
                    onChange={() => setNoShowType('Cancelled')}
                    className="accent-amber-700 mt-0.5"
                  />
                  <div>
                    <div className="font-bold">Unable to Complete / Cancelled</div>
                    <div className="text-[11px] text-neutral-600">
                      Family refused care at door, patient hospitalized, or severe emergency prevented visit.
                    </div>
                  </div>
                </label>
              </div>

              {/* Explanation Textarea */}
              <div className="space-y-1">
                <label className="font-semibold text-neutral-800">
                  Explanation / Operational Reason <span className="text-rose-600">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  value={noShowReason}
                  onChange={(e) => setNoShowReason(e.target.value)}
                  placeholder="State the reason why the visit could not be concluded..."
                  className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white focus:outline-hidden focus:ring-1 focus:ring-rose-700"
                />
              </div>

              {/* Submit Buttons */}
              <div className="pt-2 space-y-2">
                <button
                  type="submit"
                  className="w-full min-h-[48px] py-3 px-4 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
                >
                  <UserX className="w-4 h-4" />
                  <span>Confirm Status Update</span>
                </button>

                <button
                  type="button"
                  onClick={() => setNoShowModalApt(null)}
                  className="w-full py-2 text-xs text-neutral-600 hover:text-neutral-900 font-medium"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
