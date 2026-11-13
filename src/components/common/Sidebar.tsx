import React from 'react';
import { 
  LayoutDashboard, 
  CalendarDays, 
  Users, 
  UserCog, 
  Stethoscope, 
  BarChart3, 
  Settings, 
  ChevronLeft, 
  ChevronRight,
  ClipboardList,
  Sparkles,
  PhoneCall,
  MapPin
} from 'lucide-react';
import { UserRole, AgencySettings } from '../../types';

interface SidebarProps {
  activeTab: string;
  onNavigate: (tab: string) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  unassignedCount: number;
  currentRole: UserRole;
  agencySettings?: AgencySettings;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onNavigate,
  collapsed,
  onToggleCollapse,
  unassignedCount,
  currentRole,
  agencySettings,
}) => {
  // Navigation items based on role (RBAC Enforced)
  const navItems = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: LayoutDashboard,
      roles: ['OWNER', 'ADMIN'],
    },
    {
      id: 'appointments',
      label: 'Appointments',
      icon: CalendarDays,
      roles: ['OWNER', 'ADMIN'],
      badge: unassignedCount > 0 ? `${unassignedCount} unassigned` : undefined,
    },
    {
      id: 'caregiver-portal',
      label: currentRole === 'STAFF' ? 'My Visits' : 'Caregiver Portal',
      icon: ClipboardList,
      roles: ['OWNER', 'ADMIN', 'STAFF'],
      highlight: currentRole === 'STAFF',
    },
    {
      id: 'patients',
      label: 'Patients',
      icon: Users,
      roles: ['OWNER', 'ADMIN'],
    },
    {
      id: 'staff',
      label: 'Staff & Roster',
      icon: UserCog,
      roles: ['OWNER', 'ADMIN'],
    },
    {
      id: 'services',
      label: 'Care Services',
      icon: Stethoscope,
      roles: ['OWNER', 'ADMIN', 'STAFF'],
    },
    {
      id: 'reports',
      label: 'Reports & Analytics',
      icon: BarChart3,
      roles: ['OWNER'],
    },
    {
      id: 'settings',
      label: 'Agency Settings',
      icon: Settings,
      roles: ['OWNER'],
    },
  ];

  const filteredNavItems = navItems.filter((item) => item.roles.includes(currentRole));

  return (
    <aside
      className={`relative flex flex-col justify-between bg-white border-r border-neutral-200 transition-all duration-200 z-20 ${
        collapsed ? 'w-16' : 'w-64'
      }`}
    >
      {/* Top Branding Section */}
      <div>
        <div className="flex items-center justify-between px-4 py-4 border-b border-neutral-100">
          {!collapsed ? (
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-teal-800 text-white flex items-center justify-center font-bold text-sm tracking-tight shrink-0 shadow-xs">
                CS
              </div>
              <div className="overflow-hidden">
                <div className="text-sm font-bold text-neutral-900 leading-none tracking-tight">
                  CareSaathi
                </div>
                <div className="text-[11px] text-teal-800 font-medium mt-1 leading-none truncate max-w-[140px]">
                  {agencySettings?.agencyName || 'CareSaathi Agency'}
                </div>
              </div>
            </div>
          ) : (
            <div className="mx-auto w-8 h-8 rounded-lg bg-teal-800 text-white flex items-center justify-center font-bold text-sm">
              CS
            </div>
          )}

          <button
            type="button"
            onClick={onToggleCollapse}
            className={`p-1 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded-md transition-colors ${
              collapsed ? 'hidden' : 'block'
            }`}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="p-2 space-y-1">
          {filteredNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2 text-xs font-medium rounded-md transition-colors ${
                  isActive
                    ? 'bg-teal-800 text-white shadow-xs'
                    : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100'
                } ${collapsed ? 'justify-center px-2' : ''}`}
                title={collapsed ? item.label : undefined}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-neutral-500'}`} />
                {!collapsed && (
                  <span className="truncate flex-1 text-left">{item.label}</span>
                )}
                {!collapsed && item.badge && (
                  <span
                    className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${
                      isActive ? 'bg-teal-900 text-teal-100' : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Quick Context & Collapse toggle for mini state */}
      <div className="p-3 border-t border-neutral-100 bg-neutral-50/60">
        {collapsed ? (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="w-full flex justify-center p-1.5 text-neutral-500 hover:text-neutral-800 hover:bg-neutral-200/50 rounded-md"
            title="Expand sidebar"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        ) : (
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between text-[11px] text-neutral-500">
              <span className="font-medium text-neutral-700">Dispatch Desk</span>
              <span className="font-mono tabular-nums text-teal-800 truncate max-w-[100px]">
                {agencySettings?.city || 'Operations'}
              </span>
            </div>
            <div className="p-2.5 rounded-md bg-white border border-neutral-200/80 text-[11px] text-neutral-600 space-y-1">
              <div className="flex items-center gap-1.5 text-neutral-800 font-medium">
                <PhoneCall className="w-3 h-3 text-teal-700 shrink-0" />
                <span className="truncate">
                  Hotline: {agencySettings?.emergencyHotline || 'Not configured'}
                </span>
              </div>
              <div className="text-[10px] text-neutral-500 truncate">
                {agencySettings?.agencyName || 'CareSaathi Operations'}
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
