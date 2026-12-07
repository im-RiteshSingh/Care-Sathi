import React, { useState, useMemo } from 'react';
import {
  Patient,
  Appointment,
  ServiceItem,
  UserRole,
  DeletePatientOptions,
  DeletePatientSummary,
} from '../../types';
import { getTodayDateStr } from '../../services/validation';
import {
  Search,
  Phone,
  MapPin,
  Edit2,
  Eye,
  UserPlus,
  Trash2,
  X,
} from 'lucide-react';
import { PatientFormModal } from './PatientFormModal';
import { PatientDetailModal } from './PatientDetailModal';
import { DeletePatientModal } from './DeletePatientModal';

interface PatientsViewProps {
  patients: Patient[];
  appointments: Appointment[];
  services: ServiceItem[];
  currentRole?: UserRole;
  onSavePatient: (patientData: Omit<Patient, 'id' | 'registeredDate'> & { id?: string }) => Promise<void> | void;
  onDeletePatient?: (patient: Patient, options: DeletePatientOptions) => Promise<DeletePatientSummary>;
  onScheduleAppointment: (patientId: string) => void;
  onSelectAppointment: (apt: Appointment) => void;
  onOpenInvoice?: (apt: Appointment) => void;
}

export const PatientsView: React.FC<PatientsViewProps> = ({
  patients,
  appointments,
  services,
  currentRole = 'ADMIN',
  onSavePatient,
  onDeletePatient,
  onScheduleAppointment,
  onSelectAppointment,
  onOpenInvoice,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [localityFilter, setLocalityFilter] = useState('');
  const [selectedPatientForView, setSelectedPatientForView] = useState<Patient | null>(null);
  const [selectedPatientForEdit, setSelectedPatientForEdit] = useState<Patient | null>(null);
  const [patientToDelete, setPatientToDelete] = useState<Patient | null>(null);
  const [lastDeleteSummary, setLastDeleteSummary] = useState<DeletePatientSummary | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const canDeletePatients = currentRole === 'OWNER' && Boolean(onDeletePatient);

  const deleteVisitCounts = useMemo(() => {
    if (!patientToDelete) return { upcoming: 0, past: 0 };
    let upcoming = 0;
    let past = 0;
    appointments.forEach((a) => {
      if (a.patientId !== patientToDelete.id) return;
      if (a.status === 'Scheduled' || a.status === 'Confirmed' || a.status === 'In Progress') {
        upcoming++;
      } else {
        past++;
      }
    });
    return { upcoming, past };
  }, [patientToDelete, appointments]);

  const handleConfirmDelete = async (options: DeletePatientOptions) => {
    if (!patientToDelete || !onDeletePatient) return;
    const summary = await onDeletePatient(patientToDelete, options);
    if (selectedPatientForView?.id === patientToDelete.id) setSelectedPatientForView(null);
    if (selectedPatientForEdit?.id === patientToDelete.id) setSelectedPatientForEdit(null);
    setPatientToDelete(null);
    setLastDeleteSummary(summary);
  };

  // Localities list for filter
  const localities = useMemo(() => {
    return Array.from(new Set(patients.map((p) => p.locality).filter(Boolean))).sort();
  }, [patients]);

  // Filtered patients
  const filteredPatients = useMemo(() => {
    return patients.filter((p) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = p.name.toLowerCase().includes(q);
        const matchesPhone = p.phone.toLowerCase().includes(q);
        const matchesContact = p.contactPerson.toLowerCase().includes(q);
        const matchesAddress = p.address.toLowerCase().includes(q);
        if (!matchesName && !matchesPhone && !matchesContact && !matchesAddress) {
          return false;
        }
      }

      if (statusFilter && p.status !== statusFilter) return false;
      if (localityFilter && p.locality !== localityFilter) return false;

      return true;
    });
  }, [patients, searchQuery, statusFilter, localityFilter]);

  // Helper: Get next upcoming appointment for a patient
  const getUpcomingAppointment = (patientId: string) => {
    const todayStr = getTodayDateStr();
    return appointments
      .filter((a) => a.patientId === patientId && a.date >= todayStr && a.status !== 'Cancelled')
      .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime))[0];
  };

  return (
    <div className="space-y-5">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-white border border-neutral-200 rounded-xl shadow-xs">
        <div>
          <h1 className="text-xl font-bold text-neutral-900 tracking-tight">
            Patient Registry & Operational Profiles
          </h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            Manage homecare client contact records, service addresses, emergency contacts, and active care plans.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsCreateOpen(true)}
          className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-lg shadow-xs transition-colors shrink-0 cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          <span>Add New Patient</span>
        </button>
      </div>

      {lastDeleteSummary && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-950 text-xs flex items-start justify-between gap-3">
          <div className="space-y-0.5">
            <p className="font-bold text-rose-900">
              Permanently deleted patient record: {lastDeleteSummary.patientName}
            </p>
            <p className="text-rose-800">
              {[
                lastDeleteSummary.deletedPatientRecord ? 'Patient profile removed' : null,
                lastDeleteSummary.deletedUpcomingAppointments > 0
                  ? `${lastDeleteSummary.deletedUpcomingAppointments} upcoming visit(s) deleted`
                  : null,
                lastDeleteSummary.deletedPastAppointments > 0
                  ? `${lastDeleteSummary.deletedPastAppointments} past visit(s) deleted`
                  : null,
              ]
                .filter(Boolean)
                .join(' · ') || 'Record removed'}
              . Security audit log recorded.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setLastDeleteSummary(null)}
            className="p-1 text-rose-500 hover:text-rose-800 rounded cursor-pointer shrink-0"
            aria-label="Dismiss delete summary"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search and Filters Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-white border border-neutral-200 rounded-xl shadow-xs">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-neutral-400" />
          <input
            type="text"
            placeholder="Search patient, phone, locality, contact..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs border border-neutral-300 rounded-lg bg-neutral-50/50 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-teal-700"
          />
        </div>

        <div className="flex items-center gap-2 text-xs">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 border border-neutral-300 rounded-lg bg-white text-xs text-neutral-700"
          >
            <option value="">All Statuses</option>
            <option value="Active">Active</option>
            <option value="On-hold">On-hold</option>
            <option value="Inactive">Inactive</option>
          </select>

          <select
            value={localityFilter}
            onChange={(e) => setLocalityFilter(e.target.value)}
            className="px-2.5 py-1.5 border border-neutral-300 rounded-lg bg-white text-xs text-neutral-700"
          >
            <option value="">All Localities</option>
            {localities.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Patient Table */}
      <div className="bg-white border border-neutral-200 rounded-xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-neutral-700 divide-y divide-neutral-200">
            <thead className="bg-neutral-50 text-[11px] font-semibold text-neutral-500 uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3">Patient Details</th>
                <th className="px-4 py-3">Family Contact</th>
                <th className="px-4 py-3">Homecare Address</th>
                <th className="px-4 py-3">Care Plan Requested</th>
                <th className="px-4 py-3">Upcoming Visit</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {filteredPatients.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-neutral-500">
                    No patients found matching the criteria.
                  </td>
                </tr>
              ) : (
                filteredPatients.map((patient) => {
                  const upcoming = getUpcomingAppointment(patient.id);

                  return (
                    <tr
                      key={patient.id}
                      className="hover:bg-neutral-50/70 cursor-pointer transition-colors"
                      onClick={() => setSelectedPatientForView(patient)}
                    >
                      {/* Name & Phone */}
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-neutral-900">{patient.name}</div>
                        <div className="text-[11px] text-neutral-500 flex items-center gap-1 mt-0.5">
                          <Phone className="w-3 h-3 text-neutral-400" />
                          <span className="font-mono tabular-nums">{patient.phone}</span>
                        </div>
                        <div className="text-[10px] text-neutral-400 mt-0.5 font-mono">
                          Enrolled {patient.registeredDate}
                        </div>
                      </td>

                      {/* Family Contact */}
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-neutral-900">
                          {patient.contactPerson}
                        </div>
                        <div className="text-[11px] text-neutral-500">
                          {patient.contactPersonRelation}
                        </div>
                        <div className="text-[10px] text-neutral-400 font-mono tabular-nums mt-0.5">
                          {patient.contactPersonPhone}
                        </div>
                      </td>

                      {/* Address */}
                      <td className="px-4 py-3.5 max-w-xs">
                        <div className="text-neutral-800 font-medium truncate">
                          {patient.address}
                        </div>
                        <div className="text-[11px] text-neutral-500 flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3 text-teal-700 shrink-0" />
                          <span>{patient.locality}</span>
                        </div>
                      </td>

                      {/* Services Requested */}
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {patient.servicesRequested.map((srv, idx) => (
                            <span
                              key={idx}
                              className="text-[10px] px-1.5 py-0.5 bg-neutral-100 text-neutral-700 rounded"
                            >
                              {srv}
                            </span>
                          ))}
                        </div>
                      </td>

                      {/* Upcoming Visit */}
                      <td className="px-4 py-3.5">
                        {upcoming ? (
                          <div>
                            <div className="font-semibold text-neutral-900 font-mono tabular-nums">
                              {upcoming.date} at {upcoming.startTime}
                            </div>
                            <div className="text-[11px] text-neutral-500">
                              {upcoming.caregiverName || '⚠️ Unassigned'}
                            </div>
                          </div>
                        ) : (
                          <span className="text-[11px] text-neutral-400">None scheduled</span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3.5">
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                            patient.status === 'Active'
                              ? 'bg-emerald-50 text-emerald-800'
                              : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          {patient.status}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedPatientForView(patient);
                            }}
                            className="p-1.5 text-neutral-500 hover:text-neutral-800 hover:bg-neutral-100 rounded-md transition-colors"
                            title="View Patient Record"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedPatientForEdit(patient);
                            }}
                            className="p-1.5 text-neutral-500 hover:text-neutral-800 hover:bg-neutral-100 rounded-md transition-colors cursor-pointer"
                            title="Edit Patient"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          {canDeletePatients && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPatientToDelete(patient);
                              }}
                              className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-md transition-colors cursor-pointer"
                              title="Permanently Delete Patient"
                              aria-label={`Delete patient ${patient.name}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onScheduleAppointment(patient.id);
                            }}
                            className="px-2 py-1 text-[11px] font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 rounded transition-colors cursor-pointer"
                          >
                            + Book
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Patient Profile View Modal */}
      {selectedPatientForView && (
        <PatientDetailModal
          patient={selectedPatientForView}
          patientAppointments={appointments.filter((a) => a.patientId === selectedPatientForView.id)}
          onClose={() => setSelectedPatientForView(null)}
          onEdit={(p) => {
            setSelectedPatientForView(null);
            setSelectedPatientForEdit(p);
          }}
          onDelete={
            canDeletePatients
              ? (p) => {
                  setSelectedPatientForView(null);
                  setPatientToDelete(p);
                }
              : undefined
          }
          onScheduleAppointment={onScheduleAppointment}
          onSelectAppointment={onSelectAppointment}
          onOpenInvoice={onOpenInvoice}
        />
      )}

      {/* Create / Edit Patient Modal */}
      {(isCreateOpen || selectedPatientForEdit) && (
        <PatientFormModal
          initialPatient={selectedPatientForEdit}
          services={services}
          onClose={() => {
            setIsCreateOpen(false);
            setSelectedPatientForEdit(null);
          }}
          onSave={onSavePatient}
        />
      )}

      {/* Owner-Only Permanent Delete Patient Modal */}
      {canDeletePatients && patientToDelete && (
        <DeletePatientModal
          patient={patientToDelete}
          upcomingCount={deleteVisitCounts.upcoming}
          pastCount={deleteVisitCounts.past}
          onCancel={() => setPatientToDelete(null)}
          onConfirm={handleConfirmDelete}
        />
      )}
    </div>
  );
};
