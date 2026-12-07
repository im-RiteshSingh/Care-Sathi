import React, { useState, useMemo } from 'react';
import {
  StaffMember,
  Appointment,
  StaffType,
  AgencyMembership,
  EmployeeInvitation,
  UserRole,
  ChatMessage,
  EraseEmployeeTarget,
  EraseEmployeeOptions,
  EraseEmployeeSummary,
} from '../../types';
import { getTodayDateStr, validateEmail, validateIndianPhone } from '../../services/validation';
import {
  Search,
  Plus,
  Phone,
  Star,
  Clock,
  Edit2,
  Briefcase,
  Eye,
  X,
  UserPlus,
  Copy,
  Check,
  ShieldCheck,
  UserX,
  UserCheck,
  Mail,
  Link2,
  Ban,
  Trash2,
} from 'lucide-react';
import { StaffModal } from './StaffModal';
import { EraseEmployeeModal } from './EraseEmployeeModal';

interface StaffViewProps {
  staffList: StaffMember[];
  appointments: Appointment[];
  currentRole: UserRole;
  memberships: AgencyMembership[];
  invitations: EmployeeInvitation[];
  onSaveStaff: (
    staffData: Omit<StaffMember, 'id' | 'joinedDate' | 'assignedAppointmentsCount' | 'leaveDates'> & { id?: string }
  ) => Promise<void>;
  onToggleLeave: (staffId: string, date: string) => Promise<void>;
  onSelectAppointment: (apt: Appointment) => void;
  onCreateInvitation: (params: {
    email: string;
    name: string;
    role: 'ADMIN' | 'STAFF';
    staffType?: StaffType;
    phone?: string;
    shift?: string;
  }) => Promise<{ invitationId: string; inviteUrl: string }>;
  onRevokeInvitation: (inv: EmployeeInvitation) => Promise<void>;
  onUpdateMemberStatus: (target: AgencyMembership, nextStatus: 'Active' | 'Inactive') => Promise<void>;
  messages?: ChatMessage[];
  onEraseEmployee?: (
    target: EraseEmployeeTarget,
    options: EraseEmployeeOptions
  ) => Promise<EraseEmployeeSummary>;
}

