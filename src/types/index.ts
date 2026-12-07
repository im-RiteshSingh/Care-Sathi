export type UserRole = 'OWNER' | 'ADMIN' | 'STAFF';

export type AppointmentStatus =
  | 'Scheduled'
  | 'Confirmed'
  | 'In Progress'
  | 'Completed'
  | 'Cancelled'
  | 'No-show';

export type StaffType =
  | 'Nurse'
  | 'Caregiver'
  | 'Physiotherapist'
  | 'Patient attendant';

export type StaffStatus = 'Active' | 'On Leave' | 'Inactive';

export type PatientStatus = 'Active' | 'On-hold' | 'Inactive';

export interface ServiceItem {
  id: string;
  agencyId?: string;
  name: string;
  category: string;
  durationMinutes: number;
  baseRateINR: number;
  billingType: 'per_visit' | 'daily' | 'monthly';
  description: string;
  requiredStaffType: StaffType;
  isActive: boolean;
}

export interface StaffMember {
  id: string;
  agencyId?: string;
  userId?: string;
  name: string;
  email: string;
  phone: string;
  type: StaffType;
  skills: string[];
  status: StaffStatus;
  experienceYears: number;
  rating: number;
  shift: string;
  joinedDate: string;
  leaveDates: string[];
  assignedAppointmentsCount: number;
  city: string;
}

export interface PatientEmergencyContact {
  name: string;
  relation: string;
  phone: string;
}

export interface Patient {
  id: string;
  agencyId?: string;
  name: string;
  age?: number;
  gender?: 'Male' | 'Female' | 'Other';
  phone: string;
  contactPerson: string;
  contactPersonPhone: string;
  contactPersonRelation: string;
  address: string;
  locality: string;
  city: string;
  pincode: string;
  landmark?: string;
  medicalConditions?: string[];
  allergies?: string;
  servicesRequested: string[];
  status: PatientStatus;
  registeredDate: string;
  notes?: string;
  emergencyContact: PatientEmergencyContact;
}

export interface RecurrenceConfig {
  frequency: 'daily' | 'weekly' | 'custom_days';
  daysOfWeek: number[]; // 0=Sun, 1=Mon, ..., 6=Sat
  startDate: string;
  endDate: string;
}

export interface ClinicalVitals {
  bloodPressure?: string;
  pulse?: number;
  bloodSugar?: number;
  spo2?: number;
  temperature?: string;
}

export interface ActivityLogEntry {
  id: string;
  agencyId?: string;
  actorId?: string;
  actorUid?: string;
  actorRole?: UserRole | 'PLATFORM_ADMIN';
  timestamp: string;
  type: 'STATUS_CHANGE' | 'ASSIGNMENT' | 'CREATED' | 'VITALS_LOGGED' | 'ISSUE_REPORTED' | 'NOTE_ADDED' | 'SECURITY';
  action: string;
  actor: string;
  details?: string;
  previousValue?: string;
  newValue?: string;
}

export interface Appointment {
  id: string;
  agencyId?: string;
  patientId: string;
  patientName: string;
  patientPhone: string;
  patientAddress: string;
  serviceId: string;
  serviceName: string;
  caregiverId?: string;
  caregiverName?: string;
  caregiverPhone?: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  durationMinutes: number;
  endTime: string; // HH:mm
  status: AppointmentStatus;
  isRecurring: boolean;
  recurrenceConfig?: RecurrenceConfig;
  parentRecurringId?: string;
  notes?: string;
  clinicalVitals?: ClinicalVitals;
  visitNotes?: string;
  reportedIssue?: string;
  reportedIssueAt?: string;
  startedAt?: string;
  completedAt?: string;
  cancelledAt?: string;
  noShowAt?: string;
  createdByUid?: string;
  createdAt: string;
  updatedAt: string;
  activityLog?: ActivityLogEntry[];
}

