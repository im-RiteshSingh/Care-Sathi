import React, { useState } from 'react';
import { ServiceItem, StaffType } from '../../types';
import { Loader2, X } from 'lucide-react';

interface ServiceModalProps {
  initialService?: ServiceItem | null;
  onClose: () => void;
  onSave: (serviceData: Omit<ServiceItem, 'id'> & { id?: string }) => Promise<void> | void;
}

const SUGGESTED_CATEGORIES = [
  'Clinical Nursing',
  'Elderly Care',
  'Physiotherapy & Rehab',
  'Post-Operative Care',
  'Critical & ICU Care',
  'Patient Attendant',
  'Mother & Baby Care',
];

export const ServiceModal: React.FC<ServiceModalProps> = ({
  initialService,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState(initialService?.name || '');
  const [category, setCategory] = useState(initialService?.category || 'Clinical Nursing');
  const [durationMinutes, setDurationMinutes] = useState(
    initialService?.durationMinutes !== undefined ? String(initialService.durationMinutes) : '60'
  );
  const [baseRateINR, setBaseRateINR] = useState(
    initialService?.baseRateINR !== undefined ? String(initialService.baseRateINR) : '850'
  );
  const [billingType, setBillingType] = useState<'per_visit' | 'daily' | 'monthly'>(
    initialService?.billingType || 'per_visit'
  );
  const [requiredStaffType, setRequiredStaffType] = useState<StaffType>(
    initialService?.requiredStaffType || 'Nurse'
  );
  const [description, setDescription] = useState(initialService?.description || '');
  const [isActive, setIsActive] = useState(initialService?.isActive ?? true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const errs: Record<string, string> = {};

    const cleanName = name.trim();
    const cleanCategory = category.trim();
    const cleanDescription = description.trim();
    const parsedDuration = Number(durationMinutes);
    const parsedRate = Number(baseRateINR);

    if (!cleanName) {
      errs.name = 'Service name is required.';
    } else if (cleanName.length > 140) {
      errs.name = 'Service name must be 140 characters or fewer.';
    }

    if (!cleanCategory) {
      errs.category = 'Service category is required.';
    } else if (cleanCategory.length > 80) {
      errs.category = 'Category must be 80 characters or fewer.';
    }

    if (
      durationMinutes.trim() === '' ||
      !Number.isFinite(parsedDuration) ||
      parsedDuration < 15 ||
      parsedDuration > 1440
    ) {
      errs.durationMinutes = 'Enter a duration between 15 and 1,440 mins.';
    }

    if (
      baseRateINR.trim() === '' ||
      !Number.isFinite(parsedRate) ||
      parsedRate < 0 ||
      parsedRate > 1000000
    ) {
      errs.baseRateINR = 'Enter a rate between ₹0 and ₹10,00,000.';
    }

    if (!cleanDescription) {
      errs.description = 'Service description is required.';
    } else if (cleanDescription.length > 600) {
      errs.description = 'Description must be 600 characters or fewer.';
    }

    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      await onSave({
        id: initialService?.id,
        name: cleanName,
        category: cleanCategory,
        durationMinutes: Math.round(parsedDuration),
        baseRateINR: Math.round(parsedRate * 100) / 100,
        billingType,
        requiredStaffType,
        description: cleanDescription,
        isActive,
      });
      onClose();
    } catch (err) {
      setErrors({
        submit:
          err instanceof Error
            ? err.message
            : 'Unable to save service. Please check your details and try again.',
      });
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="service-modal-title"
    >
      <div className="bg-white border border-neutral-200 rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-4 border-b border-neutral-100">
          <div>
            <h2 id="service-modal-title" className="text-base font-bold text-neutral-900">
              {initialService ? 'Edit Homecare Service' : 'Add New Service Offering'}
            </h2>
            <p className="text-xs text-neutral-500">
              Configure pricing tariff, visit duration, and required staff cadre.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="p-1.5 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded-md transition-colors disabled:opacity-40 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          <div className="space-y-1">
            <label className="font-semibold text-neutral-800">
              Service Name <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              maxLength={140}
              disabled={submitting}
              placeholder="e.g. Post-Operative Home Assistance"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white focus:outline-hidden focus:ring-1 focus:ring-teal-700"
            />
            {errors.name && <p className="text-[11px] text-rose-600">{errors.name}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-semibold text-neutral-800">
                Service Category <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                list="caresaathi-service-categories"
                maxLength={80}
                disabled={submitting}
                placeholder="e.g. Clinical Nursing, Elderly Care"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white focus:outline-hidden focus:ring-1 focus:ring-teal-700"
              />
              <datalist id="caresaathi-service-categories">
                {SUGGESTED_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat} />
                ))}
              </datalist>
              {errors.category && <p className="text-[11px] text-rose-600">{errors.category}</p>}
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-neutral-800">Required Staff Cadre</label>
              <select
                value={requiredStaffType}
                disabled={submitting}
                onChange={(e) => setRequiredStaffType(e.target.value as StaffType)}
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white focus:outline-hidden focus:ring-1 focus:ring-teal-700"
              >
                <option value="Nurse">Nurse</option>
                <option value="Caregiver">Caregiver</option>
                <option value="Physiotherapist">Physiotherapist</option>
                <option value="Patient attendant">Patient attendant</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="font-semibold text-neutral-800">Base Rate (₹ INR)</label>
              <input
                type="number"
                min={0}
                max={1000000}
                step="any"
                disabled={submitting}
                placeholder="850"
                value={baseRateINR}
                onChange={(e) => setBaseRateINR(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white font-mono tabular-nums focus:outline-hidden focus:ring-1 focus:ring-teal-700"
              />
              {errors.baseRateINR && (
                <p className="text-[11px] text-rose-600">{errors.baseRateINR}</p>
              )}
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-neutral-800">Duration (Minutes)</label>
              <input
                type="number"
                min={15}
                max={1440}
                step={5}
                disabled={submitting}
                placeholder="60"
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white font-mono tabular-nums focus:outline-hidden focus:ring-1 focus:ring-teal-700"
              />
              {errors.durationMinutes && (
                <p className="text-[11px] text-rose-600">{errors.durationMinutes}</p>
              )}
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-neutral-800">Billing Model</label>
              <select
                value={billingType}
                disabled={submitting}
                onChange={(e) =>
                  setBillingType(e.target.value as 'per_visit' | 'daily' | 'monthly')
                }
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white focus:outline-hidden focus:ring-1 focus:ring-teal-700"
              >
                <option value="per_visit">Per Visit</option>
                <option value="daily">Daily</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-neutral-800">
                Service Description &amp; Scope of Work <span className="text-rose-600">*</span>
              </label>
              <span className="text-[10px] text-neutral-400 font-mono">
                {description.length}/600
              </span>
            </div>
            <textarea
              rows={3}
              maxLength={600}
              disabled={submitting}
              placeholder="Describe non-clinical visit scope, shift duties, and suitability..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white focus:outline-hidden focus:ring-1 focus:ring-teal-700"
            />
            {errors.description && (
              <p className="text-[11px] text-rose-600">{errors.description}</p>
            )}
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="isActiveSrv"
              disabled={submitting}
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="w-4 h-4 accent-teal-800 rounded cursor-pointer"
            />
            <label htmlFor="isActiveSrv" className="font-medium text-neutral-800 cursor-pointer">
              Active &amp; Available for Booking
            </label>
          </div>

          {errors.submit && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {errors.submit}
            </div>
          )}

          <div className="flex items-center justify-between pt-3 border-t border-neutral-100">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 text-xs font-medium text-neutral-700 bg-white hover:bg-neutral-100 border border-neutral-200 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-lg shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>
                {submitting
                  ? initialService
                    ? 'Saving...'
                    : 'Creating...'
                  : initialService
                  ? 'Save Changes'
                  : 'Create Service'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
