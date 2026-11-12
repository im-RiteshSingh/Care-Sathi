import React, { useState } from 'react';
import { UserSession, UserRole } from '../../types';
import { storageService, AUTH_ACCOUNTS, AGENCIES } from '../../services/storageService';
import { 
  ShieldCheck, 
  UserCheck, 
  UserCircle2, 
  Building2, 
  Lock, 
  Mail, 
  AlertCircle, 
  CheckCircle2, 
  X,
  Key,
  Shield,
  Clock
} from 'lucide-react';

interface AuthModalProps {
  currentSession: UserSession | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (session: UserSession) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  currentSession,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!isOpen && currentSession) return null;

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const result = storageService.login(email, password);
      if (result.success && result.session) {
        onSuccess(result.session);
        onClose();
      } else {
        setError(result.error || 'Authentication failed. Please verify credentials.');
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickSelect = (acc: typeof AUTH_ACCOUNTS[0]) => {
    setEmail(acc.email);
    setPassword(acc.password);
    setError(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white border border-neutral-200 rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in my-8">
        {/* Header */}
        <div className="p-5 bg-teal-900 text-white flex items-start justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-teal-800 border border-teal-700 flex items-center justify-center font-bold text-xs text-white">
                CS
              </div>
              <span className="text-base font-bold tracking-tight">CareSaathi Authentication</span>
            </div>
            <p className="text-xs text-teal-200">
              Role-Based Access Control & Agency-Isolated Homecare Portal
            </p>
          </div>
          {currentSession && (
            <button
              type="button"
              onClick={onClose}
              className="p-1 text-teal-300 hover:text-white rounded-lg hover:bg-teal-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Content Body */}
        <div className="p-5 space-y-5 text-xs">
          {/* Notice Banner */}
          <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-xl space-y-1.5 text-neutral-600">
            <div className="flex items-center gap-1.5 font-semibold text-neutral-900 text-xs">
              <ShieldCheck className="w-4 h-4 text-teal-800" />
              <span>Production Security & Tenant Isolation</span>
            </div>
            <p className="text-[11px] leading-relaxed">
              Every data query strictly verifies the authenticated user's active session, agency tenant ID, and assigned role privileges.
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleLoginSubmit} className="space-y-3.5">
            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span className="text-xs font-medium">{error}</span>
              </div>
            )}

            <div className="space-y-1">
              <label className="font-semibold text-neutral-800 flex items-center justify-between">
                <span>Account Email</span>
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-neutral-400 absolute left-3 top-2.5" />
                <input
                  type="email"
                  required
                  placeholder="e.g. owner@aarogya.in"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white focus:outline-hidden focus:ring-1 focus:ring-teal-700"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-neutral-800 flex items-center justify-between">
                <span>Account Password</span>
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-neutral-400 absolute left-3 top-2.5" />
                <input
                  type="password"
                  required
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white focus:outline-hidden focus:ring-1 focus:ring-teal-700 font-mono"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[44px] py-2.5 px-4 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
            >
              <Key className="w-4 h-4" />
              <span>{loading ? 'Authenticating...' : 'Sign In to Agency Portal'}</span>
            </button>
          </form>

          {/* 1-Click Verification / Test Credentials Picker */}
          <div className="space-y-2 pt-2 border-t border-neutral-100">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-neutral-800">
                Test Accounts & Role Permissions:
              </span>
              <span className="text-neutral-400">Tap to populate</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {AUTH_ACCOUNTS.map((acc) => {
                const isSelected = email === acc.email;
                return (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => handleQuickSelect(acc)}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'border-teal-700 bg-teal-50/60 ring-1 ring-teal-600'
                        : 'border-neutral-200 bg-white hover:bg-neutral-50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-neutral-900 text-xs">
                        {acc.role}
                      </span>
                      <span className="text-[10px] font-mono text-neutral-500 bg-neutral-100 px-1 py-0.2 rounded">
                        {acc.agencyName.split(' ')[0]}
                      </span>
                    </div>
                    <div className="text-[11px] font-medium text-teal-800 mt-0.5 truncate">
                      {acc.name}
                    </div>
                    <div className="text-[10px] text-neutral-500 font-mono truncate mt-0.5">
                      {acc.email} · {acc.password}
                    </div>
                    <div className="text-[9px] text-neutral-400 mt-0.5 truncate">
                      {acc.designation}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Session Expiry Policy */}
          <div className="flex items-center justify-between text-[10px] text-neutral-500 pt-1">
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3 text-neutral-400" />
              <span>Session Duration: 8 Hours with Token Invalidation</span>
            </span>
            <span>AES Token Verification</span>
          </div>
        </div>
      </div>
    </div>
  );
};
