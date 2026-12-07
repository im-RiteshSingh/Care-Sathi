import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  ActivityLogEntry,
  AgencyMembership,
  AgencySettings,
  Appointment,
  AppointmentStatus,
  ChatMessage,
  DeletePatientOptions,
  EmployeeInvitation,
  EraseEmployeeOptions,
  EraseEmployeeTarget,
  Patient,
  ServiceItem,
  StaffMember,
  StaffType,
  UserRole,
  UserSession,
} from './types';
import { auth, isPlatformAdminUser } from './lib/firebase';
import {
  acceptInvitation,
  addAppointmentNoteFirestore,
  assignCaregiverServer,
  completeOwnerOnboarding,
  createAppointmentServer,
  createEmployeeInvitation,
  deletePatientFirestore,
  fetchMembership,
  getPendingOwnerSetup,
  logoutFirebase,
  refreshVerifiedUser,
  rescheduleAppointmentServer,
  revokeEmployeeInvitation,
  saveAgencySettingsFirestore,
  savePatientFirestore,
  saveServiceFirestore,
  saveStaffFirestore,
  subscribeAgencyWorkspace,
  toggleStaffLeaveServer,
  updateAppointmentStatusFirestore,
  updateMemberStatus,
} from './services/firestoreService';
import { clearMessageMediaCache, subscribeAgencyMessages } from './services/messageService';
import { eraseEmployeeDataFirestore } from './services/adminService';
import { setActiveActorDescription } from './services/storageService';
import { getDisplayTodayLabel, getTodayDateStr } from './services/validation';
import { Header } from './components/common/Header';
import { Sidebar } from './components/common/Sidebar';
import { DashboardView } from './components/dashboard/DashboardView';
import { AppointmentsView } from './components/appointments/AppointmentsView';
import { AppointmentDetailModal } from './components/appointments/AppointmentDetailModal';
import { CreateAppointmentModal } from './components/appointments/CreateAppointmentModal';
import { PatientsView } from './components/patients/PatientsView';
import { PatientFormModal } from './components/patients/PatientFormModal';
import { StaffView } from './components/staff/StaffView';
import { StaffModal } from './components/staff/StaffModal';
import { ServicesView } from './components/services/ServicesView';
import { CaregiverPortalView } from './components/caregiver/CaregiverPortalView';
import { MessagesView } from './components/messages/MessagesView';
import { ReportsView } from './components/reports/ReportsView';
import { SettingsView } from './components/settings/SettingsView';
import { InvoiceModal } from './components/invoices/InvoiceModal';
import { AuthScreen, AuthGateMode } from './components/auth/AuthModal';
import { AuditLedgerModal } from './components/audit/AuditLedgerModal';
import { DeveloperConsoleView } from './components/admin/DeveloperConsoleView';
import { OfflineIndicator } from './components/common/OfflineIndicator';
import { Menu, ShieldAlert, Loader2 } from 'lucide-react';

const EMPTY_SETTINGS: AgencySettings = {
  id: 'default',
  agencyName: 'CareSaathi Homecare',
  tagline: 'Care, organised. People, connected.',
  registrationNumber: '',
  gstin: '',
  contactEmail: '',
  contactPhone: '',
  emergencyHotline: '',
  headquarters: '',
  city: '',
  currency: 'INR (₹)',
  autoConfirmOnline: false,
  smsNotifications: false,
  whatsappAlerts: false,
};

