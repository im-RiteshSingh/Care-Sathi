import React, { useState, useMemo } from 'react';
import { StaffMember, Appointment, StaffType } from '../../types';
import { 
  UserCheck, 
  Search, 
  Plus, 
  Phone, 
  Mail, 
  Calendar, 
  Star, 
  Clock, 
  ShieldCheck, 
  Edit2, 
  CheckCircle2, 
  AlertCircle,
  Briefcase,
  ChevronRight,
  Eye,
  X
} from 'lucide-react';
import { StaffModal } from './StaffModal';

interface StaffViewProps {
  staffList: StaffMember[];
  appointments: Appointment[];
  onSaveStaff: (staffData: Omit<StaffMember, 'id' | 'joinedDate' | 'assignedAppointmentsCount' | 'leaveDates'> & { id?: string }) => void;
  onToggleLeave: (staffId: string, date: string) => void;
  onSelectAppointment: (apt: Appointment) => void;
}

export const StaffView: React.FC<StaffViewProps> = ({
  staffList,
  appointments,
  onSaveStaff,
  onToggleLeave,
  onSelectAppointment,
}) => {
  const TODAY_STR = '2026-11-11';
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedStaffForEdit, setSelectedStaffForEdit] = useState<StaffMember | null>(null);
  const [selectedStaffForSchedule, setSelectedStaffForSchedule] = useState<StaffMember | null>(null);

  const filteredStaff = useMemo(() => {
    return staffList.filter((s) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = s.name.toLowerCase().includes(q);
        const matchesPhone = s.phone.toLowerCase().includes(q);
        const matchesSkill = s.skills.some((sk) => sk.toLowerCase().includes(q));
        if (!matchesName && !matchesPhone && !matchesSkill) return false;
      }
      if (typeFilter && s.type !== typeFilter) return false;
      if (statusFilter && s.status !== statusFilter) return false;
      return true;
    });
  }, [staffList, searchQuery, typeFilter, statusFilter]);

  const staffSchedule = useMemo(() => {
    if (!selectedStaffForSchedule) return [];
    return appointments
      .filter((a) => a.caregiverId === selectedStaffForSchedule.id)
      .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));
  }, [selectedStaffForSchedule, appointments]);

  return (
    <div className="space-y-5">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-white border border-neutral-200 rounded-xl shadow-xs">
        <div>
          <h1 className="text-xl font-bold text-neutral-900 tracking-tight">
            Staff Roster & Clinical Caregivers
          </h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            Manage nurses, physiotherapists, geriatric caregivers, duty shifts, and leave rosters.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setSelectedStaffForEdit(null);
            setIsModalOpen(true);
          }}
          className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-lg shadow-xs transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add Staff Member</span>
        </button>
      </div>

      {/* Control Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-white border border-neutral-200 rounded-xl shadow-xs">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-neutral-400" />
          <input
            type="text"
            placeholder="Search staff by name, phone, or clinical skill..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs border border-neutral-300 rounded-lg bg-neutral-50/50 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-teal-700"
          />
        </div>

        <div className="flex items-center gap-2 text-xs">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-2.5 py-1.5 border border-neutral-300 rounded-lg bg-white text-xs text-neutral-700"
          >
            <option value="">All Staff Cadres</option>
            <option value="Nurse">Nurses</option>
            <option value="Caregiver">Caregivers</option>
            <option value="Physiotherapist">Physiotherapists</option>
            <option value="Patient attendant">Patient Attendants</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 border border-neutral-300 rounded-lg bg-white text-xs text-neutral-700"
          >
            <option value="">All Statuses</option>
            <option value="Active">Active</option>
            <option value="On Leave">On Leave</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>
      </div>

      {/* Staff Grid Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredStaff.map((staff) => {
          const isTodayOnLeave = staff.leaveDates?.includes(TODAY_STR) || staff.status === 'On Leave';

          return (
            <div
              key={staff.id}
              className="p-4 bg-white border border-neutral-200 rounded-xl shadow-xs hover:border-teal-700/60 transition-all flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                {/* Header with Avatar & Status */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-teal-800 text-white flex items-center justify-center font-bold text-sm shrink-0">
                      {staff.name.split(' ').map((n) => n[0]).slice(0, 2).join('')}
                    </div>
                    <div>
                      <div className="font-bold text-sm text-neutral-900 leading-tight">
                        {staff.name}
                      </div>
                      <div className="text-xs text-teal-800 font-medium">
                        {staff.type}
                      </div>
                    </div>
                  </div>

                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                      staff.status === 'Active'
                        ? 'bg-emerald-50 text-emerald-800'
                        : staff.status === 'On Leave'
                        ? 'bg-amber-50 text-amber-800'
                        : 'bg-neutral-100 text-neutral-600'
                    }`}
                  >
                    {staff.status}
                  </span>
                </div>

                {/* Contact and Shift */}
                <div className="space-y-1 text-xs text-neutral-600 pt-1">
                  <div className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                    <span className="font-mono tabular-nums">{staff.phone}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                    <span>{staff.shift}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Briefcase className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                    <span>{staff.experienceYears} years experience</span>
                    <span aria-hidden="true">·</span>
                    <span className="flex items-center gap-1 font-semibold text-neutral-800">
                      <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                      <span>{staff.rating}</span>
                    </span>
                  </div>
                </div>

                {/* Skills Badges */}
                <div className="space-y-1">
                  <div className="text-[10px] font-medium text-neutral-400 uppercase">Core Skills</div>
                  <div className="flex flex-wrap gap-1">
                    {staff.skills.map((skill, idx) => (
                      <span
                        key={idx}
                        className="text-[10px] px-2 py-0.5 bg-neutral-100 text-neutral-700 rounded"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Card Footer: Metrics and Actions */}
              <div className="pt-3 border-t border-neutral-100 flex items-center justify-between text-xs">
                <div className="font-mono tabular-nums text-neutral-700">
                  <span className="font-bold text-neutral-900">{staff.assignedAppointmentsCount}</span> visits assigned
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onToggleLeave(staff.id, TODAY_STR)}
                    className={`px-2 py-1 text-[11px] font-medium rounded border transition-colors ${
                      isTodayOnLeave
                        ? 'bg-amber-100 text-amber-900 border-amber-300'
                        : 'bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50'
                    }`}
                    title="Toggle leave for today (Nov 11)"
                  >
                    {isTodayOnLeave ? 'On Leave' : 'Set Leave'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedStaffForSchedule(staff)}
                    className="p-1.5 text-neutral-500 hover:text-neutral-800 hover:bg-neutral-100 rounded-md transition-colors"
                    title="View Staff Schedule"
                  >
                    <Eye className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedStaffForEdit(staff);
                      setIsModalOpen(true);
                    }}
                    className="p-1.5 text-neutral-500 hover:text-neutral-800 hover:bg-neutral-100 rounded-md transition-colors"
                    title="Edit Staff Member"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add / Edit Staff Modal */}
      {isModalOpen && (
        <StaffModal
          initialStaff={selectedStaffForEdit}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedStaffForEdit(null);
          }}
          onSave={onSaveStaff}
        />
      )}

      {/* Staff Schedule Drawer Modal */}
      {selectedStaffForSchedule && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white border border-neutral-200 rounded-xl shadow-xl w-full max-w-xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between p-4 border-b border-neutral-100">
              <div>
                <div className="text-xs text-neutral-500">Staff Schedule & Assignments</div>
                <h2 className="text-base font-bold text-neutral-900 mt-0.5">
                  {selectedStaffForSchedule.name} ({selectedStaffForSchedule.type})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStaffForSchedule(null)}
                className="p-1.5 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded-md transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between p-2.5 bg-neutral-50 rounded-lg text-neutral-600">
                <span>Total Assigned Bookings: <strong>{staffSchedule.length}</strong></span>
                <span>Shift: <strong>{selectedStaffForSchedule.shift}</strong></span>
              </div>

              {staffSchedule.length === 0 ? (
                <div className="py-8 text-center text-neutral-400">
                  No appointments currently assigned to this staff member.
                </div>
              ) : (
                <div className="divide-y divide-neutral-100">
                  {staffSchedule.map((apt) => (
                    <div
                      key={apt.id}
                      onClick={() => {
                        onSelectAppointment(apt);
                        setSelectedStaffForSchedule(null);
                      }}
                      className="py-2.5 flex items-center justify-between hover:bg-neutral-50 px-2 rounded cursor-pointer transition-colors"
                    >
                      <div>
                        <div className="font-semibold text-neutral-900">{apt.patientName}</div>
                        <div className="text-[11px] text-neutral-500 font-mono tabular-nums">
                          {apt.date} · {apt.startTime} - {apt.endTime} ({apt.serviceName})
                        </div>
                      </div>
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded border border-neutral-200 bg-neutral-100">
                        {apt.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-3 bg-neutral-50 border-t border-neutral-100 text-right">
              <button
                type="button"
                onClick={() => setSelectedStaffForSchedule(null)}
                className="px-4 py-1.5 text-xs font-medium text-neutral-700 bg-white border border-neutral-200 rounded-lg hover:bg-neutral-100"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
