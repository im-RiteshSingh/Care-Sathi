import React, { useState } from 'react';
import {
  AlertTriangle,
  CalendarX,
  CheckCircle2,
  Info,
  Loader2,
  MailX,
  MessageSquareOff,
  ShieldAlert,
  Trash2,
  UserX,
  X,
} from 'lucide-react';
import { EraseEmployeeOptions, EraseEmployeeTarget } from '../../types';

interface EraseEmployeeModalProps {
  target: EraseEmployeeTarget;
  counts: {
    upcomingVisits: number;
    pastVisits: number;
    messages: number;
    photos: number;
    invitations: number;
    leaveDates: number;
  };
  onCancel: () => void;
  onConfirm: (options: EraseEmployeeOptions) => Promise<void>;
}

export const EraseEmployeeModal: React.FC<EraseEmployeeModalProps> = ({
  target,
  counts,
  onCancel,
  onConfirm,
}) => {
  const [options, setOptions] = useState<EraseEmployeeOptions>({
    deleteMessagesAndPhotos: true,
    deleteInvitations: true,
    deleteLeaveRecords: true,
    unassignUpcomingVisits: true,
    anonymizePastVisits: false,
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
      const msg = err instanceof Error ? err.message : 'Unable to erase employee data. Please try again.';
      setError(msg);
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="erase-employee-title"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-rose-200 w-full max-w-lg my-auto overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="bg-rose-50 border-b border-rose-200 px-5 py-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-100 border border-rose-200 flex items-center justify-center shrink-0 text-rose-700">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h3 id="erase-employee-title" className="text-base font-bold text-slate-900">
                Permanently Erase Employee Data
              </h3>
              <p className="text-xs text-rose-800 mt-0.5">
                This action permanently removes Firestore records and cannot be undone.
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
          {/* Target summary card */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-sm font-bold text-slate-900 truncate">{target.name}</p>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-200 text-slate-700 uppercase tracking-wide">
                  {target.role === 'ADMIN' ? 'Admin' : target.staffType || 'Caregiver'}
                </span>
              </div>
              <p className="text-xs text-slate-500 truncate mt-0.5">
                {target.email || 'No email on record'}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5 text-[11px] text-slate-600 shrink-0">
              {target.userId && (
                <span className="px-2 py-0.5 rounded-md bg-teal-50 border border-teal-200 text-teal-800 font-medium">
                  Verified Login
                </span>
              )}
              {target.staffId && (
                <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 font-medium">
                  Roster Profile
                </span>
              )}
            </div>
          </div>

          {/* Core always-deleted notice */}
          <div className="rounded-xl border border-rose-200/80 bg-rose-50/50 p-3 flex items-start gap-2.5">
            <UserX className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div className="text-xs text-slate-700 leading-relaxed">
              <span className="font-semibold text-slate-900">Always removed immediately: </span>
              {target.userId && target.staffId
                ? 'Active agency membership, user profile, and staff roster record (revokes all app access instantly).'
                : target.userId
                ? 'Active agency membership and user profile (revokes all app access instantly).'
                : 'Staff roster record in your agency.'}
            </div>
          </div>

          {/* Granular data scope checkboxes */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
              Associated Data to Erase / Clean Up
            </p>

            <label className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer">
              <input
                type="checkbox"
                checked={options.deleteMessagesAndPhotos}
                onChange={(e) =>
                  setOptions((prev) => ({ ...prev, deleteMessagesAndPhotos: e.target.checked }))
                }
                disabled={submitting}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                    <MessageSquareOff className="w-3.5 h-3.5 text-slate-500" />
                    Private messages &amp; shared photos
                  </span>
                  <span className="text-[11px] font-medium text-slate-500 shrink-0">
                    {counts.messages} msg{counts.messages === 1 ? '' : 's'}
                    {counts.photos > 0 ? ` · ${counts.photos} photo${counts.photos === 1 ? '' : 's'}` : ''}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Permanently deletes the entire Owner chat thread and split image attachments.
                </p>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer">
              <input
                type="checkbox"
                checked={options.deleteInvitations}
                onChange={(e) =>
                  setOptions((prev) => ({ ...prev, deleteInvitations: e.target.checked }))
                }
                disabled={submitting}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                    <MailX className="w-3.5 h-3.5 text-slate-500" />
                    Employee invitation records
                  </span>
                  <span className="text-[11px] font-medium text-slate-500 shrink-0">
                    {counts.invitations} record{counts.invitations === 1 ? '' : 's'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Removes pending, accepted, or revoked invite links matching this employee.
                </p>
              </div>
            </label>

            {target.staffId && (
              <>
                <label className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer">
                  <input
                    type="checkbox"
                    checked={options.deleteLeaveRecords}
                    onChange={(e) =>
                      setOptions((prev) => ({ ...prev, deleteLeaveRecords: e.target.checked }))
                    }
                    disabled={submitting}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                        <CalendarX className="w-3.5 h-3.5 text-slate-500" />
                        Approved leave records
                      </span>
                      <span className="text-[11px] font-medium text-slate-500 shrink-0">
                        {counts.leaveDates} date{counts.leaveDates === 1 ? '' : 's'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Deletes all staff leave entries linked to this caregiver.
                    </p>
                  </div>
                </label>

                <label className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer">
                  <input
                    type="checkbox"
                    checked={options.unassignUpcomingVisits}
                    onChange={(e) =>
                      setOptions((prev) => ({ ...prev, unassignUpcomingVisits: e.target.checked }))
                    }
                    disabled={submitting}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                        Unassign upcoming / active visits
                      </span>
                      <span className="text-[11px] font-medium text-slate-500 shrink-0">
                        {counts.upcomingVisits} visit{counts.upcomingVisits === 1 ? '' : 's'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Clears caregiver assignment so you can reassign them (Confirmed resets to Scheduled).
                    </p>
                  </div>
                </label>

                <label className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer">
                  <input
                    type="checkbox"
                    checked={options.anonymizePastVisits}
                    onChange={(e) =>
                      setOptions((prev) => ({ ...prev, anonymizePastVisits: e.target.checked }))
                    }
                    disabled={submitting}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-slate-500" />
                        Anonymize completed / past visits
                      </span>
                      <span className="text-[11px] font-medium text-slate-500 shrink-0">
                        {counts.pastVisits} visit{counts.pastVisits === 1 ? '' : 's'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Replaces name with &ldquo;Former Staff (Removed)&rdquo; and clears phone while preserving visit history.
                    </p>
                  </div>
                </label>
              </>
            )}
          </div>

          {/* Transparent Firebase Auth & Audit Log Notice */}
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 flex items-start gap-2.5 text-[11px] text-amber-900 leading-relaxed">
            <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p>
                An immutable <span className="font-semibold">SECURITY</span> audit entry will be recorded for compliance.
              </p>
              {target.userId && (
                <p className="mt-1">
                  <span className="font-semibold">Firebase Auth note:</span> Erasing here revokes all agency access immediately. If you also want to delete the email login entry itself, remove it manually in <span className="font-medium">Firebase Console &rarr; Authentication &rarr; Users</span>.
                </p>
              )}
            </div>
          </div>

          {/* Confirmation input */}
          <div>
            <label
              htmlFor="erase-confirm-input"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Type <span className="font-mono font-bold text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">DELETE</span> to confirm permanent erasure
            </label>
            <input
              id="erase-confirm-input"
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

          {/* Footer actions */}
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
                  Erasing Data...
                </>
              ) : (
                <>
                  <Trash2 className="w-4 h-4" />
                  Permanently Erase Data
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
