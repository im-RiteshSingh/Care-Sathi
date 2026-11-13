import React, { useState, useEffect } from 'react';
import { AgencySettings } from '../../types';
import { validateGSTIN, validateEmail } from '../../services/validation';
import {
  Building2,
  Phone,
  Bell,
  CheckCircle2,
  Database,
  Save,
  AlertCircle,
} from 'lucide-react';

interface SettingsViewProps {
  settings: AgencySettings;
  onSaveSettings: (settings: AgencySettings) => Promise<void> | void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onSaveSettings,
}) => {
  const [formData, setFormData] = useState<AgencySettings>(settings);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setFormData(settings);
  }, [settings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSaveSuccess(false);

    if (!formData.agencyName.trim()) {
      setErrorMsg('Agency trading name is required.');
      return;
    }
    if (formData.contactEmail.trim()) {
      const emailCheck = validateEmail(formData.contactEmail);
      if (!emailCheck.valid) {
        setErrorMsg(emailCheck.error || 'Enter a valid operations email.');
        return;
      }
    }
    if (formData.gstin.trim()) {
      const gstCheck = validateGSTIN(formData.gstin);
      if (!gstCheck.valid) {
        setErrorMsg(gstCheck.error || 'Invalid GSTIN format.');
        return;
      }
    }

    setSaving(true);
    try {
      await onSaveSettings(formData);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save agency settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      {/* Top Banner */}
      <div className="p-4 bg-white border border-neutral-200 rounded-xl shadow-xs">
        <h1 className="text-xl font-bold text-neutral-900 tracking-tight">
          Agency Settings & System Configuration
        </h1>
        <p className="text-xs text-neutral-500 mt-0.5">
          Manage your homecare organization credentials, helpline details, and dispatch preferences. Restricted to Agency Owner.
        </p>
      </div>

      {saveSuccess && (
        <div className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>Agency settings saved to Cloud Firestore successfully.</span>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-2 p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs font-medium">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
          <span>{errorMsg}</span>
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
                Agency Trading Name *
              </label>
              <input
                type="text"
                required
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
                Agency Registration Number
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
                onChange={(e) => setFormData({ ...formData, gstin: e.target.value.toUpperCase() })}
                placeholder="e.g. 29ABCDE1234F1Z5"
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
                Office Phone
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
                <span className="font-semibold text-neutral-900">SMS shift notification preference</span>
                <p className="text-neutral-500 text-[11px]">Track agency preference for caregiver visit assignment SMS notifications.</p>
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
                <span className="font-semibold text-neutral-900">WhatsApp family reminder preference</span>
                <p className="text-neutral-500 text-[11px]">Track preference for family reminders before scheduled arrival.</p>
              </div>
            </label>
          </div>
        </div>

        {/* Save Bar */}
        <div className="flex items-center justify-end">
          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 disabled:opacity-60 rounded-lg shadow-xs transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Agency Settings'}</span>
          </button>
        </div>
      </form>

      {/* Multi-Tenant Security Summary */}
      <div className="bg-white border border-neutral-200 rounded-xl shadow-xs p-5 space-y-3">
        <div className="flex items-center gap-2 border-b border-neutral-100 pb-3">
          <Database className="w-4 h-4 text-teal-800" />
          <h2 className="text-sm font-bold text-neutral-900">
            Multi-Tenant Cloud Firestore & Security Rules
          </h2>
        </div>

        <div className="space-y-2 text-xs text-neutral-600 leading-relaxed">
          <p>
            Agency Tenant ID: <code className="bg-neutral-100 px-1.5 py-0.5 rounded font-mono text-neutral-800">{settings.agencyId}</code>
          </p>
          <p>
            All agency patients, staff profiles, appointments, invitations, and audit trails are permanently stored in Cloud Firestore and strictly isolated by <code className="bg-neutral-100 px-1 py-0.5 rounded text-neutral-800">agencyId</code> via Firestore Security Rules and backend verification.
          </p>
        </div>
      </div>
    </div>
  );
};
