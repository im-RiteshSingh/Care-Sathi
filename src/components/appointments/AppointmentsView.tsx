import React, { useState, useMemo } from 'react';
import { Appointment, StaffMember, ServiceItem, AppointmentStatus } from '../../types';
import { checkAppointmentConflict, calculateEndTime, getTodayDateStr, getDisplayTodayLabel } from '../../services/storageService';
import { 
  Calendar as CalendarIcon, 
  Clock, 
  Search, 
  Filter, 
  Plus, 
  ChevronLeft, 
  ChevronRight, 
  UserCheck, 
  AlertCircle, 
  MapPin, 
  Stethoscope, 
  Repeat, 
  ListFilter,
  CheckCircle2,
  CalendarDays,
  CalendarRange,
  Table,
  Phone,
  Eye,
  Printer,
  Users,
  CalendarClock,
  UserX,
  X,
  RotateCcw,
  AlertTriangle,
  Check
} from 'lucide-react';

interface AppointmentsViewProps {
  appointments: Appointment[];
  staffList: StaffMember[];
  services: ServiceItem[];
  onOpenCreateAppointment: () => void;
  onSelectAppointment: (apt: Appointment) => void;
  onQuickAssignCaregiver: (aptId: string, staff: StaffMember | null) => Promise<void> | void;
  onRescheduleAppointment: (aptId: string, date: string, startTime: string, durationMinutes: number) => Promise<void>;
  onCancelAppointment: (apt: Appointment, reason: string) => Promise<void>;
  onOpenInvoice?: (apt: Appointment) => void;
}

export type CalendarViewMode = 'day' | 'week' | 'month' | 'caregivers' | 'list';

function parseUtcDateStr(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
}

