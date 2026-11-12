import React, { useState, useEffect } from 'react';
import { Appointment, StaffMember, AppointmentStatus, ActivityLogEntry } from '../../types';
import { 
  X, 
  Calendar, 
  Clock, 
  MapPin, 
  User, 
  Phone, 
  Stethoscope, 
  AlertCircle, 
  CheckCircle2, 
  Repeat, 
  ShieldAlert,
  HeartPulse,
  FileText,
  UserCheck,
  Printer,
  History,
  MessageSquare,
  ArrowRight,
  Send,
  AlertTriangle,
  PlusCircle,
  ArrowUpDown
} from 'lucide-react';
import { storageService, getCurrentActorDescription } from '../../services/storageService';

interface AppointmentDetailModalProps {
  appointment: Appointment | null;
  staffList: StaffMember[];
  onClose: () => void;
  onUpdateStatus: (id: string, status: AppointmentStatus, additional?: Partial<Appointment>) => void;
  onAssignCaregiver: (appointmentId: string, caregiver: StaffMember | null) => void;
  onOpenInvoice?: (appointment: Appointment) => void;
}

function formatLogTimestamp(isoStr: string): string {
  try {
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return isoStr;
    return d.toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return isoStr;
  }
}

function getRelativeTime(isoStr: string): string {
  try {
    const now = new Date('2026-11-11T11:00:00Z').getTime(); // anchored to demo time
    const then = new Date(isoStr).getTime();
    if (isNaN(then)) return '';
    const diffSecs = Math.floor((now - then) / 1000);
    if (diffSecs < 60) return 'Just now';
    if (diffSecs < 3600) return `${Math.floor(diffSecs / 60)}m ago`;
    if (diffSecs < 86400) return `${Math.floor(diffSecs / 3600)}h ago`;
    const days = Math.floor(diffSecs / 86400);
    return `${days}d ago`;
  } catch {
    return '';
  }
}

