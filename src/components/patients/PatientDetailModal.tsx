import React from 'react';
import { Patient, Appointment } from '../../types';
import {
  X,
  MapPin,
  Phone,
  Plus,
  ShieldAlert,
  Printer,
  Stethoscope,
  Trash2,
} from 'lucide-react';

interface PatientDetailModalProps {
  patient: Patient | null;
  patientAppointments: Appointment[];
  onClose: () => void;
  onEdit: (patient: Patient) => void;
  onDelete?: (patient: Patient) => void;
  onScheduleAppointment: (patientId: string) => void;
  onSelectAppointment: (apt: Appointment) => void;
  onOpenInvoice?: (apt: Appointment) => void;
}

export const PatientDetailModal: React.FC<PatientDetailModalProps> = ({
  patient,
  patientAppointments,
  onClose,
  onEdit,
  onDelete,
  onScheduleAppointment,
  onSelectAppointment,
  onOpenInvoice,
}) => {
  if (!patient) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
      <div className="bg-white border border-neutral-200 rounded-xl shadow-xl w-full max-w-2xl max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-neutral-100">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-teal-800 uppercase tracking-wide">
                Patient Operational File
              </span>
              <span className="text-xs text-neutral-400 font-mono">#{patient.id}</span>
            </div>
            <h2 className="text-lg font-bold text-neutral-900 mt-0.5">
              {patient.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded-md transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-5 text-xs">
          {/* Key Operational Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 bg-neutral-50 rounded-lg border border-neutral-200/80">
            <div>
              <div className="text-[11px] text-neutral-500">Patient Phone</div>
              <div className="font-semibold text-neutral-900 font-mono tabular-nums mt-0.5">
                {patient.phone}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-neutral-500">Account Status</div>
              <div className="mt-0.5">
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                    patient.status === 'Active'
                      ? 'bg-emerald-50 text-emerald-800'
                      : 'bg-amber-50 text-amber-800'
                  }`}
                >
                  {patient.status}
                </span>
              </div>
            </div>
            <div>
              <div className="text-[11px] text-neutral-500">Enrolled Since</div>
              <div className="font-mono tabular-nums text-neutral-700 mt-0.5">
                {patient.registeredDate}
              </div>
            </div>
          </div>

          {/* Contact Person & Emergency Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="p-3 bg-neutral-50 border border-neutral-200/80 rounded-lg space-y-1">
              <div className="font-semibold text-neutral-900">Family Contact / Coordinator</div>
              <div className="text-neutral-800">
                {patient.contactPerson} ({patient.contactPersonRelation})
              </div>
              {patient.contactPersonPhone && (
                <div className="font-mono tabular-nums text-neutral-600 flex items-center gap-1.5 pt-0.5">
                  <Phone className="w-3 h-3 text-neutral-400" />
                  <span>{patient.contactPersonPhone}</span>
                </div>
              )}
            </div>

            <div className="p-3 bg-rose-50/50 border border-rose-200/80 rounded-lg space-y-1">
              <div className="font-semibold text-rose-900 flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-rose-700" />
                <span>Emergency Contact</span>
              </div>
              <div className="text-neutral-800">
                {patient.emergencyContact.name} ({patient.emergencyContact.relation})
              </div>
              <div className="font-mono tabular-nums text-neutral-700 flex items-center gap-1.5 pt-0.5">
                <Phone className="w-3 h-3 text-rose-400" />
                <span>{patient.emergencyContact.phone}</span>
              </div>
            </div>
          </div>

          {/* Service Address */}
          <div className="p-3 bg-neutral-50 border border-neutral-200/80 rounded-lg space-y-1">
            <div className="font-semibold text-neutral-900 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-teal-800" />
              <span>Service Address</span>
            </div>
            <div className="text-neutral-800 leading-relaxed">
              {patient.address}
            </div>
            <div className="text-[11px] text-neutral-500">
              {patient.locality ? `Locality: ${patient.locality} · ` : ''}
              City: {patient.city}
              {patient.pincode ? ` - ${patient.pincode}` : ''}
              {patient.landmark ? ` · Landmark: ${patient.landmark}` : ''}
            </div>
          </div>

          {/* Required Service Types & Scheduling Notes */}
          <div className="space-y-2">
            <div className="font-semibold text-neutral-900 flex items-center gap-1.5">
              <Stethoscope className="w-3.5 h-3.5 text-teal-800" />
              <span>Required Services & Scheduling Notes</span>
            </div>
            <div className="p-3 bg-neutral-50 border border-neutral-200/80 rounded-lg space-y-2">
              <div>
                <span className="text-[11px] text-neutral-500 block mb-1">Requested Care Services:</span>
                <div className="flex flex-wrap gap-1.5">
                  {patient.servicesRequested.length === 0 ? (
                    <span className="text-neutral-400">No service type specified</span>
                  ) : (
                    patient.servicesRequested.map((srv, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 bg-teal-50 text-teal-900 border border-teal-200 rounded text-[11px] font-medium"
                      >
                        {srv}
                      </span>
                    ))
                  )}
                </div>
              </div>

              {patient.notes && (
                <div className="pt-2 border-t border-neutral-200/60 text-neutral-700 text-[11px]">
                  <span className="font-medium text-neutral-900">Scheduling Notes: </span>
                  {patient.notes}
                </div>
              )}
            </div>
          </div>

          {/* Appointment History for this Patient */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="font-semibold text-neutral-900">
                Visit History & Upcoming Bookings ({patientAppointments.length})
              </div>
              <button
                type="button"
                onClick={() => {
                  onScheduleAppointment(patient.id);
                  onClose();
                }}
                className="text-xs font-semibold text-teal-800 hover:underline flex items-center gap-1"
              >
                <Plus className="w-3 h-3" />
                <span>Book New Visit</span>
              </button>
            </div>

            <div className="space-y-2 max-h-56 overflow-y-auto">
              {patientAppointments.length === 0 ? (
                <div className="p-4 text-center text-neutral-400 bg-neutral-50 rounded-lg">
                  No appointments logged for this patient yet.
                </div>
              ) : (
                patientAppointments.map((apt) => (
                  <div
                    key={apt.id}
                    onClick={() => {
                      onSelectAppointment(apt);
                      onClose();
                    }}
                    className="p-3 border border-neutral-200 hover:border-teal-700 rounded-lg flex items-center justify-between hover:bg-neutral-50/50 cursor-pointer transition-colors"
                  >
                    <div>
                      <div className="font-semibold text-neutral-900">{apt.serviceName}</div>
                      <div className="text-[11px] text-neutral-500 font-mono tabular-nums mt-0.5">
                        {apt.date} · {apt.startTime} - {apt.endTime} · {apt.caregiverName || 'Unassigned'}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded border border-neutral-200 bg-neutral-100">
                        {apt.status}
                      </span>
                      {onOpenInvoice && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onClose();
                            onOpenInvoice(apt);
                          }}
                          className="px-2 py-0.5 text-[10px] font-medium text-neutral-700 bg-white hover:bg-neutral-100 border border-neutral-300 rounded transition-colors flex items-center gap-1"
                          title="Generate printable invoice / receipt"
                        >
                          <Printer className="w-3 h-3 text-teal-800" />
                          <span>Invoice</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 p-4 bg-neutral-50 border-t border-neutral-100">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-neutral-700 bg-white hover:bg-neutral-100 border border-neutral-200 rounded-lg transition-colors cursor-pointer"
            >
              Close
            </button>
            {onDelete && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onDelete(patient);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Patient</span>
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onEdit(patient);
                onClose();
              }}
              className="px-3.5 py-2 text-xs font-medium text-neutral-700 bg-white hover:bg-neutral-100 border border-neutral-200 rounded-lg transition-colors cursor-pointer"
            >
              Edit Profile
            </button>
            <button
              type="button"
              onClick={() => {
                onScheduleAppointment(patient.id);
                onClose();
              }}
              className="px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-lg shadow-xs transition-colors cursor-pointer"
            >
              Schedule Appointment
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
