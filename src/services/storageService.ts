import { Appointment, StaffMember } from '../types';
import {
  calculateEndTime,
  getTodayDateStr,
  getDisplayTodayLabel,
  minutesToTime,
  parseShiftHours,
  timeToMinutes,
  validateEmail,
  validateGSTIN,
  validateIndianPhone,
  validateIndianPincode,
} from './validation';

export {
  calculateEndTime,
  getTodayDateStr,
  getDisplayTodayLabel,
  minutesToTime,
  parseShiftHours,
  timeToMinutes,
  validateEmail,
  validateGSTIN,
  validateIndianPhone,
  validateIndianPincode,
};

let activeActorLabel = 'Authenticated User';

export function setActiveActorDescription(label: string) {
  activeActorLabel = label || 'Authenticated User';
}

export function getCurrentActorDescription(): string {
  return activeActorLabel;
}

export interface ConflictCheckResult {
  hasConflict: boolean;
  conflictingAppointment?: Appointment;
  reason?: string;
}

export function checkAppointmentConflict(
  appointments: Appointment[],
  staffList: StaffMember[],
  caregiverId: string,
  date: string,
  startTime: string,
  durationMinutes: number,
  excludeAppointmentId?: string,
  patientId?: string
): ConflictCheckResult {
  const proposedStart = timeToMinutes(startTime);
  const proposedEnd = proposedStart + durationMinutes;

  if (caregiverId) {
    const staff = staffList.find((s) => s.id === caregiverId);
    if (staff && staff.status === 'Inactive') {
      return {
        hasConflict: true,
        reason: `${staff.name} has an Inactive account and cannot be assigned.`,
      };
    }

    if (staff && staff.leaveDates && staff.leaveDates.includes(date)) {
      return {
        hasConflict: true,
        reason: `${staff.name} is marked On Leave on ${date}.`,
      };
    }

    if (staff && staff.shift) {
      const shiftWindow = parseShiftHours(staff.shift);
      if (shiftWindow) {
        if (proposedStart < shiftWindow.startMinutes || proposedEnd > shiftWindow.endMinutes) {
          return {
            hasConflict: true,
            reason: `Out of Shift: Requested visit (${startTime} - ${minutesToTime(proposedEnd)}) is outside ${
              staff.name
            }'s shift window (${minutesToTime(shiftWindow.startMinutes)} - ${minutesToTime(
              shiftWindow.endMinutes
            )}).`,
          };
        }
      }
    }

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
        reason: `${overlapConflict.caregiverName} already has an overlapping visit with ${overlapConflict.patientName} (${overlapConflict.startTime} - ${overlapConflict.endTime}) on ${date}.`,
      };
    }
  }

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
        reason: `Patient Schedule Conflict: ${patientOverlap.patientName} is already scheduled for '${patientOverlap.serviceName}' (${patientOverlap.startTime} - ${patientOverlap.endTime}) on ${date}.`,
      };
    }
  }

  return { hasConflict: false };
}

export const storageService = {
  getCurrentActorDescription,
};