export const AppointmentDetailModal: React.FC<AppointmentDetailModalProps> = ({
  appointment,
  staffList,
  onClose,
  onUpdateStatus,
  onAssignCaregiver,
  onOpenInvoice,
}) => {
  if (!appointment) return null;

  const [activeTab, setActiveTab] = useState<'details' | 'activity'>('details');
  const [selectedCaregiverId, setSelectedCaregiverId] = useState(appointment.caregiverId || '');
  const [selectedStatus, setSelectedStatus] = useState<AppointmentStatus>(appointment.status);
  const [visitNotes, setVisitNotes] = useState(appointment.visitNotes || '');
  const [showVitalsForm, setShowVitalsForm] = useState(false);
  const [bp, setBp] = useState(appointment.clinicalVitals?.bloodPressure || '');
  const [pulse, setPulse] = useState(appointment.clinicalVitals?.pulse?.toString() || '');
  const [spo2, setSpo2] = useState(appointment.clinicalVitals?.spo2?.toString() || '');
  const [sugar, setSugar] = useState(appointment.clinicalVitals?.bloodSugar?.toString() || '');
  const [temp, setTemp] = useState(appointment.clinicalVitals?.temperature || '');
  const [conflictWarning, setConflictWarning] = useState<string | null>(null);

  // Activity Log State
  const [activityLogs, setActivityLogs] = useState<ActivityLogEntry[]>(appointment.activityLog || []);
  const [noteInput, setNoteInput] = useState('');
  const [sortDescending, setSortDescending] = useState(true);

  // Sync state if appointment prop updates
  useEffect(() => {
    setSelectedCaregiverId(appointment.caregiverId || '');
    setSelectedStatus(appointment.status);
    setVisitNotes(appointment.visitNotes || '');
    setActivityLogs(appointment.activityLog || []);
  }, [appointment]);

  const statuses: AppointmentStatus[] = [
    'Scheduled',
    'Confirmed',
    'In Progress',
    'Completed',
    'Cancelled',
    'No-show',
  ];

  const handleCaregiverChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newId = e.target.value;
    setSelectedCaregiverId(newId);

    if (newId) {
      const conflict = storageService.checkCaregiverConflict(
        newId,
        appointment.date,
        appointment.startTime,
        appointment.durationMinutes,
        appointment.id
      );
      if (conflict.hasConflict) {
        setConflictWarning(conflict.reason || 'Caregiver has a scheduling conflict.');
      } else {
        setConflictWarning(null);
      }
    } else {
      setConflictWarning(null);
    }
  };

  const handleSave = () => {
    // Prevent overlapping appointments when a caregiver is selected
    if (selectedCaregiverId && selectedCaregiverId !== appointment.caregiverId) {
      const conflict = storageService.checkCaregiverConflict(
        selectedCaregiverId,
        appointment.date,
        appointment.startTime,
        appointment.durationMinutes,
        appointment.id
      );
      if (conflict.hasConflict) {
        setConflictWarning(conflict.reason || 'Caregiver has an overlapping appointment. Please select an available staff member or unassign.');
        return;
      }
    }

    // Save caregiver assignment if changed
    if (selectedCaregiverId !== appointment.caregiverId) {
      const caregiver = staffList.find((s) => s.id === selectedCaregiverId) || null;
      onAssignCaregiver(appointment.id, caregiver);
    }

    // Save status and vitals
    const clinicalVitals = (bp || pulse || spo2 || sugar || temp) ? {
      bloodPressure: bp || undefined,
      pulse: pulse ? Number(pulse) : undefined,
      spo2: spo2 ? Number(spo2) : undefined,
      bloodSugar: sugar ? Number(sugar) : undefined,
      temperature: temp || undefined,
    } : appointment.clinicalVitals;

    onUpdateStatus(appointment.id, selectedStatus, {
      visitNotes,
      clinicalVitals,
    });

    onClose();
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim()) return;

    storageService.addActivityNote(appointment.id, noteInput.trim());
    const actor = getCurrentActorDescription();
    const newEntry: ActivityLogEntry = {
      id: `act-${Date.now()}-note`,
      timestamp: new Date().toISOString(),
      type: 'NOTE_ADDED',
      action: 'Operational dispatch note added',
      actor,
      details: noteInput.trim(),
    };

    setActivityLogs([newEntry, ...activityLogs]);
    setNoteInput('');
  };

  // Sort logs
  const sortedLogs = [...activityLogs].sort((a, b) => {
    const tA = new Date(a.timestamp).getTime();
    const tB = new Date(b.timestamp).getTime();
    return sortDescending ? tB - tA : tA - tB;
  });

  const getLogTypeBadge = (type: ActivityLogEntry['type']) => {
    switch (type) {
      case 'STATUS_CHANGE':
        return { label: 'Status Update', color: 'bg-blue-50 text-blue-800 border-blue-200', icon: ArrowRight };
      case 'ASSIGNMENT':
        return { label: 'Staff Assignment', color: 'bg-teal-50 text-teal-800 border-teal-200', icon: UserCheck };
      case 'CREATED':
        return { label: 'Booking Created', color: 'bg-emerald-50 text-emerald-800 border-emerald-200', icon: PlusCircle };
      case 'VITALS_LOGGED':
        return { label: 'Vitals Recorded', color: 'bg-purple-50 text-purple-800 border-purple-200', icon: HeartPulse };
      case 'ISSUE_REPORTED':
        return { label: 'Issue Alert', color: 'bg-rose-50 text-rose-800 border-rose-200', icon: AlertTriangle };
      case 'NOTE_ADDED':
        return { label: 'Dispatch Note', color: 'bg-neutral-100 text-neutral-800 border-neutral-200', icon: MessageSquare };
      default:
        return { label: 'System Action', color: 'bg-neutral-100 text-neutral-700 border-neutral-200', icon: Clock };
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
      <div className="bg-white border border-neutral-200 rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between p-4 border-b border-neutral-100 bg-white shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-teal-800 uppercase tracking-wide">
                Appointment Details
              </span>
              <span className="text-xs text-neutral-400 font-mono">#{appointment.id}</span>
            </div>
            <h2 className="text-lg font-bold text-neutral-900 mt-0.5">
              {appointment.patientName}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {onOpenInvoice && (
              <button
                type="button"
                onClick={() => onOpenInvoice(appointment)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-900 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors"
                title="Generate printable PDF tax invoice"
              >
                <Printer className="w-3.5 h-3.5 text-teal-800" />
                <span>Export to PDF</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded-md transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Tabs Navigation */}
        <div className="flex border-b border-neutral-200 px-5 pt-2.5 bg-neutral-50/70 gap-6 text-xs shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('details')}
            className={`pb-2.5 font-semibold transition-colors border-b-2 flex items-center gap-1.5 ${
              activeTab === 'details'
                ? 'border-teal-800 text-teal-900'
                : 'border-transparent text-neutral-500 hover:text-neutral-800'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Visit Details & Care</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('activity')}
            className={`pb-2.5 font-semibold transition-colors border-b-2 flex items-center gap-1.5 ${
              activeTab === 'activity'
                ? 'border-teal-800 text-teal-900'
                : 'border-transparent text-neutral-500 hover:text-neutral-800'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Activity Log</span>
            <span className={`ml-1 px-1.5 py-0.2 text-[10px] rounded-full font-mono tabular-nums ${
              activeTab === 'activity' ? 'bg-teal-800 text-white' : 'bg-neutral-200 text-neutral-700'
            }`}>
              {activityLogs.length}
            </span>
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-5 overflow-y-auto flex-1 text-xs">
          {/* TAB 1: VISIT DETAILS */}
          {activeTab === 'details' && (
            <div className="space-y-5">
              {/* Key Details Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 p-3.5 bg-neutral-50 rounded-lg border border-neutral-200/80">
                <div className="flex items-start gap-2.5">
                  <Calendar className="w-4 h-4 text-teal-800 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-[11px] text-neutral-500">Date & Slot</div>
                    <div className="font-semibold text-neutral-900 font-mono tabular-nums">
                      {appointment.date} · {appointment.startTime} - {appointment.endTime}
                    </div>
                    <div className="text-[11px] text-neutral-500">
                      Duration: {appointment.durationMinutes} minutes
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Stethoscope className="w-4 h-4 text-teal-800 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-[11px] text-neutral-500">Service Required</div>
                    <div className="font-semibold text-neutral-900">
                      {appointment.serviceName}
                    </div>
                    {appointment.isRecurring && (
                      <div className="flex items-center gap-1 text-[11px] text-teal-800 font-medium">
                        <Repeat className="w-3 h-3" />
                        <span>Recurring Homecare Schedule</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-2.5 sm:col-span-2">
                  <MapPin className="w-4 h-4 text-neutral-500 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-[11px] text-neutral-500">Home Visit Address</div>
                    <div className="text-neutral-800 font-medium">
                      {appointment.patientAddress}
                    </div>
                    <div className="text-[11px] text-neutral-500 flex items-center gap-2 mt-0.5">
                      <Phone className="w-3 h-3 text-neutral-400" />
                      <span>Contact: {appointment.patientPhone}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Conflict Warning Alert */}
              {conflictWarning && (
                <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 text-xs">
                  <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold">Scheduling Conflict Detected</div>
                    <div>{conflictWarning}</div>
                  </div>
                </div>
              )}

              {/* Caregiver Assignment Dropdown */}
              <div className="space-y-1.5">
                <label className="font-semibold text-neutral-800 flex items-center justify-between">
                  <span>Assigned Caregiver / Nurse</span>
                  <span className="text-[11px] text-neutral-500 font-normal">
                    {selectedCaregiverId ? 'Staff Assigned' : 'Unassigned'}
                  </span>
                </label>
                <div className="flex items-center gap-2">
                  <select
                    value={selectedCaregiverId}
                    onChange={handleCaregiverChange}
                    className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white focus:outline-hidden focus:ring-1 focus:ring-teal-700"
                  >
                    <option value="">-- Unassigned (Save to Queue) --</option>
                    {staffList.map((s) => (
                      <option key={s.id} value={s.id} disabled={s.status === 'Inactive'}>
                        {s.name} ({s.type} - {s.shift.split(' ')[0]}) {s.status === 'On Leave' ? '[ON LEAVE]' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Status Selector */}
              <div className="space-y-1.5">
                <label className="font-semibold text-neutral-800">
                  Visit Status
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {statuses.map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setSelectedStatus(st)}
                      className={`py-1.5 px-2 text-center text-xs font-medium rounded-md border transition-colors ${
                        selectedStatus === st
                          ? 'bg-teal-800 text-white border-teal-800 shadow-xs'
                          : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              {/* Clinical Instructions / Notes */}
              {appointment.notes && (
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-800">
                    Care Instructions & Clinical Notes
                  </label>
                  <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-lg text-neutral-700 text-xs">
                    {appointment.notes}
                  </div>
                </div>
              )}

              {/* Vitals & Visit Sign-off */}
              <div className="space-y-2 border-t border-neutral-100 pt-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-neutral-800 flex items-center gap-1.5">
                    <HeartPulse className="w-3.5 h-3.5 text-teal-800" />
                    <span>Clinical Vitals & Visit Notes</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowVitalsForm(!showVitalsForm)}
                    className="text-xs text-teal-800 hover:underline font-medium"
                  >
                    {showVitalsForm ? 'Hide Vitals Entry' : 'Edit / Record Vitals'}
                  </button>
                </div>

                {!showVitalsForm && appointment.clinicalVitals && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-2.5 bg-emerald-50/50 border border-emerald-100 rounded-lg text-xs">
                    <div>
                      <div className="text-[10px] text-neutral-500">BP</div>
                      <div className="font-mono font-bold text-neutral-900 tabular-nums">
                        {appointment.clinicalVitals.bloodPressure || '—'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-neutral-500">Pulse</div>
                      <div className="font-mono font-bold text-neutral-900 tabular-nums">
                        {appointment.clinicalVitals.pulse ? `${appointment.clinicalVitals.pulse} bpm` : '—'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-neutral-500">SpO2</div>
                      <div className="font-mono font-bold text-neutral-900 tabular-nums">
                        {appointment.clinicalVitals.spo2 ? `${appointment.clinicalVitals.spo2}%` : '—'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-neutral-500">Blood Sugar</div>
                      <div className="font-mono font-bold text-neutral-900 tabular-nums">
                        {appointment.clinicalVitals.bloodSugar ? `${appointment.clinicalVitals.bloodSugar} mg/dL` : '—'}
                      </div>
                    </div>
                  </div>
                )}

                {showVitalsForm && (
                  <div className="space-y-3 p-3 bg-neutral-50 border border-neutral-200 rounded-lg">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div>
                        <label className="text-[10px] font-medium text-neutral-600">Blood Pressure</label>
                        <input
                          type="text"
                          placeholder="e.g. 120/80"
                          value={bp}
                          onChange={(e) => setBp(e.target.value)}
                          className="w-full mt-0.5 px-2 py-1.5 border border-neutral-300 rounded bg-white text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-medium text-neutral-600">Pulse (bpm)</label>
                        <input
                          type="number"
                          placeholder="72"
                          value={pulse}
                          onChange={(e) => setPulse(e.target.value)}
                          className="w-full mt-0.5 px-2 py-1.5 border border-neutral-300 rounded bg-white text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-medium text-neutral-600">SpO2 (%)</label>
                        <input
                          type="number"
                          placeholder="98"
                          value={spo2}
                          onChange={(e) => setSpo2(e.target.value)}
                          className="w-full mt-0.5 px-2 py-1.5 border border-neutral-300 rounded bg-white text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-medium text-neutral-600">Random Sugar (mg/dL)</label>
                        <input
                          type="number"
                          placeholder="130"
                          value={sugar}
                          onChange={(e) => setSugar(e.target.value)}
                          className="w-full mt-0.5 px-2 py-1.5 border border-neutral-300 rounded bg-white text-xs"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] font-medium text-neutral-600">Visit Clinical Summary / Field Notes</label>
                      <textarea
                        rows={2}
                        placeholder="Enter observation notes, dressings performed, medication given..."
                        value={visitNotes}
                        onChange={(e) => setVisitNotes(e.target.value)}
                        className="w-full mt-0.5 px-2.5 py-1.5 border border-neutral-300 rounded bg-white text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: ACTIVITY LOG & AUDIT TRAIL */}
          {activeTab === 'activity' && (
            <div className="space-y-4">
              {/* Add Note Form */}
              <form onSubmit={handleAddNote} className="p-3 bg-neutral-50 rounded-lg border border-neutral-200 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-neutral-800 flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-teal-800" />
                    <span>Log Operational or Clinical Note</span>
                  </label>
                  <span className="text-[10px] text-neutral-400">Recorded with timestamp and author</span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="e.g. Caregiver called patient family, traffic delay of 10m communicated..."
                    className="flex-1 px-3 py-1.5 text-xs border border-neutral-300 rounded-md bg-white focus:outline-hidden focus:ring-1 focus:ring-teal-700"
                  />
                  <button
                    type="submit"
                    disabled={!noteInput.trim()}
                    className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 disabled:opacity-50 rounded-md shadow-xs transition-colors shrink-0"
                  >
                    <Send className="w-3 h-3" />
                    <span>Post</span>
                  </button>
                </div>
              </form>

              {/* Activity Log Header & Sort Control */}
              <div className="flex items-center justify-between pt-1">
                <div className="font-semibold text-neutral-800">
                  Audit Trail & Assignment History ({sortedLogs.length})
                </div>
                <button
                  type="button"
                  onClick={() => setSortDescending(!sortDescending)}
                  className="flex items-center gap-1 text-[11px] text-neutral-500 hover:text-neutral-900 transition-colors"
                >
                  <ArrowUpDown className="w-3 h-3" />
                  <span>{sortDescending ? 'Newest First' : 'Oldest First'}</span>
                </button>
              </div>

              {/* Timeline Container */}
              {sortedLogs.length === 0 ? (
                <div className="py-12 text-center text-neutral-400">
                  No activity history recorded for this appointment yet.
                </div>
              ) : (
                <div className="relative border-l-2 border-neutral-200 ml-4 pl-5 space-y-5 my-2">
                  {sortedLogs.map((entry) => {
                    const badge = getLogTypeBadge(entry.type);
                    const Icon = badge.icon;

                    return (
                      <div key={entry.id} className="relative group">
                        {/* Timeline Bullet Node */}
                        <div className="absolute -left-[27px] top-1 w-3.5 h-3.5 rounded-full bg-white border-2 border-teal-800 ring-2 ring-white" />

                        <div className="p-3 bg-neutral-50/80 hover:bg-neutral-50 border border-neutral-200 rounded-lg transition-colors space-y-1.5">
                          {/* Top Row: Action Tag & Timestamp */}
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold rounded border ${badge.color}`}>
                              <Icon className="w-3 h-3" />
                              <span>{badge.label}</span>
                            </span>
                            <div className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-neutral-400">
                              <span>{formatLogTimestamp(entry.timestamp)}</span>
                              {getRelativeTime(entry.timestamp) && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-neutral-500 font-sans font-medium">{getRelativeTime(entry.timestamp)}</span>
                                </>
                              )}
                            </div>
                          </div>

                          {/* Action Headline */}
                          <div className="font-bold text-neutral-900 text-xs">
                            {entry.action}
                          </div>

                          {/* Values Diff (if available) */}
                          {(entry.previousValue || entry.newValue) && (
                            <div className="flex items-center gap-1.5 text-[11px] text-neutral-600 bg-white p-1.5 rounded border border-neutral-200/60 font-mono">
                              <span className="text-neutral-400">{entry.previousValue || 'None'}</span>
                              <ArrowRight className="w-3 h-3 text-neutral-400 shrink-0" />
                              <span className="font-semibold text-neutral-900">{entry.newValue}</span>
                            </div>
                          )}

                          {/* Details or Observation Notes */}
                          {entry.details && (
                            <p className="text-[11px] text-neutral-600 leading-relaxed bg-white p-2 rounded border border-neutral-200/50">
                              {entry.details}
                            </p>
                          )}

                          {/* Actor Stamp */}
                          <div className="text-[10px] text-neutral-500 pt-0.5 flex items-center gap-1">
                            <span>Recorded by:</span>
                            <span className="font-medium text-neutral-800">{entry.actor}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between p-4 bg-neutral-50 border-t border-neutral-100 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-medium text-neutral-700 bg-white hover:bg-neutral-100 border border-neutral-200 rounded-lg transition-colors"
          >
            Close
          </button>
          <div className="flex items-center gap-2">
            {onOpenInvoice && (
              <button
                type="button"
                onClick={() => onOpenInvoice(appointment)}
                className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-teal-900 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg shadow-xs transition-colors"
                title="Print or Save PDF Invoice"
              >
                <Printer className="w-3.5 h-3.5 text-teal-800" />
                <span>Export to PDF</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleSave}
              className="px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-lg shadow-xs transition-colors"
            >
              Save Updates
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
