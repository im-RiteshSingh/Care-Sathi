import { 
  Appointment, 
  Patient, 
  StaffMember, 
  ServiceItem, 
  AgencySettings, 
  RecurrenceConfig, 
  UserRole, 
  AppointmentStatus, 
  ActivityLogEntry,
  UserSession 
} from '../types';
import { 
  INITIAL_APPOINTMENTS, 
  INITIAL_PATIENTS, 
  INITIAL_STAFF, 
  INITIAL_SERVICES, 
  INITIAL_SETTINGS 
} from '../data/initialData';

// Storage keys
const STORAGE_KEYS = {
  APPOINTMENTS: 'caresaathi_appointments_v2',
  PATIENTS: 'caresaathi_patients_v2',
  STAFF: 'caresaathi_staff_v2',
  SERVICES: 'caresaathi_services_v2',
  SETTINGS: 'caresaathi_settings_v2',
  AUTH_SESSION: 'caresaathi_session_v2',
  AUDIT_LOGS: 'caresaathi_agency_audit_logs_v2',
};

// Known Agencies
export const AGENCIES = {
  PRIMARY: {
    id: 'agency-aarogya-blr',
    name: 'Aarogya HomeCare Solutions',
    city: 'Bengaluru Central',
  },
  SECONDARY: {
    id: 'agency-seva-blr',
    name: 'Seva HomeCare Services',
    city: 'Bengaluru South',
  },
};

export const DEFAULT_AGENCY_ID = AGENCIES.PRIMARY.id;

// Known Authentication Accounts (for production testing and verification)
export const AUTH_ACCOUNTS = [
  {
    email: 'owner@aarogya.in',
    password: 'Owner@123',
    role: 'OWNER' as UserRole,
    name: 'Dr. Arvind Swaminathan',
    agencyId: AGENCIES.PRIMARY.id,
    agencyName: AGENCIES.PRIMARY.name,
    designation: 'Agency Owner / Managing Director',
  },
  {
    email: 'admin@aarogya.in',
    password: 'Admin@123',
    role: 'ADMIN' as UserRole,
    name: 'Pooja Kulkarni',
    agencyId: AGENCIES.PRIMARY.id,
    agencyName: AGENCIES.PRIMARY.name,
    designation: 'Operations & Dispatch Manager',
  },
  {
    email: 'mary.kurian@aarogya.in',
    password: 'Staff@123',
    role: 'STAFF' as UserRole,
    staffId: 'stf-1',
    name: 'Sister Mary Kurian',
    agencyId: AGENCIES.PRIMARY.id,
    agencyName: AGENCIES.PRIMARY.name,
    designation: 'Lead Registered Field Nurse',
  },
  {
    email: 'owner@sevahomecare.in',
    password: 'Seva@123',
    role: 'OWNER' as UserRole,
    name: 'Dr. Rameshwar Joshi',
    agencyId: AGENCIES.SECONDARY.id,
    agencyName: AGENCIES.SECONDARY.name,
    designation: 'Director, Seva HomeCare South',
  },
  {
    email: 'staff@sevahomecare.in',
    password: 'Staff@123',
    role: 'STAFF' as UserRole,
    staffId: 'stf-seva-1',
    name: 'Nurse Rekha Gowda',
    agencyId: AGENCIES.SECONDARY.id,
    agencyName: AGENCIES.SECONDARY.name,
    designation: 'Staff Nurse (Jayanagar Cluster)',
  },
];

export const DEFAULT_SETTINGS_BY_AGENCY: Record<string, AgencySettings> = {
  [AGENCIES.PRIMARY.id]: {
    ...INITIAL_SETTINGS,
    agencyId: AGENCIES.PRIMARY.id,
  },
  [AGENCIES.SECONDARY.id]: {
    agencyName: 'Seva HomeCare Services',
    tagline: 'Compassionate, reliable healthcare at home.',
    registrationNumber: 'KA-BLR-HC-2024-91022',
    gstin: '29SEVAA8899K1Z4',
    contactEmail: 'desk@sevahomecare.in',
    contactPhone: '+91 80 2664 1100',
    emergencyHotline: '+91 99000 88200',
    headquarters: '#45, 9th Main Road, 4th Block, Jayanagar',
    city: 'Bengaluru South, Karnataka',
    currency: 'INR (₹)',
    autoConfirmOnline: false,
    smsNotifications: true,
    whatsappAlerts: true,
    agencyId: AGENCIES.SECONDARY.id,
  },
};

export const SEVA_STAFF_SEED: StaffMember[] = [
  {
    id: 'stf-seva-1',
    agencyId: AGENCIES.SECONDARY.id,
    name: 'Nurse Rekha Gowda',
    email: 'rekha.gowda@sevahomecare.in',
    phone: '+91 98450 55678',
    type: 'Nurse',
    skills: ['Wound Care', 'IV Cannulation', 'Elderly Post-Op Care', 'Vitals Triage'],
    status: 'Active',
    experienceYears: 5,
    rating: 4.88,
    shift: 'Morning (08:00 - 15:00)',
    joinedDate: '2024-03-01',
    leaveDates: [],
    assignedAppointmentsCount: 1,
    city: 'Bengaluru South',
  },
  {
    id: 'stf-seva-2',
    agencyId: AGENCIES.SECONDARY.id,
    name: 'Dr. Manoj Joshi (PT)',
    email: 'manoj.joshi@sevahomecare.in',
    phone: '+91 98860 11223',
    type: 'Physiotherapist',
    skills: ['Stroke Rehab', 'Gait Training', 'Neurological Exercises'],
    status: 'Active',
    experienceYears: 7,
    rating: 4.92,
    shift: 'Flexible (09:00 - 18:00)',
    joinedDate: '2024-01-15',
    leaveDates: [],
    assignedAppointmentsCount: 1,
    city: 'Bengaluru South',
  },
];

export const SEVA_PATIENTS_SEED: Patient[] = [
  {
    id: 'pat-seva-1',
    agencyId: AGENCIES.SECONDARY.id,
    name: 'Mrs. Shanthamma Hegde',
    age: 78,
    gender: 'Female',
    phone: '+91 98440 22119',
    contactPerson: 'Kishore Hegde',
    contactPersonRelation: 'Son',
    contactPersonPhone: '+91 98440 22118',
    address: '#56, 4th T Block, 14th Main, Jayanagar',
    locality: 'Jayanagar 4th T Block',
    city: 'Bengaluru',
    pincode: '560041',
    landmark: 'Near Cool Joint',
    medicalConditions: ['Post-Hip Arthroplasty', 'Osteoporosis', 'Hypertension'],
    allergies: 'Aspirin',
    servicesRequested: ['Home Nursing & Wound Care'],
    status: 'Active',
    registeredDate: '2026-10-01',
    notes: 'Requires assistance with walker during morning mobility. Strict dressing hygiene.',
    emergencyContact: {
      name: 'Kishore Hegde',
      relation: 'Son',
      phone: '+91 98440 22118',
    },
  },
  {
    id: 'pat-seva-2',
    agencyId: AGENCIES.SECONDARY.id,
    name: 'Siddharth Shenoy',
    age: 65,
    gender: 'Male',
    phone: '+91 99000 33441',
    contactPerson: 'Radha Shenoy',
    contactPersonRelation: 'Wife',
    contactPersonPhone: '+91 99000 33440',
    address: '#102, 2nd Phase, 15th Cross, JP Nagar',
    locality: 'JP Nagar 2nd Phase',
    city: 'Bengaluru',
    pincode: '560078',
    landmark: 'Behind Nandini Hotel',
    medicalConditions: ['Post-Stroke Left Hemiparesis', 'Type 2 Diabetes'],
    allergies: 'None',
    servicesRequested: ['Neuro & Ortho Physiotherapy'],
    status: 'Active',
    registeredDate: '2026-10-15',
    notes: 'Focus on gait re-education and left upper limb motor control.',
    emergencyContact: {
      name: 'Radha Shenoy',
      relation: 'Wife',
      phone: '+91 99000 33440',
    },
  },
];

