import React, { useState } from 'react';
import { Appointment, Patient, StaffMember, ServiceItem, AgencySettings } from '../../types';
import { getTodayDateStr, getDisplayTodayLabel } from '../../services/validation';
import { 
  Calendar, 
  Clock, 
  UserCheck, 
  AlertCircle, 
  CheckCircle2, 
  Users, 
  Plus, 
  ArrowRight, 
  MapPin, 
  Phone, 
  Stethoscope, 
  ChevronRight,
  TrendingUp,
  ShieldAlert,
  CalendarCheck2
} from 'lucide-react';

interface DashboardViewProps {
  appointments: Appointment[];
  patients: Patient[];
  staff: StaffMember[];
  services: ServiceItem[];
  agencySettings?: AgencySettings;
  onOpenCreateAppointment: () => void;
  onOpenAddPatient: () => void;
  onOpenAddStaff: () => void;
  onSelectAppointment: (apt: Appointment) => void;
  onNavigate: (tab: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  appointments,
  patients,
  staff,
  services,
  agencySettings,
  onOpenCreateAppointment,
  onOpenAddPatient,
  onOpenAddStaff,
  onSelectAppointment,
  onNavigate,
}) => {
  const TODAY_STR = getTodayDateStr();
  const [y, m, d] = TODAY_STR.split('-').map(Number);
  const tomorrowDate = new Date(Date.UTC(y, m - 1, d + 1));
  const tomorrowLabel = tomorrowDate.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
  const [timelineFilter, setTimelineFilter] = useState<'all' | 'morning' | 'afternoon' | 'evening'>('all');

  // Metrics
  const todayAppointments = appointments.filter((a) => a.date === TODAY_STR);
  const completedToday = todayAppointments.filter((a) => a.status === 'Completed').length;
  const upcomingAppointments = appointments.filter((a) => a.date > TODAY_STR && a.status !== 'Cancelled');
  const unassignedAppointments = appointments.filter((a) => !a.caregiverId && a.status !== 'Cancelled');
  const activeStaff = staff.filter((s) => s.status === 'Active');
  const activePatients = patients.filter((p) => p.status === 'Active');

  // Filtered timeline appointments
  const filteredTimeline = todayAppointments.filter((apt) => {
    if (timelineFilter === 'all') return true;
    const hour = parseInt(apt.startTime.split(':')[0], 10);
    if (timelineFilter === 'morning') return hour < 12;
    if (timelineFilter === 'afternoon') return hour >= 12 && hour < 17;
    if (timelineFilter === 'evening') return hour >= 17;
    return true;
  }).sort((a, b) => a.startTime.localeCompare(b.startTime));

  // Status counts for today
  const statusCounts = {
    Scheduled: todayAppointments.filter((a) => a.status === 'Scheduled').length,
    Confirmed: todayAppointments.filter((a) => a.status === 'Confirmed').length,
    'In Progress': todayAppointments.filter((a) => a.status === 'In Progress').length,
    Completed: todayAppointments.filter((a) => a.status === 'Completed').length,
    Cancelled: todayAppointments.filter((a) => a.status === 'Cancelled').length,
  };

  const getStatusStyle = (status: Appointment['status']) => {
    switch (status) {
      case 'Completed':
        return 'text-emerald-700 bg-emerald-50 border-emerald-200';
      case 'In Progress':
        return 'text-blue-700 bg-blue-50 border-blue-200';
      case 'Confirmed':
        return 'text-teal-800 bg-teal-50 border-teal-200';
      case 'Scheduled':
        return 'text-amber-800 bg-amber-50 border-amber-200';
      case 'Cancelled':
      case 'No-show':
        return 'text-rose-700 bg-rose-50 border-rose-200';
      default:
        return 'text-neutral-700 bg-neutral-100 border-neutral-200';
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner with Operational Date & Quick Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-5 bg-white border border-neutral-200 rounded-xl shadow-xs">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-teal-800">
            <span>{agencySettings?.agencyName || 'CareSaathi Operations Hub'}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{getDisplayTodayLabel()}</span>
          </div>
          <h1 className="text-xl md:text-2xl font-bold text-neutral-900 mt-1 tracking-tight">
            Homecare Operations Overview
          </h1>
          <p className="text-xs text-neutral-500 mt-1">
            Real-time dispatch, patient care schedules, and caregiver availability {agencySettings?.city ? `across ${agencySettings.city}` : 'across your service zones'}.
          </p>
        </div>

        {/* Quick Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenCreateAppointment}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-lg shadow-xs transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Create Appointment</span>
          </button>
          <button
            type="button"
            onClick={onOpenAddPatient}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-neutral-700 bg-white hover:bg-neutral-50 border border-neutral-200 rounded-lg transition-colors"
          >
            <Users className="w-3.5 h-3.5 text-neutral-500" />
            <span>Add Patient</span>
          </button>
          <button
            type="button"
            onClick={onOpenAddStaff}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-neutral-700 bg-white hover:bg-neutral-50 border border-neutral-200 rounded-lg transition-colors"
          >
            <UserCheck className="w-3.5 h-3.5 text-neutral-500" />
            <span>Add Staff</span>
          </button>
        </div>
      </div>

      {/* Unassigned Warning Banner (if any) */}
      {unassignedAppointments.length > 0 && (
        <div className="flex items-center justify-between p-3.5 bg-amber-50/80 border border-amber-200 rounded-xl text-xs text-amber-900">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
            <div>
              <span className="font-semibold">{unassignedAppointments.length} Unassigned Appointment(s)</span>
              <span className="hidden sm:inline text-amber-800"> require immediate caregiver dispatch, including urgent requests today.</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('appointments')}
            className="font-medium text-amber-900 hover:text-amber-950 underline shrink-0 ml-2"
          >
            Assign Now &rarr;
          </button>
        </div>
      )}

      {/* 6 Key Operational Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div className="p-4 bg-white border border-neutral-200 rounded-xl shadow-xs">
          <div className="text-[11px] font-medium text-neutral-500">Today's Visits</div>
          <div className="text-2xl font-bold font-mono text-neutral-900 tabular-nums mt-1">
            {todayAppointments.length}
          </div>
          <div className="text-[11px] text-teal-800 font-medium mt-1">
            {completedToday} done · {todayAppointments.length - completedToday} pending
          </div>
        </div>

        <div className="p-4 bg-white border border-neutral-200 rounded-xl shadow-xs">
          <div className="text-[11px] font-medium text-neutral-500">Completed Visits</div>
          <div className="text-2xl font-bold font-mono text-emerald-800 tabular-nums mt-1">
            {completedToday}
          </div>
          <div className="text-[11px] text-neutral-500 mt-1">
            {Math.round((completedToday / (todayAppointments.length || 1)) * 100)}% completion rate
          </div>
        </div>

        <div className="p-4 bg-white border border-neutral-200 rounded-xl shadow-xs">
          <div className="text-[11px] font-medium text-neutral-500">Upcoming Visits</div>
          <div className="text-2xl font-bold font-mono text-neutral-900 tabular-nums mt-1">
            {upcomingAppointments.length}
          </div>
          <div className="text-[11px] text-neutral-500 mt-1">
            Next 7 days schedule
          </div>
        </div>

        <div className={`p-4 bg-white border rounded-xl shadow-xs ${unassignedAppointments.length > 0 ? 'border-amber-300 bg-amber-50/20' : 'border-neutral-200'}`}>
          <div className="text-[11px] font-medium text-neutral-500">Unassigned</div>
          <div className={`text-2xl font-bold font-mono tabular-nums mt-1 ${unassignedAppointments.length > 0 ? 'text-amber-700' : 'text-neutral-900'}`}>
            {unassignedAppointments.length}
          </div>
          <div className="text-[11px] text-amber-800 font-medium mt-1">
            Needs caregiver match
          </div>
        </div>

        <div className="p-4 bg-white border border-neutral-200 rounded-xl shadow-xs">
          <div className="text-[11px] font-medium text-neutral-500">Active Caregivers</div>
          <div className="text-2xl font-bold font-mono text-teal-900 tabular-nums mt-1">
            {activeStaff.length}
          </div>
          <div className="text-[11px] text-neutral-500 mt-1">
            {staff.length - activeStaff.length} on approved leave
          </div>
        </div>

        <div className="p-4 bg-white border border-neutral-200 rounded-xl shadow-xs">
          <div className="text-[11px] font-medium text-neutral-500">Active Patients</div>
          <div className="text-2xl font-bold font-mono text-neutral-900 tabular-nums mt-1">
            {activePatients.length}
          </div>
          <div className="text-[11px] text-neutral-500 mt-1">
            {patients.length} total enrolled
          </div>
        </div>
      </div>

      {/* Main Grid: Today's Timeline (2 cols) & Status Distribution / Quick Staff Overviews (1 col) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2/3): Today's Schedule Timeline */}
        <div className="lg:col-span-2 bg-white border border-neutral-200 rounded-xl shadow-xs p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-neutral-100 pb-3">
            <div>
              <h2 className="text-sm font-bold text-neutral-900 tracking-tight">
                Today's Homecare Schedule
              </h2>
              <div className="text-xs text-neutral-500 mt-0.5">
                {todayAppointments.length} visits scheduled for home care today
              </div>
            </div>

            {/* Segmented Filter */}
            <div className="flex items-center gap-1 p-0.5 bg-neutral-100 rounded-lg text-xs">
              <button
                type="button"
                onClick={() => setTimelineFilter('all')}
                className={`px-2.5 py-1 font-medium rounded-md transition-colors ${
                  timelineFilter === 'all' ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                All Day
              </button>
              <button
                type="button"
                onClick={() => setTimelineFilter('morning')}
                className={`px-2.5 py-1 font-medium rounded-md transition-colors ${
                  timelineFilter === 'morning' ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                Morning
              </button>
              <button
                type="button"
                onClick={() => setTimelineFilter('afternoon')}
                className={`px-2.5 py-1 font-medium rounded-md transition-colors ${
                  timelineFilter === 'afternoon' ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                Afternoon
              </button>
              <button
                type="button"
                onClick={() => setTimelineFilter('evening')}
                className={`px-2.5 py-1 font-medium rounded-md transition-colors ${
                  timelineFilter === 'evening' ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                Evening
              </button>
            </div>
          </div>

          {/* Timeline List */}
          {filteredTimeline.length === 0 ? (
            <div className="py-12 text-center text-neutral-500 text-xs">
              No appointments found for the selected time slot.
            </div>
          ) : (
            <div className="divide-y divide-neutral-100">
              {filteredTimeline.map((apt) => (
                <div
                  key={apt.id}
                  onClick={() => onSelectAppointment(apt)}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-neutral-50/80 -mx-2 px-2 rounded-lg cursor-pointer transition-colors"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-16 shrink-0 pt-0.5">
                      <div className="font-mono text-xs font-semibold text-neutral-900 tabular-nums">
                        {apt.startTime}
                      </div>
                      <div className="text-[11px] text-neutral-400 font-mono tabular-nums">
                        {apt.endTime}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-neutral-900">
                          {apt.patientName}
                        </span>
                        <span className={`text-[10px] font-medium px-2 py-0.5 rounded border ${getStatusStyle(apt.status)}`}>
                          {apt.status}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 text-xs text-neutral-600">
                        <Stethoscope className="w-3.5 h-3.5 text-teal-800 shrink-0" />
                        <span>{apt.serviceName}</span>
                        <span aria-hidden="true" className="text-neutral-300">·</span>
                        <span className="text-neutral-500">{apt.durationMinutes} mins</span>
                      </div>

                      <div className="flex items-center gap-1.5 text-[11px] text-neutral-500 truncate max-w-md">
                        <MapPin className="w-3 h-3 text-neutral-400 shrink-0" />
                        <span className="truncate">{apt.patientAddress}</span>
                      </div>
                    </div>
                  </div>

                  {/* Caregiver Assignment Column */}
                  <div className="flex items-center justify-between sm:justify-end gap-3 pl-16 sm:pl-0">
                    <div className="text-right">
                      {apt.caregiverName ? (
                        <div>
                          <div className="text-xs font-medium text-neutral-900">
                            {apt.caregiverName}
                          </div>
                          <div className="text-[10px] text-neutral-500">
                            Assigned Staff
                          </div>
                        </div>
                      ) : (
                        <div className="text-xs font-medium text-amber-700 bg-amber-50 px-2 py-1 rounded">
                          Unassigned
                        </div>
                      )}
                    </div>
                    <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="pt-2 border-t border-neutral-100 flex items-center justify-between text-xs">
            <span className="text-neutral-500">Click any visit to update status or assign caregiver</span>
            <button
              type="button"
              onClick={() => onNavigate('appointments')}
              className="text-teal-800 hover:text-teal-900 font-semibold flex items-center gap-1"
            >
              <span>Full Calendar View</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Right Column (1/3): Status Distribution & Staff Overview */}
        <div className="space-y-6">
          {/* Status Distribution Card */}
          <div className="bg-white border border-neutral-200 rounded-xl shadow-xs p-5 space-y-3">
            <h2 className="text-sm font-bold text-neutral-900 tracking-tight">
              Today's Visit Status Breakdown
            </h2>

            <div className="space-y-2 pt-1 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-neutral-600">Completed</span>
                <span className="font-mono font-semibold text-emerald-800 tabular-nums">
                  {statusCounts.Completed}
                </span>
              </div>
              <div className="w-full h-1.5 bg-neutral-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-600 rounded-full"
                  style={{ width: `${(statusCounts.Completed / (todayAppointments.length || 1)) * 100}%` }}
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-neutral-600">In Progress</span>
                <span className="font-mono font-semibold text-blue-700 tabular-nums">
                  {statusCounts['In Progress']}
                </span>
              </div>
              <div className="w-full h-1.5 bg-neutral-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-600 rounded-full"
                  style={{ width: `${(statusCounts['In Progress'] / (todayAppointments.length || 1)) * 100}%` }}
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-neutral-600">Confirmed & Scheduled</span>
                <span className="font-mono font-semibold text-teal-800 tabular-nums">
                  {statusCounts.Confirmed + statusCounts.Scheduled}
                </span>
              </div>
              <div className="w-full h-1.5 bg-neutral-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-teal-700 rounded-full"
                  style={{ width: `${((statusCounts.Confirmed + statusCounts.Scheduled) / (todayAppointments.length || 1)) * 100}%` }}
                />
              </div>
            </div>
          </div>

          {/* Staff Availability Overview */}
          <div className="bg-white border border-neutral-200 rounded-xl shadow-xs p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-neutral-900 tracking-tight">
                Staff Roster Overview
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('staff')}
                className="text-xs text-teal-800 hover:text-teal-900 font-medium"
              >
                View Roster
              </button>
            </div>

            <div className="divide-y divide-neutral-100 text-xs">
              {staff.slice(0, 5).map((member) => (
                <div key={member.id} className="py-2.5 flex items-center justify-between">
                  <div className="space-y-0.5">
                    <div className="font-medium text-neutral-900 flex items-center gap-1.5">
                      <span>{member.name}</span>
                    </div>
                    <div className="text-[11px] text-neutral-500">
                      {member.type} · {member.shift.split(' ')[0]}
                    </div>
                  </div>

                  <div className="text-right">
                    <span
                      className={`text-[10px] font-medium px-2 py-0.5 rounded ${
                        member.status === 'Active'
                          ? 'bg-emerald-50 text-emerald-800'
                          : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {member.status}
                    </span>
                    <div className="text-[10px] text-neutral-500 font-mono tabular-nums mt-0.5">
                      {member.assignedAppointmentsCount} visits
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Upcoming Visit Preview */}
          <div className="bg-white border border-neutral-200 rounded-xl shadow-xs p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-neutral-900 tracking-tight">
                Upcoming Home Visits (Tomorrow)
              </h2>
              <span className="text-xs font-mono tabular-nums text-neutral-500">{tomorrowLabel}</span>
            </div>

            <div className="space-y-2 text-xs">
              {upcomingAppointments.slice(0, 3).map((apt) => (
                <div
                  key={apt.id}
                  onClick={() => onSelectAppointment(apt)}
                  className="p-2.5 rounded-lg border border-neutral-100 hover:bg-neutral-50 cursor-pointer transition-colors space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-neutral-900">{apt.patientName}</span>
                    <span className="font-mono tabular-nums text-neutral-600 font-medium">{apt.startTime}</span>
                  </div>
                  <div className="text-[11px] text-neutral-500">
                    {apt.serviceName} · {apt.caregiverName || 'Unassigned'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
