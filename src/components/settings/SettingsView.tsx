import React, { useState } from 'react';
import { AgencySettings } from '../../types';
import { storageService } from '../../services/storageService';
import { 
  Building2, 
  Phone, 
  Mail, 
  MapPin, 
  FileText, 
  Bell, 
  RotateCcw, 
  CheckCircle2, 
  Database,
  ShieldCheck,
  Save
} from 'lucide-react';

interface SettingsViewProps {
  settings: AgencySettings;
  onSaveSettings: (settings: AgencySettings) => void;
  onResetData: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onSaveSettings,
  onResetData,
}) => {
  const [formData, setFormData] = useState<AgencySettings>(settings);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [resetConfirm, setResetConfirm] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings(formData);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  return (
    <div className="max-w-4xl space-y-6">
      {/* Top Banner */}
      <div className="p-4 bg-white border border-neutral-200 rounded-xl shadow-xs">
        <h1 className="text-xl font-bold text-neutral-900 tracking-tight">
          Agency Settings & System Configuration
        </h1>
        <p className="text-xs text-neutral-500 mt-0.5">
          Manage your homecare organization credentials, dispatch policies, and data synchronization.
        </p>
      </div>

      {saveSuccess && (
        <div className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>Agency settings updated successfully.</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Agency Legal & Operational Identity */}
        <div className="bg-white border border-neutral-200 rounded-xl shadow-xs p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-neutral-100 pb-3">
            <Building2 className="w-4 h-4 text-teal-800" />
            <h2 className="text-sm font-bold text-neutral-900">
              Agency Information
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1">
              <label className="font-semibold text-neutral-800">
                Agency Trading Name
              </label>
              <input
                type="text"
                value={formData.agencyName}
                onChange={(e) => setFormData({ ...formData, agencyName: e.target.value })}
                className="w-full px-3 py-2 border border-neutral-300 rounded-lg bg-white"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-neutral-800">
                Official Tagline
              </label>
              <input
                type="text"
                value={formData.tagline}
                onChange={(e) => setFormData({ ...formData, tagline: e.target.value })}
                className="w-full px-3 py-2 border border-neutral-300 rounded-lg bg-white"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-neutral-800">
                Clinical Registration Number
              </label>
              <input
                type="text"
                value={formData.registrationNumber}
                onChange={(e) => setFormData({ ...formData, registrationNumber: e.target.value })}
                className="w-full px-3 py-2 border border-neutral-300 rounded-lg bg-white font-mono"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-neutral-800">
                GSTIN / Tax Registration
              </label>
              <input
                type="text"
                value={formData.gstin}
                onChange={(e) => setFormData({ ...formData, gstin: e.target.value })}
                className="w-full px-3 py-2 border border-neutral-300 rounded-lg bg-white font-mono"
              />
            </div>
          </div>
        </div>

        {/* Contact & Emergency Desk */}
        <div className="bg-white border border-neutral-200 rounded-xl shadow-xs p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-neutral-100 pb-3">
            <Phone className="w-4 h-4 text-teal-800" />
            <h2 className="text-sm font-bold text-neutral-900">
              Operations & Emergency Helpline
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="space-y-1">
              <label className="font-semibold text-neutral-800">
                Operations Email
              </label>
              <input
                type="email"
                value={formData.contactEmail}
                onChange={(e) => setFormData({ ...formData, contactEmail: e.target.value })}
                className="w-full px-3 py-2 border border-neutral-300 rounded-lg bg-white"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-neutral-800">
                Office Landline
              </label>
              <input
                type="text"
                value={formData.contactPhone}
                onChange={(e) => setFormData({ ...formData, contactPhone: e.target.value })}
                className="w-full px-3 py-2 border border-neutral-300 rounded-lg bg-white"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-neutral-800">
                24/7 Patient Emergency Hotline
              </label>
              <input
                type="text"
                value={formData.emergencyHotline}
                onChange={(e) => setFormData({ ...formData, emergencyHotline: e.target.value })}
                className="w-full px-3 py-2 border border-neutral-300 rounded-lg bg-white font-semibold text-rose-700"
              />
            </div>

            <div className="sm:col-span-2 space-y-1">
              <label className="font-semibold text-neutral-800">
                Headquarters Address
              </label>
              <input
                type="text"
                value={formData.headquarters}
                onChange={(e) => setFormData({ ...formData, headquarters: e.target.value })}
                className="w-full px-3 py-2 border border-neutral-300 rounded-lg bg-white"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-neutral-800">
                Operating City & State
              </label>
              <input
                type="text"
                value={formData.city}
                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                className="w-full px-3 py-2 border border-neutral-300 rounded-lg bg-white"
              />
            </div>
          </div>
        </div>

        {/* Dispatch & Automated Reminders */}
        <div className="bg-white border border-neutral-200 rounded-xl shadow-xs p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-neutral-100 pb-3">
            <Bell className="w-4 h-4 text-teal-800" />
            <h2 className="text-sm font-bold text-neutral-900">
              Notification & Dispatch Preferences
            </h2>
          </div>

          <div className="space-y-3 text-xs">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.smsNotifications}
                onChange={(e) => setFormData({ ...formData, smsNotifications: e.target.checked })}
                className="w-4 h-4 accent-teal-800 rounded"
              />
              <div>
                <span className="font-semibold text-neutral-900">Send SMS shift alerts to Caregivers</span>
                <p className="text-neutral-500 text-[11px]">Notify field nurses and attendants when new visits are dispatched.</p>
              </div>
            </label>

            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.whatsappAlerts}
                onChange={(e) => setFormData({ ...formData, whatsappAlerts: e.target.checked })}
                className="w-4 h-4 accent-teal-800 rounded"
              />
              <div>
                <span className="font-semibold text-neutral-900">Send WhatsApp visit reminders to Patient Family</span>
                <p className="text-neutral-500 text-[11px]">Automatically message family coordinators 2 hours before scheduled home arrival.</p>
              </div>
            </label>
          </div>
        </div>

        {/* Save Bar */}
        <div className="flex items-center justify-end">
          <button
            type="submit"
            className="flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-lg shadow-xs transition-colors"
          >
            <Save className="w-4 h-4" />
            <span>Save Agency Settings</span>
          </button>
        </div>
      </form>

      {/* Demo Data Management & Architecture Note */}
      <div className="bg-white border border-neutral-200 rounded-xl shadow-xs p-5 space-y-4">
        <div className="flex items-center gap-2 border-b border-neutral-100 pb-3">
          <Database className="w-4 h-4 text-teal-800" />
          <h2 className="text-sm font-bold text-neutral-900">
            Data Architecture & Prototype Sandbox
          </h2>
        </div>

        <div className="space-y-2 text-xs text-neutral-600 leading-relaxed">
          <p>
            CareSaathi is currently running with persistent browser localStorage with fully type-safe service repository models (<code className="bg-neutral-100 px-1 py-0.5 rounded text-neutral-800">/src/services/storageService.ts</code>).
          </p>
          <p>
            You can reset all data back to the original realistic Bangalore sample dataset (Col. Pradeep Menon, Kamala Devi, Harishchand Mukherjee, Sister Mary Kurian, Dr. Ananya Sen) at any time.
          </p>
        </div>

        <div className="pt-2">
          {!resetConfirm ? (
            <button
              type="button"
              onClick={() => setResetConfirm(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset to Default Realistic Sample Data</span>
            </button>
          ) : (
            <div className="flex items-center gap-3 p-3 bg-amber-50 border border-amber-300 rounded-lg text-xs">
              <span className="font-semibold text-amber-900">
                Are you sure? This will reload the default Indian homecare seed dataset.
              </span>
              <button
                type="button"
                onClick={() => {
                  onResetData();
                  setResetConfirm(false);
                }}
                className="px-3 py-1 bg-amber-800 text-white font-semibold rounded hover:bg-amber-900"
              >
                Yes, Reset Data
              </button>
              <button
                type="button"
                onClick={() => setResetConfirm(false)}
                className="text-neutral-600 hover:underline"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