export default function App() {
  // Authentication & Multi-tenant membership state
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [membership, setMembership] = useState<AgencyMembership | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [inviteId, setInviteId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const val = params.get('invite');
    return val ? val.trim() : null;
  });

  // Workspace Navigation & UI State
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [workspaceLoading, setWorkspaceLoading] = useState<boolean>(false);
  const [standaloneDevConsole, setStandaloneDevConsole] = useState<boolean>(false);

  // Real-time Tenant-Scoped Firestore Collections
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [settings, setSettings] = useState<AgencySettings>(EMPTY_SETTINGS);
  const [eventsByAppointment, setEventsByAppointment] = useState<Record<string, ActivityLogEntry[]>>({});
  const [memberships, setMemberships] = useState<AgencyMembership[]>([]);
  const [invitations, setInvitations] = useState<EmployeeInvitation[]>([]);
  const [auditLogs, setAuditLogs] = useState<ActivityLogEntry[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  // Modals State
  const [selectedAppointmentId, setSelectedAppointmentId] = useState<string | null>(null);
  const [invoiceAppointment, setInvoiceAppointment] = useState<Appointment | null>(null);
  const [isCreateAppointmentOpen, setIsCreateAppointmentOpen] = useState<boolean>(false);
  const [preselectedDate, setPreselectedDate] = useState<string | undefined>(undefined);
  const [preselectedPatientId, setPreselectedPatientId] = useState<string | undefined>(undefined);
  const [isAddPatientOpen, setIsAddPatientOpen] = useState<boolean>(false);
  const [isAddStaffOpen, setIsAddStaffOpen] = useState<boolean>(false);
  const [isAuditLedgerOpen, setIsAuditLedgerOpen] = useState<boolean>(false);

  const resolveMembershipForUser = useCallback(
    async (user: User | null) => {
      if (!user) {
        setMembership(null);
        setAuthLoading(false);
        return;
      }

      if (!user.emailVerified) {
        setMembership(null);
        setAuthLoading(false);
        return;
      }

      try {
        let member = await fetchMembership(user.uid);
        if (!member) {
          if (inviteId) {
            try {
              member = await acceptInvitation(inviteId);
              if (typeof window !== 'undefined') {
                window.history.replaceState({}, '', window.location.pathname);
              }
              setInviteId(null);
            } catch {
              // Let AuthScreen render the explicit accept_invite prompt/error
            }
          } else {
            const pendingSetup = getPendingOwnerSetup();
            if (pendingSetup) {
              try {
                member = await completeOwnerOnboarding(pendingSetup);
              } catch {
                // Let AuthScreen show the onboarding form with manual retry
              }
            }
          }
        }
        setMembership(member);
      } catch (err) {
        setPermissionError(err instanceof Error ? err.message : 'Failed to load agency membership.');
        setMembership(null);
      } finally {
        setAuthLoading(false);
      }
    },
    [inviteId]
  );

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setStandaloneDevConsole(false);
      }
      setAuthLoading(true);
      await resolveMembershipForUser(user);
    });
    return () => unsub();
  }, [resolveMembershipForUser]);

  const handleRefreshAuth = useCallback(async () => {
    setAuthLoading(true);
    try {
      const updated = await refreshVerifiedUser();
      setFirebaseUser(updated ? ({ ...updated } as User) : null);
      await resolveMembershipForUser(updated);
    } finally {
      setAuthLoading(false);
    }
  }, [resolveMembershipForUser]);

  const handleOnboardingComplete = useCallback((newMembership: AgencyMembership) => {
    setMembership(newMembership);
    setInviteId(null);
    if (typeof window !== 'undefined' && window.location.search.includes('invite=')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
    setActiveTab(newMembership.role === 'STAFF' ? 'caregiver-portal' : 'dashboard');
  }, []);

  const isPlatformAdmin = isPlatformAdminUser(firebaseUser);

  // Determine authentication / access gate state
  const authGateMode: AuthGateMode | null = useMemo(() => {
    if (!firebaseUser) return 'unauthenticated';
    if (!firebaseUser.emailVerified) return 'verify_email';
    if (!membership) {
      return inviteId ? 'accept_invite' : 'complete_owner_onboarding';
    }
    if (membership.status !== 'Active') return 'deactivated';
    return null;
  }, [firebaseUser, membership, inviteId]);

  // Subscribe to real-time agency-scoped Firestore collections when active
  useEffect(() => {
    if (authGateMode !== null || !membership) {
      setAppointments([]);
      setPatients([]);
      setStaff([]);
      setServices([]);
      setSettings(EMPTY_SETTINGS);
      setEventsByAppointment({});
      setMemberships([]);
      setInvitations([]);
      setAuditLogs([]);
      setMessages([]);
      clearMessageMediaCache();
      return;
    }

    setWorkspaceLoading(true);
    setActiveActorDescription(`${membership.name} (${membership.role})`);

    // Force compliant initial tab for authenticated role
    if (
      membership.role === 'STAFF' &&
      activeTab !== 'caregiver-portal' &&
      activeTab !== 'messages' &&
      !(isPlatformAdmin && activeTab === 'developer-console')
    ) {
      setActiveTab('caregiver-portal');
    } else if (membership.role === 'ADMIN' && (activeTab === 'reports' || activeTab === 'settings')) {
      setActiveTab('dashboard');
    } else if (activeTab === 'developer-console' && !isPlatformAdmin) {
      setActiveTab(membership.role === 'STAFF' ? 'caregiver-portal' : 'dashboard');
    }

    const unsubscribe = subscribeAgencyWorkspace(membership, {
      onSettings: (s) => {
        setSettings(s);
        setWorkspaceLoading(false);
      },
      onPatients: (p) => setPatients(p),
      onStaff: (st) => setStaff(st),
      onServices: (sr) => setServices(sr),
      onAppointments: (apts) => {
        setAppointments(apts);
        setWorkspaceLoading(false);
      },
      onAppointmentEvents: (evts) => setEventsByAppointment(evts),
      onMemberships: (mems) => setMemberships(mems),
      onInvitations: (invs) => setInvitations(invs),
      onAuditLogs: (logs) => setAuditLogs(logs),
      onError: (msg) => {
        setPermissionError(msg);
        setWorkspaceLoading(false);
      },
    });

    const unsubscribeMessages = subscribeAgencyMessages(
      membership,
      (msgs) => setMessages(msgs),
      (msg) => setPermissionError(msg)
    );

    return () => {
      unsubscribe();
      unsubscribeMessages();
    };
  }, [authGateMode, membership]);

  // Show loading gate during initial auth verification
  if (authLoading) {
    return (
      <div className="min-h-screen bg-neutral-50 flex flex-col items-center justify-center p-4">
        <div className="p-6 bg-white border border-neutral-200 rounded-2xl shadow-sm flex flex-col items-center gap-3 max-w-sm w-full text-center">
          <Loader2 className="w-7 h-7 text-teal-800 animate-spin" />
          <div className="text-sm font-bold text-neutral-900">Verifying CareSaathi Session</div>
          <p className="text-xs text-neutral-500">
            Checking Firebase Authentication & agency membership isolation...
          </p>
        </div>
      </div>
    );
  }

  // Allow verified bootstrapped developer direct access to Developer Console even without an agency membership
  if (standaloneDevConsole && isPlatformAdmin) {
    return (
      <>
        <DeveloperConsoleView
          currentUser={firebaseUser}
          activeAgencyId={membership?.agencyId}
          standalone
          onReturnToAgencySetup={() => setStandaloneDevConsole(false)}
          onSignOut={async () => {
            clearMessageMediaCache();
            setStandaloneDevConsole(false);
            await logoutFirebase(membership);
            setMembership(null);
            setMessages([]);
          }}
        />
        <OfflineIndicator />
      </>
    );
  }

  // Render production AuthScreen whenever user is unauthenticated / unverified / deactivated
  if (authGateMode !== null) {
    return (
      <>
        <AuthScreen
          mode={authGateMode}
          firebaseUser={firebaseUser}
          membership={membership}
          inviteId={inviteId}
          isPlatformAdmin={isPlatformAdmin}
          onOpenDeveloperConsole={isPlatformAdmin ? () => setStandaloneDevConsole(true) : undefined}
          onOnboardingComplete={handleOnboardingComplete}
          onRefreshAuth={handleRefreshAuth}
        />
        <OfflineIndicator />
      </>
    );
  }

  // Real-time agency suspension lock screen (keeps subscription alive so reactivation unlocks immediately)
  const isAgencySuspended = Boolean(
    membership && settings.status === 'Suspended' && settings.agencyId === membership.agencyId
  );
  if (isAgencySuspended && !(isPlatformAdmin && activeTab === 'developer-console')) {
    return (
      <AuthScreen
        mode="agency_suspended"
        firebaseUser={firebaseUser}
        membership={membership}
        inviteId={inviteId}
        suspendedAgencyName={settings.agencyName || membership?.agencyName}
        isPlatformAdmin={isPlatformAdmin}
        onOpenDeveloperConsole={
          isPlatformAdmin
            ? () => {
                setActiveTab('developer-console');
              }
            : undefined
        }
        onOnboardingComplete={handleOnboardingComplete}
        onRefreshAuth={handleRefreshAuth}
      />
    );
  }

  const activeMember = membership!;
  const currentRole: UserRole = activeMember.role;
  const currentSession: UserSession = {
    token: 'firebase-id-token',
    userId: activeMember.userId,
    agencyId: activeMember.agencyId,
    agencyName: activeMember.agencyName,
    email: activeMember.email,
    name: activeMember.name,
    role: activeMember.role,
    staffId: activeMember.staffId,
    emailVerified: firebaseUser?.emailVerified ?? true,
    status: activeMember.status,
    expiresAt: Date.now() + 8 * 60 * 60 * 1000,
    createdAt: Date.now(),
  };
  const currentStaffId = activeMember.staffId || '';

  const selectedAppointment = selectedAppointmentId
    ? appointments.find((a) => a.id === selectedAppointmentId) || null
    : null;

  const unassignedCount = appointments.filter((a) => !a.caregiverId && a.status !== 'Cancelled').length;
  const unreadMessagesCount = messages.filter(
    (m) => m.senderUid !== activeMember.userId && !m.seen
  ).length;

  // Navigation guard
  const handleNavigate = (tab: string) => {
    setPermissionError(null);
    if (tab === 'developer-console') {
      if (!isPlatformAdmin) {
        setPermissionError(
          'Access Restricted: The Developer Console is locked to the verified platform administrator.'
        );
        return;
      }
      setActiveTab(tab);
      setMobileMenuOpen(false);
      return;
    }
    if (currentRole === 'STAFF' && tab !== 'caregiver-portal' && tab !== 'messages') {
      setPermissionError("Access Restricted: Caregivers can access only 'My Visits' and 'Message Owner'.");
      return;
    }
    if (currentRole === 'ADMIN' && (tab === 'reports' || tab === 'settings')) {
      setPermissionError(
        'Access Restricted: Agency Reports and Organization Settings are restricted to the Agency Owner.'
      );
      return;
    }
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  const handleLogout = async () => {
    clearMessageMediaCache();
    setStandaloneDevConsole(false);
    await logoutFirebase(activeMember);
    setMembership(null);
    setMessages([]);
    setSelectedAppointmentId(null);
    setInvoiceAppointment(null);
  };

  // Server-Validated Scheduling Actions
  const handleCreateAppointment = async (
    baseData: Omit<Appointment, 'id' | 'createdAt' | 'updatedAt' | 'endTime'> & { endTime?: string }
  ) => {
    setPermissionError(null);
    await createAppointmentServer({
      ...baseData,
      agencyId: activeMember.agencyId,
    });
    setIsCreateAppointmentOpen(false);
  };

  const handleAssignCaregiver = async (appointmentId: string, caregiver: StaffMember | null) => {
    setPermissionError(null);
    await assignCaregiverServer(appointmentId, caregiver ? caregiver.id : null);
  };

  const handleRescheduleAppointment = async (
    appointmentId: string,
    date: string,
    startTime: string,
    durationMinutes: number
  ) => {
    setPermissionError(null);
    await rescheduleAppointmentServer(appointmentId, date, startTime, durationMinutes);
  };

  const handleCancelAppointment = async (apt: Appointment, reason: string) => {
    setPermissionError(null);
    await updateAppointmentStatusFirestore(
      apt,
      'Cancelled',
      {
        cancelledAt: new Date().toISOString(),
        notes: reason.trim()
          ? `${apt.notes ? `${apt.notes} ` : ''}[CANCELLED]: ${reason.trim()}`
          : apt.notes,
      },
      activeMember
    );
  };

  const handleUpdateStatus = async (
    id: string,
    status: AppointmentStatus,
    additional?: Partial<Appointment>
  ) => {
    setPermissionError(null);
    const targetApt = appointments.find((a) => a.id === id);
    if (!targetApt) {
      throw new Error('Appointment record not found in active workspace.');
    }
    await updateAppointmentStatusFirestore(targetApt, status, additional, activeMember);
  };

  const handleAddNote = async (apt: Appointment, noteText: string) => {
    setPermissionError(null);
    await addAppointmentNoteFirestore(apt, noteText, activeMember);
  };

  // Patient, Staff, Service & Agency Settings CRUD
  const handleSavePatient = async (
    patientData: Omit<Patient, 'id' | 'registeredDate'> & { id?: string }
  ) => {
    setPermissionError(null);
    await savePatientFirestore(patientData, activeMember);
    setIsAddPatientOpen(false);
  };

  const handleDeletePatient = async (patient: Patient, options: DeletePatientOptions) => {
    setPermissionError(null);
    return deletePatientFirestore(patient, options, activeMember);
  };

  const handleSaveStaff = async (
    staffData: Omit<StaffMember, 'id' | 'joinedDate' | 'assignedAppointmentsCount' | 'leaveDates'> & {
      id?: string;
    }
  ) => {
    setPermissionError(null);
    await saveStaffFirestore(staffData, activeMember);
    setIsAddStaffOpen(false);
  };

  const handleToggleStaffLeave = async (staffId: string, date: string) => {
    setPermissionError(null);
    try {
      await toggleStaffLeaveServer(staffId, date);
    } catch (e) {
      setPermissionError(e instanceof Error ? e.message : 'Unable to update staff leave.');
    }
  };

  const handleSaveService = async (serviceData: Omit<ServiceItem, 'id'> & { id?: string }) => {
    setPermissionError(null);
    await saveServiceFirestore(serviceData, activeMember);
  };

  const handleSaveSettings = async (newSettings: AgencySettings) => {
    setPermissionError(null);
    await saveAgencySettingsFirestore(newSettings, activeMember);
  };

  const handleCreateInvitation = async (params: {
    email: string;
    name: string;
    role: 'ADMIN' | 'STAFF';
    staffType?: StaffType;
    phone?: string;
    shift?: string;
  }) => {
    setPermissionError(null);
    return createEmployeeInvitation(
      {
        ...params,
        city: settings.city || 'Bengaluru',
      },
      activeMember
    );
  };

  const handleRevokeInvitation = async (inv: EmployeeInvitation) => {
    setPermissionError(null);
    try {
      await revokeEmployeeInvitation(inv, activeMember);
    } catch (e) {
      setPermissionError(e instanceof Error ? e.message : 'Unable to revoke invitation.');
    }
  };

  const handleUpdateMemberStatus = async (
    target: AgencyMembership,
    nextStatus: 'Active' | 'Inactive'
  ) => {
    setPermissionError(null);
    try {
      await updateMemberStatus(target, nextStatus, activeMember);
    } catch (e) {
      setPermissionError(e instanceof Error ? e.message : 'Unable to update account status.');
    }
  };

  const handleEraseEmployee = async (
    target: EraseEmployeeTarget,
    options: EraseEmployeeOptions
  ) => {
    setPermissionError(null);
    return eraseEmployeeDataFirestore(target, options, activeMember);
  };

  const handleOpenScheduleForPatient = (patientId: string) => {
    setPreselectedPatientId(patientId);
    setPreselectedDate(getTodayDateStr());
    setIsCreateAppointmentOpen(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-neutral-50 text-neutral-900 font-sans selection:bg-teal-100 selection:text-teal-900">
      {/* Top Header */}
      <Header
        currentRole={currentRole}
        currentSession={currentSession}
        agencySettings={settings}
        activeTab={activeTab}
        onNavigate={handleNavigate}
        unassignedCount={unassignedCount}
        unreadMessagesCount={unreadMessagesCount}
        isPlatformAdmin={isPlatformAdmin}
        onLogout={handleLogout}
        onOpenAuditLedger={() => setIsAuditLedgerOpen(true)}
      />

      <div className="flex-1 flex overflow-hidden">
        {/* Desktop Sidebar */}
        <div className="hidden md:flex shrink-0">
          <Sidebar
            activeTab={activeTab}
            onNavigate={handleNavigate}
            collapsed={sidebarCollapsed}
            onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
            unassignedCount={unassignedCount}
            unreadMessagesCount={unreadMessagesCount}
            currentRole={currentRole}
            agencySettings={settings}
            isPlatformAdmin={isPlatformAdmin}
          />
        </div>

        {/* Mobile Sidebar Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 flex md:hidden bg-black/50 backdrop-blur-xs">
            <div className="relative w-64 bg-white flex flex-col">
              <Sidebar
                activeTab={activeTab}
                onNavigate={handleNavigate}
                collapsed={false}
                onToggleCollapse={() => setMobileMenuOpen(false)}
                unassignedCount={unassignedCount}
                unreadMessagesCount={unreadMessagesCount}
                currentRole={currentRole}
                agencySettings={settings}
                isPlatformAdmin={isPlatformAdmin}
              />
            </div>
            <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
          </div>
        )}

        {/* Main Content Viewport */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 max-w-7xl mx-auto w-full">
          {/* Permission / API Warning Banner */}
          {permissionError && (
            <div className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                <span className="font-semibold">{permissionError}</span>
              </div>
              <button
                type="button"
                onClick={() => setPermissionError(null)}
                className="text-rose-600 hover:text-rose-900 font-bold ml-2 text-xs"
              >
                ✕
              </button>
            </div>
          )}

          {/* Mobile menu trigger button */}
          <div className="md:hidden mb-4 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-neutral-700 bg-white border border-neutral-200 rounded-lg shadow-xs cursor-pointer"
            >
              <Menu className="w-4 h-4 text-teal-800" />
              <span>Menu · {activeTab}</span>
            </button>
            <span className="text-xs font-mono text-neutral-500 tabular-nums">{getDisplayTodayLabel()}</span>
          </div>

          {workspaceLoading ? (
            <div className="p-12 bg-white border border-neutral-200 rounded-xl flex items-center justify-center gap-3 text-xs text-neutral-600">
              <Loader2 className="w-5 h-5 text-teal-800 animate-spin" />
              <span>Loading encrypted agency workspace from Cloud Firestore...</span>
            </div>
          ) : (
            <>
              {/* VIEW SWITCHER ROUTING WITH RBAC GUARDS */}
              {activeTab === 'dashboard' && currentRole !== 'STAFF' && (
                <DashboardView
                  appointments={appointments}
                  patients={patients}
                  staff={staff}
                  services={services}
                  agencySettings={settings}
                  onOpenCreateAppointment={() => {
                    setPreselectedPatientId(undefined);
                    setPreselectedDate(getTodayDateStr());
                    setIsCreateAppointmentOpen(true);
                  }}
                  onOpenAddPatient={() => setIsAddPatientOpen(true)}
                  onOpenAddStaff={() => setIsAddStaffOpen(true)}
                  onSelectAppointment={(apt) => setSelectedAppointmentId(apt.id)}
                  onNavigate={handleNavigate}
                />
              )}

              {activeTab === 'appointments' && currentRole !== 'STAFF' && (
                <AppointmentsView
                  appointments={appointments}
                  staffList={staff}
                  services={services}
                  onOpenCreateAppointment={() => {
                    setPreselectedPatientId(undefined);
                    setPreselectedDate(getTodayDateStr());
                    setIsCreateAppointmentOpen(true);
                  }}
                  onSelectAppointment={(apt) => setSelectedAppointmentId(apt.id)}
                  onQuickAssignCaregiver={(aptId, stf) => handleAssignCaregiver(aptId, stf)}
                  onRescheduleAppointment={handleRescheduleAppointment}
                  onCancelAppointment={handleCancelAppointment}
                  onOpenInvoice={(apt) => setInvoiceAppointment(apt)}
                />
              )}

              {activeTab === 'patients' && currentRole !== 'STAFF' && (
                <PatientsView
                  patients={patients}
                  appointments={appointments}
                  services={services}
                  currentRole={currentRole}
                  onSavePatient={handleSavePatient}
                  onDeletePatient={currentRole === 'OWNER' ? handleDeletePatient : undefined}
                  onScheduleAppointment={handleOpenScheduleForPatient}
                  onSelectAppointment={(apt) => setSelectedAppointmentId(apt.id)}
                  onOpenInvoice={(apt) => setInvoiceAppointment(apt)}
                />
              )}

              {activeTab === 'staff' && currentRole !== 'STAFF' && (
                <StaffView
                  staffList={staff}
                  appointments={appointments}
                  currentRole={currentRole}
                  memberships={memberships}
                  invitations={invitations}
                  onSaveStaff={handleSaveStaff}
                  onToggleLeave={handleToggleStaffLeave}
                  onSelectAppointment={(apt) => setSelectedAppointmentId(apt.id)}
                  onCreateInvitation={handleCreateInvitation}
                  onRevokeInvitation={handleRevokeInvitation}
                  onUpdateMemberStatus={handleUpdateMemberStatus}
                  messages={messages}
                  onEraseEmployee={currentRole === 'OWNER' ? handleEraseEmployee : undefined}
                />
              )}

              {activeTab === 'services' && currentRole !== 'STAFF' && (
                <ServicesView
                  services={services}
                  currentRole={currentRole}
                  onSaveService={handleSaveService}
                  onOpenCreateAppointment={() => {
                    setPreselectedPatientId(undefined);
                    setIsCreateAppointmentOpen(true);
                  }}
                />
              )}

              {activeTab === 'caregiver-portal' && (
                <CaregiverPortalView
                  appointments={appointments}
                  staffList={staff}
                  currentStaffId={currentStaffId}
                  onUpdateStatus={handleUpdateStatus}
                  onOpenMessages={() => handleNavigate('messages')}
                  unreadMessagesCount={unreadMessagesCount}
                />
              )}

              {activeTab === 'messages' && (
                <MessagesView
                  membership={activeMember}
                  agencySettings={settings}
                  staffList={staff}
                  memberships={memberships}
                  messages={messages}
                />
              )}

              {activeTab === 'reports' && currentRole === 'OWNER' && (
                <ReportsView
                  appointments={appointments}
                  staff={staff}
                  services={services}
                  patients={patients}
                />
              )}

              {activeTab === 'settings' && currentRole === 'OWNER' && (
                <SettingsView settings={settings} onSaveSettings={handleSaveSettings} />
              )}

              {activeTab === 'developer-console' && isPlatformAdmin && (
                <DeveloperConsoleView
                  currentUser={firebaseUser}
                  activeAgencyId={activeMember.agencyId}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Appointment Detail Modal */}
      {selectedAppointment && (
        <AppointmentDetailModal
          appointment={selectedAppointment}
          appointments={appointments}
          events={eventsByAppointment[selectedAppointment.id] || []}
          staffList={staff}
          onClose={() => setSelectedAppointmentId(null)}
          onUpdateStatus={handleUpdateStatus}
          onAssignCaregiver={handleAssignCaregiver}
          onAddNote={handleAddNote}
          onOpenInvoice={(apt) => setInvoiceAppointment(apt)}
        />
      )}

      {/* Printable PDF Invoice Modal */}
      {invoiceAppointment && (
        <InvoiceModal
          appointment={invoiceAppointment}
          patient={patients.find((p) => p.id === invoiceAppointment.patientId)}
          service={services.find((s) => s.id === invoiceAppointment.serviceId)}
          caregiver={staff.find((s) => s.id === invoiceAppointment.caregiverId)}
          settings={settings}
          onClose={() => setInvoiceAppointment(null)}
        />
      )}

      {/* Create Appointment Modal */}
      {isCreateAppointmentOpen && (
        <CreateAppointmentModal
          appointments={appointments}
          patients={patients}
          staffList={staff}
          services={services}
          preselectedDate={preselectedDate}
          preselectedPatientId={preselectedPatientId}
          onClose={() => {
            setIsCreateAppointmentOpen(false);
            setPreselectedPatientId(undefined);
            setPreselectedDate(undefined);
          }}
          onCreateAppointment={handleCreateAppointment}
          onOpenAddPatient={() => {
            setIsCreateAppointmentOpen(false);
            setIsAddPatientOpen(true);
          }}
        />
      )}

      {/* Quick Add Patient Modal */}
      {isAddPatientOpen && (
        <PatientFormModal
          services={services}
          onClose={() => setIsAddPatientOpen(false)}
          onSave={handleSavePatient}
        />
      )}

      {/* Quick Add Staff Modal */}
      {isAddStaffOpen && (
        <StaffModal
          onClose={() => setIsAddStaffOpen(false)}
          onSave={handleSaveStaff}
        />
      )}

      {/* Security & Operational Audit Ledger Modal */}
      {currentRole !== 'STAFF' && (
        <AuditLedgerModal
          isOpen={isAuditLedgerOpen}
          auditLogs={auditLogs}
          agencyId={activeMember.agencyId}
          agencyName={settings.agencyName || activeMember.agencyName}
          onClose={() => setIsAuditLedgerOpen(false)}
        />
      )}

      {/* Offline Connectivity Banner */}
      <OfflineIndicator />
    </div>
  );
}