export const SEVA_APPOINTMENTS_SEED: Appointment[] = [
  {
    id: 'apt-seva-101',
    agencyId: AGENCIES.SECONDARY.id,
    patientId: 'pat-seva-1',
    patientName: 'Mrs. Shanthamma Hegde',
    patientPhone: '+91 98440 22119',
    patientAddress: '#56, 4th T Block, 14th Main, Jayanagar',
    serviceId: 'srv-1',
    serviceName: 'Home Nursing & Wound Care',
    caregiverId: 'stf-seva-1',
    caregiverName: 'Nurse Rekha Gowda',
    caregiverPhone: '+91 98450 55678',
    date: '2026-11-11',
    startTime: '09:30',
    durationMinutes: 60,
    endTime: '10:30',
    status: 'Confirmed',
    isRecurring: false,
    notes: 'Post-hip replacement wound dressing inspection and suture care.',
    createdAt: '2026-11-10T10:00:00Z',
    updatedAt: '2026-11-10T10:00:00Z',
  },
  {
    id: 'apt-seva-102',
    agencyId: AGENCIES.SECONDARY.id,
    patientId: 'pat-seva-2',
    patientName: 'Siddharth Shenoy',
    patientPhone: '+91 99000 33441',
    patientAddress: '#102, 2nd Phase, 15th Cross, JP Nagar',
    serviceId: 'srv-3',
    serviceName: 'Neuro & Ortho Physiotherapy',
    caregiverId: 'stf-seva-2',
    caregiverName: 'Dr. Manoj Joshi (PT)',
    caregiverPhone: '+91 98860 11223',
    date: '2026-11-11',
    startTime: '11:00',
    durationMinutes: 60,
    endTime: '12:00',
    status: 'Scheduled',
    isRecurring: false,
    notes: 'Hemiparesis gait training and upper limb functional range-of-motion.',
    createdAt: '2026-11-10T11:00:00Z',
    updatedAt: '2026-11-10T11:00:00Z',
  },
];


// Reactive event
export const DATA_CHANGE_EVENT = 'caresaathi_data_updated';

export function emitDataChange() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(DATA_CHANGE_EVENT));
  }
}

// Validation helpers
export function validateIndianPhone(phone: string): { valid: boolean; formatted: string; error?: string } {
  if (!phone) return { valid: false, formatted: '', error: 'Phone number is required' };
  const cleaned = phone.replace(/\D/g, '');
  // Cleaned must end with 10 digits starting with 6, 7, 8, or 9
  const match = cleaned.match(/(?:91)?([6-9]\d{9})$/);
  if (!match) {
    return {
      valid: false,
      formatted: phone,
      error: 'Enter a valid 10-digit Indian mobile number (e.g. +91 98450 12345 or 9845012345)',
    };
  }
  return {
    valid: true,
    formatted: `+91 ${match[1].slice(0, 5)} ${match[1].slice(5)}`,
  };
}

export function validateIndianPincode(pincode: string): { valid: boolean; error?: string } {
  const cleaned = pincode.trim();
  const isValid = /^[1-9][0-9]{5}$/.test(cleaned);
  return {
    valid: isValid,
    error: isValid ? undefined : 'Enter a valid 6-digit Indian PIN code (e.g. 560034)',
  };
}

export function validateEmail(email: string): { valid: boolean; error?: string } {
  const isValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  return {
    valid: isValid,
    error: isValid ? undefined : 'Enter a valid email address (e.g. name@domain.com)',
  };
}

export function validateGSTIN(gstin: string): { valid: boolean; error?: string } {
  const cleaned = gstin.trim().toUpperCase();
  const isValid = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(cleaned);
  return {
    valid: isValid,
    error: isValid ? undefined : 'Enter a valid 15-character GSTIN (e.g. 29ABCDE1234F1Z5)',
  };
}

