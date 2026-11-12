import React, { useState } from 'react';
import { Patient, PatientStatus, ServiceItem } from '../../types';
import { validateIndianPhone, validateIndianPincode } from '../../services/storageService';
import { X, Plus, Trash2 } from 'lucide-react';

interface PatientFormModalProps {
  initialPatient?: Patient | null;
  services: ServiceItem[];
  onClose: () => void;
  onSave: (patientData: Omit<Patient, 'id' | 'registeredDate'> & { id?: string }) => void;
}

export const PatientFormModal: React.FC<PatientFormModalProps> = ({
  initialPatient,
  services,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState(initialPatient?.name || '');
  const [age, setAge] = useState(initialPatient?.age?.toString() || '70');
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other'>(initialPatient?.gender || 'Male');
  const [phone, setPhone] = useState(initialPatient?.phone || '+91 ');
  const [contactPerson, setContactPerson] = useState(initialPatient?.contactPerson || '');
  const [contactPersonRelation, setContactPersonRelation] = useState(initialPatient?.contactPersonRelation || 'Son');
  const [contactPersonPhone, setContactPersonPhone] = useState(initialPatient?.contactPersonPhone || '+91 ');
  const [address, setAddress] = useState(initialPatient?.address || '');
  const [locality, setLocality] = useState(initialPatient?.locality || 'Koramangala');
  const [city, setCity] = useState(initialPatient?.city || 'Bengaluru');
  const [pincode, setPincode] = useState(initialPatient?.pincode || '560034');
  const [landmark, setLandmark] = useState(initialPatient?.landmark || '');
  const [medicalConditionsInput, setMedicalConditionsInput] = useState(
    initialPatient?.medicalConditions?.join(', ') || 'Hypertension, Diabetes'
  );
  const [allergies, setAllergies] = useState(initialPatient?.allergies || 'None');
  const [selectedServices, setSelectedServices] = useState<string[]>(
    initialPatient?.servicesRequested || [services[0]?.name || 'Home Nursing & Wound Care']
  );
  const [status, setStatus] = useState<PatientStatus>(initialPatient?.status || 'Active');
  const [notes, setNotes] = useState(initialPatient?.notes || '');
  const [emergencyName, setEmergencyName] = useState(initialPatient?.emergencyContact?.name || '');
  const [emergencyRelation, setEmergencyRelation] = useState(initialPatient?.emergencyContact?.relation || '');
  const [emergencyPhone, setEmergencyPhone] = useState(initialPatient?.emergencyContact?.phone || '');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const toggleService = (srvName: string) => {
    if (selectedServices.includes(srvName)) {
      setSelectedServices(selectedServices.filter((s) => s !== srvName));
    } else {
      setSelectedServices([...selectedServices, srvName]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};

    if (!name.trim()) errs.name = 'Patient name is required.';
    
    // Strict Indian mobile phone validation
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

    const ageNum = Number(age);
    if (isNaN(ageNum) || ageNum < 1 || ageNum > 120) {
      errs.age = 'Age must be between 1 and 120 years.';
    }

    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    const conditions = medicalConditionsInput
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);

    onSave({
      id: initialPatient?.id,
      name,
      age: Number(age) || 65,
      gender,
      phone,
      contactPerson,
      contactPersonRelation,
      contactPersonPhone,
      address,
      locality,
      city,
      pincode,
      landmark,
      medicalConditions: conditions,
      allergies,
      servicesRequested: selectedServices,
      status,
      notes,
      emergencyContact: {
        name: emergencyName || contactPerson,
        relation: emergencyRelation || contactPersonRelation,
        phone: emergencyPhone || contactPersonPhone,
      },
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
      <div className="bg-white border border-neutral-200 rounded-xl shadow-xl w-full max-w-2xl max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-neutral-100">
          <div>
            <h2 className="text-base font-bold text-neutral-900">
              {initialPatient ? 'Edit Patient Record' : 'Register New Patient'}
            </h2>
            <p className="text-xs text-neutral-500">
              Enter patient medical history, address, emergency contact, and requested care plans.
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
          {/* Personal Info */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 space-y-1">
              <label className="font-semibold text-neutral-800">
                Full Name <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                placeholder="e.g. Col. Pradeep Menon (Retd.)"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white focus:outline-hidden focus:ring-1 focus:ring-teal-700"
              />
              {errors.name && <p className="text-[11px] text-rose-600">{errors.name}</p>}
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-neutral-800">Age</label>
              <input
                type="number"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="font-semibold text-neutral-800">Gender</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as any)}
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>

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
              <label className="font-semibold text-neutral-800">Account Status</label>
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

          {/* Contact Person Details */}
          <div className="p-3.5 bg-neutral-50 border border-neutral-200/80 rounded-lg space-y-3">
            <div className="font-semibold text-neutral-800">Primary Family Contact / Care Coordinator</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] text-neutral-600">Contact Person Name</label>
                <input
                  type="text"
                  placeholder="e.g. Rahul Menon"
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
                <label className="text-[11px] text-neutral-600">Contact Phone</label>
                <input
                  type="text"
                  placeholder="+91 98201 XXXXX"
                  value={contactPersonPhone}
                  onChange={(e) => setContactPersonPhone(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs border border-neutral-300 rounded-md bg-white"
                />
              </div>
            </div>
          </div>

          {/* Address */}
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

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] text-neutral-600">Locality</label>
                <input
                  type="text"
                  placeholder="e.g. Koramangala 4th Block"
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
                  placeholder="560034"
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs border border-neutral-300 rounded-md bg-white"
                />
              </div>
            </div>
          </div>

          {/* Medical Conditions & Allergies */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-semibold text-neutral-800">
                Medical Conditions (comma-separated)
              </label>
              <input
                type="text"
                placeholder="e.g. Post-Knee Replacement, Hypertension, Parkinson"
                value={medicalConditionsInput}
                onChange={(e) => setMedicalConditionsInput(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-neutral-800">
                Known Drug / Environmental Allergies
              </label>
              <input
                type="text"
                placeholder="e.g. Penicillin, Sulfa, Dust"
                value={allergies}
                onChange={(e) => setAllergies(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white"
              />
            </div>
          </div>

          {/* Services Requested Checkboxes */}
          <div className="space-y-1.5">
            <label className="font-semibold text-neutral-800">
              Services Requested
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 bg-neutral-50 border border-neutral-200/80 rounded-lg">
              {services.map((srv) => (
                <label key={srv.id} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedServices.includes(srv.name)}
                    onChange={() => toggleService(srv.name)}
                    className="w-3.5 h-3.5 accent-teal-800 rounded"
                  />
                  <span className="text-neutral-800">{srv.name}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Clinical Notes */}
          <div className="space-y-1">
            <label className="font-semibold text-neutral-800">
              Operational Notes & Special Instructions
            </label>
            <textarea
              rows={2}
              placeholder="e.g. Walker dependent, morning tea preference, elevator availability..."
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
              className="px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-lg shadow-xs transition-colors"
            >
              {initialPatient ? 'Save Changes' : 'Register Patient'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
