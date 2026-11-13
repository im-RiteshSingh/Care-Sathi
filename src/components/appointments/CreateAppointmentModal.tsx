import React, { useState, useEffect } from 'react';
import { Patient, StaffMember, ServiceItem, Appointment, RecurrenceConfig } from '../../types';
import { checkAppointmentConflict, calculateEndTime, getTodayDateStr } from '../../services/storageService';
import {
  X,
  Repeat,
  AlertTriangle,
  Plus,
} from 'lucide-react';

interface CreateAppointmentModalProps {
  appointments: Appointment[];
  patients: Patient[];
  staffList: StaffMember[];
  services: ServiceItem[];
  preselectedDate?: string;
  preselectedPatientId?: string;
  onClose: () => void;
  onCreateAppointment: (
    appointmentData: Omit<Appointment, 'id' | 'createdAt' | 'updatedAt' | 'endTime'> & { endTime?: string }
  ) => Promise<void>;
  onOpenAddPatient: () => void;
}

function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().split('T')[0];
}

export const CreateAppointmentModal: React.FC<CreateAppointmentModalProps> = ({
  appointments,
  patients,
  staffList,
  services,
  preselectedDate,
  preselectedPatientId,
  onClose,
  onCreateAppointment,
  onOpenAddPatient,
}) => {
  const todayStr = getTodayDateStr();
  const [patientId, setPatientId] = useState(preselectedPatientId || (patients[0]?.id || ''));
  const [serviceId, setServiceId] = useState(services[0]?.id || '');
  const [date, setDate] = useState(preselectedDate || todayStr);
  const [startTime, setStartTime] = useState('10:00');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [caregiverId, setCaregiverId] = useState('');
  const [serviceAddress, setServiceAddress] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurringFrequency, setRecurringFrequency] = useState<'daily' | 'weekly'>('weekly');
  const [selectedDays, setSelectedDays] = useState<number[]>([1, 3, 5]);
  const [recurrenceEndDate, setRecurrenceEndDate] = useState(() => addDays(preselectedDate || todayStr, 30));
  const [conflictWarning, setConflictWarning] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  // Auto-populate patient details when patient changes
  useEffect(() => {
    const selected = patients.find((p) => p.id === patientId);
    if (selected) {
      setServiceAddress(selected.address);
      setPatientPhone(selected.phone);
    }
  }, [patientId, patients]);

  // Auto-set duration from service
  useEffect(() => {
    const srv = services.find((s) => s.id === serviceId);
    if (srv) {
      setDurationMinutes(srv.durationMinutes);
    }
  }, [serviceId, services]);

  // Live Caregiver conflict check
  useEffect(() => {
    if (!caregiverId) {
      setConflictWarning(null);
      return;
    }
    const check = checkAppointmentConflict(
      appointments,
      staffList,
      caregiverId,
      date,
      startTime,
      durationMinutes
    );
    if (check.hasConflict) {
      setConflictWarning(check.reason || 'Caregiver is not available for this time slot.');
    } else {
      setConflictWarning(null);
    }
  }, [appointments, staffList, caregiverId, date, startTime, durationMinutes]);

  const toggleDay = (day: number) => {
    if (selectedDays.includes(day)) {
      setSelectedDays(selectedDays.filter((d) => d !== day));
    } else {
      setSelectedDays([...selectedDays, day].sort());
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    if (!patientId) newErrors.patientId = 'Please select a patient.';
    if (!serviceId) newErrors.serviceId = 'Please select a service.';
    if (!date) newErrors.date = 'Please select appointment date.';
    if (!startTime) newErrors.startTime = 'Please specify start time.';
    if (!serviceAddress.trim()) newErrors.serviceAddress = 'Service address is required.';
    if (isRecurring && selectedDays.length === 0 && recurringFrequency === 'weekly') {
      newErrors.recurrence = 'Select at least one day for weekly recurrence.';
    }

    // Patient double-booking check
    if (patientId) {
      const patientCheck = checkAppointmentConflict(
        appointments,
        staffList,
        '',
        date,
        startTime,
        durationMinutes,
        undefined,
        patientId
      );
      if (patientCheck.hasConflict) {
        newErrors.patientId = patientCheck.reason || 'Patient already has a visit scheduled at this time.';
      }
    }

    // Strict overlap prevention when caregiver is selected
    if (caregiverId) {
      const conflict = checkAppointmentConflict(
        appointments,
        staffList,
        caregiverId,
        date,
        startTime,
        durationMinutes,
        undefined,
        patientId
      );
      if (conflict.hasConflict) {
        setConflictWarning(conflict.reason || 'Caregiver is not available for this time slot.');
        setErrors({
          ...newErrors,
          caregiverId: conflict.reason || 'Caregiver has a conflict. Please select another staff member or save as unassigned.',
        });
        return;
      }
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    const selectedPatient = patients.find((p) => p.id === patientId);
    const selectedService = services.find((s) => s.id === serviceId);
    const selectedCaregiver = staffList.find((s) => s.id === caregiverId);

    const recurrenceConfig: RecurrenceConfig | undefined = isRecurring
      ? {
          frequency: recurringFrequency,
          daysOfWeek: selectedDays,
          startDate: date,
          endDate: recurrenceEndDate,
        }
      : undefined;

    setSubmitting(true);
    setErrors({});
    try {
      await onCreateAppointment({
        patientId,
        patientName: selectedPatient?.name || 'Unknown Patient',
        patientPhone: patientPhone || selectedPatient?.phone || '',
        patientAddress: serviceAddress.trim(),
        serviceId,
        serviceName: selectedService?.name || 'Homecare Service',
        caregiverId: caregiverId || undefined,
        caregiverName: selectedCaregiver?.name,
        caregiverPhone: selectedCaregiver?.phone,
        date,
        startTime,
        durationMinutes,
        status: caregiverId ? 'Confirmed' : 'Scheduled',
        isRecurring,
        recurrenceConfig,
        notes: notes.trim() || undefined,
      });
      onClose();
    } catch (err) {
      setErrors({
        submit: err instanceof Error ? err.message : 'Server rejected scheduling request.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const daysLabels = [
    { num: 1, label: 'Mon' },
    { num: 2, label: 'Tue' },
    { num: 3, label: 'Wed' },
    { num: 4, label: 'Thu' },
    { num: 5, label: 'Fri' },
    { num: 6, label: 'Sat' },
    { num: 0, label: 'Sun' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
      <div className="bg-white border border-neutral-200 rounded-xl shadow-xl w-full max-w-2xl max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-neutral-100">
          <div>
            <h2 className="text-base font-bold text-neutral-900 tracking-tight">
              Schedule New Homecare Appointment
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Dispatch a caregiver, verify server-side availability, or configure recurring visits.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded-md transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleFormSubmit} className="p-5 space-y-4 text-xs">
          {errors.submit && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errors.submit}</span>
            </div>
          )}

          {/* Patient Selection Row */}
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-neutral-800">
                Select Patient <span className="text-rose-600">*</span>
              </label>
              <button
                type="button"
                onClick={onOpenAddPatient}
                className="text-teal-800 hover:underline flex items-center gap-1 font-medium text-[11px] cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Register New Patient</span>
              </button>
            </div>
            <select
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white focus:outline-hidden focus:ring-1 focus:ring-teal-700"
            >
              {patients.length === 0 ? (
                <option value="">-- No patients registered yet --</option>
              ) : (
                patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.locality || p.city} · {p.phone})
                  </option>
                ))
              )}
            </select>
            {errors.patientId && <p className="text-[11px] text-rose-600">{errors.patientId}</p>}
          </div>

          {/* Service Selection */}
          <div className="space-y-1">
            <label className="font-semibold text-neutral-800">
              Select Care Service <span className="text-rose-600">*</span>
            </label>
            <select
              value={serviceId}
              onChange={(e) => setServiceId(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white focus:outline-hidden focus:ring-1 focus:ring-teal-700"
            >
              {services.length === 0 ? (
                <option value="">-- No services configured --</option>
              ) : (
                services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} (₹{s.baseRateINR} · {s.durationMinutes} mins · Req: {s.requiredStaffType})
                  </option>
                ))
              )}
            </select>
            {errors.serviceId && <p className="text-[11px] text-rose-600">{errors.serviceId}</p>}
          </div>

          {/* Date, Start Time & Duration Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="font-semibold text-neutral-800">
                Appointment Date <span className="text-rose-600">*</span>
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white focus:outline-hidden focus:ring-1 focus:ring-teal-700"
              />
              {errors.date && <p className="text-[11px] text-rose-600">{errors.date}</p>}
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-neutral-800">
                Start Time <span className="text-rose-600">*</span>
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white focus:outline-hidden focus:ring-1 focus:ring-teal-700"
              />
              {errors.startTime && <p className="text-[11px] text-rose-600">{errors.startTime}</p>}
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-neutral-800">Duration</label>
              <select
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white focus:outline-hidden focus:ring-1 focus:ring-teal-700"
              >
                <option value={30}>30 mins</option>
                <option value={60}>1 hour (60 mins)</option>
                <option value={120}>2 hours</option>
                <option value={240}>4 hours (Half Day)</option>
                <option value={480}>8 hours (Full Shift)</option>
                <option value={720}>12 hours (Day/Night)</option>
              </select>
              <span className="text-[10px] text-neutral-500">
                Est. End: {calculateEndTime(startTime, durationMinutes)}
              </span>
            </div>
          </div>

          {/* Caregiver Assignment with Availability & Conflict Detection */}
          <div className="space-y-1.5 p-3.5 bg-neutral-50 border border-neutral-200/80 rounded-lg">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-neutral-800">Assign Caregiver / Staff</label>
              <span className="text-[11px] text-neutral-500">
                Or leave blank to save to unassigned queue
              </span>
            </div>

            <select
              value={caregiverId}
              onChange={(e) => setCaregiverId(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white focus:outline-hidden focus:ring-1 focus:ring-teal-700"
            >
              <option value="">-- Save as Unassigned (Assign Later) --</option>
              {staffList.map((stf) => {
                const conflict = checkAppointmentConflict(
                  appointments,
                  staffList,
                  stf.id,
                  date,
                  startTime,
                  durationMinutes
                );
                return (
                  <option
                    key={stf.id}
                    value={stf.id}
                    disabled={stf.status === 'Inactive'}
                  >
                    {stf.name} ({stf.type}) —{' '}
                    {conflict.hasConflict ? `⚠️ ${(conflict.reason || '').substring(0, 35)}...` : '✓ Available'}
                  </option>
                );
              })}
            </select>

            {/* Conflict Warning Box */}
            {conflictWarning && (
              <div className="flex items-start gap-2.5 p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-900 text-[11px] mt-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="space-y-1 flex-1">
                  <div className="font-bold text-rose-800">
                    Overlap Conflict Detected (Booking Blocked)
                  </div>
                  <div className="text-rose-700">{conflictWarning}</div>
                  <div className="text-[10px] text-rose-600 flex items-center gap-2 pt-1">
                    <span>Select another available caregiver, change visit time, or:</span>
                    <button
                      type="button"
                      onClick={() => setCaregiverId('')}
                      className="px-2 py-0.5 bg-rose-100 hover:bg-rose-200 text-rose-900 font-semibold rounded underline cursor-pointer"
                    >
                      Save to Unassigned Queue
                    </button>
                  </div>
                </div>
              </div>
            )}
            {errors.caregiverId && (
              <p className="text-[11px] text-rose-600 font-medium">{errors.caregiverId}</p>
            )}
          </div>

          {/* Service Address */}
          <div className="space-y-1">
            <label className="font-semibold text-neutral-800">
              Home Visit Address <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              value={serviceAddress}
              onChange={(e) => setServiceAddress(e.target.value)}
              placeholder="House / Flat No., Apartment Name, Street"
              className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white focus:outline-hidden focus:ring-1 focus:ring-teal-700"
            />
            {errors.serviceAddress && <p className="text-[11px] text-rose-600">{errors.serviceAddress}</p>}
          </div>

          {/* Recurring Schedule Switch */}
          <div className="p-3.5 bg-neutral-50 border border-neutral-200/80 rounded-lg space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Repeat className="w-4 h-4 text-teal-800" />
                <span className="font-semibold text-neutral-900">
                  Recurring Appointment Schedule
                </span>
              </div>
              <input
                type="checkbox"
                id="isRecurring"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
                className="w-4 h-4 accent-teal-800 rounded cursor-pointer"
              />
            </div>

            {isRecurring && (
              <div className="space-y-3 pt-2 border-t border-neutral-200 text-xs">
                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="recurrenceFreq"
                      checked={recurringFrequency === 'daily'}
                      onChange={() => setRecurringFrequency('daily')}
                      className="accent-teal-800"
                    />
                    <span>Daily Visits</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="recurrenceFreq"
                      checked={recurringFrequency === 'weekly'}
                      onChange={() => setRecurringFrequency('weekly')}
                      className="accent-teal-800"
                    />
                    <span>Weekly on Specific Days</span>
                  </label>
                </div>

                {recurringFrequency === 'weekly' && (
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-neutral-600">
                      Select Days of the Week
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {daysLabels.map((d) => {
                        const isSelected = selectedDays.includes(d.num);
                        return (
                          <button
                            key={d.num}
                            type="button"
                            onClick={() => toggleDay(d.num)}
                            className={`px-3 py-1 text-xs font-medium rounded-md border transition-colors ${
                              isSelected
                                ? 'bg-teal-800 text-white border-teal-800 shadow-xs'
                                : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                            }`}
                          >
                            {d.label}
                          </button>
                        );
                      })}
                    </div>
                    {errors.recurrence && <p className="text-[11px] text-rose-600">{errors.recurrence}</p>}
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-neutral-600">
                    Recurrence End Date
                  </label>
                  <input
                    type="date"
                    value={recurrenceEndDate}
                    onChange={(e) => setRecurrenceEndDate(e.target.value)}
                    className="px-3 py-1.5 border border-neutral-300 rounded-md bg-white text-xs"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Operational Scheduling Notes */}
          <div className="space-y-1">
            <label className="font-semibold text-neutral-800">
              Scheduling & Visit Access Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Ring intercom #402, family member available at residence during morning slot."
              className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white focus:outline-hidden focus:ring-1 focus:ring-teal-700"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between pt-3 border-t border-neutral-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-neutral-700 bg-white hover:bg-neutral-100 border border-neutral-200 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 disabled:opacity-60 rounded-lg shadow-xs transition-colors cursor-pointer"
            >
              {submitting
                ? 'Validating & Saving...'
                : isRecurring
                ? 'Generate Recurring Appointments'
                : 'Create Appointment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
