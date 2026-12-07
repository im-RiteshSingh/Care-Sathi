import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { AgencyMembership } from '../../types';
import {
  registerAgencyOwner,
  loginWithEmail,
  resendVerificationEmail,
  refreshVerifiedUser,
  sendPasswordReset,
  logoutFirebase,
  registerInvitedEmployeeAccount,
  completeOwnerOnboarding,
  acceptInvitation,
  getPendingOwnerSetup,
  formatFirebaseAuthError,
} from '../../services/firestoreService';
import { validateEmail, validateIndianPhone } from '../../services/validation';
import {
  ShieldCheck,
  Building2,
  Lock,
  Mail,
  AlertCircle,
  CheckCircle2,
  Key,
  UserPlus,
  RefreshCw,
  LogOut,
  Phone,
  MapPin,
  User as UserIcon,
  ArrowLeft,
  ShieldAlert,
  Shield,
  PauseCircle,
} from 'lucide-react';
import { PWAInstallButton } from '../common/PWAInstallButton';

export type AuthGateMode =
  | 'unauthenticated'
  | 'verify_email'
  | 'complete_owner_onboarding'
  | 'accept_invite'
  | 'deactivated'
  | 'agency_suspended';

interface AuthScreenProps {
  mode: AuthGateMode;
  firebaseUser: User | null;
  membership: AgencyMembership | null;
  inviteId: string | null;
  suspendedAgencyName?: string;
  isPlatformAdmin?: boolean;
  onOpenDeveloperConsole?: () => void;
  onOnboardingComplete: (membership: AgencyMembership) => void;
  onRefreshAuth: () => Promise<void>;
}

type PublicView = 'login' | 'register_owner' | 'forgot_password' | 'invite_register';