export interface AgencySettings {
  id?: string;
  agencyId?: string;
  ownerUid?: string;
  status?: 'Active' | 'Suspended';
  agencyName: string;
  tagline: string;
  registrationNumber: string;
  gstin: string;
  contactEmail: string;
  contactPhone: string;
  emergencyHotline: string;
  headquarters: string;
  city: string;
  currency: string;
  autoConfirmOnline: boolean;
  smsNotifications: boolean;
  whatsappAlerts: boolean;
}

export interface UserSession {
  token: string;
  userId: string;
  agencyId: string;
  agencyName: string;
  email: string;
  name: string;
  role: UserRole;
  staffId?: string;
  emailVerified?: boolean;
  status?: 'Active' | 'Inactive';
  expiresAt: number; // timestamp in ms
  createdAt: number;
}

export interface AgencyMembership {
  userId: string;
  agencyId: string;
  agencyName: string;
  email: string;
  name: string;
  role: UserRole;
  staffId?: string;
  invitationId?: string;
  status: 'Active' | 'Inactive';
  createdAt?: string;
  updatedAt?: string;
}

export interface EmployeeInvitation {
  id: string;
  agencyId: string;
  agencyName: string;
  email: string;
  name: string;
  role: 'ADMIN' | 'STAFF';
  staffId?: string;
  staffType?: StaffType;
  phone?: string;
  shift?: string;
  status: 'Pending' | 'Accepted' | 'Revoked';
  invitedByUid: string;
  invitedByName: string;
  acceptedByUid?: string;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface StaffLeaveRecord {
  id: string;
  agencyId: string;
  staffId: string;
  staffName?: string;
  date: string;
  reason?: string;
  status: 'Approved' | 'Cancelled';
  createdByUid?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  agencyId: string;
  threadId: string; // staffId for STAFF threads, userId for ADMIN threads
  staffName: string;
  staffRole: 'STAFF' | 'ADMIN';
  senderUid: string;
  senderName: string;
  senderRole: UserRole;
  text: string;
  hasPhoto: boolean;
  mediaId?: string;
  mediaMimeType?: 'image/jpeg' | 'image/png' | 'image/webp';
  mediaFileName?: string;
  mediaSizeBytes?: number;
  seen: boolean;
  seenAt?: string;
  seenByUid?: string;
  seenByName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessageMedia {
  id: string;
  agencyId: string;
  threadId: string;
  messageId: string;
  senderUid: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  fileName: string;
  width: number;
  height: number;
  sizeBytes: number;
  dataUrl: string;
  createdAt: string;
}

export interface PlatformAgencyRecord extends AgencySettings {
  agencyId: string;
  ownerUid: string;
  status: 'Active' | 'Suspended';
  createdAt: string;
  updatedAt: string;
}

export interface EraseEmployeeTarget {
  name: string;
  email: string;
  role: 'ADMIN' | 'STAFF';
  staffId?: string;
  userId?: string;
  staffType?: StaffType;
}

export interface EraseEmployeeOptions {
  deleteMessagesAndPhotos: boolean;
  deleteInvitations: boolean;
  deleteLeaveRecords: boolean;
  unassignUpcomingVisits: boolean;
  anonymizePastVisits: boolean;
}

export interface EraseEmployeeSummary {
  employeeName: string;
  employeeEmail: string;
  employeeRole: 'ADMIN' | 'STAFF';
  deletedMembership: boolean;
  deletedUserProfile: boolean;
  deletedStaffRecord: boolean;
  deletedMessages: number;
  deletedPhotos: number;
  deletedInvitations: number;
  deletedLeaveRecords: number;
  unassignedUpcomingVisits: number;
  anonymizedPastVisits: number;
  hadAuthAccount: boolean;
}

export interface DeletePatientOptions {
  deleteUpcomingAppointments: boolean;
  deletePastAppointments: boolean;
}

export interface DeletePatientSummary {
  patientName: string;
  deletedPatientRecord: boolean;
  deletedUpcomingAppointments: number;
  deletedPastAppointments: number;
}