export const AppointmentsView: React.FC<AppointmentsViewProps> = ({
  appointments,
  staffList,
  services,
  onOpenCreateAppointment,
  onSelectAppointment,
  onQuickAssignCaregiver,
  onRescheduleAppointment,
  onCancelAppointment,
  onOpenInvoice,
}) => {
  const todayStr = getTodayDateStr();
  const [viewMode, setViewMode] = useState<CalendarViewMode>('week');
  const [currentDateStr, setCurrentDateStr] = useState<string>(() => getTodayDateStr());
  const [searchQuery, setSearchQuery] = useState('');
  const [caregiverFilter, setCaregiverFilter] = useState('');
  const [serviceFilter, setServiceFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showUnassignedDrawer, setShowUnassignedDrawer] = useState(true);
  const [submittingAction, setSubmittingAction] = useState(false);

  // Quick Action Modal States
  const [rescheduleApt, setRescheduleApt] = useState<Appointment | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('');
  const [rescheduleDuration, setRescheduleDuration] = useState(60);
  const [rescheduleReason, setRescheduleReason] = useState('');
  const [rescheduleConflict, setRescheduleConflict] = useState<string | null>(null);

  const [reassignApt, setReassignApt] = useState<Appointment | null>(null);
  const [selectedNewCaregiverId, setSelectedNewCaregiverId] = useState<string>('');
  const [reassignConflict, setReassignConflict] = useState<string | null>(null);

  const [cancelApt, setCancelApt] = useState<Appointment | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState<string | null>(null);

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

  // Filter count for clear controls
  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (searchQuery.trim()) count++;
    if (caregiverFilter) count++;
    if (serviceFilter) count++;
    if (statusFilter) count++;
    return count;
  }, [searchQuery, caregiverFilter, serviceFilter, statusFilter]);

  const handleClearFilters = () => {
    setSearchQuery('');
    setCaregiverFilter('');
    setServiceFilter('');
    setStatusFilter('');
  };

  // Filtered Appointments (Search includes patient name & phone number)
  const filteredAppointments = useMemo(() => {
    return appointments.filter((apt) => {
      // Search by patient name, phone number, caregiver name, service name, or address
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesPatient = apt.patientName.toLowerCase().includes(q);
        const matchesPhone = (apt.patientPhone || '').replace(/\D/g, '').includes(q.replace(/\D/g, ''));
        const matchesCaregiver = (apt.caregiverName || '').toLowerCase().includes(q);
        const matchesCaregiverPhone = (apt.caregiverPhone || '').replace(/\D/g, '').includes(q.replace(/\D/g, ''));
        const matchesService = apt.serviceName.toLowerCase().includes(q);
        const matchesAddress = (apt.patientAddress || '').toLowerCase().includes(q);
        if (!matchesPatient && !matchesPhone && !matchesCaregiver && !matchesCaregiverPhone && !matchesService && !matchesAddress) {
          return false;
        }
      }

      // Caregiver filter
      if (caregiverFilter) {
        if (caregiverFilter === 'unassigned') {
          if (apt.caregiverId) return false;
        } else if (apt.caregiverId !== caregiverFilter) {
          return false;
        }
      }

      // Service filter
      if (serviceFilter && apt.serviceId !== serviceFilter) {
        return false;
      }

      // Status filter
      if (statusFilter && apt.status !== statusFilter) {
        return false;
      }

      return true;
    });
  }, [appointments, searchQuery, caregiverFilter, serviceFilter, statusFilter]);

  // Unassigned appointments queue
  const unassignedQueue = useMemo(() => {
    return appointments.filter((a) => !a.caregiverId && a.status !== 'Cancelled');
  }, [appointments]);

  // Date Navigation handlers (UTC-safe)
  const handlePrev = () => {
    const d = parseUtcDateStr(currentDateStr);
    if (viewMode === 'day' || viewMode === 'caregivers') {
      d.setUTCDate(d.getUTCDate() - 1);
    } else if (viewMode === 'week') {
      d.setUTCDate(d.getUTCDate() - 7);
    } else if (viewMode === 'month') {
      d.setUTCMonth(d.getUTCMonth() - 1);
    }
    setCurrentDateStr(d.toISOString().split('T')[0]);
  };

  const handleNext = () => {
    const d = parseUtcDateStr(currentDateStr);
    if (viewMode === 'day' || viewMode === 'caregivers') {
      d.setUTCDate(d.getUTCDate() + 1);
    } else if (viewMode === 'week') {
      d.setUTCDate(d.getUTCDate() + 7);
    } else if (viewMode === 'month') {
      d.setUTCMonth(d.getUTCMonth() + 1);
    }
    setCurrentDateStr(d.toISOString().split('T')[0]);
  };

  const handleToday = () => {
    setCurrentDateStr(getTodayDateStr());
  };

  // Helper: Get days of current week (Monday to Sunday)
  const currentWeekDays = useMemo(() => {
    const current = parseUtcDateStr(currentDateStr);
    const day = current.getUTCDay();
    const diffToMonday = current.getUTCDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth(), diffToMonday));

    const week: { dateStr: string; dayName: string; dayNumber: number; isToday: boolean }[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(Date.UTC(monday.getUTCFullYear(), monday.getUTCMonth(), monday.getUTCDate() + i));
      const str = d.toISOString().split('T')[0];
      week.push({
        dateStr: str,
        dayName: d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }),
        dayNumber: d.getUTCDate(),
        isToday: str === todayStr,
      });
    }
    return week;
  }, [currentDateStr, todayStr]);

  // Month grid days
  const monthDays = useMemo(() => {
    const current = parseUtcDateStr(currentDateStr);
    const year = current.getUTCFullYear();
    const month = current.getUTCMonth();
    const firstDay = new Date(Date.UTC(year, month, 1));
    const lastDay = new Date(Date.UTC(year, month + 1, 0));

    const startOffset = (firstDay.getUTCDay() + 6) % 7;
    const totalDays = lastDay.getUTCDate();

    const days: { dateStr: string; dayNumber: number; isCurrentMonth: boolean; isToday: boolean }[] = [];

    // Prev month padding
    for (let i = startOffset - 1; i >= 0; i--) {
      const d = new Date(Date.UTC(year, month, -i));
      const str = d.toISOString().split('T')[0];
      days.push({
        dateStr: str,
        dayNumber: d.getUTCDate(),
        isCurrentMonth: false,
        isToday: str === todayStr,
      });
    }

    // Current month days
    for (let i = 1; i <= totalDays; i++) {
      const d = new Date(Date.UTC(year, month, i));
      const str = d.toISOString().split('T')[0];
      days.push({
        dateStr: str,
        dayNumber: i,
        isCurrentMonth: true,
        isToday: str === todayStr,
      });
    }

    return days;
  }, [currentDateStr, todayStr]);

  // Quick Action Handlers
  const handleOpenReschedule = (apt: Appointment, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setRescheduleApt(apt);
    setRescheduleDate(apt.date);
    setRescheduleTime(apt.startTime);
    setRescheduleDuration(apt.durationMinutes);
    setRescheduleReason('');
    setRescheduleConflict(null);
  };

  const handleOpenReassign = (apt: Appointment, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setReassignApt(apt);
    setSelectedNewCaregiverId(apt.caregiverId || '');
    setReassignConflict(null);
  };

  const handleOpenCancel = (apt: Appointment, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setCancelApt(apt);
    setCancelReason('');
    setCancelError(null);
  };

  // Submit Reschedule with server-side overlap prevention
  const handleConfirmReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleApt) return;

    if (rescheduleApt.caregiverId) {
      const conflict = checkAppointmentConflict(
        appointments,
        staffList,
        rescheduleApt.caregiverId,
        rescheduleDate,
        rescheduleTime,
        rescheduleDuration,
        rescheduleApt.id,
        rescheduleApt.patientId
      );
      if (conflict.hasConflict) {
        setRescheduleConflict(conflict.reason || 'Caregiver has a conflict with another scheduled visit at this time.');
        return;
      }
    }

    setSubmittingAction(true);
    try {
      await onRescheduleAppointment(
        rescheduleApt.id,
        rescheduleDate,
        rescheduleTime,
        rescheduleDuration
      );
      setRescheduleApt(null);
    } catch (err) {
      setRescheduleConflict(err instanceof Error ? err.message : 'Failed to reschedule.');
    } finally {
      setSubmittingAction(false);
    }
  };

  // Submit Reassign with server-side overlap prevention
  const handleConfirmReassign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reassignApt) return;

    setSubmittingAction(true);
    try {
      if (!selectedNewCaregiverId) {
        await onQuickAssignCaregiver(reassignApt.id, null);
        setReassignApt(null);
        return;
      }

      const conflict = checkAppointmentConflict(
        appointments,
        staffList,
        selectedNewCaregiverId,
        reassignApt.date,
        reassignApt.startTime,
        reassignApt.durationMinutes,
        reassignApt.id
      );

      if (conflict.hasConflict) {
        setReassignConflict(conflict.reason || 'Caregiver is not available for this appointment slot.');
        return;
      }

      const targetStaff = staffList.find((s) => s.id === selectedNewCaregiverId);
      if (targetStaff) {
        await onQuickAssignCaregiver(reassignApt.id, targetStaff);
      }
      setReassignApt(null);
    } catch (err) {
      setReassignConflict(err instanceof Error ? err.message : 'Failed to reassign caregiver.');
    } finally {
      setSubmittingAction(false);
    }
  };

  // Submit Cancel
  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelApt) return;

    setSubmittingAction(true);
    setCancelError(null);
    try {
      await onCancelAppointment(cancelApt, cancelReason);
      setCancelApt(null);
    } catch (err) {
      setCancelError(err instanceof Error ? err.message : 'Unable to cancel appointment.');
    } finally {
      setSubmittingAction(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Header & Prominent Create Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-white border border-neutral-200 rounded-xl shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-neutral-900 tracking-tight">
              Appointment Dispatch & Scheduling
            </h1>
            <span className="text-[11px] font-semibold text-teal-800 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded">
              Homecare Operations
            </span>
          </div>
          <p className="text-xs text-neutral-500 mt-1">
            Dispatch caregivers, monitor daily schedules, manage unassigned queues, and resolve scheduling conflicts.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenCreateAppointment}
          className="flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-lg shadow-xs transition-colors shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Create Appointment</span>
        </button>
      </div>

      {/* Unassigned Appointments Queue Banner */}
      {unassignedQueue.length > 0 && showUnassignedDrawer && (
        <div className="p-4 bg-amber-50/80 border border-amber-200 rounded-xl space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-700" />
              <span className="text-xs font-bold text-amber-900">
                Unassigned Dispatch Queue ({unassignedQueue.length} Visits Pending Caregiver Assignment)
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowUnassignedDrawer(false)}
              className="text-[11px] text-amber-800 hover:text-amber-950 underline cursor-pointer"
            >
              Hide Queue
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {unassignedQueue.map((apt) => (
              <div
                key={apt.id}
                className="p-3 bg-white border border-amber-300 rounded-lg shadow-2xs space-y-2 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-neutral-900">{apt.patientName}</div>
                    <div className="text-[11px] text-neutral-500 flex items-center gap-1 mt-0.5">
                      <Phone className="w-3 h-3 text-neutral-400" />
                      <span>{apt.patientPhone}</span>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono tabular-nums text-neutral-600 bg-neutral-100 px-1.5 py-0.5 rounded border border-neutral-200">
                    {apt.date} · {apt.startTime}
                  </span>
                </div>

                <div className="text-[11px] text-teal-800 font-medium">{apt.serviceName} ({apt.durationMinutes}m)</div>
                <div className="text-[11px] text-neutral-500 truncate flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-neutral-400 shrink-0" />
                  <span>{apt.patientAddress}</span>
                </div>

                <div className="pt-2 border-t border-neutral-100 flex items-center justify-between">
                  <span className="text-[10px] text-amber-800 font-semibold flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3 text-amber-600" />
                    Needs Staff
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleOpenReassign(apt)}
                      className="px-2.5 py-1 text-[11px] font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 rounded transition-colors cursor-pointer"
                    >
                      Assign Staff &rarr;
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectAppointment(apt)}
                      className="p-1 text-neutral-500 hover:text-neutral-800 rounded hover:bg-neutral-100"
                      title="View Details"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Control Bar: Search, Filters & View Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3.5 bg-white border border-neutral-200 rounded-xl shadow-xs">
        {/* Search by Patient Name & Phone Number */}
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-neutral-400" />
          <input
            type="text"
            placeholder="Search patient name, phone (e.g. 98765), caregiver, address..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs border border-neutral-300 rounded-lg bg-neutral-50/50 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-teal-700"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-2 text-neutral-400 hover:text-neutral-700"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Filter Dropdowns */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Caregiver Filter */}
          <select
            value={caregiverFilter}
            onChange={(e) => setCaregiverFilter(e.target.value)}
            className="px-2.5 py-1.5 border border-neutral-300 rounded-lg bg-white text-xs text-neutral-700 focus:outline-hidden focus:ring-1 focus:ring-teal-700"
          >
            <option value="">All Caregivers</option>
            <option value="unassigned">⚠️ Unassigned Only</option>
            {staffList.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.type})
              </option>
            ))}
          </select>

          {/* Service Filter */}
          <select
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value)}
            className="px-2.5 py-1.5 border border-neutral-300 rounded-lg bg-white text-xs text-neutral-700 focus:outline-hidden focus:ring-1 focus:ring-teal-700"
          >
            <option value="">All Services</option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 border border-neutral-300 rounded-lg bg-white text-xs text-neutral-700 focus:outline-hidden focus:ring-1 focus:ring-teal-700"
          >
            <option value="">All Statuses</option>
            <option value="Scheduled">Scheduled</option>
            <option value="Confirmed">Confirmed</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
            <option value="No-show">No-show</option>
          </select>

          {/* Clear Filters Button if any active */}
          {activeFiltersCount > 0 && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs text-neutral-600 hover:text-neutral-900 bg-neutral-100 hover:bg-neutral-200 rounded-lg transition-colors cursor-pointer"
              title="Reset all search and filters"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset ({activeFiltersCount})</span>
            </button>
          )}
        </div>

        {/* Calendar View Switcher with Caregivers mode */}
        <div className="flex items-center gap-1 p-0.5 bg-neutral-100 rounded-lg text-xs self-start lg:self-auto shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('day')}
            className={`px-2.5 py-1 font-medium rounded-md transition-colors cursor-pointer ${
              viewMode === 'day' ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            Day
          </button>
          <button
            type="button"
            onClick={() => setViewMode('week')}
            className={`px-2.5 py-1 font-medium rounded-md transition-colors cursor-pointer ${
              viewMode === 'week' ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            Week
          </button>
          <button
            type="button"
            onClick={() => setViewMode('month')}
            className={`px-2.5 py-1 font-medium rounded-md transition-colors cursor-pointer ${
              viewMode === 'month' ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            Month
          </button>
          <button
            type="button"
            onClick={() => setViewMode('caregivers')}
            className={`px-2.5 py-1 font-medium rounded-md transition-colors cursor-pointer flex items-center gap-1 ${
              viewMode === 'caregivers' ? 'bg-white text-teal-900 shadow-xs' : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            <Users className="w-3.5 h-3.5 text-teal-800" />
            <span>Caregivers</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`px-2.5 py-1 font-medium rounded-md transition-colors cursor-pointer ${
              viewMode === 'list' ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            List
          </button>
        </div>
      </div>

      {/* Date Navigator Header for Calendar Modes with Interactive Date Picker */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-white border border-neutral-200 rounded-xl shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          {/* Prev/Next buttons */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handlePrev}
              className="p-1.5 text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 rounded-md transition-colors cursor-pointer"
              title="Previous period"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleToday}
              className="px-2.5 py-1 text-xs font-semibold text-teal-800 hover:bg-teal-50 border border-teal-200 rounded-md transition-colors cursor-pointer"
            >
              Today ({getDisplayTodayLabel()})
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="p-1.5 text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 rounded-md transition-colors cursor-pointer"
              title="Next period"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Interactive Date Picker input */}
          <div className="flex items-center gap-1.5 px-2 py-1 bg-neutral-50 border border-neutral-200 rounded-lg text-xs">
            <CalendarIcon className="w-3.5 h-3.5 text-teal-800" />
            <input
              type="date"
              value={currentDateStr}
              onChange={(e) => {
                if (e.target.value) setCurrentDateStr(e.target.value);
              }}
              className="bg-transparent text-xs font-semibold text-neutral-800 focus:outline-hidden cursor-pointer"
            />
          </div>

          {/* Date Label */}
          <span className="text-xs font-semibold text-neutral-800 font-mono tabular-nums ml-1">
            {(viewMode === 'day' || viewMode === 'caregivers') && (
              new Date(currentDateStr).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric' })
            )}
            {viewMode === 'week' && `Week of ${currentWeekDays[0]?.dateStr} — ${currentWeekDays[6]?.dateStr}`}
            {viewMode === 'month' && new Date(currentDateStr).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            {viewMode === 'list' && `Showing ${filteredAppointments.length} Total Visits`}
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs text-neutral-500">
          {!showUnassignedDrawer && unassignedQueue.length > 0 && (
            <button
              type="button"
              onClick={() => setShowUnassignedDrawer(true)}
              className="text-amber-800 hover:underline font-medium text-[11px] flex items-center gap-1"
            >
              <AlertCircle className="w-3 h-3 text-amber-700" />
              <span>Show {unassignedQueue.length} Unassigned</span>
            </button>
          )}
          <span>
            Showing <strong className="text-neutral-900 font-mono tabular-nums">{filteredAppointments.length}</strong> matching visits
          </span>
        </div>
      </div>

      {/* --- VIEW MODE 1: WEEK VIEW --- */}
      {viewMode === 'week' && (
        <div className="bg-white border border-neutral-200 rounded-xl shadow-xs overflow-x-auto">
          <div className="grid grid-cols-7 min-w-[950px] border-b border-neutral-200 text-xs font-semibold text-neutral-700 bg-neutral-50 divide-x divide-neutral-200">
            {currentWeekDays.map((col) => (
              <div
                key={col.dateStr}
                onClick={() => {
                  setCurrentDateStr(col.dateStr);
                }}
                className={`p-3 text-center cursor-pointer transition-colors ${
                  col.isToday ? 'bg-teal-50/70 text-teal-900' : 'hover:bg-neutral-100/50'
                }`}
              >
                <div className="text-[11px] font-medium text-neutral-500 uppercase">{col.dayName}</div>
                <div className={`text-base font-bold font-mono tabular-nums mt-0.5 ${col.isToday ? 'text-teal-800' : 'text-neutral-900'}`}>
                  {col.dayNumber}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 min-w-[950px] divide-x divide-neutral-200 text-xs min-h-[520px]">
            {currentWeekDays.map((col) => {
              const dayAppointments = filteredAppointments
                .filter((a) => a.date === col.dateStr)
                .sort((a, b) => a.startTime.localeCompare(b.startTime));

              return (
                <div
                  key={col.dateStr}
                  className={`p-2 space-y-2.5 ${col.isToday ? 'bg-teal-50/15' : 'bg-white'}`}
                >
                  {dayAppointments.length === 0 ? (
                    <div className="h-28 flex flex-col items-center justify-center text-[11px] text-neutral-400 gap-1">
                      <span>No visits</span>
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentDateStr(col.dateStr);
                          onOpenCreateAppointment();
                        }}
                        className="text-[10px] text-teal-800 hover:underline"
                      >
                        + Add visit
                      </button>
                    </div>
                  ) : (
                    dayAppointments.map((apt) => (
                      <div
                        key={apt.id}
                        className={`p-2.5 rounded-lg border hover:shadow-xs transition-all space-y-1.5 ${
                          !apt.caregiverId
                            ? 'bg-amber-50/70 border-amber-300'
                            : apt.status === 'Cancelled'
                            ? 'bg-neutral-50 border-neutral-200 opacity-60'
                            : 'bg-white border-neutral-200 hover:border-teal-700'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-mono font-semibold text-neutral-900 tabular-nums">
                            {apt.startTime}
                          </span>
                          <span className={`text-[9px] font-semibold px-1.5 py-0.2 rounded border ${getStatusBadge(apt.status)}`}>
                            {apt.status}
                          </span>
                        </div>

                        <div>
                          <div 
                            onClick={() => onSelectAppointment(apt)}
                            className="font-bold text-neutral-900 truncate cursor-pointer hover:text-teal-800"
                            title={apt.patientName}
                          >
                            {apt.patientName}
                          </div>
                          <div className="text-[10px] text-neutral-500 font-mono truncate flex items-center gap-1">
                            <Phone className="w-2.5 h-2.5 text-neutral-400" />
                            <span>{apt.patientPhone}</span>
                          </div>
                        </div>

                        <div className="text-[11px] text-neutral-700 truncate">
                          {apt.serviceName}
                        </div>

                        <div className="pt-1.5 border-t border-neutral-100 flex items-center justify-between text-[10px] text-neutral-500">
                          <span className="truncate max-w-[80px]">
                            {apt.caregiverName ? apt.caregiverName.split(' ')[0] : '⚠️ Unassigned'}
                          </span>
                          <span className="font-mono">{apt.durationMinutes}m</span>
                        </div>

                        {/* Quick actions row */}
                        <div className="pt-1 border-t border-neutral-100/70 flex items-center justify-between gap-1 text-[10px]">
                          <button
                            type="button"
                            onClick={() => onSelectAppointment(apt)}
                            className="text-teal-800 hover:underline font-medium"
                          >
                            View
                          </button>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={(e) => handleOpenReschedule(apt, e)}
                              className="text-neutral-500 hover:text-neutral-900 hover:underline"
                              title="Reschedule visit"
                            >
                              Resched
                            </button>
                            <span className="text-neutral-300">·</span>
                            <button
                              type="button"
                              onClick={(e) => handleOpenReassign(apt, e)}
                              className="text-neutral-500 hover:text-neutral-900 hover:underline"
                              title="Reassign caregiver"
                            >
                              Assign
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* --- VIEW MODE 2: DAY VIEW --- */}
      {viewMode === 'day' && (
        <div className="bg-white border border-neutral-200 rounded-xl shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
            <div>
              <h2 className="text-sm font-bold text-neutral-900">
                Daily Schedule for {currentDateStr}
              </h2>
              <p className="text-xs text-neutral-500">
                {filteredAppointments.filter((a) => a.date === currentDateStr).length} visits scheduled
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenCreateAppointment}
              className="text-xs font-semibold text-teal-800 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Visit to this Day</span>
            </button>
          </div>

          <div className="space-y-3">
            {filteredAppointments.filter((a) => a.date === currentDateStr).length === 0 ? (
              <div className="py-12 text-center text-neutral-500 text-xs space-y-2">
                <p>No appointments found for {currentDateStr}.</p>
                <button
                  type="button"
                  onClick={onOpenCreateAppointment}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-lg cursor-pointer"
                >
                  Create Appointment
                </button>
              </div>
            ) : (
              filteredAppointments
                .filter((a) => a.date === currentDateStr)
                .sort((a, b) => a.startTime.localeCompare(b.startTime))
                .map((apt) => (
                  <div
                    key={apt.id}
                    className={`p-4 rounded-xl border transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                      !apt.caregiverId
                        ? 'bg-amber-50/50 border-amber-300'
                        : apt.status === 'Cancelled'
                        ? 'bg-neutral-50 border-neutral-200 opacity-60'
                        : 'bg-white border-neutral-200 hover:border-teal-700'
                    }`}
                  >
                    <div className="flex items-start gap-4 flex-1">
                      {/* Time slot column */}
                      <div className="w-24 shrink-0">
                        <div className="font-mono text-sm font-bold text-neutral-900 tabular-nums">
                          {apt.startTime}
                        </div>
                        <div className="text-xs text-neutral-400 font-mono tabular-nums">
                          to {apt.endTime}
                        </div>
                        <div className="text-[11px] text-neutral-500 mt-0.5">
                          {apt.durationMinutes} mins
                        </div>
                      </div>

                      {/* Main info */}
                      <div className="space-y-1.5 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectAppointment(apt)}
                            className="text-sm font-bold text-neutral-900 hover:text-teal-800 text-left cursor-pointer"
                          >
                            {apt.patientName}
                          </button>
                          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${getStatusBadge(apt.status)}`}>
                            {apt.status}
                          </span>
                          {apt.isRecurring && (
                            <span className="text-[10px] text-neutral-500 flex items-center gap-1 font-medium bg-neutral-100 px-1.5 py-0.5 rounded">
                              <Repeat className="w-3 h-3 text-teal-800" />
                              <span>Recurring</span>
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-4 text-xs">
                          <div className="text-neutral-700 font-medium flex items-center gap-1.5">
                            <Stethoscope className="w-3.5 h-3.5 text-teal-800" />
                            <span>{apt.serviceName}</span>
                          </div>

                          <div className="text-neutral-600 flex items-center gap-1 font-mono">
                            <Phone className="w-3 h-3 text-neutral-400" />
                            <span>{apt.patientPhone}</span>
                          </div>

                          <div className="text-neutral-500 flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                            <span className="truncate max-w-xs">{apt.patientAddress}</span>
                          </div>
                        </div>

                        {apt.notes && (
                          <div className="text-[11px] text-neutral-600 bg-neutral-50 p-2 rounded border border-neutral-200/60 max-w-xl">
                            {apt.notes}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Caregiver & Quick Actions column */}
                    <div className="flex flex-col sm:flex-row md:flex-col items-start sm:items-center md:items-end justify-between gap-3 shrink-0 pt-3 md:pt-0 border-t md:border-t-0 border-neutral-100">
                      <div className="text-left md:text-right">
                        {apt.caregiverName ? (
                          <div>
                            <div className="text-xs font-semibold text-neutral-900">
                              {apt.caregiverName}
                            </div>
                            <div className="text-[11px] text-neutral-500 flex items-center md:justify-end gap-1">
                              <UserCheck className="w-3 h-3 text-teal-800" />
                              <span>{apt.caregiverPhone || 'Assigned Staff'}</span>
                            </div>
                          </div>
                        ) : (
                          <div className="text-xs font-semibold text-amber-800 bg-amber-50 px-2.5 py-1 rounded border border-amber-200 flex items-center gap-1">
                            <AlertCircle className="w-3.5 h-3.5 text-amber-700" />
                            <span>Needs Caregiver</span>
                          </div>
                        )}
                      </div>

                      {/* Quick action buttons */}
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectAppointment(apt)}
                          className="px-2.5 py-1 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded transition-colors cursor-pointer"
                        >
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleOpenReschedule(apt, e)}
                          className="px-2 py-1 text-xs font-medium text-neutral-700 bg-neutral-100 hover:bg-neutral-200 rounded transition-colors cursor-pointer"
                          title="Reschedule appointment date & time"
                        >
                          Reschedule
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleOpenReassign(apt, e)}
                          className="px-2 py-1 text-xs font-medium text-neutral-700 bg-neutral-100 hover:bg-neutral-200 rounded transition-colors cursor-pointer"
                          title="Reassign caregiver"
                        >
                          Reassign
                        </button>
                        {apt.status !== 'Cancelled' && (
                          <button
                            type="button"
                            onClick={(e) => handleOpenCancel(apt, e)}
                            className="px-2 py-1 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 rounded transition-colors cursor-pointer"
                            title="Cancel appointment"
                          >
                            Cancel
                          </button>
                        )}
                        {onOpenInvoice && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenInvoice(apt);
                            }}
                            className="p-1 text-neutral-500 hover:text-neutral-800 hover:bg-neutral-100 rounded"
                            title="Export Invoice PDF"
                          >
                            <Printer className="w-3.5 h-3.5 text-teal-800" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))
            )}
          </div>
        </div>
      )}

      {/* --- VIEW MODE 3: CAREGIVER-BASED SCHEDULE VIEW (SWIMLANES) --- */}
      {viewMode === 'caregivers' && (
        <div className="bg-white border border-neutral-200 rounded-xl shadow-xs overflow-hidden">
          <div className="p-4 border-b border-neutral-200 bg-neutral-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-neutral-900 flex items-center gap-2">
                <Users className="w-4 h-4 text-teal-800" />
                <span>Caregiver Daily Roster & Schedule — {currentDateStr}</span>
              </h2>
              <p className="text-xs text-neutral-500">
                Swimlane view of all active staff assignments, shift hours, and unassigned visits for this date.
              </p>
            </div>
            <div className="text-xs text-neutral-600">
              {staffList.length} Staff Members · {unassignedQueue.filter((a) => a.date === currentDateStr).length} Unassigned Today
            </div>
          </div>

          <div className="overflow-x-auto">
            <div className="flex divide-x divide-neutral-200 min-w-[1100px] min-h-[550px]">
              {/* Column 0: Unassigned on this date */}
              <div className="w-72 shrink-0 bg-amber-50/30 flex flex-col">
                <div className="p-3 border-b border-neutral-200 bg-amber-50/80 sticky top-0 z-10">
                  <div className="flex items-center justify-between">
                    <div className="font-bold text-xs text-amber-900 flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 text-amber-700" />
                      <span>Unassigned Visits</span>
                    </div>
                    <span className="text-[10px] font-mono font-bold bg-amber-200/80 text-amber-900 px-1.5 py-0.5 rounded">
                      {appointments.filter((a) => !a.caregiverId && a.date === currentDateStr && a.status !== 'Cancelled').length}
                    </span>
                  </div>
                  <div className="text-[10px] text-amber-800 mt-0.5">
                    Visits awaiting staff allocation
                  </div>
                </div>

                <div className="p-2.5 space-y-2.5 flex-1">
                  {appointments.filter((a) => !a.caregiverId && a.date === currentDateStr && a.status !== 'Cancelled').length === 0 ? (
                    <div className="h-32 flex flex-col items-center justify-center text-[11px] text-neutral-400 text-center p-3">
                      <span>✓ All visits assigned for this date</span>
                    </div>
                  ) : (
                    appointments
                      .filter((a) => !a.caregiverId && a.date === currentDateStr && a.status !== 'Cancelled')
                      .map((apt) => (
                        <div
                          key={apt.id}
                          className="p-3 bg-white border border-amber-300 rounded-lg shadow-2xs space-y-2 text-xs"
                        >
                          <div className="flex items-start justify-between gap-1">
                            <div>
                              <div className="font-bold text-neutral-900">{apt.patientName}</div>
                              <div className="text-[10px] text-neutral-500 font-mono">{apt.patientPhone}</div>
                            </div>
                            <span className="text-[10px] font-mono font-semibold bg-neutral-100 px-1 py-0.5 rounded text-neutral-700">
                              {apt.startTime}
                            </span>
                          </div>

                          <div className="text-[11px] text-teal-800 font-medium">
                            {apt.serviceName} ({apt.durationMinutes}m)
                          </div>

                          <div className="text-[10px] text-neutral-500 truncate flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-neutral-400 shrink-0" />
                            <span>{apt.patientAddress}</span>
                          </div>

                          <div className="pt-2 border-t border-neutral-100 flex items-center justify-between">
                            <button
                              type="button"
                              onClick={() => onSelectAppointment(apt)}
                              className="text-[11px] text-neutral-600 hover:text-neutral-900 underline"
                            >
                              Details
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenReassign(apt)}
                              className="px-2 py-0.5 text-[11px] font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded transition-colors"
                            >
                              Assign Staff
                            </button>
                          </div>
                        </div>
                      ))
                  )}
                </div>
              </div>

              {/* Columns 1..N: Each Caregiver */}
              {staffList.map((staff) => {
                const staffAppointments = filteredAppointments
                  .filter((a) => a.caregiverId === staff.id && a.date === currentDateStr && a.status !== 'Cancelled')
                  .sort((a, b) => a.startTime.localeCompare(b.startTime));

                const isOnLeave = staff.leaveDates && staff.leaveDates.includes(currentDateStr);

                return (
                  <div key={staff.id} className="w-72 shrink-0 bg-white flex flex-col">
                    {/* Staff Header */}
                    <div className="p-3 border-b border-neutral-200 bg-neutral-50/80 sticky top-0 z-10">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-xs text-neutral-900 truncate">
                            {staff.name}
                          </div>
                          <div className="text-[10px] text-neutral-500 flex items-center gap-1 mt-0.5">
                            <span className="font-medium text-teal-800">{staff.type}</span>
                            <span>·</span>
                            <span>{staff.shift}</span>
                          </div>
                        </div>

                        {isOnLeave ? (
                          <span className="text-[9px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded">
                            On Leave
                          </span>
                        ) : (
                          <span className="text-[10px] font-mono font-bold bg-neutral-200 text-neutral-800 px-1.5 py-0.5 rounded">
                            {staffAppointments.length}
                          </span>
                        )}
                      </div>

                      <div className="mt-2 flex items-center justify-between text-[10px]">
                        <span className="text-neutral-500 font-mono">{staff.phone}</span>
                        <button
                          type="button"
                          onClick={() => {
                            onOpenCreateAppointment();
                          }}
                          className="text-teal-800 hover:underline font-semibold"
                          title={`Schedule visit for ${staff.name}`}
                        >
                          + Schedule
                        </button>
                      </div>
                    </div>

                    {/* Staff Visits */}
                    <div className="p-2.5 space-y-2.5 flex-1 bg-neutral-50/20">
                      {isOnLeave && (
                        <div className="p-2.5 bg-rose-50/80 border border-rose-200 rounded-lg text-rose-800 text-[11px] text-center">
                          Staff member is marked on leave for {currentDateStr}.
                        </div>
                      )}

                      {staffAppointments.length === 0 ? (
                        <div className="h-32 flex flex-col items-center justify-center text-[11px] text-neutral-400 gap-1 text-center p-3">
                          <span>No visits scheduled</span>
                          <button
                            type="button"
                            onClick={onOpenCreateAppointment}
                            className="text-[10px] text-teal-800 hover:underline"
                          >
                            + Add visit
                          </button>
                        </div>
                      ) : (
                        staffAppointments.map((apt) => (
                          <div
                            key={apt.id}
                            className="p-3 bg-white border border-neutral-200 hover:border-teal-700 rounded-lg shadow-2xs space-y-2 text-xs transition-all"
                          >
                            <div className="flex items-start justify-between gap-1">
                              <div>
                                <div 
                                  onClick={() => onSelectAppointment(apt)}
                                  className="font-bold text-neutral-900 cursor-pointer hover:text-teal-800 truncate"
                                  title={apt.patientName}
                                >
                                  {apt.patientName}
                                </div>
                                <div className="text-[10px] text-neutral-500 font-mono flex items-center gap-1">
                                  <Phone className="w-2.5 h-2.5 text-neutral-400" />
                                  <span>{apt.patientPhone}</span>
                                </div>
                              </div>
                              <span className={`text-[9px] font-semibold px-1.5 py-0.2 rounded border ${getStatusBadge(apt.status)}`}>
                                {apt.status}
                              </span>
                            </div>

                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-mono font-bold text-neutral-900 tabular-nums">
                                {apt.startTime} - {apt.endTime}
                              </span>
                              <span className="text-neutral-500 font-mono">{apt.durationMinutes}m</span>
                            </div>

                            <div className="text-[11px] text-neutral-700 truncate">
                              {apt.serviceName}
                            </div>

                            <div className="text-[10px] text-neutral-500 truncate flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-neutral-400 shrink-0" />
                              <span>{apt.patientAddress}</span>
                            </div>

                            {/* Actions on caregiver card */}
                            <div className="pt-2 border-t border-neutral-100 flex items-center justify-between text-[10px]">
                              <button
                                type="button"
                                onClick={() => onSelectAppointment(apt)}
                                className="text-teal-800 hover:underline font-semibold"
                              >
                                View
                              </button>

                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={(e) => handleOpenReschedule(apt, e)}
                                  className="text-neutral-600 hover:text-neutral-900 hover:underline"
                                >
                                  Resched
                                </button>
                                <span className="text-neutral-300">·</span>
                                <button
                                  type="button"
                                  onClick={(e) => handleOpenReassign(apt, e)}
                                  className="text-neutral-600 hover:text-neutral-900 hover:underline"
                                >
                                  Reassign
                                </button>
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* --- VIEW MODE 4: MONTH VIEW --- */}
      {viewMode === 'month' && (
        <div className="bg-white border border-neutral-200 rounded-xl shadow-xs overflow-hidden">
          <div className="grid grid-cols-7 border-b border-neutral-200 text-xs font-semibold text-neutral-700 bg-neutral-50 divide-x divide-neutral-200 text-center py-2.5">
            <div>Mon</div>
            <div>Tue</div>
            <div>Wed</div>
            <div>Thu</div>
            <div>Fri</div>
            <div>Sat</div>
            <div>Sun</div>
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-neutral-200 text-xs">
            {monthDays.map((day) => {
              const dayAppointments = filteredAppointments.filter((a) => a.date === day.dateStr);

              return (
                <div
                  key={day.dateStr}
                  onClick={() => {
                    setCurrentDateStr(day.dateStr);
                    setViewMode('day');
                  }}
                  className={`min-h-[96px] p-1.5 space-y-1 cursor-pointer transition-colors ${
                    !day.isCurrentMonth
                      ? 'bg-neutral-50/50 text-neutral-400'
                      : day.isToday
                      ? 'bg-teal-50/30'
                      : 'bg-white hover:bg-neutral-50/80'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className={`font-mono tabular-nums font-semibold ${day.isToday ? 'text-teal-800' : 'text-neutral-700'}`}>
                      {day.dayNumber}
                    </span>
                    {dayAppointments.length > 0 && (
                      <span className="text-[10px] text-neutral-600 font-mono tabular-nums bg-neutral-100 px-1 py-0.2 rounded">
                        {dayAppointments.length}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1">
                    {dayAppointments.slice(0, 2).map((apt) => (
                      <div
                        key={apt.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectAppointment(apt);
                        }}
                        className={`p-1 rounded text-[10px] truncate leading-tight transition-colors ${
                          !apt.caregiverId
                            ? 'bg-amber-100/70 text-amber-900 border border-amber-200'
                            : 'bg-neutral-100 hover:bg-neutral-200 text-neutral-800'
                        }`}
                        title={`${apt.startTime} - ${apt.patientName} (${apt.serviceName})`}
                      >
                        <span className="font-semibold">{apt.startTime}</span>{' '}
                        <span>{apt.patientName.split(' ')[0]}</span>
                      </div>
                    ))}
                    {dayAppointments.length > 2 && (
                      <div className="text-[9px] text-neutral-500 text-center font-medium">
                        +{dayAppointments.length - 2} more
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* --- VIEW MODE 5: LIST VIEW --- */}
      {viewMode === 'list' && (
        <div className="bg-white border border-neutral-200 rounded-xl shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-neutral-700 divide-y divide-neutral-200">
              <thead className="bg-neutral-50 text-[11px] font-semibold text-neutral-500 uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Patient</th>
                  <th className="px-4 py-3">Date & Time</th>
                  <th className="px-4 py-3">Service</th>
                  <th className="px-4 py-3">Assigned Staff</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filteredAppointments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-neutral-500">
                      No matching appointments found.
                    </td>
                  </tr>
                ) : (
                  filteredAppointments.map((apt) => (
                    <tr
                      key={apt.id}
                      className="hover:bg-neutral-50/80 transition-colors cursor-pointer"
                      onClick={() => onSelectAppointment(apt)}
                    >
                      <td className="px-4 py-3">
                        <div className="font-bold text-neutral-900">{apt.patientName}</div>
                        <div className="text-[11px] text-neutral-500 flex items-center gap-1 mt-0.5 font-mono">
                          <Phone className="w-3 h-3 text-neutral-400" />
                          <span>{apt.patientPhone}</span>
                        </div>
                      </td>

                      <td className="px-4 py-3 font-mono tabular-nums">
                        <div className="font-semibold text-neutral-900">{apt.date}</div>
                        <div className="text-[11px] text-neutral-500">
                          {apt.startTime} - {apt.endTime} ({apt.durationMinutes}m)
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <div className="font-medium text-neutral-900">{apt.serviceName}</div>
                        {apt.isRecurring && (
                          <div className="text-[10px] text-teal-800 flex items-center gap-1 mt-0.5">
                            <Repeat className="w-3 h-3" />
                            <span>Recurring</span>
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        {apt.caregiverName ? (
                          <div>
                            <div className="font-semibold text-neutral-900">{apt.caregiverName}</div>
                            <div className="text-[11px] text-neutral-500 font-mono">{apt.caregiverPhone}</div>
                          </div>
                        ) : (
                          <span className="text-[11px] font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                            Unassigned
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${getStatusBadge(apt.status)}`}>
                          {apt.status}
                        </span>
                      </td>

                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {onOpenInvoice && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenInvoice(apt);
                              }}
                              className="px-2 py-1 text-xs font-medium text-neutral-700 bg-white hover:bg-neutral-100 border border-neutral-200 rounded transition-colors flex items-center gap-1 cursor-pointer"
                              title="Export Invoice / Care Receipt PDF"
                            >
                              <Printer className="w-3 h-3 text-teal-800" />
                              <span>Invoice</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenReschedule(apt, e);
                            }}
                            className="px-2 py-1 text-xs font-medium text-neutral-700 bg-neutral-100 hover:bg-neutral-200 rounded transition-colors cursor-pointer"
                          >
                            Reschedule
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenReassign(apt, e);
                            }}
                            className="px-2 py-1 text-xs font-medium text-neutral-700 bg-neutral-100 hover:bg-neutral-200 rounded transition-colors cursor-pointer"
                          >
                            Reassign
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectAppointment(apt);
                            }}
                            className="px-2.5 py-1 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded transition-colors cursor-pointer"
                          >
                            View
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* QUICK ACTION MODAL 1: RESCHEDULE APPOINTMENT            */}
      {/* ======================================================== */}
      {rescheduleApt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white border border-neutral-200 rounded-xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in">
            <div className="flex items-center justify-between p-4 border-b border-neutral-100">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-teal-800" />
                <h3 className="text-sm font-bold text-neutral-900">
                  Reschedule Appointment
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRescheduleApt(null)}
                className="p-1 text-neutral-400 hover:text-neutral-700 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmReschedule} className="p-4 space-y-3.5 text-xs">
              <div className="bg-neutral-50 p-2.5 rounded-lg border border-neutral-200/80 space-y-1">
                <div className="font-bold text-neutral-900">{rescheduleApt.patientName}</div>
                <div className="text-neutral-600">{rescheduleApt.serviceName}</div>
                <div className="text-neutral-500 font-mono">
                  Currently: {rescheduleApt.date} at {rescheduleApt.startTime} ({rescheduleApt.caregiverName || 'Unassigned'})
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-800">
                    New Date <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="date"
                    value={rescheduleDate}
                    onChange={(e) => {
                      setRescheduleDate(e.target.value);
                      setRescheduleConflict(null);
                    }}
                    required
                    className="w-full px-2.5 py-1.5 border border-neutral-300 rounded-lg bg-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-neutral-800">
                    New Start Time <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="time"
                    value={rescheduleTime}
                    onChange={(e) => {
                      setRescheduleTime(e.target.value);
                      setRescheduleConflict(null);
                    }}
                    required
                    className="w-full px-2.5 py-1.5 border border-neutral-300 rounded-lg bg-white"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-neutral-800">
                  Duration (Mins)
                </label>
                <select
                  value={rescheduleDuration}
                  onChange={(e) => {
                    setRescheduleDuration(Number(e.target.value));
                    setRescheduleConflict(null);
                  }}
                  className="w-full px-2.5 py-1.5 border border-neutral-300 rounded-lg bg-white"
                >
                  <option value={30}>30 mins</option>
                  <option value={60}>1 hour (60 mins)</option>
                  <option value={120}>2 hours</option>
                  <option value={240}>4 hours</option>
                  <option value={480}>8 hours</option>
                </select>
                <span className="text-[10px] text-neutral-500">
                  New End Time: {calculateEndTime(rescheduleTime, rescheduleDuration)}
                </span>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-neutral-800">
                  Reason for Rescheduling
                </label>
                <input
                  type="text"
                  placeholder="e.g. Patient requested morning slot, doctor appointment moved"
                  value={rescheduleReason}
                  onChange={(e) => setRescheduleReason(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-neutral-300 rounded-lg bg-white"
                />
              </div>

              {/* Conflict Alert Banner */}
              {rescheduleConflict && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-[11px] flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <strong className="block font-semibold">Caregiver Conflict Detected:</strong>
                    <span>{rescheduleConflict}</span>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={() => setRescheduleApt(null)}
                  className="px-3 py-1.5 text-xs text-neutral-700 bg-white border border-neutral-200 rounded-lg hover:bg-neutral-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingAction}
                  className="px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                >
                  {submittingAction ? 'Validating...' : 'Confirm Reschedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* QUICK ACTION MODAL 2: REASSIGN CAREGIVER               */}
      {/* ======================================================== */}
      {reassignApt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white border border-neutral-200 rounded-xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in">
            <div className="flex items-center justify-between p-4 border-b border-neutral-100">
              <div className="flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-teal-800" />
                <h3 className="text-sm font-bold text-neutral-900">
                  Assign / Reassign Caregiver
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReassignApt(null)}
                className="p-1 text-neutral-400 hover:text-neutral-700 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmReassign} className="p-4 space-y-3.5 text-xs">
              <div className="bg-neutral-50 p-2.5 rounded-lg border border-neutral-200/80 space-y-1">
                <div className="font-bold text-neutral-900">{reassignApt.patientName}</div>
                <div className="text-neutral-600">{reassignApt.serviceName}</div>
                <div className="text-neutral-500 font-mono">
                  Visit slot: {reassignApt.date} · {reassignApt.startTime} - {reassignApt.endTime} ({reassignApt.durationMinutes}m)
                </div>
              </div>

              <div className="space-y-2">
                <label className="font-semibold text-neutral-800">
                  Select Staff Member
                </label>

                <div className="max-h-60 overflow-y-auto space-y-1.5 border border-neutral-200 rounded-lg p-2">
                  {/* Unassigned option */}
                  <label
                    className={`flex items-center justify-between p-2 rounded-md border cursor-pointer transition-colors ${
                      selectedNewCaregiverId === ''
                        ? 'bg-amber-50 border-amber-300 text-amber-900'
                        : 'border-neutral-100 hover:bg-neutral-50'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="reassignStaff"
                        checked={selectedNewCaregiverId === ''}
                        onChange={() => {
                          setSelectedNewCaregiverId('');
                          setReassignConflict(null);
                        }}
                        className="accent-teal-800"
                      />
                      <div>
                        <span className="font-semibold">⚠️ Move to Unassigned Queue</span>
                        <div className="text-[10px] text-neutral-500">Remove current caregiver assignment</div>
                      </div>
                    </div>
                  </label>

                  {/* Staff List with real-time conflict badge */}
                  {staffList.map((stf) => {
                    const conflict = checkAppointmentConflict(
                      appointments,
                      staffList,
                      stf.id,
                      reassignApt.date,
                      reassignApt.startTime,
                      reassignApt.durationMinutes,
                      reassignApt.id
                    );

                    const isCurrent = reassignApt.caregiverId === stf.id;

                    return (
                      <label
                        key={stf.id}
                        className={`flex items-start justify-between p-2 rounded-md border cursor-pointer transition-colors ${
                          selectedNewCaregiverId === stf.id
                            ? 'bg-teal-50 border-teal-300 text-teal-900'
                            : conflict.hasConflict
                            ? 'border-neutral-200 bg-neutral-50/50'
                            : 'border-neutral-200 hover:bg-neutral-50'
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          <input
                            type="radio"
                            name="reassignStaff"
                            value={stf.id}
                            checked={selectedNewCaregiverId === stf.id}
                            onChange={() => {
                              setSelectedNewCaregiverId(stf.id);
                              setReassignConflict(conflict.hasConflict ? conflict.reason || null : null);
                            }}
                            className="accent-teal-800 mt-0.5"
                          />
                          <div>
                            <div className="font-semibold text-neutral-900">
                              {stf.name} {isCurrent && <span className="text-[10px] text-teal-800 font-normal">(Current)</span>}
                            </div>
                            <div className="text-[10px] text-neutral-500">
                              {stf.type} · Shift: {stf.shift}
                            </div>
                          </div>
                        </div>

                        <div>
                          {conflict.hasConflict ? (
                            <span className="text-[10px] font-semibold text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">
                              ⚠️ Conflict
                            </span>
                          ) : (
                            <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                              ✓ Available
                            </span>
                          )}
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Conflict warning */}
              {reassignConflict && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-[11px] flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <strong className="block font-semibold">Overlap Conflict (Assignment Blocked):</strong>
                    <span>{reassignConflict}</span>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={() => setReassignApt(null)}
                  className="px-3 py-1.5 text-xs text-neutral-700 bg-white border border-neutral-200 rounded-lg hover:bg-neutral-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={Boolean(reassignConflict) || submittingAction}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                    reassignConflict || submittingAction
                      ? 'bg-neutral-300 text-neutral-500 cursor-not-allowed'
                      : 'text-white bg-teal-800 hover:bg-teal-900 shadow-xs'
                  }`}
                >
                  {submittingAction
                    ? 'Assigning...'
                    : selectedNewCaregiverId === ''
                    ? 'Confirm Unassignment'
                    : 'Confirm Assignment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* QUICK ACTION MODAL 3: CANCEL APPOINTMENT               */}
      {/* ======================================================== */}
      {cancelApt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white border border-neutral-200 rounded-xl shadow-xl w-full max-w-sm overflow-hidden animate-in fade-in">
            <div className="flex items-center justify-between p-4 border-b border-neutral-100">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                <h3 className="text-sm font-bold text-neutral-900">
                  Cancel Appointment
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCancelApt(null)}
                className="p-1 text-neutral-400 hover:text-neutral-700 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmCancel} className="p-4 space-y-3 text-xs">
              <p className="text-neutral-600">
                Are you sure you want to cancel the home visit for <strong className="text-neutral-900">{cancelApt.patientName}</strong> on <span className="font-mono">{cancelApt.date} ({cancelApt.startTime})</span>?
              </p>

              <div className="space-y-1">
                <label className="font-semibold text-neutral-800">
                  Cancellation Reason
                </label>
                <input
                  type="text"
                  placeholder="e.g. Patient admitted to hospital, family requested cancellation"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-neutral-300 rounded-lg bg-white"
                />
              </div>

              {cancelError && (
                <div className="p-2 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-[11px]">
                  {cancelError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={() => setCancelApt(null)}
                  className="px-3 py-1.5 text-xs text-neutral-700 bg-white border border-neutral-200 rounded-lg hover:bg-neutral-50"
                >
                  Keep Visit
                </button>
                <button
                  type="submit"
                  disabled={submittingAction}
                  className="px-3.5 py-1.5 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                >
                  {submittingAction ? 'Cancelling...' : 'Yes, Cancel Visit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