export const StaffView: React.FC<StaffViewProps> = ({
  staffList,
  appointments,
  currentRole,
  memberships,
  invitations,
  onSaveStaff,
  onToggleLeave,
  onSelectAppointment,
  onCreateInvitation,
  onRevokeInvitation,
  onUpdateMemberStatus,
  messages = [],
  onEraseEmployee,
}) => {
  const TODAY_STR = getTodayDateStr();
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedStaffForEdit, setSelectedStaffForEdit] = useState<StaffMember | null>(null);
  const [selectedStaffForSchedule, setSelectedStaffForSchedule] = useState<StaffMember | null>(null);

  // Invitation modal states
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [invName, setInvName] = useState('');
  const [invEmail, setInvEmail] = useState('');
  const [invRole, setInvRole] = useState<'ADMIN' | 'STAFF'>('STAFF');
  const [invStaffType, setInvStaffType] = useState<StaffType>('Caregiver');
  const [invPhone, setInvPhone] = useState('+91 ');
  const [invShift, setInvShift] = useState('Morning (08:00 - 14:00)');
  const [invError, setInvError] = useState<string | null>(null);
  const [invLoading, setInvLoading] = useState(false);
  const [generatedInviteUrl, setGeneratedInviteUrl] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const [eraseTarget, setEraseTarget] = useState<EraseEmployeeTarget | null>(null);
  const [lastEraseSummary, setLastEraseSummary] = useState<EraseEmployeeSummary | null>(null);

  const openEraseForStaff = (staff: StaffMember) => {
    const emailLower = staff.email.trim().toLowerCase();
    const linkedMember = memberships.find(
      (m) =>
        (staff.userId && m.userId === staff.userId) ||
        m.staffId === staff.id ||
        (emailLower && m.email.trim().toLowerCase() === emailLower)
    );
    if (linkedMember?.role === 'OWNER') return;
    setEraseTarget({
      name: staff.name,
      email: staff.email || linkedMember?.email || '',
      role: linkedMember?.role === 'ADMIN' ? 'ADMIN' : 'STAFF',
      staffId: staff.id,
      userId: linkedMember?.userId || staff.userId,
      staffType: staff.type,
    });
  };

  const openEraseForMember = (member: AgencyMembership) => {
    if (member.role === 'OWNER') return;
    const emailLower = member.email.trim().toLowerCase();
    const linkedStaff = staffList.find(
      (s) =>
        (member.staffId && s.id === member.staffId) ||
        s.userId === member.userId ||
        (emailLower && s.email.trim().toLowerCase() === emailLower)
    );
    setEraseTarget({
      name: member.name,
      email: member.email,
      role: member.role === 'ADMIN' ? 'ADMIN' : 'STAFF',
      staffId: linkedStaff?.id || member.staffId,
      userId: member.userId,
      staffType: linkedStaff?.type,
    });
  };

  const eraseCounts = useMemo(() => {
    if (!eraseTarget) {
      return { upcomingVisits: 0, pastVisits: 0, messages: 0, photos: 0, invitations: 0, leaveDates: 0 };
    }
    const emailLower = eraseTarget.email.trim().toLowerCase();
    const targetStaff = eraseTarget.staffId
      ? staffList.find((s) => s.id === eraseTarget.staffId)
      : undefined;

    let upcomingVisits = 0;
    let pastVisits = 0;
    if (eraseTarget.staffId) {
      appointments.forEach((a) => {
        if (a.caregiverId !== eraseTarget.staffId) return;
        if (a.status === 'Scheduled' || a.status === 'Confirmed' || a.status === 'In Progress') {
          upcomingVisits++;
        } else {
          pastVisits++;
        }
      });
    }

    const threadIds = new Set<string>(
      [eraseTarget.staffId, eraseTarget.userId].filter((v): v is string => Boolean(v))
    );
    let msgCount = 0;
    let photoCount = 0;
    messages.forEach((m) => {
      if (threadIds.has(m.threadId)) {
        msgCount++;
        if (m.hasPhoto) photoCount++;
      }
    });

    const invCount = invitations.filter((inv) => {
      const invEmail = inv.email.trim().toLowerCase();
      return (
        (emailLower && invEmail === emailLower) ||
        (eraseTarget.staffId && inv.staffId === eraseTarget.staffId) ||
        (eraseTarget.userId && inv.acceptedByUid === eraseTarget.userId)
      );
    }).length;

    return {
      upcomingVisits,
      pastVisits,
      messages: msgCount,
      photos: photoCount,
      invitations: invCount,
      leaveDates: targetStaff?.leaveDates?.length || 0,
    };
  }, [eraseTarget, staffList, appointments, messages, invitations]);

  const handleConfirmErase = async (options: EraseEmployeeOptions) => {
    if (!eraseTarget || !onEraseEmployee) return;
    const summary = await onEraseEmployee(eraseTarget, options);
    if (selectedStaffForSchedule && selectedStaffForSchedule.id === eraseTarget.staffId) {
      setSelectedStaffForSchedule(null);
    }
    setEraseTarget(null);
    setLastEraseSummary(summary);
  };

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

  const handleCopyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      setTimeout(() => setCopiedId(null), 2500);
    } catch {
      setActionFeedback(`Share this invitation URL manually: ${text}`);
    }
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setInvError(null);
    if (!invName.trim()) {
      setInvError('Employee full name is required.');
      return;
    }
    const emailCheck = validateEmail(invEmail);
    if (!emailCheck.valid) {
      setInvError(emailCheck.error || 'Enter a valid email address.');
      return;
    }

    let formattedPhone: string | undefined;
    if (invRole === 'STAFF') {
      const phoneCheck = validateIndianPhone(invPhone);
      if (!phoneCheck.valid) {
        setInvError(phoneCheck.error || 'Enter a valid 10-digit Indian mobile number for caregiver dispatch.');
        return;
      }
      formattedPhone = phoneCheck.formatted;
    }

    setInvLoading(true);
    try {
      const res = await onCreateInvitation({
        name: invName.trim(),
        email: invEmail.trim().toLowerCase(),
        role: invRole,
        staffType: invRole === 'STAFF' ? invStaffType : undefined,
        phone: formattedPhone,
        shift: invRole === 'STAFF' ? invShift : undefined,
      });
      setGeneratedInviteUrl(res.inviteUrl);
    } catch (err) {
      setInvError(err instanceof Error ? err.message : 'Unable to generate invitation.');
    } finally {
      setInvLoading(false);
    }
  };

  const resetInviteModal = () => {
    setIsInviteOpen(false);
    setInvName('');
    setInvEmail('');
    setInvRole('STAFF');
    setInvStaffType('Caregiver');
    setInvPhone('+91 ');
    setInvError(null);
    setGeneratedInviteUrl(null);
  };

  const getRoleDisplay = (role: UserRole) => {
    if (role === 'OWNER') return 'Agency Owner';
    if (role === 'ADMIN') return 'Coordinator Admin';
    return 'Caregiver';
  };

  return (
    <div className="space-y-5">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-white border border-neutral-200 rounded-xl shadow-xs">
        <div>
          <h1 className="text-xl font-bold text-neutral-900 tracking-tight">
            Staff Roster, Team Access & Invitations
          </h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            Manage nurses, caregivers, duty shifts, leave rosters, and agency employee invitations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {(currentRole === 'OWNER' || currentRole === 'ADMIN') && (
            <button
              type="button"
              onClick={() => {
                setGeneratedInviteUrl(null);
                setInvError(null);
                setIsInviteOpen(true);
              }}
              className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-teal-900 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors cursor-pointer"
            >
              <UserPlus className="w-4 h-4 text-teal-800" />
              <span>Invite Employee</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setSelectedStaffForEdit(null);
              setIsModalOpen(true);
            }}
            className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-lg shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Staff Member</span>
          </button>
        </div>
      </div>

      {actionFeedback && (
        <div className="p-3 bg-teal-50 border border-teal-200 rounded-xl text-teal-900 text-xs flex items-center justify-between">
          <span>{actionFeedback}</span>
          <button type="button" onClick={() => setActionFeedback(null)} className="font-bold ml-2 cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {lastEraseSummary && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-950 text-xs flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="font-bold text-rose-900">
              Permanently erased data for {lastEraseSummary.employeeName} ({lastEraseSummary.employeeRole})
            </p>
            <p className="text-rose-800 leading-relaxed">
              Removed:{' '}
              {[
                lastEraseSummary.deletedMembership ? 'agency membership' : null,
                lastEraseSummary.deletedUserProfile ? 'user profile' : null,
                lastEraseSummary.deletedStaffRecord ? 'staff roster' : null,
                lastEraseSummary.deletedMessages > 0 ? `${lastEraseSummary.deletedMessages} message(s)` : null,
                lastEraseSummary.deletedPhotos > 0 ? `${lastEraseSummary.deletedPhotos} photo(s)` : null,
                lastEraseSummary.deletedLeaveRecords > 0 ? `${lastEraseSummary.deletedLeaveRecords} leave record(s)` : null,
                lastEraseSummary.deletedInvitations > 0 ? `${lastEraseSummary.deletedInvitations} invitation(s)` : null,
                lastEraseSummary.unassignedUpcomingVisits > 0 ? `${lastEraseSummary.unassignedUpcomingVisits} upcoming visit(s) unassigned` : null,
                lastEraseSummary.anonymizedPastVisits > 0 ? `${lastEraseSummary.anonymizedPastVisits} past visit(s) anonymized` : null,
              ]
                .filter(Boolean)
                .join(' · ') || 'core employee record'}
              . Audit log recorded.
            </p>
            {lastEraseSummary.hadAuthAccount && (
              <p className="text-[11px] text-rose-700">
                All agency access is revoked immediately. To also delete the email login entry ({lastEraseSummary.employeeEmail}), remove it in Firebase Console &rarr; Authentication &rarr; Users.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setLastEraseSummary(null)}
            className="p-1 text-rose-500 hover:text-rose-800 rounded cursor-pointer shrink-0"
            aria-label="Dismiss erasure summary"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Control Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-white border border-neutral-200 rounded-xl shadow-xs">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-neutral-400" />
          <input
            type="text"
            placeholder="Search staff by name, phone, or skill..."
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
      {filteredStaff.length === 0 ? (
        <div className="p-8 text-center bg-white border border-neutral-200 rounded-xl text-xs text-neutral-500 space-y-2">
          <div className="font-semibold text-neutral-800 text-sm">No staff members found</div>
          <p>Invite a caregiver or add a staff roster profile to start scheduling visits.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredStaff.map((staff) => {
            const isTodayOnLeave = staff.leaveDates?.includes(TODAY_STR) || staff.status === 'On Leave';

            return (
              <div
                key={staff.id}
                className="p-4 bg-white border border-neutral-200 rounded-xl shadow-xs hover:border-teal-700/60 transition-all flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-teal-800 text-white flex items-center justify-center font-bold text-sm shrink-0">
                        {staff.name
                          .split(' ')
                          .map((n) => n[0])
                          .slice(0, 2)
                          .join('')}
                      </div>
                      <div>
                        <div className="font-bold text-sm text-neutral-900 leading-tight">{staff.name}</div>
                        <div className="text-xs text-teal-800 font-medium">{staff.type}</div>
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

                  <div className="space-y-1">
                    <div className="text-[10px] font-medium text-neutral-400 uppercase">Core Skills</div>
                    <div className="flex flex-wrap gap-1">
                      {staff.skills.map((skill, idx) => (
                        <span key={idx} className="text-[10px] px-2 py-0.5 bg-neutral-100 text-neutral-700 rounded">
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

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
                      title={`Toggle leave for today (${TODAY_STR})`}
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
                      className="p-1.5 text-neutral-500 hover:text-neutral-800 hover:bg-neutral-100 rounded-md transition-colors cursor-pointer"
                      title="Edit Staff Member"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>

                    {currentRole === 'OWNER' &&
                      onEraseEmployee &&
                      !memberships.some(
                        (m) =>
                          m.role === 'OWNER' &&
                          ((staff.userId && m.userId === staff.userId) ||
                            m.staffId === staff.id ||
                            (staff.email &&
                              m.email.trim().toLowerCase() === staff.email.trim().toLowerCase()))
                      ) && (
                        <button
                          type="button"
                          onClick={() => openEraseForStaff(staff)}
                          className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-md transition-colors cursor-pointer"
                          title="Permanently Erase Employee Data"
                          aria-label={`Erase data for ${staff.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Team Access, Registered Accounts & Employee Invitations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-2">
        {/* Pending & Historical Employee Invitations */}
        <div className="bg-white border border-neutral-200 rounded-xl shadow-xs p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
            <div>
              <h2 className="text-sm font-bold text-neutral-900 flex items-center gap-2">
                <Link2 className="w-4 h-4 text-teal-800" />
                <span>Employee Invitation Links</span>
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Invite Coordinators (Admin) or Field Caregivers via verified activation link.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setGeneratedInviteUrl(null);
                setInvError(null);
                setIsInviteOpen(true);
              }}
              className="px-2.5 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors cursor-pointer"
            >
              + New Invite
            </button>
          </div>

          {invitations.length === 0 ? (
            <div className="py-6 text-center text-xs text-neutral-400">
              No employee invitations issued yet.
            </div>
          ) : (
            <div className="divide-y divide-neutral-100 text-xs max-h-72 overflow-y-auto">
              {invitations.map((inv) => {
                const url =
                  typeof window !== 'undefined'
                    ? `${window.location.origin}/?invite=${inv.id}`
                    : `/?invite=${inv.id}`;
                return (
                  <div key={inv.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-neutral-900">{inv.name}</span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200">
                          {getRoleDisplay(inv.role)}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${
                            inv.status === 'Pending'
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : inv.status === 'Accepted'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-neutral-100 text-neutral-600 border-neutral-200'
                          }`}
                        >
                          {inv.status}
                        </span>
                      </div>
                      <div className="text-[11px] text-neutral-500 flex items-center gap-1 mt-0.5 truncate">
                        <Mail className="w-3 h-3 shrink-0" />
                        <span className="truncate">{inv.email}</span>
                      </div>
                    </div>

                    {inv.status === 'Pending' && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleCopyText(url, inv.id)}
                          className="px-2.5 py-1 text-[11px] font-medium text-teal-900 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-md flex items-center gap-1 cursor-pointer"
                        >
                          {copiedId === inv.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedId === inv.id ? 'Copied' : 'Copy Link'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRevokeInvitation(inv)}
                          className="px-2 py-1 text-[11px] font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md flex items-center gap-1 cursor-pointer"
                          title="Revoke invitation"
                        >
                          <Ban className="w-3 h-3" />
                          <span>Revoke</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Registered Agency User Accounts & Account Deactivation */}
        <div className="bg-white border border-neutral-200 rounded-xl shadow-xs p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
            <div>
              <h2 className="text-sm font-bold text-neutral-900 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-teal-800" />
                <span>Verified Team Accounts ({memberships.length})</span>
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                {currentRole === 'OWNER'
                  ? 'Agency Owners can activate or deactivate employee access immediately.'
                  : 'Read-only directory. Only Agency Owner can deactivate employee accounts.'}
              </p>
            </div>
          </div>

          <div className="divide-y divide-neutral-100 text-xs max-h-72 overflow-y-auto">
            {memberships.map((m) => (
              <div key={m.userId} className="py-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-neutral-900">{m.name}</span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-neutral-100 text-neutral-700 border border-neutral-200">
                      {getRoleDisplay(m.role)}
                    </span>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${
                        m.status === 'Active'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-rose-50 text-rose-800 border-rose-200'
                      }`}
                    >
                      {m.status}
                    </span>
                  </div>
                  <div className="text-[11px] text-neutral-500 truncate mt-0.5">{m.email}</div>
                </div>

                {currentRole === 'OWNER' && m.role !== 'OWNER' && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onUpdateMemberStatus(m, m.status === 'Active' ? 'Inactive' : 'Active')}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border flex items-center gap-1 cursor-pointer transition-colors ${
                        m.status === 'Active'
                          ? 'text-amber-900 bg-amber-50 hover:bg-amber-100 border-amber-200'
                          : 'text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border-emerald-200'
                      }`}
                    >
                      {m.status === 'Active' ? (
                        <>
                          <UserX className="w-3 h-3" />
                          <span>Deactivate</span>
                        </>
                      ) : (
                        <>
                          <UserCheck className="w-3 h-3" />
                          <span>Reactivate</span>
                        </>
                      )}
                    </button>
                    {onEraseEmployee && (
                      <button
                        type="button"
                        onClick={() => openEraseForMember(m)}
                        className="p-1.5 text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md cursor-pointer transition-colors"
                        title="Permanently Erase Employee Data"
                        aria-label={`Erase data for ${m.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Invite Employee Modal */}
      {isInviteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white border border-neutral-200 rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-neutral-100">
              <div>
                <h2 className="text-sm font-bold text-neutral-900">Invite Employee to Agency</h2>
                <p className="text-[11px] text-neutral-500">
                  Issue a single-use activation link locked to the invited role and email.
                </p>
              </div>
              <button
                type="button"
                onClick={resetInviteModal}
                className="p-1 text-neutral-400 hover:text-neutral-700 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {generatedInviteUrl ? (
              <div className="p-5 space-y-4 text-xs">
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-900 space-y-1">
                  <div className="font-bold">Invitation Created Successfully</div>
                  <p className="text-[11px]">
                    Share this secure link with <strong>{invName}</strong> ({invEmail}). They must register/sign in with this exact email and verify it to join.
                  </p>
                </div>

                <div className="p-2.5 bg-neutral-50 border border-neutral-200 rounded-lg font-mono text-[11px] break-all text-neutral-700">
                  {generatedInviteUrl}
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopyText(generatedInviteUrl, 'new-inv')}
                    className="px-3.5 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-lg flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedId === 'new-inv' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedId === 'new-inv' ? 'Link Copied' : 'Copy Activation Link'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={resetInviteModal}
                    className="px-3.5 py-2 text-xs font-medium text-neutral-700 bg-white border border-neutral-200 rounded-lg hover:bg-neutral-50"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSendInvite} className="p-5 space-y-3.5 text-xs">
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-800">
                    Full Name <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={invName}
                    onChange={(e) => setInvName(e.target.value)}
                    placeholder="e.g. Sister Kavitha Rao"
                    className="w-full px-3 py-2 border border-neutral-300 rounded-lg bg-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-neutral-800">
                    Employee Email <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={invEmail}
                    onChange={(e) => setInvEmail(e.target.value)}
                    placeholder="employee@agency.in"
                    className="w-full px-3 py-2 border border-neutral-300 rounded-lg bg-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-neutral-800">Assigned Agency Role</label>
                  <select
                    value={invRole}
                    onChange={(e) => setInvRole(e.target.value as 'ADMIN' | 'STAFF')}
                    className="w-full px-3 py-2 border border-neutral-300 rounded-lg bg-white"
                  >
                    <option value="STAFF">Caregiver (Field Visit Access Only)</option>
                    <option value="ADMIN">Coordinator Admin (Dispatch, Patients & Staff)</option>
                  </select>
                </div>

                {invRole === 'STAFF' && (
                  <div className="space-y-3 p-3 bg-neutral-50 border border-neutral-200 rounded-lg">
                    <div className="space-y-1">
                      <label className="font-semibold text-neutral-800">Mobile Number *</label>
                      <input
                        type="text"
                        required
                        value={invPhone}
                        onChange={(e) => setInvPhone(e.target.value)}
                        placeholder="+91 98450 XXXXX"
                        className="w-full px-3 py-2 border border-neutral-300 rounded-lg bg-white"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="font-semibold text-neutral-800">Cadre</label>
                        <select
                          value={invStaffType}
                          onChange={(e) => setInvStaffType(e.target.value as StaffType)}
                          className="w-full px-2.5 py-2 border border-neutral-300 rounded-lg bg-white"
                        >
                          <option value="Caregiver">Caregiver</option>
                          <option value="Nurse">Nurse</option>
                          <option value="Physiotherapist">Physiotherapist</option>
                          <option value="Patient attendant">Patient attendant</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="font-semibold text-neutral-800">Shift</label>
                        <select
                          value={invShift}
                          onChange={(e) => setInvShift(e.target.value)}
                          className="w-full px-2.5 py-2 border border-neutral-300 rounded-lg bg-white"
                        >
                          <option value="Morning (08:00 - 14:00)">Morning (08:00 - 14:00)</option>
                          <option value="Evening (14:00 - 20:00)">Evening (14:00 - 20:00)</option>
                          <option value="Full Day (08:00 - 20:00)">Full Day (08:00 - 20:00)</option>
                          <option value="Night (20:00 - 08:00)">Night (20:00 - 08:00)</option>
                          <option value="Flexible (09:00 - 18:00)">Flexible (09:00 - 18:00)</option>
                        </select>
                      </div>
                    </div>
                  </div>
                )}

                {invError && (
                  <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-[11px]">
                    {invError}
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-100">
                  <button
                    type="button"
                    onClick={resetInviteModal}
                    className="px-3.5 py-2 text-xs font-medium text-neutral-700 bg-white border border-neutral-200 rounded-lg hover:bg-neutral-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={invLoading}
                    className="px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-lg disabled:opacity-60 cursor-pointer"
                  >
                    {invLoading ? 'Creating Link...' : 'Generate Invitation Link'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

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
                <span>
                  Total Assigned Bookings: <strong>{staffSchedule.length}</strong>
                </span>
                <span>
                  Shift: <strong>{selectedStaffForSchedule.shift}</strong>
                </span>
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
                className="px-4 py-1.5 text-xs font-medium text-neutral-700 bg-white border border-neutral-200 rounded-lg hover:bg-neutral-100 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Owner-Only Permanent Employee Data Erasure Modal */}
      {currentRole === 'OWNER' && eraseTarget && onEraseEmployee && (
        <EraseEmployeeModal
          target={eraseTarget}
          counts={eraseCounts}
          onCancel={() => setEraseTarget(null)}
          onConfirm={handleConfirmErase}
        />
      )}
    </div>
  );
};
