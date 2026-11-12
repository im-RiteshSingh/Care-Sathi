import React, { useState } from 'react';
import { ServiceItem, StaffType } from '../../types';
import { X } from 'lucide-react';

interface ServiceModalProps {
  initialService?: ServiceItem | null;
  onClose: () => void;
  onSave: (serviceData: Omit<ServiceItem, 'id'> & { id?: string }) => void;
}

export const ServiceModal: React.FC<ServiceModalProps> = ({
  initialService,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState(initialService?.name || '');
  const [category, setCategory] = useState(initialService?.category || 'Clinical Nursing');
  const [durationMinutes, setDurationMinutes] = useState(initialService?.durationMinutes?.toString() || '60');
  const [baseRateINR, setBaseRateINR] = useState(initialService?.baseRateINR?.toString() || '850');
  const [billingType, setBillingType] = useState<'per_visit' | 'daily' | 'monthly'>(
    initialService?.billingType || 'per_visit'
  );
  const [requiredStaffType, setRequiredStaffType] = useState<StaffType>(
    initialService?.requiredStaffType || 'Nurse'
  );
  const [description, setDescription] = useState(initialService?.description || '');
  const [isActive, setIsActive] = useState(initialService?.isActive ?? true);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};

    if (!name.trim()) errs.name = 'Service name is required.';
    if (!description.trim()) errs.description = 'Service description is required.';

    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    onSave({
      id: initialService?.id,
      name,
      category,
      durationMinutes: Number(durationMinutes) || 60,
      baseRateINR: Number(baseRateINR) || 850,
      billingType,
      requiredStaffType,
      description,
      isActive,
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
      <div className="bg-white border border-neutral-200 rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-4 border-b border-neutral-100">
          <div>
            <h2 className="text-base font-bold text-neutral-900">
              {initialService ? 'Edit Homecare Service' : 'Add New Service Offering'}
            </h2>
            <p className="text-xs text-neutral-500">
              Configure rates, durations, and clinical staff qualification prerequisites.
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

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          <div className="space-y-1">
            <label className="font-semibold text-neutral-800">
              Service Name <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Post-Operative Home Assistance"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white"
            />
            {errors.name && <p className="text-[11px] text-rose-600">{errors.name}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-semibold text-neutral-800">Service Category</label>
              <input
                type="text"
                placeholder="e.g. Clinical Nursing, Elderly Care, Rehab"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-neutral-800">Required Staff Cadre</label>
              <select
                value={requiredStaffType}
                onChange={(e) => setRequiredStaffType(e.target.value as StaffType)}
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white"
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
                placeholder="850"
                value={baseRateINR}
                onChange={(e) => setBaseRateINR(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white font-mono tabular-nums"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-neutral-800">Duration (Minutes)</label>
              <input
                type="number"
                placeholder="60"
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white font-mono tabular-nums"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-neutral-800">Billing Model</label>
              <select
                value={billingType}
                onChange={(e) => setBillingType(e.target.value as any)}
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white"
              >
                <option value="per_visit">Per Visit</option>
                <option value="daily">Daily</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="font-semibold text-neutral-800">
              Service Description & Scope of Work <span className="text-rose-600">*</span>
            </label>
            <textarea
              rows={3}
              placeholder="Describe clinical procedures, equipment handled, and patient suitability..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white"
            />
            {errors.description && <p className="text-[11px] text-rose-600">{errors.description}</p>}
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="isActiveSrv"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="w-4 h-4 accent-teal-800 rounded cursor-pointer"
            />
            <label htmlFor="isActiveSrv" className="font-medium text-neutral-800 cursor-pointer">
              Active & Available for Booking
            </label>
          </div>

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
              className="px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-lg shadow-xs transition-colors"
            >
              {initialService ? 'Save Service' : 'Create Service'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
