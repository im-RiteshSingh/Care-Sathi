import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Ban,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  Database,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MapPin,
  PauseCircle,
  Phone,
  PlayCircle,
  Search,
  Shield,
  ShieldAlert,
  Trash2,
  UserCheck,
  Users,
  UserX,
  X,
} from 'lucide-react';
import {
  FIREBASE_PROJECT_ID,
  FIRESTORE_DATABASE_ID,
  isPlatformAdminUser,
  PLATFORM_ADMIN_EMAIL,
} from '../../lib/firebase';
import {
  revokeOrDeleteInvitationByPlatformAdmin,
  setAgencyStatusByPlatformAdmin,
  setMemberStatusByPlatformAdmin,
  subscribePlatformAdminData,
} from '../../services/adminService';
import {
  ActivityLogEntry,
  AgencyMembership,
  EmployeeInvitation,
  PlatformAgencyRecord,
  StaffMember,
} from '../../types';

interface DeveloperConsoleViewProps {
  currentUser: {
    uid: string;
    email?: string | null;
    emailVerified?: boolean | null;
    displayName?: string | null;
  } | null;
  activeAgencyId?: string;
  standalone?: boolean;
  onSignOut?: () => void;
  onReturnToAgencySetup?: () => void;
}

type ConsoleTab = 'agencies' | 'accounts' | 'audit' | 'reference';

type ConfirmAction =
  | { kind: 'agency_status'; agency: PlatformAgencyRecord; nextStatus: 'Active' | 'Suspended' }
  | { kind: 'member_status'; member: AgencyMembership; nextStatus: 'Active' | 'Inactive' }
  | { kind: 'invite_action'; invite: EmployeeInvitation; action: 'revoke' | 'delete' };