// Time calculation helpers
export function timeToMinutes(timeStr: string): number {
  if (!timeStr) return 0;
  const [h, m] = timeStr.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function minutesToTime(mins: number): string {
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
}

export function calculateEndTime(startTime: string, durationMinutes: number): string {
  const start = timeToMinutes(startTime);
  return minutesToTime(start + durationMinutes);
}

// Parse shift string to minute window
export function parseShiftHours(shiftStr: string): { startMinutes: number; endMinutes: number } | null {
  if (!shiftStr) return null;
  const match = shiftStr.match(/(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/);
  if (!match) return null;
  return {
    startMinutes: timeToMinutes(match[1]),
    endMinutes: timeToMinutes(match[2]),
  };
}

export function ensureActivityLog(apt: Appointment): ActivityLogEntry[] {
  if (apt.activityLog && apt.activityLog.length > 0) return apt.activityLog;

  const logs: ActivityLogEntry[] = [
    {
      id: `act-${apt.id}-create`,
      agencyId: apt.agencyId || DEFAULT_AGENCY_ID,
      timestamp: apt.createdAt || `${apt.date}T08:00:00Z`,
      type: 'CREATED',
      action: 'Appointment created & registered',
      actor: 'Pooja Kulkarni (Operations Admin)',
      actorRole: 'ADMIN',
      details: `Service: ${apt.serviceName} (${apt.durationMinutes} mins) for ${apt.patientName}`,
    },
  ];

  if (apt.caregiverName) {
    logs.push({
      id: `act-${apt.id}-assign`,
      agencyId: apt.agencyId || DEFAULT_AGENCY_ID,
      timestamp: `${apt.date}T08:15:00Z`,
      type: 'ASSIGNMENT',
      action: `Assigned caregiver: ${apt.caregiverName}`,
      actor: 'Dr. Arvind Swaminathan (Agency Owner)',
      actorRole: 'OWNER',
      previousValue: 'Unassigned',
      newValue: apt.caregiverName,
      details: 'Assigned based on clinical specialty and route proximity',
    });
  }

  if (apt.status === 'Confirmed') {
    logs.push({
      id: `act-${apt.id}-confirmed`,
      agencyId: apt.agencyId || DEFAULT_AGENCY_ID,
      timestamp: `${apt.date}T08:30:00Z`,
      type: 'STATUS_CHANGE',
      action: 'Status changed from Scheduled to Confirmed',
      actor: 'System Auto-Dispatch',
      actorRole: 'ADMIN',
      previousValue: 'Scheduled',
      newValue: 'Confirmed',
      details: 'Patient family confirmed arrival slot',
    });
  } else if (apt.status === 'In Progress') {
    logs.push({
      id: `act-${apt.id}-progress`,
      agencyId: apt.agencyId || DEFAULT_AGENCY_ID,
      timestamp: apt.startedAt || `${apt.date}T${apt.startTime}:00Z`,
      type: 'STATUS_CHANGE',
      action: 'Visit started by caregiver',
      actor: apt.caregiverName ? `${apt.caregiverName} (Field Staff)` : 'Field Staff',
      actorRole: 'STAFF',
      previousValue: 'Confirmed',
      newValue: 'In Progress',
    });
  } else if (apt.status === 'Completed') {
    logs.push({
      id: `act-${apt.id}-completed`,
      agencyId: apt.agencyId || DEFAULT_AGENCY_ID,
      timestamp: apt.completedAt || `${apt.date}T${apt.endTime}:05Z`,
      type: 'STATUS_CHANGE',
      action: 'Visit completed and signed off',
      actor: apt.caregiverName ? `${apt.caregiverName} (Field Staff)` : 'Field Staff',
      actorRole: 'STAFF',
      previousValue: 'In Progress',
      newValue: 'Completed',
      details: apt.visitNotes || 'Care directives fulfilled.',
    });
  }

  return logs;
}

// -------------------------------------------------------------
// CORE SERVICE LAYER (AGENCY ISOLATED & PERMISSIONS ENFORCED)
// -------------------------------------------------------------
export const storageService = {
  // --- AUTHENTICATION & SESSION MANAGEMENT ---
  getCurrentSession(): UserSession {
    if (typeof window === 'undefined') {
      return {
        token: 'default-owner-tok',
        userId: 'usr-owner-1',
        agencyId: AGENCIES.PRIMARY.id,
        agencyName: AGENCIES.PRIMARY.name,
        email: 'owner@aarogya.in',
        name: 'Dr. Arvind Swaminathan',
        role: 'OWNER',
        expiresAt: Date.now() + 8 * 60 * 60 * 1000,
        createdAt: Date.now(),
      };
    }

    const data = localStorage.getItem(STORAGE_KEYS.AUTH_SESSION);
    if (!data) {
      // Default initial session for seamless onboarding
      const defaultSession: UserSession = {
        token: `tok-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        userId: 'usr-owner-1',
        agencyId: AGENCIES.PRIMARY.id,
        agencyName: AGENCIES.PRIMARY.name,
        email: 'owner@aarogya.in',
        name: 'Dr. Arvind Swaminathan',
        role: 'OWNER',
        expiresAt: Date.now() + 8 * 60 * 60 * 1000,
        createdAt: Date.now(),
      };
      localStorage.setItem(STORAGE_KEYS.AUTH_SESSION, JSON.stringify(defaultSession));
      return defaultSession;
    }

    try {
      const session: UserSession = JSON.parse(data);
      // Check session expiry (8 hours duration)
      if (session.expiresAt && Date.now() > session.expiresAt) {
        // Session expired: invalidate token
        localStorage.removeItem(STORAGE_KEYS.AUTH_SESSION);
        throw new Error('SESSION_EXPIRED');
      }
      return session;
    } catch (e) {
      if ((e as Error).message === 'SESSION_EXPIRED') {
        throw e;
      }
      const fallback: UserSession = {
        token: 'tok-fallback',
        userId: 'usr-owner-1',
        agencyId: AGENCIES.PRIMARY.id,
        agencyName: AGENCIES.PRIMARY.name,
        email: 'owner@aarogya.in',
        name: 'Dr. Arvind Swaminathan',
        role: 'OWNER',
        expiresAt: Date.now() + 8 * 60 * 60 * 1000,
        createdAt: Date.now(),
      };
      localStorage.setItem(STORAGE_KEYS.AUTH_SESSION, JSON.stringify(fallback));
      return fallback;
    }
  },

  login(email: string, password: string): { success: boolean; session?: UserSession; error?: string } {
    const account = AUTH_ACCOUNTS.find(
      (a) => a.email.toLowerCase() === email.trim().toLowerCase() && a.password === password
    );

    if (!account) {
      return {
        success: false,
        error: 'Invalid email address or password. Please check your credentials.',
      };
    }

    const session: UserSession = {
      token: `tok-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
      userId: `usr-${account.role.toLowerCase()}-${Date.now()}`,
      agencyId: account.agencyId,
      agencyName: account.agencyName,
      email: account.email,
      name: account.name,
      role: account.role,
      staffId: account.staffId,
      expiresAt: Date.now() + 8 * 60 * 60 * 1000, // 8 hours validity
      createdAt: Date.now(),
    };

    localStorage.setItem(STORAGE_KEYS.AUTH_SESSION, JSON.stringify(session));
    this.appendAgencyAuditLog({
      action: `User signed in: ${account.name} (${account.role})`,
      type: 'STATUS_CHANGE',
      details: `Successful authenticated session started for ${account.agencyName}. Token issued with 8h expiry.`,
    }, session);

    emitDataChange();
    return { success: true, session };
  },

  logout(): void {
    const current = this.getCurrentSession();
    if (current) {
      this.appendAgencyAuditLog({
        action: `User signed out: ${current.name} (${current.role})`,
        type: 'STATUS_CHANGE',
        details: 'Active session terminated and security tokens revoked.',
      }, current);
    }
    localStorage.removeItem(STORAGE_KEYS.AUTH_SESSION);
    emitDataChange();
  },

  getCurrentRole(): UserRole {
    try {
      const session = this.getCurrentSession();
      return session.role;
    } catch {
      return 'OWNER';
    }
  },

  setCurrentRole(role: UserRole) {
    const session = this.getCurrentSession();
    const updated: UserSession = {
      ...session,
      role,
      staffId: role === 'STAFF' ? 'stf-1' : undefined,
    };
    localStorage.setItem(STORAGE_KEYS.AUTH_SESSION, JSON.stringify(updated));
    emitDataChange();
  },

  getCurrentStaffId(): string {
    const session = this.getCurrentSession();
    return session.staffId || 'stf-1';
  },

  setCurrentStaffId(id: string) {
    const session = this.getCurrentSession();
    const updated: UserSession = {
      ...session,
      staffId: id,
    };
    localStorage.setItem(STORAGE_KEYS.AUTH_SESSION, JSON.stringify(updated));
    emitDataChange();
  },

  // Current actor helper for activity logs
  getCurrentActorDescription(): string {
    try {
      const session = this.getCurrentSession();
      return `${session.name} (${session.role})`;
    } catch {
      return 'Operations Dispatch';
    }
  },

  // Check RBAC permission
  assertPermission(action: string, allowedRoles: UserRole[], session?: UserSession): UserSession {
    const active = session || this.getCurrentSession();
    if (!allowedRoles.includes(active.role)) {
      throw new Error(`Permission Denied: Action '${action}' requires one of [${allowedRoles.join(', ')}], but current role is '${active.role}'.`);
    }
    return active;
  },

  // --- RAW DATA STORAGE (INTERNAL ACCESS) ---
  getAllAppointmentsRaw(): Appointment[] {
    const defaultInitial = [
      ...INITIAL_APPOINTMENTS.map((a) => ({
        ...a,
        agencyId: a.agencyId || DEFAULT_AGENCY_ID,
        activityLog: ensureActivityLog(a),
      })),
      ...SEVA_APPOINTMENTS_SEED.map((a) => ({
        ...a,
        activityLog: ensureActivityLog(a),
      })),
    ];

    if (typeof window === 'undefined') {
      return defaultInitial;
    }
    const data = localStorage.getItem(STORAGE_KEYS.APPOINTMENTS);
    let list: Appointment[] = defaultInitial;
    if (!data) {
      localStorage.setItem(STORAGE_KEYS.APPOINTMENTS, JSON.stringify(defaultInitial));
    } else {
      try {
        list = JSON.parse(data);
        if (!list.some((a) => a.agencyId === AGENCIES.SECONDARY.id)) {
          list = [...list, ...SEVA_APPOINTMENTS_SEED];
          localStorage.setItem(STORAGE_KEYS.APPOINTMENTS, JSON.stringify(list));
        }
      } catch {
        list = defaultInitial;
      }
    }
    return list.map((a) => ({
      ...a,
      agencyId: a.agencyId || DEFAULT_AGENCY_ID,
      activityLog: ensureActivityLog(a),
    }));
  },

  saveAppointmentsRaw(list: Appointment[]) {
    localStorage.setItem(STORAGE_KEYS.APPOINTMENTS, JSON.stringify(list));
    emitDataChange();
  },

  // --- 1. APPOINTMENTS (AGENCY-ISOLATED & ROLE-FILTERED) ---
  getAppointments(sessionParam?: UserSession): Appointment[] {
    const session = sessionParam || this.getCurrentSession();
    const all = this.getAllAppointmentsRaw();

    // STRICT AGENCY DATA ISOLATION
    const agencyList = all.filter((a) => (a.agencyId || DEFAULT_AGENCY_ID) === session.agencyId);

    // STAFF ROLE PERMISSION: Staff see ONLY appointments assigned to their account
    if (session.role === 'STAFF') {
      const staffId = session.staffId || 'stf-1';
      return agencyList.filter((a) => a.caregiverId === staffId);
    }

    return agencyList;
  },

  createAppointment(
    baseData: Omit<Appointment, 'id' | 'createdAt' | 'updatedAt' | 'endTime'> & { endTime?: string }
  ): Appointment[] {
    const session = this.assertPermission('create_appointment', ['OWNER', 'ADMIN']);
    const all = this.getAllAppointmentsRaw();
    const now = new Date().toISOString();
    const endTime = baseData.endTime || calculateEndTime(baseData.startTime, baseData.durationMinutes);
    const actor = `${session.name} (${session.role})`;

    const buildLogs = (aptId: string): ActivityLogEntry[] => {
      const logs: ActivityLogEntry[] = [
        {
          id: `act-${Date.now()}-1`,
          agencyId: session.agencyId,
          actorId: session.userId,
          actorRole: session.role,
          timestamp: now,
          type: 'CREATED',
          action: 'Appointment created & dispatched',
          actor,
          details: `Service: ${baseData.serviceName} (${baseData.durationMinutes}m) for ${baseData.patientName}`,
        },
      ];
      if (baseData.caregiverName) {
        logs.push({
          id: `act-${Date.now()}-2`,
          agencyId: session.agencyId,
          actorId: session.userId,
          actorRole: session.role,
          timestamp: now,
          type: 'ASSIGNMENT',
          action: `Assigned caregiver: ${baseData.caregiverName}`,
          actor,
          previousValue: 'Unassigned',
          newValue: baseData.caregiverName,
        });
      }
      return logs;
    };

    // If recurring
    if (baseData.isRecurring && baseData.recurrenceConfig) {
      const parentId = `rec-${Date.now()}`;
      const recurringList: Appointment[] = [];
      const config = baseData.recurrenceConfig;
      const startDate = new Date(config.startDate);
      const endDate = new Date(config.endDate);
      const currentDate = new Date(startDate);
      let count = 0;

      while (currentDate <= endDate && count < 60) {
        const dayOfWeek = currentDate.getDay();
        const dateStr = currentDate.toISOString().split('T')[0];

        let shouldSchedule = false;
        if (config.frequency === 'daily') shouldSchedule = true;
        else if (config.daysOfWeek && config.daysOfWeek.includes(dayOfWeek)) shouldSchedule = true;

        if (shouldSchedule) {
          const aptId = `apt-${Date.now()}-${count}`;
          const apt: Appointment = {
            ...baseData,
            id: aptId,
            agencyId: session.agencyId,
            date: dateStr,
            endTime,
            parentRecurringId: parentId,
            createdAt: now,
            updatedAt: now,
            activityLog: buildLogs(aptId),
          };
          recurringList.push(apt);
        }
        currentDate.setDate(currentDate.getDate() + 1);
        count++;
      }

      if (recurringList.length > 0) {
        const updated = [...recurringList, ...all];
        this.saveAppointmentsRaw(updated);
        this.syncStaffCounts(updated);
        this.appendAgencyAuditLog({
          action: `Recurring visit protocol generated (${recurringList.length} visits)`,
          type: 'CREATED',
          details: `Patient: ${baseData.patientName} · Service: ${baseData.serviceName}`,
        }, session);
        return recurringList;
      }
    }

    // Single appointment
    const aptId = `apt-${Date.now()}`;
    const newApt: Appointment = {
      ...baseData,
      id: aptId,
      agencyId: session.agencyId,
      endTime,
      createdAt: now,
      updatedAt: now,
      activityLog: buildLogs(aptId),
    };

    const updated = [newApt, ...all];
    this.saveAppointmentsRaw(updated);
    this.syncStaffCounts(updated);

    this.appendAgencyAuditLog({
      action: `New visit registered for ${baseData.patientName}`,
      type: 'CREATED',
      details: `Date: ${baseData.date} (${baseData.startTime}) · Staff: ${baseData.caregiverName || 'Unassigned'}`,
    }, session);

    return [newApt];
  },

  updateAppointmentStatus(id: string, status: AppointmentStatus, additionalUpdates?: Partial<Appointment>) {
    const session = this.getCurrentSession();
    const all = this.getAllAppointmentsRaw();
    const index = all.findIndex((a) => a.id === id);

    if (index === -1) throw new Error('Appointment not found');
    const current = all[index];

    // Verify agency tenancy
    if ((current.agencyId || DEFAULT_AGENCY_ID) !== session.agencyId) {
      throw new Error('Forbidden: Cannot update appointment belonging to another agency.');
    }

    // STAFF role verification: staff can only update their own assigned appointment
    if (session.role === 'STAFF' && current.caregiverId !== session.staffId) {
      throw new Error('Forbidden: Caregivers can only update visits assigned to their account.');
    }

    const currentLogs = current.activityLog || ensureActivityLog(current);
    const newLogs = [...currentLogs];
    const actor = `${session.name} (${session.role})`;
    const nowIso = new Date().toISOString();

    if (status !== current.status) {
      newLogs.push({
        id: `act-${Date.now()}-st`,
        agencyId: session.agencyId,
        actorId: session.userId,
        actorRole: session.role,
        timestamp: nowIso,
        type: 'STATUS_CHANGE',
        action: `Status changed from ${current.status} to ${status}`,
        actor,
        previousValue: current.status,
        newValue: status,
      });
    }

    if (additionalUpdates?.reportedIssue) {
      newLogs.push({
        id: `act-${Date.now()}-iss`,
        agencyId: session.agencyId,
        actorId: session.userId,
        actorRole: session.role,
        timestamp: nowIso,
        type: 'ISSUE_REPORTED',
        action: `Field issue reported: ${additionalUpdates.reportedIssue}`,
        actor,
      });
    }

    if (additionalUpdates?.visitNotes && status === 'Completed') {
      newLogs.push({
        id: `act-${Date.now()}-opnote`,
        agencyId: session.agencyId,
        actorId: session.userId,
        actorRole: session.role,
        timestamp: nowIso,
        type: 'NOTE_ADDED',
        action: 'Operational completion summary recorded',
        actor,
        details: additionalUpdates.visitNotes,
      });
    }

    const startedAt = status === 'In Progress' ? (additionalUpdates?.startedAt || current.startedAt || nowIso) : current.startedAt;
    const completedAt = status === 'Completed' ? (additionalUpdates?.completedAt || current.completedAt || nowIso) : current.completedAt;
    const noShowAt = status === 'No-show' ? (additionalUpdates?.noShowAt || current.noShowAt || nowIso) : current.noShowAt;
    const cancelledAt = status === 'Cancelled' ? (additionalUpdates?.cancelledAt || current.cancelledAt || nowIso) : current.cancelledAt;
    const reportedIssueAt = additionalUpdates?.reportedIssue ? (additionalUpdates?.reportedIssueAt || nowIso) : current.reportedIssueAt;

    all[index] = {
      ...current,
      status,
      ...additionalUpdates,
      startedAt,
      completedAt,
      noShowAt,
      cancelledAt,
      reportedIssueAt,
      updatedAt: nowIso,
      activityLog: newLogs,
    };

    this.saveAppointmentsRaw(all);
    this.syncStaffCounts(all);

    this.appendAgencyAuditLog({
      action: `Visit status updated: ${current.patientName} (${status})`,
      type: 'STATUS_CHANGE',
      details: `Updated by ${actor}. Previous: ${current.status}.`,
    }, session);
  },

  assignCaregiver(appointmentId: string, caregiver: StaffMember | null) {
    const session = this.assertPermission('assign_caregiver', ['OWNER', 'ADMIN']);
    const all = this.getAllAppointmentsRaw();
    const index = all.findIndex((a) => a.id === appointmentId);
    if (index === -1) return;

    const current = all[index];
    if ((current.agencyId || DEFAULT_AGENCY_ID) !== session.agencyId) {
      throw new Error('Forbidden: Cross-agency assignment blocked.');
    }

    const currentLogs = current.activityLog || ensureActivityLog(current);
    const newLogs = [...currentLogs];
    const prevCaregiver = current.caregiverName || 'Unassigned';
    const nextCaregiver = caregiver ? caregiver.name : 'Unassigned';

    newLogs.push({
      id: `act-${Date.now()}-asg`,
      agencyId: session.agencyId,
      actorId: session.userId,
      actorRole: session.role,
      timestamp: new Date().toISOString(),
      type: 'ASSIGNMENT',
      action: caregiver ? `Assigned caregiver: ${caregiver.name}` : 'Removed caregiver assignment',
      actor: `${session.name} (${session.role})`,
      previousValue: prevCaregiver,
      newValue: nextCaregiver,
    });

    all[index] = {
      ...current,
      caregiverId: caregiver ? caregiver.id : undefined,
      caregiverName: caregiver ? caregiver.name : undefined,
      caregiverPhone: caregiver ? caregiver.phone : undefined,
      status: caregiver && current.status === 'Scheduled' ? 'Confirmed' : current.status,
      updatedAt: new Date().toISOString(),
      activityLog: newLogs,
    };

    this.saveAppointmentsRaw(all);
    this.syncStaffCounts(all);
  },

  rescheduleAppointment(
    appointmentId: string,
    newDate: string,
    newStartTime: string,
    newDurationMinutes?: number,
    reason?: string
  ): { success: boolean; conflictReason?: string } {
    const session = this.assertPermission('reschedule_appointment', ['OWNER', 'ADMIN']);
    const all = this.getAllAppointmentsRaw();
    const index = all.findIndex((a) => a.id === appointmentId);
    if (index === -1) return { success: false, conflictReason: 'Appointment not found' };

    const current = all[index];
    const duration = newDurationMinutes || current.durationMinutes;
    const newEndTime = calculateEndTime(newStartTime, duration);

    // Conflict check
    if (current.caregiverId) {
      const conflict = this.checkCaregiverConflict(
        current.caregiverId,
        newDate,
        newStartTime,
        duration,
        current.id,
        current.patientId
      );
      if (conflict.hasConflict) {
        return { success: false, conflictReason: conflict.reason };
      }
    }

    const currentLogs = current.activityLog || ensureActivityLog(current);
    const entry: ActivityLogEntry = {
      id: `act-${Date.now()}-resched`,
      agencyId: session.agencyId,
      actorId: session.userId,
      actorRole: session.role,
      timestamp: new Date().toISOString(),
      type: 'STATUS_CHANGE',
      action: `Rescheduled from ${current.date} (${current.startTime}) to ${newDate} (${newStartTime})`,
      actor: `${session.name} (${session.role})`,
      previousValue: `${current.date} ${current.startTime}`,
      newValue: `${newDate} ${newStartTime}`,
      details: reason ? `Reason: ${reason}` : undefined,
    };

    all[index] = {
      ...current,
      date: newDate,
      startTime: newStartTime,
      durationMinutes: duration,
      endTime: newEndTime,
      status: current.status === 'Cancelled' ? 'Scheduled' : current.status,
      updatedAt: new Date().toISOString(),
      activityLog: [...currentLogs, entry],
    };

    this.saveAppointmentsRaw(all);
    return { success: true };
  },

  cancelAppointment(appointmentId: string, reason?: string) {
    this.updateAppointmentStatus(appointmentId, 'Cancelled', {
      notes: reason ? `[CANCELLED]: ${reason}` : undefined,
    });
  },

  deleteAppointment(id: string) {
    const session = this.assertPermission('delete_appointment', ['OWNER']);
    const all = this.getAllAppointmentsRaw();
    const filtered = all.filter((a) => {
      if (a.id === id) {
        if ((a.agencyId || DEFAULT_AGENCY_ID) !== session.agencyId) {
          throw new Error('Forbidden: Cannot delete appointment of another agency.');
        }
        return false;
      }
      return true;
    });
    this.saveAppointmentsRaw(filtered);
    this.syncStaffCounts(filtered);
  },

  addActivityNote(appointmentId: string, noteText: string) {
    const session = this.getCurrentSession();
    const all = this.getAllAppointmentsRaw();
    const index = all.findIndex((a) => a.id === appointmentId);
    if (index === -1) return;

    const current = all[index];
    const currentLogs = current.activityLog || ensureActivityLog(current);
    const entry: ActivityLogEntry = {
      id: `act-${Date.now()}-note`,
      agencyId: session.agencyId,
      actorId: session.userId,
      actorRole: session.role,
      timestamp: new Date().toISOString(),
      type: 'NOTE_ADDED',
      action: 'Operational dispatch note added',
      actor: `${session.name} (${session.role})`,
      details: noteText,
    };

    all[index] = {
      ...current,
      updatedAt: new Date().toISOString(),
      activityLog: [...currentLogs, entry],
    };
    this.saveAppointmentsRaw(all);
  },

  // --- 5. COMPREHENSIVE APPOINTMENT CONFLICT ENGINE ---
  checkCaregiverConflict(
    caregiverId: string,
    date: string,
    startTime: string,
    durationMinutes: number,
    excludeAppointmentId?: string,
    patientId?: string
  ): { hasConflict: boolean; conflictingAppointment?: Appointment; reason?: string } {
    if (!caregiverId) return { hasConflict: false };

    const session = this.getCurrentSession();
    const agencyStaff = this.getStaff();
    const staff = agencyStaff.find((s) => s.id === caregiverId);

    // 1. Staff on leave check
    if (staff && staff.leaveDates && staff.leaveDates.includes(date)) {
      return {
        hasConflict: true,
        reason: `${staff.name} is marked On Leave on ${date}.`,
      };
    }

    const proposedStart = timeToMinutes(startTime);
    const proposedEnd = proposedStart + durationMinutes;

    // 2. Staff Shift Working Hours Check
    if (staff && staff.shift) {
      const shiftWindow = parseShiftHours(staff.shift);
      if (shiftWindow) {
        // e.g. Morning 08:00 - 14:00 (480 - 840)
        if (proposedStart < shiftWindow.startMinutes || proposedEnd > shiftWindow.endMinutes) {
          const shiftStartStr = minutesToTime(shiftWindow.startMinutes);
          const shiftEndStr = minutesToTime(shiftWindow.endMinutes);
          return {
            hasConflict: true,
            reason: `Out of Shift: Requested visit (${startTime} - ${minutesToTime(proposedEnd)}) is outside ${staff.name}'s shift window (${shiftStartStr} - ${shiftEndStr}).`,
          };
        }
      }
    }

    // 3. Overlapping appointments on the same caregiver
    const appointments = this.getAppointments();
    const overlapConflict = appointments.find((apt) => {
      if (apt.id === excludeAppointmentId) return false;
      if (apt.caregiverId !== caregiverId) return false;
      if (apt.date !== date) return false;
      if (apt.status === 'Cancelled' || apt.status === 'No-show') return false;

      const aptStart = timeToMinutes(apt.startTime);
      const aptEnd = timeToMinutes(apt.endTime || calculateEndTime(apt.startTime, apt.durationMinutes));

      return Math.max(proposedStart, aptStart) < Math.min(proposedEnd, aptEnd);
    });

    if (overlapConflict) {
      return {
        hasConflict: true,
        conflictingAppointment: overlapConflict,
        reason: `${overlapConflict.caregiverName} already has an overlapping visit with ${overlapConflict.patientName} (${overlapConflict.startTime} - ${overlapConflict.endTime}) on this date.`,
      };
    }

    // 4. Patient double-booking check (Prevent two different caregivers scheduled for same patient at same time)
    if (patientId) {
      const patientOverlap = appointments.find((apt) => {
        if (apt.id === excludeAppointmentId) return false;
        if (apt.patientId !== patientId) return false;
        if (apt.date !== date) return false;
        if (apt.status === 'Cancelled' || apt.status === 'No-show') return false;

        const aptStart = timeToMinutes(apt.startTime);
        const aptEnd = timeToMinutes(apt.endTime || calculateEndTime(apt.startTime, apt.durationMinutes));

        return Math.max(proposedStart, aptStart) < Math.min(proposedEnd, aptEnd);
      });

      if (patientOverlap) {
        return {
          hasConflict: true,
          conflictingAppointment: patientOverlap,
          reason: `Patient Schedule Conflict: ${patientOverlap.patientName} is already scheduled for '${patientOverlap.serviceName}' (${patientOverlap.startTime} - ${patientOverlap.endTime}) on this date.`,
        };
      }
    }

    return { hasConflict: false };
  },

  // --- 4. PATIENTS (ACCESS RESTRICTIONS & TENANT ISOLATION) ---
  getAllPatientsRaw(): Patient[] {
    const defaultInitial = [
      ...INITIAL_PATIENTS.map((p) => ({ ...p, agencyId: p.agencyId || DEFAULT_AGENCY_ID })),
      ...SEVA_PATIENTS_SEED,
    ];

    if (typeof window === 'undefined') {
      return defaultInitial;
    }
    const data = localStorage.getItem(STORAGE_KEYS.PATIENTS);
    let list: Patient[] = defaultInitial;
    if (!data) {
      localStorage.setItem(STORAGE_KEYS.PATIENTS, JSON.stringify(defaultInitial));
    } else {
      try {
        list = JSON.parse(data);
        if (!list.some((p) => p.agencyId === AGENCIES.SECONDARY.id)) {
          list = [...list, ...SEVA_PATIENTS_SEED];
          localStorage.setItem(STORAGE_KEYS.PATIENTS, JSON.stringify(list));
        }
      } catch {
        list = defaultInitial;
      }
    }
    return list.map((p) => ({ ...p, agencyId: p.agencyId || DEFAULT_AGENCY_ID }));
  },

  savePatientsRaw(patients: Patient[]) {
    localStorage.setItem(STORAGE_KEYS.PATIENTS, JSON.stringify(patients));
    emitDataChange();
  },

  getPatients(): Patient[] {
    const session = this.getCurrentSession();
    const all = this.getAllPatientsRaw();

    // STRICT AGENCY DATA ISOLATION
    const agencyPatients = all.filter((p) => (p.agencyId || DEFAULT_AGENCY_ID) === session.agencyId);

    // REQUIREMENT 4: PATIENT DATA ACCESS RESTRICTIONS
    // Field staff can ONLY access patients who have active visits assigned to that staff member
    if (session.role === 'STAFF') {
      const staffId = session.staffId || 'stf-1';
      const myVisits = this.getAppointments(session);
      const assignedPatientIds = new Set(myVisits.map((v) => v.patientId));
      return agencyPatients.filter((p) => assignedPatientIds.has(p.id));
    }

    return agencyPatients;
  },

  createPatient(patientData: Omit<Patient, 'id' | 'registeredDate'>): Patient {
    const session = this.assertPermission('create_patient', ['OWNER', 'ADMIN']);
    const patients = this.getAllPatientsRaw();
    const newPatient: Patient = {
      ...patientData,
      id: `pat-${Date.now()}`,
      agencyId: session.agencyId,
      registeredDate: new Date().toISOString().split('T')[0],
    };
    this.savePatientsRaw([newPatient, ...patients]);

    this.appendAgencyAuditLog({
      action: `New patient onboarded: ${newPatient.name}`,
      type: 'CREATED',
      details: `Locality: ${newPatient.locality} · Phone: ${newPatient.phone}`,
    }, session);

    return newPatient;
  },

  updatePatient(patient: Patient) {
    const session = this.assertPermission('update_patient', ['OWNER', 'ADMIN']);
    const patients = this.getAllPatientsRaw();
    const index = patients.findIndex((p) => p.id === patient.id);
    if (index >= 0) {
      if ((patients[index].agencyId || DEFAULT_AGENCY_ID) !== session.agencyId) {
        throw new Error('Forbidden: Cannot modify patient of another agency.');
      }
      patients[index] = { ...patient, agencyId: session.agencyId };
      this.savePatientsRaw(patients);

      this.appendAgencyAuditLog({
        action: `Patient profile updated: ${patient.name}`,
        type: 'STATUS_CHANGE',
        details: `Updated by ${session.name} (${session.role})`,
      }, session);
    }
  },

  deletePatient(id: string) {
    const session = this.assertPermission('delete_patient', ['OWNER']);
    const patients = this.getAllPatientsRaw();
    const filtered = patients.filter((p) => {
      if (p.id === id) {
        if ((p.agencyId || DEFAULT_AGENCY_ID) !== session.agencyId) {
          throw new Error('Forbidden: Cannot delete patient of another agency.');
        }
        return false;
      }
      return true;
    });
    this.savePatientsRaw(filtered);
  },

  // --- STAFF (AGENCY-ISOLATED & ROLE-RESTRICTED) ---
  getAllStaffRaw(): StaffMember[] {
    const defaultInitial = [
      ...INITIAL_STAFF.map((s) => ({ ...s, agencyId: s.agencyId || DEFAULT_AGENCY_ID })),
      ...SEVA_STAFF_SEED,
    ];

    if (typeof window === 'undefined') {
      return defaultInitial;
    }
    const data = localStorage.getItem(STORAGE_KEYS.STAFF);
    let list: StaffMember[] = defaultInitial;
    if (!data) {
      localStorage.setItem(STORAGE_KEYS.STAFF, JSON.stringify(defaultInitial));
    } else {
      try {
        list = JSON.parse(data);
        if (!list.some((s) => s.agencyId === AGENCIES.SECONDARY.id)) {
          list = [...list, ...SEVA_STAFF_SEED];
          localStorage.setItem(STORAGE_KEYS.STAFF, JSON.stringify(list));
        }
      } catch {
        list = defaultInitial;
      }
    }
    return list.map((s) => ({ ...s, agencyId: s.agencyId || DEFAULT_AGENCY_ID }));
  },

  saveStaffRaw(staffList: StaffMember[]) {
    localStorage.setItem(STORAGE_KEYS.STAFF, JSON.stringify(staffList));
    emitDataChange();
  },

  getStaff(): StaffMember[] {
    const session = this.getCurrentSession();
    const all = this.getAllStaffRaw();

    // STRICT AGENCY DATA ISOLATION
    const agencyStaff = all.filter((s) => (s.agencyId || DEFAULT_AGENCY_ID) === session.agencyId);

    // If STAFF role, caregivers can only view their own profile
    if (session.role === 'STAFF') {
      const staffId = session.staffId || 'stf-1';
      return agencyStaff.filter((s) => s.id === staffId);
    }

    return agencyStaff;
  },

  createStaff(staffData: Omit<StaffMember, 'id' | 'joinedDate' | 'assignedAppointmentsCount' | 'leaveDates'>): StaffMember {
    const session = this.assertPermission('create_staff', ['OWNER', 'ADMIN']);
    const staffList = this.getAllStaffRaw();
    const newStaff: StaffMember = {
      ...staffData,
      id: `stf-${Date.now()}`,
      agencyId: session.agencyId,
      joinedDate: new Date().toISOString().split('T')[0],
      assignedAppointmentsCount: 0,
      leaveDates: [],
    };
    this.saveStaffRaw([newStaff, ...staffList]);

    this.appendAgencyAuditLog({
      action: `New staff cadre onboarded: ${newStaff.name} (${newStaff.type})`,
      type: 'CREATED',
      details: `Shift: ${newStaff.shift} · Phone: ${newStaff.phone}`,
    }, session);

    return newStaff;
  },

  updateStaff(staff: StaffMember) {
    const session = this.assertPermission('update_staff', ['OWNER', 'ADMIN']);
    const staffList = this.getAllStaffRaw();
    const index = staffList.findIndex((s) => s.id === staff.id);
    if (index >= 0) {
      if ((staffList[index].agencyId || DEFAULT_AGENCY_ID) !== session.agencyId) {
        throw new Error('Forbidden: Cannot modify staff member of another agency.');
      }
      staffList[index] = { ...staff, agencyId: session.agencyId };
      this.saveStaffRaw(staffList);
    }
  },

  toggleStaffLeave(staffId: string, date: string) {
    const session = this.assertPermission('manage_leave', ['OWNER', 'ADMIN']);
    const staffList = this.getAllStaffRaw();
    const staff = staffList.find((s) => s.id === staffId);
    if (staff) {
      const dates = new Set(staff.leaveDates || []);
      if (dates.has(date)) {
        dates.delete(date);
        staff.status = dates.size > 0 ? 'On Leave' : 'Active';
      } else {
        dates.add(date);
        staff.status = 'On Leave';
      }
      staff.leaveDates = Array.from(dates);
      this.saveStaffRaw(staffList);

      this.appendAgencyAuditLog({
        action: `Staff leave toggled for ${staff.name} on ${date}`,
        type: 'STATUS_CHANGE',
        details: `Current Status: ${staff.status}`,
      }, session);
    }
  },

  syncStaffCounts(appointments: Appointment[]) {
    const staffList = this.getAllStaffRaw();
    const countMap: Record<string, number> = {};
    appointments.forEach((apt) => {
      if (apt.caregiverId && apt.status !== 'Cancelled') {
        countMap[apt.caregiverId] = (countMap[apt.caregiverId] || 0) + 1;
      }
    });

    const updated = staffList.map((s) => ({
      ...s,
      assignedAppointmentsCount: countMap[s.id] || 0,
    }));
    this.saveStaffRaw(updated);
  },

  // --- SERVICES (AGENCY-ISOLATED) ---
  getServices(): ServiceItem[] {
    const session = this.getCurrentSession();
    if (typeof window === 'undefined') {
      return INITIAL_SERVICES.map((s) => ({ ...s, agencyId: s.agencyId || DEFAULT_AGENCY_ID }));
    }
    const data = localStorage.getItem(STORAGE_KEYS.SERVICES);
    let list: ServiceItem[] = INITIAL_SERVICES;
    if (!data) {
      const tagged = [
        ...INITIAL_SERVICES.map((s) => ({ ...s, agencyId: s.agencyId || DEFAULT_AGENCY_ID })),
        ...INITIAL_SERVICES.map((s) => ({ ...s, id: `seva-${s.id}`, agencyId: AGENCIES.SECONDARY.id })),
      ];
      localStorage.setItem(STORAGE_KEYS.SERVICES, JSON.stringify(tagged));
      list = tagged;
    } else {
      try {
        list = JSON.parse(data);
        if (!list.some((s) => s.agencyId === session.agencyId)) {
          const seeded = INITIAL_SERVICES.map((s) => ({
            ...s,
            id: `${session.agencyId}-${s.id}`,
            agencyId: session.agencyId,
          }));
          list = [...list, ...seeded];
          localStorage.setItem(STORAGE_KEYS.SERVICES, JSON.stringify(list));
        }
      } catch {
        list = INITIAL_SERVICES;
      }
    }
    return list.filter((s) => (s.agencyId || DEFAULT_AGENCY_ID) === session.agencyId);
  },

  saveServicesRaw(services: ServiceItem[]) {
    localStorage.setItem(STORAGE_KEYS.SERVICES, JSON.stringify(services));
    emitDataChange();
  },

  createService(serviceData: Omit<ServiceItem, 'id'>): ServiceItem {
    const session = this.assertPermission('create_service', ['OWNER', 'ADMIN']);
    const services = this.getServices();
    const newService: ServiceItem = {
      ...serviceData,
      id: `srv-${Date.now()}`,
      agencyId: session.agencyId,
    };
    this.saveServicesRaw([...services, newService]);
    return newService;
  },

  updateService(service: ServiceItem) {
    const session = this.assertPermission('update_service', ['OWNER', 'ADMIN']);
    const services = this.getServices();
    const index = services.findIndex((s) => s.id === service.id);
    if (index >= 0) {
      services[index] = { ...service, agencyId: session.agencyId };
      this.saveServicesRaw(services);
    }
  },

  // --- SETTINGS (OWNER-ONLY PRIVILEGE & TENANT ISOLATED) ---
  getSettings(): AgencySettings {
    const session = this.getCurrentSession();
    const fallback = DEFAULT_SETTINGS_BY_AGENCY[session.agencyId] || {
      ...INITIAL_SETTINGS,
      agencyId: session.agencyId,
      agencyName: session.agencyName,
    };
    if (typeof window === 'undefined') {
      return fallback;
    }
    const key = `${STORAGE_KEYS.SETTINGS}_${session.agencyId}`;
    const data = localStorage.getItem(key);
    if (!data) {
      localStorage.setItem(key, JSON.stringify(fallback));
      return fallback;
    }
    try {
      const parsed: AgencySettings = JSON.parse(data);
      return { ...parsed, agencyId: session.agencyId };
    } catch {
      return fallback;
    }
  },

  saveSettings(settings: AgencySettings) {
    const session = this.assertPermission('modify_agency_settings', ['OWNER']);
    const payload = { ...settings, agencyId: session.agencyId };
    localStorage.setItem(`${STORAGE_KEYS.SETTINGS}_${session.agencyId}`, JSON.stringify(payload));

    this.appendAgencyAuditLog({
      action: 'Agency settings and contact configuration updated',
      type: 'STATUS_CHANGE',
      details: `GSTIN: ${settings.gstin} · Hotline: ${settings.emergencyHotline}`,
    }, session);

    emitDataChange();
  },

  // --- 6. AGENCY AUDIT LOG LEDGER ---
  appendAgencyAuditLog(entry: { action: string; type: ActivityLogEntry['type']; details?: string }, sessionParam?: UserSession) {
    if (typeof window === 'undefined') return;
    const session = sessionParam || this.getCurrentSession();
    const existing = this.getAgencyAuditLogs(session);
    const logItem: ActivityLogEntry = {
      id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      agencyId: session.agencyId,
      actorId: session.userId,
      actorRole: session.role,
      actor: `${session.name} (${session.role})`,
      timestamp: new Date().toISOString(),
      type: entry.type,
      action: entry.action,
      details: entry.details,
    };
    const updated = [logItem, ...existing].slice(0, 150); // retain last 150 entries
    localStorage.setItem(`${STORAGE_KEYS.AUDIT_LOGS}_${session.agencyId}`, JSON.stringify(updated));
  },

  getAgencyAuditLogs(sessionParam?: UserSession): ActivityLogEntry[] {
    if (typeof window === 'undefined') return [];
    const session = sessionParam || this.getCurrentSession();
    const data = localStorage.getItem(`${STORAGE_KEYS.AUDIT_LOGS}_${session.agencyId}`);
    if (!data) {
      const initialLogs: ActivityLogEntry[] = [
        {
          id: `audit-init-1`,
          agencyId: session.agencyId,
          actorId: session.userId,
          actorRole: 'OWNER',
          actor: 'Dr. Arvind Swaminathan (Agency Owner)',
          timestamp: '2026-11-11T08:00:00Z',
          type: 'CREATED',
          action: 'Agency operations initialized and tenant verified',
          details: `Tenant: ${session.agencyName} (NABH Homecare Compliance)`,
        },
        {
          id: `audit-init-2`,
          agencyId: session.agencyId,
          actorId: 'usr-admin-1',
          actorRole: 'ADMIN',
          actor: 'Pooja Kulkarni (Operations Admin)',
          timestamp: '2026-11-11T08:15:00Z',
          type: 'ASSIGNMENT',
          action: 'Daily shift schedule validated and dispatch queue balanced',
          details: '4 caregivers confirmed on morning Bengaluru field route',
        },
      ];
      localStorage.setItem(`${STORAGE_KEYS.AUDIT_LOGS}_${session.agencyId}`, JSON.stringify(initialLogs));
      return initialLogs;
    }
    try {
      return JSON.parse(data);
    } catch {
      return [];
    }
  },

  // Reset to default seed
  resetToDefault() {
    const session = this.assertPermission('reset_demo_data', ['OWNER']);
    localStorage.removeItem(STORAGE_KEYS.APPOINTMENTS);
    localStorage.removeItem(STORAGE_KEYS.PATIENTS);
    localStorage.removeItem(STORAGE_KEYS.STAFF);
    localStorage.removeItem(STORAGE_KEYS.SERVICES);
    localStorage.removeItem(STORAGE_KEYS.SETTINGS);
    localStorage.removeItem(`${STORAGE_KEYS.AUDIT_LOGS}_${session.agencyId}`);
    emitDataChange();
  },
};

export function getCurrentActorDescription(): string {
  return storageService.getCurrentActorDescription();
}