export const AuthScreen: React.FC<AuthScreenProps> = ({
  mode,
  firebaseUser,
  membership,
  inviteId,
  suspendedAgencyName,
  isPlatformAdmin = false,
  onOpenDeveloperConsole,
  onOnboardingComplete,
  onRefreshAuth,
}) => {
  const [publicView, setPublicView] = useState<PublicView>(inviteId ? 'invite_register' : 'login');

  // Login fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Owner Registration / Onboarding fields
  const pendingSetup = getPendingOwnerSetup();
  const [ownerName, setOwnerName] = useState(pendingSetup?.ownerName || firebaseUser?.displayName || '');
  const [agencyName, setAgencyName] = useState(pendingSetup?.agencyName || '');
  const [city, setCity] = useState(pendingSetup?.city || 'Bengaluru');
  const [phone, setPhone] = useState(pendingSetup?.phone || '+91 ');

  // Invite registration fields
  const [inviteName, setInviteName] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      await loginWithEmail(email, password);
      await onRefreshAuth();
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterOwner = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!ownerName.trim()) return setError('Owner full name is required.');
    if (!agencyName.trim()) return setError('Agency name is required.');
    if (!city.trim()) return setError('Operating city is required.');
    const phoneCheck = validateIndianPhone(phone);
    if (!phoneCheck.valid) return setError(phoneCheck.error || 'Valid phone number required.');
    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) return setError(emailCheck.error || 'Valid email address required.');
    if (password.length < 8) return setError('Password must be at least 8 characters long.');

    setLoading(true);
    try {
      await registerAgencyOwner({
        ownerName,
        email,
        password,
        agencyName,
        city,
        phone: phoneCheck.formatted,
      });
      await onRefreshAuth();
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleInviteRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!inviteName.trim()) return setError('Full name is required.');
    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) return setError(emailCheck.error || 'Enter the exact invited email address.');
    if (password.length < 8) return setError('Password must be at least 8 characters long.');

    setLoading(true);
    try {
      await registerInvitedEmployeeAccount({
        email,
        password,
        name: inviteName,
      });
      await onRefreshAuth();
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) return setError(emailCheck.error || 'Enter a valid email address.');

    setLoading(true);
    try {
      await sendPasswordReset(email);
      setSuccessMsg('Password reset link sent to your email. Please check your inbox and spam folder.');
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      await resendVerificationEmail();
      setSuccessMsg(`Verification link re-sent to ${firebaseUser?.email}.`);
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleCheckVerification = async () => {
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const updated = await refreshVerifiedUser();
      if (!updated?.emailVerified) {
        setError('Your email is not verified yet. Please click the verification link in your inbox, then try again.');
        return;
      }
      await onRefreshAuth();
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteOwnerSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!ownerName.trim() || !agencyName.trim() || !city.trim()) {
      return setError('All agency and owner fields are required.');
    }
    const phoneCheck = validateIndianPhone(phone);
    if (!phoneCheck.valid) return setError(phoneCheck.error || 'Valid 10-digit Indian mobile number required.');

    setLoading(true);
    try {
      const createdMembership = await completeOwnerOnboarding({
        ownerName,
        agencyName,
        city,
        phone: phoneCheck.formatted,
      });
      onOnboardingComplete(createdMembership);
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleAcceptInvite = async () => {
    if (!inviteId) return;
    setError(null);
    setLoading(true);
    try {
      const createdMembership = await acceptInvitation(inviteId);
      onOnboardingComplete(createdMembership);
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    setLoading(true);
    try {
      await logoutFirebase(membership);
      await onRefreshAuth();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-neutral-50 flex flex-col items-center justify-center p-4 font-sans text-neutral-900">
      <div className="bg-white border border-neutral-200 rounded-2xl shadow-xl w-full max-w-lg overflow-hidden">
        {/* Brand Header */}
        <div className="p-5 bg-teal-900 text-white flex items-center justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-teal-800 border border-teal-700 flex items-center justify-center font-bold text-sm text-white">
                CS
              </div>
              <div>
                <div className="text-base font-bold tracking-tight leading-tight">CareSaathi</div>
                <div className="text-[11px] text-teal-200">
                  Homecare Operations & Agency Access Portal
                </div>
              </div>
            </div>
          </div>

          {firebaseUser && (
            <button
              type="button"
              onClick={handleSignOut}
              disabled={loading}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-teal-100 hover:text-white bg-teal-800 hover:bg-teal-700 rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          )}
        </div>

        <div className="p-6 space-y-5 text-xs">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span className="text-xs font-medium leading-relaxed">{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <span className="text-xs font-medium leading-relaxed">{successMsg}</span>
            </div>
          )}

          {/* GATE 1: EMAIL VERIFICATION REQUIRED */}
          {mode === 'verify_email' && (
            <div className="space-y-4">
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl space-y-2 text-amber-950">
                <div className="font-bold text-sm flex items-center gap-2">
                  <Mail className="w-4 h-4 text-amber-700" />
                  <span>Verify Your Email Address</span>
                </div>
                <p className="text-xs text-amber-900 leading-relaxed">
                  We sent a verification link to <strong className="font-mono">{firebaseUser?.email}</strong>.
                  To protect patient records and enforce agency isolation, please click the link in your email before proceeding.
                </p>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={handleCheckVerification}
                  disabled={loading}
                  className="w-full min-h-[44px] py-2.5 px-4 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 disabled:opacity-60 rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                  <span>{loading ? 'Checking verification status...' : "I've Verified My Email — Continue"}</span>
                </button>

                <button
                  type="button"
                  onClick={handleResendVerification}
                  disabled={loading}
                  className="w-full py-2.5 px-4 text-xs font-semibold text-teal-900 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-xl transition-colors cursor-pointer"
                >
                  Resend Verification Email
                </button>
              </div>
            </div>
          )}

          {/* GATE 2: COMPLETE OWNER AGENCY CREATION */}
          {mode === 'complete_owner_onboarding' && (
            <form onSubmit={handleCompleteOwnerSetup} className="space-y-4">
              <div className="p-3.5 bg-teal-50 border border-teal-200 rounded-xl space-y-1">
                <div className="font-bold text-teal-950 text-sm flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-teal-800" />
                  <span>Complete Your Agency Workspace Setup</span>
                </div>
                <p className="text-[11px] text-teal-900">
                  Signed in & verified as <strong className="font-mono">{firebaseUser?.email}</strong>.
                  Confirm your agency details to provision your isolated Owner workspace.
                </p>
              </div>

              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-800">Owner Full Name *</label>
                  <input
                    type="text"
                    required
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="e.g. Arvind Swaminathan"
                    className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-neutral-800">Homecare Agency Name *</label>
                  <input
                    type="text"
                    required
                    value={agencyName}
                    onChange={(e) => setAgencyName(e.target.value)}
                    placeholder="e.g. Aarogya HomeCare Services"
                    className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-semibold text-neutral-800">Operating City *</label>
                    <input
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Bengaluru"
                      className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-neutral-800">Agency Contact Phone *</label>
                    <input
                      type="text"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98450 12345"
                      className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white font-mono"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[44px] py-2.5 px-4 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 disabled:opacity-60 rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{loading ? 'Provisioning Agency Workspace...' : 'Create Agency & Enter Dashboard'}</span>
              </button>

              {isPlatformAdmin && onOpenDeveloperConsole && (
                <div className="pt-2 border-t border-neutral-100">
                  <button
                    type="button"
                    onClick={onOpenDeveloperConsole}
                    className="w-full min-h-[42px] py-2.5 px-4 text-xs font-semibold text-teal-900 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Shield className="w-4 h-4 text-teal-800" />
                    <span>Open Developer Console</span>
                  </button>
                </div>
              )}
            </form>
          )}

          {/* GATE 3: ACCEPT EMPLOYEE INVITATION */}
          {mode === 'accept_invite' && (
            <div className="space-y-4">
              <div className="p-4 bg-teal-50 border border-teal-200 rounded-xl space-y-2">
                <div className="font-bold text-teal-950 text-sm flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-teal-800" />
                  <span>Activate Employee Invitation</span>
                </div>
                <p className="text-xs text-teal-900 leading-relaxed">
                  Authenticated as <strong className="font-mono">{firebaseUser?.email}</strong>.
                  Click below to activate invitation <code className="bg-white px-1.5 py-0.5 rounded border border-teal-200">{inviteId}</code> and link your account to your agency.
                </p>
              </div>

              <button
                type="button"
                onClick={handleAcceptInvite}
                disabled={loading}
                className="w-full min-h-[44px] py-2.5 px-4 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 disabled:opacity-60 rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{loading ? 'Activating Account...' : 'Accept Invitation & Activate Account'}</span>
              </button>
            </div>
          )}

          {/* GATE 4: DEACTIVATED ACCOUNT */}
          {mode === 'deactivated' && (
            <div className="space-y-4">
              <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl space-y-2 text-rose-900">
                <div className="font-bold text-sm flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-rose-600" />
                  <span>Account Deactivated</span>
                </div>
                <p className="text-xs leading-relaxed">
                  Your membership for <strong>{membership?.agencyName}</strong> has been marked Inactive by the Agency Owner.
                  Contact your Agency Owner if you need your access restored.
                </p>
              </div>

              {isPlatformAdmin && onOpenDeveloperConsole && (
                <button
                  type="button"
                  onClick={onOpenDeveloperConsole}
                  className="w-full min-h-[44px] py-2.5 px-4 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Shield className="w-4 h-4" />
                  <span>Open Developer Console</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleSignOut}
                disabled={loading}
                className="w-full min-h-[44px] py-2.5 px-4 text-xs font-semibold text-neutral-800 bg-neutral-100 hover:bg-neutral-200 rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          )}

          {/* GATE 4B: AGENCY WORKSPACE SUSPENDED */}
          {mode === 'agency_suspended' && (
            <div className="space-y-4">
              <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl space-y-2 text-rose-900">
                <div className="font-bold text-sm flex items-center gap-2">
                  <PauseCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>Agency Workspace Suspended</span>
                </div>
                <p className="text-xs leading-relaxed">
                  Access to <strong>{suspendedAgencyName || membership?.agencyName || 'your agency'}</strong> has been temporarily suspended by the CareSaathi platform administrator. All scheduling actions and operational changes are locked until the workspace is reactivated.
                </p>
                <p className="text-[11px] text-rose-700">
                  Please contact platform support if you believe this is an error.
                </p>
              </div>

              {isPlatformAdmin && onOpenDeveloperConsole && (
                <button
                  type="button"
                  onClick={onOpenDeveloperConsole}
                  className="w-full min-h-[44px] py-2.5 px-4 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Shield className="w-4 h-4" />
                  <span>Open Developer Console</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleSignOut}
                disabled={loading}
                className="w-full min-h-[44px] py-2.5 px-4 text-xs font-semibold text-neutral-800 bg-neutral-100 hover:bg-neutral-200 rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          )}

          {/* GATE 5: UNAUTHENTICATED LOGIN / OWNER REGISTER / INVITE REGISTER / PASSWORD RESET */}
          {mode === 'unauthenticated' && (
            <>
              {inviteId && (
                <div className="p-3 bg-teal-50 border border-teal-200 rounded-xl space-y-1 text-teal-900">
                  <div className="font-bold flex items-center gap-1.5">
                    <UserPlus className="w-4 h-4 text-teal-800" />
                    <span>Invited Team Member Activation</span>
                  </div>
                  <p className="text-[11px] leading-relaxed">
                    Create your password using the exact email address your Agency Owner or Admin invited, or sign in if you already registered.
                  </p>
                </div>
              )}

              {/* View Tabs (only Sign In & Register Agency Owner; public invite register only when ?invite= is present) */}
              {publicView !== 'forgot_password' && (
                <div className="flex p-1 bg-neutral-100 rounded-xl text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => {
                      setPublicView('login');
                      setError(null);
                      setSuccessMsg(null);
                    }}
                    className={`flex-1 py-2 px-3 rounded-lg transition-colors cursor-pointer ${
                      publicView === 'login' ? 'bg-white text-teal-900 shadow-xs' : 'text-neutral-600 hover:text-neutral-900'
                    }`}
                  >
                    Sign In
                  </button>
                  {inviteId ? (
                    <button
                      type="button"
                      onClick={() => {
                        setPublicView('invite_register');
                        setError(null);
                        setSuccessMsg(null);
                      }}
                      className={`flex-1 py-2 px-3 rounded-lg transition-colors cursor-pointer ${
                        publicView === 'invite_register' ? 'bg-white text-teal-900 shadow-xs' : 'text-neutral-600 hover:text-neutral-900'
                      }`}
                    >
                      Activate Invite
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setPublicView('register_owner');
                        setError(null);
                        setSuccessMsg(null);
                      }}
                      className={`flex-1 py-2 px-3 rounded-lg transition-colors cursor-pointer ${
                        publicView === 'register_owner' ? 'bg-white text-teal-900 shadow-xs' : 'text-neutral-600 hover:text-neutral-900'
                      }`}
                    >
                      Register Agency (Owner)
                    </button>
                  )}
                </div>
              )}

              {publicView === 'login' && (
                <form onSubmit={handleLogin} className="space-y-3.5">
                  <div className="space-y-1">
                    <label className="font-semibold text-neutral-800">Work Email</label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-neutral-400 absolute left-3 top-2.5" />
                      <input
                        type="email"
                        required
                        placeholder="name@agency.in"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white focus:outline-hidden focus:ring-1 focus:ring-teal-700"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="font-semibold text-neutral-800">Password</label>
                      <button
                        type="button"
                        onClick={() => {
                          setPublicView('forgot_password');
                          setError(null);
                          setSuccessMsg(null);
                        }}
                        className="text-[11px] font-semibold text-teal-800 hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-neutral-400 absolute left-3 top-2.5" />
                      <input
                        type="password"
                        required
                        placeholder="Enter your password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white focus:outline-hidden focus:ring-1 focus:ring-teal-700"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full min-h-[44px] py-2.5 px-4 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 disabled:opacity-60 rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Key className="w-4 h-4" />
                    <span>{loading ? 'Signing In...' : 'Sign In to CareSaathi'}</span>
                  </button>
                </form>
              )}

              {publicView === 'register_owner' && !inviteId && (
                <form onSubmit={handleRegisterOwner} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="font-semibold text-neutral-800">Owner Full Name *</label>
                      <div className="relative">
                        <UserIcon className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-2.5" />
                        <input
                          type="text"
                          required
                          value={ownerName}
                          onChange={(e) => setOwnerName(e.target.value)}
                          placeholder="Full name"
                          className="w-full pl-8 pr-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="font-semibold text-neutral-800">Agency Name *</label>
                      <div className="relative">
                        <Building2 className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-2.5" />
                        <input
                          type="text"
                          required
                          value={agencyName}
                          onChange={(e) => setAgencyName(e.target.value)}
                          placeholder="Agency legal/trading name"
                          className="w-full pl-8 pr-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="font-semibold text-neutral-800">Operating City *</label>
                      <div className="relative">
                        <MapPin className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-2.5" />
                        <input
                          type="text"
                          required
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          placeholder="Bengaluru"
                          className="w-full pl-8 pr-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="font-semibold text-neutral-800">Agency Mobile *</label>
                      <div className="relative">
                        <Phone className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-2.5" />
                        <input
                          type="text"
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+91 98450 12345"
                          className="w-full pl-8 pr-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white font-mono"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="font-semibold text-neutral-800">Owner Email *</label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-neutral-400 absolute left-3 top-2.5" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="owner@youragency.in"
                        className="w-full pl-9 pr-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="font-semibold text-neutral-800">Create Password (min 8 chars) *</label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-neutral-400 absolute left-3 top-2.5" />
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimum 8 characters"
                        className="w-full pl-9 pr-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full min-h-[44px] py-2.5 px-4 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 disabled:opacity-60 rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Building2 className="w-4 h-4" />
                    <span>{loading ? 'Creating Owner Account...' : 'Register Agency Owner & Verify Email'}</span>
                  </button>

                  <p className="text-[11px] text-neutral-500 text-center">
                    Only Agency Owners may self-register. Admins and Caregivers must activate via an Agency invitation link.
                  </p>
                </form>
              )}

              {publicView === 'invite_register' && inviteId && (
                <form onSubmit={handleInviteRegister} className="space-y-3">
                  <div className="space-y-1">
                    <label className="font-semibold text-neutral-800">Full Name *</label>
                    <input
                      type="text"
                      required
                      value={inviteName}
                      onChange={(e) => setInviteName(e.target.value)}
                      placeholder="Enter your full name"
                      className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-neutral-800">Invited Email Address *</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Exact email address on your invitation"
                      className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-neutral-800">Set Account Password *</label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full min-h-[44px] py-2.5 px-4 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 disabled:opacity-60 rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>{loading ? 'Creating Employee Account...' : 'Create Account & Verify Email'}</span>
                  </button>
                </form>
              )}

              {publicView === 'forgot_password' && (
                <form onSubmit={handleForgotPassword} className="space-y-3.5">
                  <button
                    type="button"
                    onClick={() => {
                      setPublicView('login');
                      setError(null);
                      setSuccessMsg(null);
                    }}
                    className="flex items-center gap-1 text-xs font-semibold text-teal-800 hover:underline cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Sign In</span>
                  </button>

                  <div className="space-y-1">
                    <label className="font-semibold text-neutral-800">Registered Email Address</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@agency.in"
                      className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full min-h-[44px] py-2.5 px-4 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 disabled:opacity-60 rounded-xl shadow-xs transition-colors cursor-pointer"
                  >
                    {loading ? 'Sending Reset Email...' : 'Send Password Reset Email'}
                  </button>
                </form>
              )}
            </>
          )}

          {/* Mobile App Install Prompt (hidden automatically once installed) */}
          <PWAInstallButton variant="banner" />

          {/* Security Footer */}
          <div className="pt-3 border-t border-neutral-100 flex items-center justify-between text-[10px] text-neutral-500">
            <span className="flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-teal-700" />
              <span>Firebase Auth + Strict Agency Isolation</span>
            </span>
            <span>Verified Sessions Only</span>
          </div>
        </div>
      </div>
    </div>
  );
};
