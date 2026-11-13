import React, { useState } from 'react';
import { StaffMember, StaffType, StaffStatus } from '../../types';
import { validateIndianPhone, validateEmail } from '../../services/validation';
import { X } from 'lucide-react';

interface StaffModalProps {
  initialStaff?: StaffMember | null;
  onClose: () => void;
  onSave: (staffData: Omit<StaffMember, 'id' | 'joinedDate' | 'assignedAppointmentsCount' | 'leaveDates'> & { id?: string }) => Promise<void> | void;
}

export const StaffModal: React.FC<StaffModalProps> = ({
  initialStaff,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState(initialStaff?.name || '');
  const [email, setEmail] = useState(initialStaff?.email || '');
  const [phone, setPhone] = useState(initialStaff?.phone || '+91 ');
  const [type, setType] = useState<StaffType>(initialStaff?.type || 'Nurse');
  const [skillsInput, setSkillsInput] = useState(
    initialStaff?.skills?.join(', ') || 'Wound Care, Vitals Monitoring, Catheterization'
  );
  const [status, setStatus] = useState<StaffStatus>(initialStaff?.status || 'Active');
  const [experienceYears, setExperienceYears] = useState(initialStaff?.experienceYears?.toString() || '4');
  const [rating, setRating] = useState(initialStaff?.rating?.toString() || '4.8');
  const [shift, setShift] = useState(initialStaff?.shift || 'Morning (08:00 - 14:00)');
  const [city, setCity] = useState(initialStaff?.city || 'Bengaluru');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};

    if (!name.trim()) errs.name = 'Staff name is required.';

    const phoneCheck = validateIndianPhone(phone);
    if (!phoneCheck.valid) {
      errs.phone = phoneCheck.error || 'Valid 10-digit Indian mobile number is required.';
    }

    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) {
      errs.email = emailCheck.error || 'Valid email address is required.';
    }

    const expNum = Number(experienceYears);
    if (isNaN(expNum) || expNum < 0 || expNum > 60) {
      errs.experienceYears = 'Experience must be a valid number of years.';
    }

    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    const skills = skillsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setSubmitting(true);
    try {
      await onSave({
        id: initialStaff?.id,
        name,
        email,
        phone: phoneCheck.formatted,
        type,
        skills,
        status,
        experienceYears: Number(experienceYears) || 3,
        rating: Number(rating) || 4.8,
        shift,
        city,
      });
      onClose();
    } catch (err) {
      setErrors({ submit: err instanceof Error ? err.message : 'Unable to save staff profile.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
      <div className="bg-white border border-neutral-200 rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-4 border-b border-neutral-100">
          <div>
            <h2 className="text-base font-bold text-neutral-900">
              {initialStaff ? 'Edit Staff Member' : 'Add New Healthcare Staff'}
            </h2>
            <p className="text-xs text-neutral-500">
              Register nurses, caregivers, physiotherapists, and attendants.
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
              Full Name <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Sister Mary Kurian"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white"
            />
            {errors.name && <p className="text-[11px] text-rose-600">{errors.name}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-semibold text-neutral-800">Staff Role / Cadre</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as StaffType)}
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white"
              >
                <option value="Nurse">Nurse (RN / GNM)</option>
                <option value="Caregiver">Caregiver (Geriatric / General)</option>
                <option value="Physiotherapist">Physiotherapist (BPT / MPT)</option>
                <option value="Patient attendant">Patient attendant (Bedside)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-neutral-800">Operational Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as StaffStatus)}
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white"
              >
                <option value="Active">Active & Deployable</option>
                <option value="On Leave">On Leave</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-semibold text-neutral-800">
                Phone Number <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                placeholder="+91 98450 XXXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white"
              />
              {errors.phone && <p className="text-[11px] text-rose-600">{errors.phone}</p>}
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-neutral-800">
                Email Address <span className="text-rose-600">*</span>
              </label>
              <input
                type="email"
                placeholder="staff@caresaathi.in"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white"
              />
              {errors.email && <p className="text-[11px] text-rose-600">{errors.email}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-semibold text-neutral-800">Assigned Shift Schedule</label>
              <select
                value={shift}
                onChange={(e) => setShift(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white"
              >
                <option value="Morning (08:00 - 14:00)">Morning (08:00 - 14:00)</option>
                <option value="Evening (14:00 - 20:00)">Evening (14:00 - 20:00)</option>
                <option value="Full Day (08:00 - 20:00)">Full Day (08:00 - 20:00)</option>
                <option value="Night (20:00 - 08:00)">Night (20:00 - 08:00)</option>
                <option value="Flexible (09:00 - 18:00)">Flexible (09:00 - 18:00)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-neutral-800">Experience (Years)</label>
              <input
                type="number"
                value={experienceYears}
                onChange={(e) => setExperienceYears(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="font-semibold text-neutral-800">
              Clinical & Practical Skills (comma-separated)
            </label>
            <input
              type="text"
              placeholder="e.g. Wound Care, Tracheostomy, Post-Stroke Rehab, Catheter Care"
              value={skillsInput}
              onChange={(e) => setSkillsInput(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white"
            />
          </div>

          {errors.submit && (
            <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-[11px]">
              {errors.submit}
            </div>
          )}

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
              className="px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-lg shadow-xs transition-colors disabled:opacity-60"
            >
              {submitting ? 'Saving...' : initialStaff ? 'Save Changes' : 'Register Staff'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
