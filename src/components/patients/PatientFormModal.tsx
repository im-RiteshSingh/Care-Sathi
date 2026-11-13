import React, { useState } from 'react';
import { Patient, PatientStatus, ServiceItem } from '../../types';
import { validateIndianPhone, validateIndianPincode } from '../../services/validation';
import { X } from 'lucide-react';

interface PatientFormModalProps {
  initialPatient?: Patient | null;
  services: ServiceItem[];
  onClose: () => void;
  onSave: (patientData: Omit<Patient, 'id' | 'registeredDate'> & { id?: string }) => Promise<void> | void;
}

export const PatientFormModal: React.FC<PatientFormModalProps> = ({
  initialPatient,
  services,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState(initialPatient?.name || '');
  const [phone, setPhone] = useState(initialPatient?.phone || '+91 ');
  const [contactPerson, setContactPerson] = useState(initialPatient?.contactPerson || '');
  const [contactPersonRelation, setContactPersonRelation] = useState(initialPatient?.contactPersonRelation || 'Son');
  const [contactPersonPhone, setContactPersonPhone] = useState(initialPatient?.contactPersonPhone || '+91 ');
  const [address, setAddress] = useState(initialPatient?.address || '');
  const [locality, setLocality] = useState(initialPatient?.locality || '');
  const [city, setCity] = useState(initialPatient?.city || 'Bengaluru');
  const [pincode, setPincode] = useState(initialPatient?.pincode || '');
  const [landmark, setLandmark] = useState(initialPatient?.landmark || '');
  const [selectedServices, setSelectedServices] = useState<string[]>(
    initialPatient?.servicesRequested || (services[0]?.name ? [services[0].name] : [])
  );
  const [status, setStatus] = useState<PatientStatus>(initialPatient?.status || 'Active');
  const [notes, setNotes] = useState(initialPatient?.notes || '');
  const [emergencyName, setEmergencyName] = useState(initialPatient?.emergencyContact?.name || '');
  const [emergencyRelation, setEmergencyRelation] = useState(initialPatient?.emergencyContact?.relation || '');
  const [emergencyPhone, setEmergencyPhone] = useState(initialPatient?.emergencyContact?.phone || '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const toggleService = (srvName: string) => {
    if (selectedServices.includes(srvName)) {
      setSelectedServices(selectedServices.filter((s) => s !== srvName));
    } else {
      setSelectedServices([...selectedServices, srvName]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};

    if (!name.trim()) errs.name = 'Patient name is required.';

    const phoneCheck = validateIndianPhone(phone);
    if (!phoneCheck.valid) {
      errs.phone = phoneCheck.error || 'Enter a valid 10-digit Indian mobile number.';
    }

    if (!address.trim()) errs.address = 'Service address is required.';
    if (!contactPerson.trim()) errs.contactPerson = 'Primary family contact person is required.';

    if (pincode.trim()) {
      const pinCheck = validateIndianPincode(pincode);
      if (!pinCheck.valid) {
        errs.pincode = pinCheck.error || 'Valid 6-digit PIN code required.';
      }
    }

    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    setSubmitting(true);
    try {
      await onSave({
        id: initialPatient?.id,
        name: name.trim(),
        phone: phoneCheck.formatted,
        contactPerson: contactPerson.trim(),
        contactPersonRelation: contactPersonRelation.trim() || 'Family',
        contactPersonPhone: contactPersonPhone.trim(),
        address: address.trim(),
        locality: locality.trim(),
        city: city.trim(),
        pincode: pincode.trim(),
        landmark: landmark.trim() || undefined,
        servicesRequested: selectedServices,
        status,
        notes: notes.trim() || undefined,
        emergencyContact: {
          name: emergencyName.trim() || contactPerson.trim(),
          relation: emergencyRelation.trim() || contactPersonRelation.trim() || 'Family',
          phone: emergencyPhone.trim() || contactPersonPhone.trim() || phoneCheck.formatted,
        },
      });
      onClose();
    } catch (err) {
      setErrors({ submit: err instanceof Error ? err.message : 'Failed to save patient record.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
      <div className="bg-white border border-neutral-200 rounded-xl shadow-xl w-full max-w-2xl max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-neutral-100">
          <div>
            <h2 className="text-base font-bold text-neutral-900">
              {initialPatient ? 'Edit Patient Operational Record' : 'Register New Patient'}
            </h2>
            <p className="text-xs text-neutral-500">
              Capture operational intake details: contact numbers, family coordinator, service address, and scheduling notes.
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
        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          {errors.submit && (
            <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-xs">
              {errors.submit}
            </div>
          )}

          {/* Core Patient Info */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="font-semibold text-neutral-800">
                Patient Name <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                placeholder="e.g. Anand Kumar"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white focus:outline-hidden focus:ring-1 focus:ring-teal-700"
              />
              {errors.name && <p className="text-[11px] text-rose-600">{errors.name}</p>}
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-neutral-800">
                Contact Number <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                placeholder="+91 98450 XXXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white font-mono"
              />
              {errors.phone && <p className="text-[11px] text-rose-600">{errors.phone}</p>}
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-neutral-800">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as PatientStatus)}
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white"
              >
                <option value="Active">Active</option>
                <option value="On-hold">On-hold</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>

          {/* Primary Family Contact */}
          <div className="p-3.5 bg-neutral-50 border border-neutral-200/80 rounded-lg space-y-3">
            <div className="font-semibold text-neutral-800">Family Contact / Coordinator</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] text-neutral-600">Contact Person Name *</label>
                <input
                  type="text"
                  placeholder="Family coordinator name"
                  value={contactPerson}
                  onChange={(e) => setContactPerson(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs border border-neutral-300 rounded-md bg-white"
                />
                {errors.contactPerson && <p className="text-[11px] text-rose-600">{errors.contactPerson}</p>}
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-neutral-600">Relationship</label>
                <input
                  type="text"
                  placeholder="e.g. Son / Daughter"
                  value={contactPersonRelation}
                  onChange={(e) => setContactPersonRelation(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs border border-neutral-300 rounded-md bg-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-neutral-600">Family Contact Phone</label>
                <input
                  type="text"
                  placeholder="+91 98XXX XXXXX"
                  value={contactPersonPhone}
                  onChange={(e) => setContactPersonPhone(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs border border-neutral-300 rounded-md bg-white font-mono"
                />
              </div>
            </div>
          </div>

          {/* Emergency Contact */}
          <div className="p-3.5 bg-rose-50/40 border border-rose-200/70 rounded-lg space-y-3">
            <div className="font-semibold text-neutral-800">Emergency Contact (Optional — defaults to Family Contact)</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                placeholder="Emergency contact name"
                value={emergencyName}
                onChange={(e) => setEmergencyName(e.target.value)}
                className="w-full px-3 py-1.5 text-xs border border-neutral-300 rounded-md bg-white"
              />
              <input
                type="text"
                placeholder="Relationship"
                value={emergencyRelation}
                onChange={(e) => setEmergencyRelation(e.target.value)}
                className="w-full px-3 py-1.5 text-xs border border-neutral-300 rounded-md bg-white"
              />
              <input
                type="text"
                placeholder="Emergency phone"
                value={emergencyPhone}
                onChange={(e) => setEmergencyPhone(e.target.value)}
                className="w-full px-3 py-1.5 text-xs border border-neutral-300 rounded-md bg-white font-mono"
              />
            </div>
          </div>

          {/* Service Address */}
          <div className="space-y-2">
            <div className="space-y-1">
              <label className="font-semibold text-neutral-800">
                Service Address <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                placeholder="House / Flat No., Apartment Name, Street"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white"
              />
              {errors.address && <p className="text-[11px] text-rose-600">{errors.address}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] text-neutral-600">Locality</label>
                <input
                  type="text"
                  placeholder="e.g. Indiranagar"
                  value={locality}
                  onChange={(e) => setLocality(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs border border-neutral-300 rounded-md bg-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-neutral-600">City</label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs border border-neutral-300 rounded-md bg-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-neutral-600">Pincode</label>
                <input
                  type="text"
                  placeholder="560038"
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs border border-neutral-300 rounded-md bg-white font-mono"
                />
                {errors.pincode && <p className="text-[11px] text-rose-600">{errors.pincode}</p>}
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-neutral-600">Landmark</label>
                <input
                  type="text"
                  placeholder="Near park / gate"
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs border border-neutral-300 rounded-md bg-white"
                />
              </div>
            </div>
          </div>

          {/* Required Service Type */}
          <div className="space-y-1.5">
            <label className="font-semibold text-neutral-800">
              Required Service Type
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 bg-neutral-50 border border-neutral-200/80 rounded-lg">
              {services.length === 0 ? (
                <span className="text-neutral-500">No services configured yet.</span>
              ) : (
                services.map((srv) => (
                  <label key={srv.id} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedServices.includes(srv.name)}
                      onChange={() => toggleService(srv.name)}
                      className="w-3.5 h-3.5 accent-teal-800 rounded"
                    />
                    <span className="text-neutral-800">{srv.name}</span>
                  </label>
                ))
              )}
            </div>
          </div>

          {/* Scheduling Notes */}
          <div className="space-y-1">
            <label className="font-semibold text-neutral-800">
              Scheduling & Access Notes
            </label>
            <textarea
              rows={2}
              placeholder="e.g. Preferred morning visit slot, apartment security gate instructions, lift access..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white"
            />
          </div>

          {/* Footer Actions */}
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
              {submitting ? 'Saving...' : initialPatient ? 'Save Changes' : 'Register Patient'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
