import React, { useState } from 'react';
import {
  AlertTriangle,
  CalendarX,
  CheckCircle2,
  Info,
  Loader2,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { DeletePatientOptions, Patient } from '../../types';

interface DeletePatientModalProps {
  patient: Patient;
  upcomingCount: number;
  pastCount: number;
  onCancel: () => void;
  onConfirm: (options: DeletePatientOptions) => Promise<void>;
}

export const DeletePatientModal: React.FC<DeletePatientModalProps> = ({
  patient,
  upcomingCount,
  pastCount,
  onCancel,
  onConfirm,
}) => {
  const [options, setOptions] = useState<DeletePatientOptions>({
    deleteUpcomingAppointments: upcomingCount > 0,
    deletePastAppointments: false,
  });
  const [confirmText, setConfirmText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isConfirmed = confirmText.trim().toUpperCase() === 'DELETE';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isConfirmed || submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      await onConfirm(options);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to delete patient record. Please try again.'
      );
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-patient-title"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-rose-200 w-full max-w-lg my-auto overflow-hidden">
        {/* Header */}
        <div className="bg-rose-50 border-b border-rose-200 px-5 py-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-100 border border-rose-200 flex items-center justify-center shrink-0 text-rose-700">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h3 id="delete-patient-title" className="text-base font-bold text-slate-900">
                Permanently Delete Patient Detail
              </h3>
              <p className="text-xs text-rose-800 mt-0.5">
                This permanently removes the patient record from Cloud Firestore and cannot be undone.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-rose-100/70 transition-colors disabled:opacity-40 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          {/* Patient summary */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-1">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <p className="text-sm font-bold text-slate-900">{patient.name}</p>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                {patient.status}
              </span>
            </div>
            <p className="text-xs text-slate-600 font-mono tabular-nums">{patient.phone}</p>
            <p className="text-xs text-slate-500 truncate">
              {patient.address}
              {patient.locality ? ` · ${patient.locality}` : ''}
            </p>
          </div>

          {/* Appointment cleanup options */}
          {(upcomingCount > 0 || pastCount > 0) && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                Linked Appointments ({upcomingCount + pastCount})
              </p>

              {upcomingCount > 0 && (
                <label className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer">
                  <input
                    type="checkbox"
                    checked={options.deleteUpcomingAppointments}
                    onChange={(e) =>
                      setOptions((prev) => ({
                        ...prev,
                        deleteUpcomingAppointments: e.target.checked,
                      }))
                    }
                    disabled={submitting}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                        Delete upcoming / active visits
                      </span>
                      <span className="text-[11px] font-medium text-slate-500 shrink-0">
                        {upcomingCount} visit{upcomingCount === 1 ? '' : 's'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Removes Scheduled, Confirmed, and In Progress appointments so caregivers are not dispatched.
                    </p>
                  </div>
                </label>
              )}

              {pastCount > 0 && (
                <label className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer">
                  <input
                    type="checkbox"
                    checked={options.deletePastAppointments}
                    onChange={(e) =>
                      setOptions((prev) => ({
                        ...prev,
                        deletePastAppointments: e.target.checked,
                      }))
                    }
                    disabled={submitting}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                        {options.deletePastAppointments ? (
                          <CalendarX className="w-3.5 h-3.5 text-rose-500" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5 text-slate-500" />
                        )}
                        Also delete completed / past visits
                      </span>
                      <span className="text-[11px] font-medium text-slate-500 shrink-0">
                        {pastCount} visit{pastCount === 1 ? '' : 's'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Leave unchecked to keep historical billing &amp; visit counts intact.
                    </p>
                  </div>
                </label>
              )}
            </div>
          )}

          {/* Audit notice */}
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 flex items-start gap-2.5 text-[11px] text-amber-900 leading-relaxed">
            <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>
              An immutable <span className="font-semibold">SECURITY</span> audit entry will be recorded when this patient record is deleted.
            </span>
          </div>

          {/* Safety confirmation */}
          <div>
            <label
              htmlFor="delete-patient-confirm"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Type{' '}
              <span className="font-mono font-bold text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">
                DELETE
              </span>{' '}
              to confirm permanent removal
            </label>
            <input
              id="delete-patient-confirm"
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              disabled={submitting}
              autoComplete="off"
              placeholder="DELETE"
              className="w-full px-3 py-2.5 text-sm font-mono tracking-wider border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500 disabled:bg-slate-100"
            />
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
              {error}
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onCancel}
              disabled={submitting}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors disabled:opacity-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isConfirmed || submitting}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Deleting Patient...
                </>
              ) : (
                <>
                  <Trash2 className="w-4 h-4" />
                  Permanently Delete Patient
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
