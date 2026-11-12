import React, { useState } from 'react';
import { UserRole, UserSession, AgencySettings } from '../../types';
import { 
  Building2, 
  Bell, 
  ChevronDown, 
  UserCircle2, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  ShieldCheck, 
  UserCheck,
  LogOut,
  Key,
  ShieldAlert,
  FileText
} from 'lucide-react';

interface HeaderProps {
  currentRole: UserRole;
  currentSession: UserSession | null;
  agencySettings: AgencySettings;
  activeTab: string;
  onNavigate: (tab: string) => void;
  unassignedCount: number;
  onOpenAuthModal: () => void;
  onLogout: () => void;
  onOpenAuditLedger: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentRole,
  currentSession,
  agencySettings,
  activeTab,
  onNavigate,
  unassignedCount,
  onOpenAuthModal,
  onLogout,
  onOpenAuditLedger,
}) => {
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);

  const roleStyles: Record<UserRole, { badge: string; label: string; icon: typeof ShieldCheck }> = {
    OWNER: { badge: 'bg-teal-100 text-teal-900 border-teal-200', label: 'Agency Owner', icon: ShieldCheck },
    ADMIN: { badge: 'bg-blue-100 text-blue-900 border-blue-200', label: 'Operations Admin', icon: UserCheck },
    STAFF: { badge: 'bg-amber-100 text-amber-900 border-amber-200', label: 'Field Staff Nurse', icon: UserCircle2 },
  };

  const notifications = [
    {
      id: 'n1',
      title: 'Unassigned Visit Pending',
      desc: 'Harishchand Mukherjee needs a Physiotherapist at 16:30.',
      time: '15m ago',
      urgent: true,
      tab: 'appointments',
    },
    {
      id: 'n2',
      title: 'Visit Lifecycle Signed Off',
      desc: 'Sister Mary Kurian completed wound care for Anand Kumar Varma.',
      time: '45m ago',
      urgent: false,
      tab: 'appointments',
    },
    {
      id: 'n3',
      title: 'Multi-Tenant Security',
      desc: `Agency data isolated for ${currentSession?.agencyName || agencySettings.agencyName}.`,
      time: 'Active',
      urgent: false,
      tab: 'settings',
    },
  ];

  const currentRoleStyle = roleStyles[currentRole] || roleStyles.OWNER;
  const RoleIcon = currentRoleStyle.icon;

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-4 md:gap-8 px-4 md:px-6 py-2.5 bg-white border-b border-neutral-200 shadow-2xs">
      {/* Zone 1: Brand & Current Agency Identification */}
      <div className="flex items-center gap-3 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-teal-800 text-white flex items-center justify-center font-bold text-sm tracking-tight shadow-xs">
            CS
          </div>
          <div>
            <div className="text-base font-bold tracking-tight text-neutral-900 leading-tight flex items-center gap-1.5">
              <span>CareSaathi</span>
              <span className="hidden sm:inline-block text-[10px] font-mono text-teal-800 bg-teal-50 border border-teal-200 px-1 py-0.2 rounded">
                v2.0 RBAC
              </span>
            </div>
            <div className="text-[11px] text-neutral-500 font-normal leading-none hidden sm:block truncate max-w-[200px]">
              {currentSession?.agencyName || agencySettings.agencyName}
            </div>
          </div>
        </div>
      </div>

      {/* Zone 2: Breadcrumb & Agency Operations Hotline */}
      <div className="hidden lg:flex items-center gap-2.5 text-xs text-neutral-500">
        <span className="font-semibold text-neutral-800 capitalize">{activeTab.replace('-', ' ')}</span>
        <span aria-hidden="true">·</span>
        <span className="text-teal-800 font-medium">
          Hotline: {agencySettings.emergencyHotline}
        </span>
        <span aria-hidden="true">·</span>
        <span className="font-mono text-neutral-700 tabular-nums">Nov 11, 2026</span>
      </div>

      {/* Zone 3: Authenticated User Session & Role Controls */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Notifications Icon with Dispatch Alerts */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowNotifications(!showNotifications)}
            className="relative p-2 text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 rounded-lg transition-colors cursor-pointer"
            title="Dispatch Alerts"
          >
            <Bell className="w-4 h-4" />
            {unassignedCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-amber-500 ring-2 ring-white" />
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-1.5 w-80 bg-white border border-neutral-200 rounded-xl shadow-xl py-2 z-50 text-xs animate-in fade-in">
              <div className="px-3.5 py-1.5 flex items-center justify-between border-b border-neutral-100">
                <span className="font-semibold text-neutral-800">Dispatch & Security Alerts</span>
                <span className="text-[10px] text-teal-800 font-medium font-mono">Live Sync</span>
              </div>
              <div className="divide-y divide-neutral-100 max-h-72 overflow-y-auto">
                {notifications.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => {
                      if (item.tab) onNavigate(item.tab);
                      setShowNotifications(false);
                    }}
                    className="p-3 hover:bg-neutral-50 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className={`font-semibold ${item.urgent ? 'text-amber-800' : 'text-neutral-800'}`}>
                        {item.title}
                      </span>
                      <span className="text-[10px] text-neutral-400 font-mono">{item.time}</span>
                    </div>
                    <p className="text-[11px] text-neutral-600 leading-relaxed">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Authenticated User Session Pill */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowUserMenu(!showUserMenu)}
            className="flex items-center gap-2 p-1.5 hover:bg-neutral-100 rounded-xl transition-colors text-left border border-neutral-200/80 cursor-pointer"
          >
            <div className="w-7 h-7 rounded-full bg-teal-900 text-white flex items-center justify-center font-bold text-xs shrink-0">
              {currentSession?.name ? currentSession.name.split(' ').map((n) => n[0]).slice(0, 2).join('') : 'U'}
            </div>
            <div className="hidden sm:block min-w-0 pr-1">
              <div className="text-xs font-bold text-neutral-900 leading-tight truncate max-w-[130px]">
                {currentSession?.name || 'Authorized User'}
              </div>
              <div className="flex items-center gap-1 mt-0.5">
                <span className={`text-[9px] font-semibold uppercase px-1.5 py-0.2 rounded border ${currentRoleStyle.badge}`}>
                  {currentRole}
                </span>
              </div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
          </button>

          {/* User Session Dropdown */}
          {showUserMenu && (
            <div className="absolute right-0 mt-2 w-72 bg-white border border-neutral-200 rounded-2xl shadow-xl py-2 z-50 text-xs animate-in fade-in divide-y divide-neutral-100">
              {/* Profile Card */}
              <div className="p-3.5 space-y-1">
                <div className="font-bold text-neutral-900 text-sm">
                  {currentSession?.name || 'Authenticated User'}
                </div>
                <div className="text-[11px] text-neutral-500 font-mono truncate">
                  {currentSession?.email || 'No email attached'}
                </div>
                <div className="text-[10px] text-teal-800 font-semibold bg-teal-50 px-2 py-0.5 rounded-md inline-block mt-1">
                  Agency: {currentSession?.agencyName || agencySettings.agencyName}
                </div>
              </div>

              {/* Security info */}
              <div className="p-3 space-y-1 text-[11px] text-neutral-600">
                <div className="flex items-center justify-between">
                  <span className="text-neutral-500">Security Role:</span>
                  <strong className="text-neutral-900 uppercase font-mono">{currentRole}</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-neutral-500">Tenant Isolation:</span>
                  <span className="font-mono text-[10px] text-emerald-700 font-semibold">Active & Enforced</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-neutral-500">Session Status:</span>
                  <span className="text-emerald-700 font-medium flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    <span>Valid (8h token)</span>
                  </span>
                </div>
              </div>

              {/* Actions */}
              <div className="p-2 space-y-1">
                {(currentRole === 'OWNER' || currentRole === 'ADMIN') && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenAuditLedger();
                      setShowUserMenu(false);
                    }}
                    className="w-full text-left px-3 py-2 text-neutral-700 hover:bg-neutral-50 rounded-lg transition-colors flex items-center gap-2"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-teal-800" />
                    <span>View Security Audit Ledger</span>
                  </button>
                )}

                {currentRole === 'OWNER' && (
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('settings');
                      setShowUserMenu(false);
                    }}
                    className="w-full text-left px-3 py-2 text-neutral-700 hover:bg-neutral-50 rounded-lg transition-colors flex items-center gap-2"
                  >
                    <Building2 className="w-3.5 h-3.5 text-neutral-500" />
                    <span>Agency Legal & Tax Settings</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onOpenAuthModal();
                    setShowUserMenu(false);
                  }}
                  className="w-full text-left px-3 py-2 text-teal-800 hover:bg-teal-50 rounded-lg transition-colors flex items-center gap-2 font-medium"
                >
                  <Key className="w-3.5 h-3.5" />
                  <span>Switch Role / Test Login</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onLogout();
                    setShowUserMenu(false);
                  }}
                  className="w-full text-left px-3 py-2 text-rose-700 hover:bg-rose-50 rounded-lg transition-colors flex items-center gap-2 font-semibold"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
