import React, { useState, useEffect, useCallback } from 'react';
import { 
  Appointment, 
  Patient, 
  StaffMember, 
  ServiceItem, 
  AgencySettings, 
  UserRole,
  UserSession,
  AppointmentStatus 
} from './types';
import { storageService, DATA_CHANGE_EVENT } from './services/storageService';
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
import { ReportsView } from './components/reports/ReportsView';
import { SettingsView } from './components/settings/SettingsView';
import { InvoiceModal } from './components/invoices/InvoiceModal';
import { AuthModal } from './components/auth/AuthModal';
import { AuditLedgerModal } from './components/audit/AuditLedgerModal';
import { Menu, AlertCircle, ShieldAlert } from 'lucide-react';

export default function App() {
  const [currentSession, setCurrentSession] = useState<UserSession | null>(() => {
    try {
      return storageService.getCurrentSession();
    } catch {
      return null;
    }
  });

  const [currentRole, setCurrentRole] = useState<UserRole>(() => currentSession?.role || 'OWNER');
  const [activeTab, setActiveTab] = useState<string>(() => (currentSession?.role === 'STAFF' ? 'caregiver-portal' : 'dashboard'));
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [permissionError, setPermissionError] = useState<string | null>(null);

  // App data state (Agency isolated & role filtered)
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [settings, setSettings] = useState<AgencySettings>(() => storageService.getSettings());
  const [currentStaffId, setCurrentStaffId] = useState<string>('stf-1');

  // Modals state
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [invoiceAppointment, setInvoiceAppointment] = useState<Appointment | null>(null);
  const [isCreateAppointmentOpen, setIsCreateAppointmentOpen] = useState<boolean>(false);
  const [preselectedDate, setPreselectedDate] = useState<string | undefined>(undefined);
  const [preselectedPatientId, setPreselectedPatientId] = useState<string | undefined>(undefined);
  const [isAddPatientOpen, setIsAddPatientOpen] = useState<boolean>(false);
  const [isAddStaffOpen, setIsAddStaffOpen] = useState<boolean>(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [isAuditLedgerOpen, setIsAuditLedgerOpen] = useState<boolean>(false);

  // Reload data from storage with tenant and role isolation
  const reloadData = useCallback(() => {
    try {
      const session = storageService.getCurrentSession();
      setCurrentSession(session);
      setCurrentRole(session.role);
      setCurrentStaffId(session.staffId || 'stf-1');

      setAppointments(storageService.getAppointments(session));
      setPatients(storageService.getPatients());
      setStaff(storageService.getStaff());
      setServices(storageService.getServices());
      setSettings(storageService.getSettings());

      // RBAC Route Guard: ensure current tab is permitted for active role
      if (session.role === 'STAFF' && activeTab !== 'caregiver-portal') {
        setActiveTab('caregiver-portal');
      } else if (session.role === 'ADMIN' && (activeTab === 'reports' || activeTab === 'settings')) {
        setActiveTab('dashboard');
      }
    } catch (err) {
      if ((err as Error).message === 'SESSION_EXPIRED') {
        setCurrentSession(null);
        setIsAuthModalOpen(true);
      }
    }
  }, [activeTab]);

  useEffect(() => {
    reloadData();

    const handleDataChange = () => {
      reloadData();
    };

    window.addEventListener(DATA_CHANGE_EVENT, handleDataChange);
    return () => {
      window.removeEventListener(DATA_CHANGE_EVENT, handleDataChange);
    };
  }, [reloadData]);

  // Handle Authentication Success
  const handleAuthSuccess = (session: UserSession) => {
    setCurrentSession(session);
    setCurrentRole(session.role);
    setCurrentStaffId(session.staffId || 'stf-1');
    setActiveTab(session.role === 'STAFF' ? 'caregiver-portal' : 'dashboard');
    setPermissionError(null);
    reloadData();
  };

  // Handle Logout
  const handleLogout = () => {
    storageService.logout();
    setCurrentSession(null);
    setIsAuthModalOpen(true);
  };

  // Safe navigation with permission checks
  const handleNavigate = (tab: string) => {
    setPermissionError(null);
    if (currentRole === 'STAFF' && tab !== 'caregiver-portal') {
      setPermissionError("Access Restricted: Field staff are permitted only to access 'My Visits'.");
      return;
    }
    if (currentRole === 'ADMIN' && (tab === 'reports' || tab === 'settings')) {
      setPermissionError("Access Restricted: Financial reports and agency legal settings are restricted to Agency Owner.");
      return;
    }
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  // Unassigned count for badges
  const unassignedCount = appointments.filter((a) => !a.caregiverId && a.status !== 'Cancelled').length;

  // Appointment Actions
  const handleCreateAppointment = (
    baseData: Omit<Appointment, 'id' | 'createdAt' | 'updatedAt' | 'endTime'> & { endTime?: string }
  ) => {
    try {
      storageService.createAppointment(baseData);
      setIsCreateAppointmentOpen(false);
    } catch (e) {
      setPermissionError((e as Error).message);
    }
  };

  const handleUpdateStatus = (
    id: string,
    status: AppointmentStatus,
    additional?: Partial<Appointment>
  ) => {
    try {
      storageService.updateAppointmentStatus(id, status, additional);
      if (selectedAppointment && selectedAppointment.id === id) {
        setSelectedAppointment({
          ...selectedAppointment,
          status,
          ...additional,
        });
      }
    } catch (e) {
      setPermissionError((e as Error).message);
    }
  };

  const handleAssignCaregiver = (appointmentId: string, caregiver: StaffMember | null) => {
    try {
      storageService.assignCaregiver(appointmentId, caregiver);
      if (selectedAppointment && selectedAppointment.id === appointmentId) {
        setSelectedAppointment({
          ...selectedAppointment,
          caregiverId: caregiver ? caregiver.id : undefined,
          caregiverName: caregiver ? caregiver.name : undefined,
          caregiverPhone: caregiver ? caregiver.phone : undefined,
          status: caregiver && selectedAppointment.status === 'Scheduled' ? 'Confirmed' : selectedAppointment.status,
        });
      }
    } catch (e) {
      setPermissionError((e as Error).message);
    }
  };

  // Patient Actions
  const handleSavePatient = (
    patientData: Omit<Patient, 'id' | 'registeredDate'> & { id?: string }
  ) => {
    try {
      if (patientData.id) {
        const existing = patients.find((p) => p.id === patientData.id);
        if (existing) {
          storageService.updatePatient({ ...existing, ...patientData } as Patient);
        }
      } else {
        storageService.createPatient(patientData);
      }
      setIsAddPatientOpen(false);
    } catch (e) {
      setPermissionError((e as Error).message);
    }
  };

  // Staff Actions
  const handleSaveStaff = (
    staffData: Omit<StaffMember, 'id' | 'joinedDate' | 'assignedAppointmentsCount' | 'leaveDates'> & { id?: string }
  ) => {
    try {
      if (staffData.id) {
        const existing = staff.find((s) => s.id === staffData.id);
        if (existing) {
          storageService.updateStaff({ ...existing, ...staffData } as StaffMember);
        }
      } else {
        storageService.createStaff(staffData);
      }
      setIsAddStaffOpen(false);
    } catch (e) {
      setPermissionError((e as Error).message);
    }
  };

  const handleToggleStaffLeave = (staffId: string, date: string) => {
    try {
      storageService.toggleStaffLeave(staffId, date);
    } catch (e) {
      setPermissionError((e as Error).message);
    }
  };

  // Service Actions
  const handleSaveService = (serviceData: Omit<ServiceItem, 'id'> & { id?: string }) => {
    try {
      if (serviceData.id) {
        const existing = services.find((s) => s.id === serviceData.id);
        if (existing) {
          storageService.updateService({ ...existing, ...serviceData } as ServiceItem);
        }
      } else {
        storageService.createService(serviceData);
      }
    } catch (e) {
      setPermissionError((e as Error).message);
    }
  };

  // Settings Actions
  const handleSaveSettings = (newSettings: AgencySettings) => {
    try {
      storageService.saveSettings(newSettings);
    } catch (e) {
      setPermissionError((e as Error).message);
    }
  };

  const handleResetData = () => {
    try {
      storageService.resetToDefault();
    } catch (e) {
      setPermissionError((e as Error).message);
    }
  };

  const handleOpenScheduleForPatient = (patientId: string) => {
    setPreselectedPatientId(patientId);
    setPreselectedDate('2026-11-11');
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
        onOpenAuthModal={() => setIsAuthModalOpen(true)}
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
            currentRole={currentRole}
            agencySettings={settings}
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
                currentRole={currentRole}
                agencySettings={settings}
              />
            </div>
            <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
          </div>
        )}

        {/* Main Content Viewport */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 max-w-7xl mx-auto w-full">
          {/* Permission Warning Banner if unauthorized action was attempted */}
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
            <span className="text-xs font-mono text-neutral-500 tabular-nums">Nov 11, 2026</span>
          </div>

          {/* VIEW SWITCHER ROUTING WITH RBAC GUARDS */}
          {activeTab === 'dashboard' && currentRole !== 'STAFF' && (
            <DashboardView
              appointments={appointments}
              patients={patients}
              staff={staff}
              services={services}
              onOpenCreateAppointment={() => {
                setPreselectedPatientId(undefined);
                setPreselectedDate('2026-11-11');
                setIsCreateAppointmentOpen(true);
              }}
              onOpenAddPatient={() => setIsAddPatientOpen(true)}
              onOpenAddStaff={() => setIsAddStaffOpen(true)}
              onSelectAppointment={(apt) => setSelectedAppointment(apt)}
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
                setPreselectedDate('2026-11-11');
                setIsCreateAppointmentOpen(true);
              }}
              onSelectAppointment={(apt) => setSelectedAppointment(apt)}
              onQuickAssignCaregiver={(aptId, stf) => handleAssignCaregiver(aptId, stf)}
              onOpenInvoice={(apt) => setInvoiceAppointment(apt)}
            />
          )}

          {activeTab === 'patients' && currentRole !== 'STAFF' && (
            <PatientsView
              patients={patients}
              appointments={appointments}
              services={services}
              onSavePatient={handleSavePatient}
              onScheduleAppointment={handleOpenScheduleForPatient}
              onSelectAppointment={(apt) => setSelectedAppointment(apt)}
              onOpenInvoice={(apt) => setInvoiceAppointment(apt)}
            />
          )}

          {activeTab === 'staff' && currentRole !== 'STAFF' && (
            <StaffView
              staffList={staff}
              appointments={appointments}
              onSaveStaff={handleSaveStaff}
              onToggleLeave={handleToggleStaffLeave}
              onSelectAppointment={(apt) => setSelectedAppointment(apt)}
            />
          )}

          {activeTab === 'services' && currentRole !== 'STAFF' && (
            <ServicesView
              services={services}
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
            <SettingsView
              settings={settings}
              onSaveSettings={handleSaveSettings}
              onResetData={handleResetData}
            />
          )}
        </main>
      </div>

      {/* Appointment Detail Modal */}
      {selectedAppointment && (
        <AppointmentDetailModal
          appointment={selectedAppointment}
          staffList={staff}
          onClose={() => setSelectedAppointment(null)}
          onUpdateStatus={handleUpdateStatus}
          onAssignCaregiver={handleAssignCaregiver}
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

      {/* Security & Authentication Modal */}
      <AuthModal
        currentSession={currentSession}
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onSuccess={handleAuthSuccess}
      />

      {/* Security & Operational Audit Ledger Modal */}
      <AuditLedgerModal
        isOpen={isAuditLedgerOpen}
        onClose={() => setIsAuditLedgerOpen(false)}
      />
    </div>
  );
}