function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const DeveloperConsoleView: React.FC<DeveloperConsoleViewProps> = ({
  currentUser,
  activeAgencyId,
  standalone = false,
  onSignOut,
  onReturnToAgencySetup,
}) => {
  const authorized = isPlatformAdminUser(currentUser);

  const [tab, setTab] = useState<ConsoleTab>('agencies');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [agencies, setAgencies] = useState<PlatformAgencyRecord[]>([]);
  const [memberships, setMemberships] = useState<AgencyMembership[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [invitations, setInvitations] = useState<EmployeeInvitation[]>([]);
  const [auditLogs, setAuditLogs] = useState<ActivityLogEntry[]>([]);

  // Filters
  const [agencySearch, setAgencySearch] = useState('');
  const [agencyStatusFilter, setAgencyStatusFilter] = useState<'ALL' | 'Active' | 'Suspended'>('ALL');
  const [expandedAgencyId, setExpandedAgencyId] = useState<string | null>(null);

  const [accountSearch, setAccountSearch] = useState('');
  const [accountAgencyFilter, setAccountAgencyFilter] = useState<string>('ALL');

  const [auditAgencyFilter, setAuditAgencyFilter] = useState<string>('ALL');
  const [auditTypeFilter, setAuditTypeFilter] = useState<string>('ALL');

  // Inline confirmation modal state
  const [pendingConfirm, setPendingConfirm] = useState<ConfirmAction | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!authorized) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    let receivedFirst = false;
    const markLoaded = () => {
      if (!receivedFirst) {
        receivedFirst = true;
        setLoading(false);
      }
    };

    const unsub = subscribePlatformAdminData({
      onAgencies: (list) => {
        setAgencies(list);
        markLoaded();
      },
      onMemberships: (list) => {
        setMemberships(list);
        markLoaded();
      },
      onStaff: (list) => {
        setStaff(list);
      },
      onInvitations: (list) => {
        setInvitations(list);
      },
      onAuditLogs: (list) => {
        setAuditLogs(list);
      },
      onError: (err) => {
        setLoading(false);
        setErrorMsg(
          err.message.includes('permission') || err.message.includes('PERMISSION_DENIED')
            ? 'Firestore denied cross-agency read access. Ensure you are signed in with the verified platform administrator email and latest rules are deployed.'
            : err.message
        );
      },
    });

    const fallbackTimer = setTimeout(() => setLoading(false), 3000);
    return () => {
      clearTimeout(fallbackTimer);
      unsub();
    };
  }, [authorized]);

  const agencyNameMap = useMemo(() => {
    const map = new Map<string, string>();
    agencies.forEach((a) => map.set(a.agencyId, a.agencyName));
    return map;
  }, [agencies]);

  const kpis = useMemo(() => {
    const activeAgencies = agencies.filter((a) => a.status === 'Active').length;
    const suspendedAgencies = agencies.filter((a) => a.status === 'Suspended').length;
    const activeAccounts = memberships.filter((m) => m.status === 'Active').length;
    const pendingInvites = invitations.filter((i) => i.status === 'Pending').length;
    return {
      totalAgencies: agencies.length,
      activeAgencies,
      suspendedAgencies,
      totalAccounts: memberships.length,
      activeAccounts,
      pendingInvites,
    };
  }, [agencies, memberships, invitations]);

  const filteredAgencies = useMemo(() => {
    const q = agencySearch.trim().toLowerCase();
    return agencies.filter((a) => {
      if (agencyStatusFilter !== 'ALL' && a.status !== agencyStatusFilter) return false;
      if (!q) return true;
      return (
        a.agencyName.toLowerCase().includes(q) ||
        a.agencyId.toLowerCase().includes(q) ||
        a.city.toLowerCase().includes(q) ||
        a.contactEmail.toLowerCase().includes(q)
      );
    });
  }, [agencies, agencySearch, agencyStatusFilter]);

  const filteredAccounts = useMemo(() => {
    const q = accountSearch.trim().toLowerCase();
    return memberships.filter((m) => {
      if (accountAgencyFilter !== 'ALL' && m.agencyId !== accountAgencyFilter) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        (m.agencyName || '').toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q)
      );
    });
  }, [memberships, accountSearch, accountAgencyFilter]);

  const filteredLogs = useMemo(() => {
    return auditLogs.filter((l) => {
      if (auditAgencyFilter !== 'ALL' && l.agencyId !== auditAgencyFilter) return false;
      if (auditTypeFilter !== 'ALL' && l.type !== auditTypeFilter) return false;
      return true;
    });
  }, [auditLogs, auditAgencyFilter, auditTypeFilter]);

  const handleCopy = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      setFeedback(`Copied value: ${value}`);
    }
  };

  const executeConfirmedAction = async () => {
    if (!pendingConfirm || actionBusy) return;
    setActionBusy(true);
    setErrorMsg(null);
    try {
      if (pendingConfirm.kind === 'agency_status') {
        await setAgencyStatusByPlatformAdmin(pendingConfirm.agency, pendingConfirm.nextStatus);
        setFeedback(
          `${pendingConfirm.agency.agencyName} is now ${pendingConfirm.nextStatus}. Action recorded in platform audit trail.`
        );
      } else if (pendingConfirm.kind === 'member_status') {
        await setMemberStatusByPlatformAdmin(pendingConfirm.member, pendingConfirm.nextStatus);
        setFeedback(
          `Account ${pendingConfirm.member.email} set to ${pendingConfirm.nextStatus}.`
        );
      } else if (pendingConfirm.kind === 'invite_action') {
        await revokeOrDeleteInvitationByPlatformAdmin(
          pendingConfirm.invite,
          pendingConfirm.action
        );
        setFeedback(
          `Invitation for ${pendingConfirm.invite.email} ${
            pendingConfirm.action === 'revoke' ? 'revoked' : 'permanently deleted'
          }.`
        );
      }
      setPendingConfirm(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Platform admin action failed.');
      setPendingConfirm(null);
    } finally {
      setActionBusy(false);
    }
  };

  if (!authorized) {
    return (
      <div className="max-w-lg mx-auto my-12 bg-white border border-rose-200 rounded-2xl p-8 text-center shadow-xs space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 mx-auto flex items-center justify-center">
          <Lock className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">Access Restricted</h2>
        <p className="text-xs text-slate-600 leading-relaxed">
          The CareSaathi Developer Console is locked to the verified bootstrapped platform administrator account both in the interface and inside Firestore Security Rules.
        </p>
      </div>
    );
  }

  const content = (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* Header Banner */}
      <div className="bg-teal-900 text-white rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0">
            <Shield className="w-6 h-6 text-teal-200" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight">
                CareSaathi Developer Console
              </h1>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-teal-700/80 border border-teal-500/40 text-teal-100">
                Platform Admin
              </span>
            </div>
            <p className="text-xs text-teal-100/90 mt-1 truncate">
              Verified operator: {currentUser?.email} &middot; Tenant governance &amp; safety controls
            </p>
          </div>
        </div>

        {standalone && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onReturnToAgencySetup && (
              <button
                type="button"
                onClick={onReturnToAgencySetup}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Agency Setup
              </button>
            )}
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-teal-900 hover:bg-teal-50 text-xs font-semibold transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            )}
          </div>
        )}
      </div>

      {/* Feedback / Error Banners */}
      {feedback && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{feedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-emerald-700 hover:text-emerald-900 p-0.5 cursor-pointer"
            aria-label="Dismiss message"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-900 text-xs flex items-start justify-between gap-2">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-rose-600 hover:text-rose-900 p-0.5 cursor-pointer"
            aria-label="Dismiss error"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-xs">
          <p className="text-[11px] font-semibold text-neutral-500 uppercase tracking-wide">
            Total Agencies
          </p>
          <p className="text-2xl font-bold text-neutral-900 mt-1 font-mono tabular-nums">
            {kpis.totalAgencies}
          </p>
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-xs">
          <p className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wide">
            Active
          </p>
          <p className="text-2xl font-bold text-emerald-700 mt-1 font-mono tabular-nums">
            {kpis.activeAgencies}
          </p>
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-xs">
          <p className="text-[11px] font-semibold text-rose-700 uppercase tracking-wide">
            Suspended
          </p>
          <p className="text-2xl font-bold text-rose-700 mt-1 font-mono tabular-nums">
            {kpis.suspendedAgencies}
          </p>
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-xs">
          <p className="text-[11px] font-semibold text-neutral-500 uppercase tracking-wide">
            Verified Accounts
          </p>
          <p className="text-2xl font-bold text-neutral-900 mt-1 font-mono tabular-nums">
            {kpis.totalAccounts}
          </p>
          <p className="text-[11px] text-neutral-500 mt-0.5">{kpis.activeAccounts} active</p>
        </div>
        <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-xs col-span-2 sm:col-span-1">
          <p className="text-[11px] font-semibold text-amber-700 uppercase tracking-wide">
            Pending Invites
          </p>
          <p className="text-2xl font-bold text-amber-700 mt-1 font-mono tabular-nums">
            {kpis.pendingInvites}
          </p>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 bg-white border border-neutral-200 rounded-xl p-1.5 shadow-xs">
        {[
          { id: 'agencies' as ConsoleTab, label: 'Agencies', count: agencies.length, icon: Building2 },
          { id: 'accounts' as ConsoleTab, label: 'All Team Accounts', count: memberships.length, icon: Users },
          { id: 'audit' as ConsoleTab, label: 'Platform Audit Trail', count: auditLogs.length, icon: Activity },
          { id: 'reference' as ConsoleTab, label: 'Firebase Reference', count: null, icon: Database },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-teal-800 text-white shadow-xs'
                  : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
              {item.count !== null && (
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${
                    active ? 'bg-teal-700 text-teal-100' : 'bg-neutral-100 text-neutral-600'
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="bg-white border border-neutral-200 rounded-xl p-12 flex flex-col items-center justify-center gap-2 text-neutral-500 text-xs">
          <Loader2 className="w-6 h-6 animate-spin text-teal-700" />
          <span>Loading cross-agency platform records...</span>
        </div>
      ) : (
        <>
          {/* TAB 1: AGENCIES */}
          {tab === 'agencies' && (
            <div className="space-y-4">
              <div className="bg-white border border-neutral-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center gap-3 shadow-xs">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={agencySearch}
                    onChange={(e) => setAgencySearch(e.target.value)}
                    placeholder="Search agency by name, city, email, or ID..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs border border-neutral-300 rounded-lg bg-neutral-50 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-teal-700"
                  />
                </div>
                <select
                  value={agencyStatusFilter}
                  onChange={(e) =>
                    setAgencyStatusFilter(e.target.value as 'ALL' | 'Active' | 'Suspended')
                  }
                  className="px-3 py-1.5 text-xs border border-neutral-300 rounded-lg bg-white text-neutral-700 focus:outline-hidden focus:ring-1 focus:ring-teal-700"
                >
                  <option value="ALL">All statuses</option>
                  <option value="Active">Active only</option>
                  <option value="Suspended">Suspended only</option>
                </select>
              </div>

              {filteredAgencies.length === 0 ? (
                <div className="bg-white border border-neutral-200 rounded-xl p-10 text-center text-xs text-neutral-500">
                  No agencies match the current filter.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredAgencies.map((agency) => {
                    const agencyMembers = memberships.filter((m) => m.agencyId === agency.agencyId);
                    const agencyStaff = staff.filter((s) => s.agencyId === agency.agencyId);
                    const agencyInvites = invitations.filter((i) => i.agencyId === agency.agencyId);
                    const pendingCount = agencyInvites.filter((i) => i.status === 'Pending').length;
                    const owner = agencyMembers.find((m) => m.role === 'OWNER');
                    const isExpanded = expandedAgencyId === agency.agencyId;
                    const isOwnWorkspace = activeAgencyId === agency.agencyId;

                    return (
                      <div
                        key={agency.agencyId}
                        className={`bg-white border rounded-xl shadow-xs overflow-hidden transition-colors ${
                          agency.status === 'Suspended'
                            ? 'border-rose-200'
                            : 'border-neutral-200'
                        }`}
                      >
                        <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="text-sm sm:text-base font-bold text-neutral-900 truncate">
                                {agency.agencyName}
                              </h3>
                              <span
                                className={`text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded border ${
                                  agency.status === 'Active'
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    : 'bg-rose-50 text-rose-800 border-rose-200'
                                }`}
                              >
                                {agency.status}
                              </span>
                              {isOwnWorkspace && (
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200">
                                  Current Workspace
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-500">
                              <span className="font-mono text-[11px] text-neutral-400">
                                ID: {agency.agencyId}
                              </span>
                              {agency.city && (
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="w-3 h-3" />
                                  {agency.city}
                                </span>
                              )}
                              {agency.contactEmail && (
                                <span className="inline-flex items-center gap-1 truncate">
                                  <Mail className="w-3 h-3" />
                                  {agency.contactEmail}
                                </span>
                              )}
                              {agency.contactPhone && (
                                <span className="inline-flex items-center gap-1">
                                  <Phone className="w-3 h-3" />
                                  {agency.contactPhone}
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-neutral-600 pt-0.5">
                              <span>
                                Owner:{' '}
                                <strong className="text-neutral-800">
                                  {owner ? `${owner.name} (${owner.email})` : agency.ownerUid}
                                </strong>
                              </span>
                              <span>
                                <strong>{agencyMembers.length}</strong> account
                                {agencyMembers.length === 1 ? '' : 's'}
                              </span>
                              <span>
                                <strong>{agencyStaff.length}</strong> roster staff
                              </span>
                              <span>
                                <strong>{pendingCount}</strong> pending invite
                                {pendingCount === 1 ? '' : 's'}
                              </span>
                              <span className="text-neutral-400">
                                Created {formatDateTime(agency.createdAt)}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedAgencyId(isExpanded ? null : agency.agencyId)
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 bg-neutral-50 hover:bg-neutral-100 text-xs font-semibold text-neutral-700 transition-colors cursor-pointer"
                            >
                              <span>{isExpanded ? 'Hide Details' : 'Inspect'}</span>
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>

                            {agency.status === 'Active' ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setPendingConfirm({
                                    kind: 'agency_status',
                                    agency,
                                    nextStatus: 'Suspended',
                                  })
                                }
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-semibold text-rose-700 transition-colors cursor-pointer"
                              >
                                <PauseCircle className="w-3.5 h-3.5" />
                                <span>Suspend Agency</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  setPendingConfirm({
                                    kind: 'agency_status',
                                    agency,
                                    nextStatus: 'Active',
                                  })
                                }
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-xs font-semibold text-emerald-800 transition-colors cursor-pointer"
                              >
                                <PlayCircle className="w-3.5 h-3.5" />
                                <span>Reactivate Agency</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="border-t border-neutral-100 bg-neutral-50/70 p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-2 gap-4">
                            {/* Agency Accounts */}
                            <div className="bg-white border border-neutral-200 rounded-xl p-4 space-y-2.5">
                              <h4 className="text-xs font-bold text-neutral-800 uppercase tracking-wide flex items-center gap-1.5">
                                <Users className="w-3.5 h-3.5 text-teal-800" />
                                Verified Team Accounts ({agencyMembers.length})
                              </h4>
                              {agencyMembers.length === 0 ? (
                                <p className="text-xs text-neutral-400 py-3">
                                  No verified accounts yet.
                                </p>
                              ) : (
                                <div className="divide-y divide-neutral-100 text-xs max-h-60 overflow-y-auto">
                                  {agencyMembers.map((m) => {
                                    const isSelf = m.userId === currentUser?.uid;
                                    return (
                                      <div
                                        key={m.userId}
                                        className="py-2.5 flex items-center justify-between gap-2"
                                      >
                                        <div className="min-w-0">
                                          <div className="flex items-center gap-1.5 flex-wrap">
                                            <span className="font-semibold text-neutral-900 truncate">
                                              {m.name}
                                            </span>
                                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-700 border border-neutral-200">
                                              {m.role}
                                            </span>
                                            <span
                                              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                                                m.status === 'Active'
                                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                  : 'bg-rose-50 text-rose-700 border-rose-200'
                                              }`}
                                            >
                                              {m.status}
                                            </span>
                                          </div>
                                          <p className="text-[11px] text-neutral-500 truncate mt-0.5">
                                            {m.email}
                                          </p>
                                        </div>

                                        {isSelf ? (
                                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200 shrink-0">
                                            You
                                          </span>
                                        ) : (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setPendingConfirm({
                                                kind: 'member_status',
                                                member: m,
                                                nextStatus:
                                                  m.status === 'Active' ? 'Inactive' : 'Active',
                                              })
                                            }
                                            className={`px-2 py-1 text-[11px] font-semibold rounded border shrink-0 cursor-pointer transition-colors ${
                                              m.status === 'Active'
                                                ? 'text-rose-700 bg-rose-50 hover:bg-rose-100 border-rose-200'
                                                : 'text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border-emerald-200'
                                            }`}
                                          >
                                            {m.status === 'Active' ? 'Deactivate' : 'Reactivate'}
                                          </button>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>

                            {/* Agency Invitations */}
                            <div className="bg-white border border-neutral-200 rounded-xl p-4 space-y-2.5">
                              <h4 className="text-xs font-bold text-neutral-800 uppercase tracking-wide flex items-center gap-1.5">
                                <Mail className="w-3.5 h-3.5 text-teal-800" />
                                Invitations ({agencyInvites.length})
                              </h4>
                              {agencyInvites.length === 0 ? (
                                <p className="text-xs text-neutral-400 py-3">
                                  No invitations issued by this agency.
                                </p>
                              ) : (
                                <div className="divide-y divide-neutral-100 text-xs max-h-60 overflow-y-auto">
                                  {agencyInvites.map((inv) => (
                                    <div
                                      key={inv.id}
                                      className="py-2.5 flex items-center justify-between gap-2"
                                    >
                                      <div className="min-w-0">
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                          <span className="font-semibold text-neutral-900 truncate">
                                            {inv.name}
                                          </span>
                                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200">
                                            {inv.role}
                                          </span>
                                          <span
                                            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                                              inv.status === 'Pending'
                                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                                : inv.status === 'Accepted'
                                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                : 'bg-neutral-100 text-neutral-600 border-neutral-200'
                                            }`}
                                          >
                                            {inv.status}
                                          </span>
                                        </div>
                                        <p className="text-[11px] text-neutral-500 truncate mt-0.5">
                                          {inv.email}
                                        </p>
                                      </div>

                                      <div className="flex items-center gap-1 shrink-0">
                                        {inv.status === 'Pending' && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setPendingConfirm({
                                                kind: 'invite_action',
                                                invite: inv,
                                                action: 'revoke',
                                              })
                                            }
                                            className="px-2 py-1 text-[11px] font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded inline-flex items-center gap-1 cursor-pointer"
                                            title="Revoke pending invitation"
                                          >
                                            <Ban className="w-3 h-3" />
                                            Revoke
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setPendingConfirm({
                                              kind: 'invite_action',
                                              invite: inv,
                                              action: 'delete',
                                            })
                                          }
                                          className="p-1.5 text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded cursor-pointer"
                                          title="Delete invitation document"
                                          aria-label={`Delete invitation for ${inv.email}`}
                                        >
                                          <Trash2 className="w-3 h-3" />
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: ALL TEAM ACCOUNTS */}
          {tab === 'accounts' && (
            <div className="space-y-4">
              <div className="bg-white border border-neutral-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center gap-3 shadow-xs">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={accountSearch}
                    onChange={(e) => setAccountSearch(e.target.value)}
                    placeholder="Search user by name, email, role, or agency..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs border border-neutral-300 rounded-lg bg-neutral-50 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-teal-700"
                  />
                </div>
                <select
                  value={accountAgencyFilter}
                  onChange={(e) => setAccountAgencyFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs border border-neutral-300 rounded-lg bg-white text-neutral-700 focus:outline-hidden focus:ring-1 focus:ring-teal-700"
                >
                  <option value="ALL">All agencies</option>
                  {agencies.map((a) => (
                    <option key={a.agencyId} value={a.agencyId}>
                      {a.agencyName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="bg-white border border-neutral-200 rounded-xl shadow-xs divide-y divide-neutral-100">
                {filteredAccounts.length === 0 ? (
                  <div className="p-10 text-center text-xs text-neutral-500">
                    No team accounts match your filter.
                  </div>
                ) : (
                  filteredAccounts.map((m) => {
                    const isSelf = m.userId === currentUser?.uid;
                    return (
                      <div
                        key={m.userId}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-semibold text-neutral-900">
                              {m.name}
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-neutral-100 text-neutral-700 border border-neutral-200 uppercase">
                              {m.role}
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
                          <div className="text-xs text-neutral-500 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                            <span className="truncate">{m.email}</span>
                            <span className="text-neutral-300">&bull;</span>
                            <span className="text-teal-800 font-medium">
                              {agencyNameMap.get(m.agencyId) || m.agencyName || m.agencyId}
                            </span>
                          </div>
                        </div>

                        {isSelf ? (
                          <span className="inline-flex items-center px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-teal-50 text-teal-800 border border-teal-200 shrink-0 w-fit">
                            You (Developer)
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setPendingConfirm({
                                kind: 'member_status',
                                member: m,
                                nextStatus: m.status === 'Active' ? 'Inactive' : 'Active',
                              })
                            }
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border shrink-0 w-fit cursor-pointer transition-colors ${
                              m.status === 'Active'
                                ? 'text-rose-700 bg-rose-50 hover:bg-rose-100 border-rose-200'
                                : 'text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border-emerald-200'
                            }`}
                          >
                            {m.status === 'Active' ? (
                              <>
                                <UserX className="w-3.5 h-3.5" />
                                Deactivate
                              </>
                            ) : (
                              <>
                                <UserCheck className="w-3.5 h-3.5" />
                                Reactivate
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* TAB 3: PLATFORM AUDIT TRAIL */}
          {tab === 'audit' && (
            <div className="space-y-4">
              <div className="bg-white border border-neutral-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center gap-3 shadow-xs">
                <select
                  value={auditAgencyFilter}
                  onChange={(e) => setAuditAgencyFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs border border-neutral-300 rounded-lg bg-white text-neutral-700 focus:outline-hidden focus:ring-1 focus:ring-teal-700"
                >
                  <option value="ALL">All agencies</option>
                  {agencies.map((a) => (
                    <option key={a.agencyId} value={a.agencyId}>
                      {a.agencyName}
                    </option>
                  ))}
                </select>
                <select
                  value={auditTypeFilter}
                  onChange={(e) => setAuditTypeFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs border border-neutral-300 rounded-lg bg-white text-neutral-700 focus:outline-hidden focus:ring-1 focus:ring-teal-700"
                >
                  <option value="ALL">All event types</option>
                  <option value="SECURITY">SECURITY</option>
                  <option value="CREATED">CREATED</option>
                  <option value="STATUS_CHANGE">STATUS_CHANGE</option>
                  <option value="ASSIGNMENT">ASSIGNMENT</option>
                  <option value="ISSUE_REPORTED">ISSUE_REPORTED</option>
                  <option value="NOTE_ADDED">NOTE_ADDED</option>
                </select>
                <span className="text-[11px] text-neutral-400 sm:ml-auto">
                  Showing latest {filteredLogs.length} immutable record
                  {filteredLogs.length === 1 ? '' : 's'} (max 200 loaded)
                </span>
              </div>

              <div className="bg-white border border-neutral-200 rounded-xl shadow-xs divide-y divide-neutral-100">
                {filteredLogs.length === 0 ? (
                  <div className="p-10 text-center text-xs text-neutral-500">
                    No audit log entries match the selected filters.
                  </div>
                ) : (
                  filteredLogs.map((log) => (
                    <div key={log.id} className="p-4 space-y-1">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded border uppercase ${
                              log.type === 'SECURITY'
                                ? 'bg-rose-50 text-rose-800 border-rose-200'
                                : 'bg-neutral-100 text-neutral-700 border-neutral-200'
                            }`}
                          >
                            {log.type}
                          </span>
                          {log.actorRole === 'PLATFORM_ADMIN' ? (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-teal-800 text-white uppercase">
                              PLATFORM_ADMIN
                            </span>
                          ) : (
                            log.actorRole && (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200">
                                {log.actorRole}
                              </span>
                            )
                          )}
                          <span className="text-xs font-semibold text-neutral-900">
                            {log.action}
                          </span>
                        </div>
                        <span className="text-[11px] text-neutral-400 font-mono shrink-0">
                          {formatDateTime(log.timestamp)}
                        </span>
                      </div>
                      {log.details && (
                        <p className="text-xs text-neutral-600 break-words">{log.details}</p>
                      )}
                      <p className="text-[11px] text-neutral-400">
                        Actor: <span className="text-neutral-600 font-medium">{log.actor}</span>
                        {log.agencyId && (
                          <>
                            {' '}
                            &middot; Agency:{' '}
                            <span className="text-teal-800 font-medium">
                              {agencyNameMap.get(log.agencyId) || log.agencyId}
                            </span>
                          </>
                        )}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 4: FIREBASE REFERENCE */}
          {tab === 'reference' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-white border border-neutral-200 rounded-xl p-5 shadow-xs space-y-4">
                <h3 className="text-sm font-bold text-neutral-900 flex items-center gap-2">
                  <Database className="w-4 h-4 text-teal-800" />
                  Connected Firebase Environment
                </h3>
                <div className="space-y-3 text-xs">
                  {[
                    { label: 'Firebase Project ID', value: FIREBASE_PROJECT_ID, key: 'proj' },
                    { label: 'Firestore Database ID', value: FIRESTORE_DATABASE_ID, key: 'db' },
                    { label: 'Bootstrapped Developer Email', value: PLATFORM_ADMIN_EMAIL, key: 'email' },
                  ].map((row) => (
                    <div
                      key={row.key}
                      className="p-3 rounded-lg bg-neutral-50 border border-neutral-200 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold text-neutral-500">{row.label}</p>
                        <p className="font-mono text-neutral-900 truncate mt-0.5">{row.value}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy(row.value, row.key)}
                        className="p-1.5 rounded-md bg-white border border-neutral-200 text-neutral-600 hover:text-teal-800 hover:border-teal-300 shrink-0 cursor-pointer"
                        title={`Copy ${row.label}`}
                      >
                        {copiedKey === row.key ? (
                          <Check className="w-3.5 h-3.5 text-emerald-700" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-neutral-200 rounded-xl p-5 shadow-xs space-y-4">
                <h3 className="text-sm font-bold text-neutral-900 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-teal-800" />
                  Privacy Boundaries &amp; Auth Operations
                </h3>
                <div className="space-y-3 text-xs text-neutral-600 leading-relaxed">
                  <div className="p-3 rounded-lg bg-teal-50 border border-teal-200 text-teal-950">
                    <p className="font-semibold text-teal-900">Strict Tenant Privacy Enforced</p>
                    <p className="mt-1">
                      Firestore Security Rules keep <code className="font-mono">patients</code>,{' '}
                      <code className="font-mono">messages</code>, and{' '}
                      <code className="font-mono">message_media</code> isolated exclusively to each agency. Even the Developer Platform Admin cannot read private patient records or staff chat threads.
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-950">
                    <p className="font-semibold text-amber-900">Removing Firebase Auth Email Logins</p>
                    <p className="mt-1">
                      When an Agency Owner erases an employee inside CareSaathi, their Firestore membership, profile, roster, leaves, invitations, and chats are permanently removed (revoking app access immediately). To also purge the email/password login itself, open{' '}
                      <span className="font-semibold">
                        Firebase Console &rarr; {FIREBASE_PROJECT_ID} &rarr; Authentication &rarr; Users
                      </span>{' '}
                      and delete the account manually.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Inline Confirmation Dialog */}
      {pendingConfirm && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl border border-neutral-200 shadow-2xl w-full max-w-md overflow-hidden">
            <div className="p-5 space-y-3">
              <div className="flex items-start gap-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    (pendingConfirm.kind === 'agency_status' &&
                      pendingConfirm.nextStatus === 'Active') ||
                    (pendingConfirm.kind === 'member_status' &&
                      pendingConfirm.nextStatus === 'Active')
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-rose-50 text-rose-700 border border-rose-200'
                  }`}
                >
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-neutral-900">
                    {pendingConfirm.kind === 'agency_status'
                      ? pendingConfirm.nextStatus === 'Suspended'
                        ? `Suspend ${pendingConfirm.agency.agencyName}?`
                        : `Reactivate ${pendingConfirm.agency.agencyName}?`
                      : pendingConfirm.kind === 'member_status'
                      ? pendingConfirm.nextStatus === 'Inactive'
                        ? `Deactivate ${pendingConfirm.member.name}?`
                        : `Reactivate ${pendingConfirm.member.name}?`
                      : pendingConfirm.action === 'revoke'
                      ? `Revoke invitation for ${pendingConfirm.invite.email}?`
                      : `Delete invitation for ${pendingConfirm.invite.email}?`}
                  </h3>
                  <p className="text-xs text-neutral-600 mt-1 leading-relaxed">
                    {pendingConfirm.kind === 'agency_status'
                      ? pendingConfirm.nextStatus === 'Suspended'
                        ? 'All members of this agency will immediately see a Workspace Suspended lock screen, and all Firestore operational writes and backend scheduling API calls will be blocked.'
                        : 'Agency members will regain normal operational access immediately.'
                      : pendingConfirm.kind === 'member_status'
                      ? pendingConfirm.nextStatus === 'Inactive'
                        ? 'This user will immediately lose Firestore and portal access across their agency until reactivated.'
                        : 'This user will regain access to their assigned agency workspace.'
                      : pendingConfirm.action === 'revoke'
                      ? 'The single-use invitation link will stop working immediately.'
                      : 'The invitation document will be permanently deleted from Firestore.'}
                  </p>
                </div>
              </div>
              <p className="text-[11px] text-neutral-400">
                This action will be written to <code className="font-mono">audit_logs</code> as{' '}
                <code className="font-mono">PLATFORM_ADMIN</code>.
              </p>
            </div>
            <div className="bg-neutral-50 border-t border-neutral-100 px-5 py-3 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingConfirm(null)}
                disabled={actionBusy}
                className="px-3.5 py-2 rounded-lg border border-neutral-200 bg-white text-xs font-semibold text-neutral-700 hover:bg-neutral-100 disabled:opacity-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeConfirmedAction}
                disabled={actionBusy}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white disabled:opacity-50 cursor-pointer ${
                  (pendingConfirm.kind === 'agency_status' &&
                    pendingConfirm.nextStatus === 'Active') ||
                  (pendingConfirm.kind === 'member_status' &&
                    pendingConfirm.nextStatus === 'Active')
                    ? 'bg-emerald-700 hover:bg-emerald-800'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {actionBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (standalone) {
    return (
      <div className="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">
        {content}
      </div>
    );
  }

  return content;
};
