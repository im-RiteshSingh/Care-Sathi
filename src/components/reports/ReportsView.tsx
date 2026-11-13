import React, { useState, useMemo } from 'react';
import { Appointment, StaffMember, ServiceItem, Patient } from '../../types';
import { getTodayDateStr, getDisplayTodayLabel } from '../../services/validation';
import { 
  BarChart3, 
  Calendar, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  Users, 
  TrendingUp, 
  Download, 
  IndianRupee,
  Briefcase,
  Stethoscope
} from 'lucide-react';

interface ReportsViewProps {
  appointments: Appointment[];
  staff: StaffMember[];
  services: ServiceItem[];
  patients: Patient[];
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  appointments,
  staff,
  services,
  patients,
}) => {
  const [timeRange, setTimeRange] = useState<'all' | 'this_week' | 'today'>('all');

  const filteredAppointments = useMemo(() => {
    const TODAY_STR = getTodayDateStr();
    if (timeRange === 'today') {
      return appointments.filter((a) => a.date === TODAY_STR);
    }
    if (timeRange === 'this_week') {
      const [y, m, d] = TODAY_STR.split('-').map(Number);
      const curr = new Date(Date.UTC(y, m - 1, d));
      const dayOfWeek = curr.getUTCDay();
      const diffToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      const monday = new Date(Date.UTC(y, m - 1, d + diffToMon));
      const sunday = new Date(Date.UTC(monday.getUTCFullYear(), monday.getUTCMonth(), monday.getUTCDate() + 6));
      const monStr = monday.toISOString().split('T')[0];
      const sunStr = sunday.toISOString().split('T')[0];
      return appointments.filter((a) => a.date >= monStr && a.date <= sunStr);
    }
    return appointments;
  }, [appointments, timeRange]);

  // Aggregated Stats
  const totalCount = filteredAppointments.length;
  const completedCount = filteredAppointments.filter((a) => a.status === 'Completed').length;
  const inProgressCount = filteredAppointments.filter((a) => a.status === 'In Progress').length;
  const confirmedCount = filteredAppointments.filter((a) => a.status === 'Confirmed').length;
  const scheduledCount = filteredAppointments.filter((a) => a.status === 'Scheduled').length;
  const cancelledCount = filteredAppointments.filter((a) => a.status === 'Cancelled').length;
  const unassignedCount = filteredAppointments.filter((a) => !a.caregiverId && a.status !== 'Cancelled').length;

  const completionRate = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  // Staff Workload Breakdown
  const staffWorkload = useMemo(() => {
    const map: Record<string, { member: StaffMember; total: number; completed: number }> = {};
    staff.forEach((s) => {
      map[s.id] = { member: s, total: 0, completed: 0 };
    });

    filteredAppointments.forEach((a) => {
      if (a.caregiverId && map[a.caregiverId]) {
        map[a.caregiverId].total += 1;
        if (a.status === 'Completed') {
          map[a.caregiverId].completed += 1;
        }
      }
    });

    return Object.values(map).sort((a, b) => b.total - a.total);
  }, [filteredAppointments, staff]);

  // Services Volume & Estimated Billing
  const serviceStats = useMemo(() => {
    const map: Record<string, { service: ServiceItem; count: number; estimatedRevenue: number }> = {};
    services.forEach((s) => {
      map[s.id] = { service: s, count: 0, estimatedRevenue: 0 };
    });

    filteredAppointments.forEach((a) => {
      if (map[a.serviceId]) {
        map[a.serviceId].count += 1;
        map[a.serviceId].estimatedRevenue += map[a.serviceId].service.baseRateINR;
      }
    });

    return Object.values(map).sort((a, b) => b.count - a.count);
  }, [filteredAppointments, services]);

  const totalEstimatedRevenue = serviceStats.reduce((sum, s) => sum + s.estimatedRevenue, 0);

  const handleExportCSV = () => {
    const headers = ['ID', 'Patient', 'Service', 'Caregiver', 'Date', 'Time', 'Status'];
    const rows = filteredAppointments.map((a) => [
      a.id,
      `"${a.patientName}"`,
      `"${a.serviceName}"`,
      `"${a.caregiverName || 'Unassigned'}"`,
      a.date,
      a.startTime,
      a.status,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `caresaathi_report_${timeRange}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-white border border-neutral-200 rounded-xl shadow-xs">
        <div>
          <h1 className="text-xl font-bold text-neutral-900 tracking-tight">
            Operational Analytics & Agency Reports
          </h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            Evaluate visit completion rates, clinical staff capacity, unassigned queue bottlenecks, and revenue metrics.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Time Filter */}
          <div className="flex items-center gap-1 p-0.5 bg-neutral-100 rounded-lg text-xs">
            <button
              type="button"
              onClick={() => setTimeRange('today')}
              className={`px-2.5 py-1 font-medium rounded-md transition-colors ${
                timeRange === 'today' ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              Today ({getDisplayTodayLabel()})
            </button>
            <button
              type="button"
              onClick={() => setTimeRange('this_week')}
              className={`px-2.5 py-1 font-medium rounded-md transition-colors ${
                timeRange === 'this_week' ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              This Week
            </button>
            <button
              type="button"
              onClick={() => setTimeRange('all')}
              className={`px-2.5 py-1 font-medium rounded-md transition-colors ${
                timeRange === 'all' ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              All Records
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-700 bg-white hover:bg-neutral-50 border border-neutral-200 rounded-lg transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* KPI Cards Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <div className="p-4 bg-white border border-neutral-200 rounded-xl shadow-xs">
          <div className="text-[11px] font-medium text-neutral-500">Total Visits Booked</div>
          <div className="text-2xl font-bold font-mono text-neutral-900 tabular-nums mt-1">
            {totalCount}
          </div>
          <div className="text-[11px] text-neutral-500 mt-1">
            Across {patients.length} enrolled patients
          </div>
        </div>

        <div className="p-4 bg-white border border-neutral-200 rounded-xl shadow-xs">
          <div className="text-[11px] font-medium text-neutral-500">Completed Visits</div>
          <div className="text-2xl font-bold font-mono text-emerald-800 tabular-nums mt-1">
            {completedCount}
          </div>
          <div className="text-[11px] text-emerald-800 font-medium mt-1">
            {completionRate}% success rate
          </div>
        </div>

        <div className="p-4 bg-white border border-neutral-200 rounded-xl shadow-xs">
          <div className="text-[11px] font-medium text-neutral-500">In Progress / Active</div>
          <div className="text-2xl font-bold font-mono text-blue-700 tabular-nums mt-1">
            {inProgressCount}
          </div>
          <div className="text-[11px] text-neutral-500 mt-1">
            Field staff currently on-site
          </div>
        </div>

        <div className="p-4 bg-white border border-neutral-200 rounded-xl shadow-xs">
          <div className="text-[11px] font-medium text-neutral-500">Unassigned Backlog</div>
          <div className={`text-2xl font-bold font-mono tabular-nums mt-1 ${unassignedCount > 0 ? 'text-amber-700' : 'text-neutral-900'}`}>
            {unassignedCount}
          </div>
          <div className="text-[11px] text-amber-800 font-medium mt-1">
            Awaiting caregiver match
          </div>
        </div>

        <div className="p-4 bg-white border border-neutral-200 rounded-xl shadow-xs">
          <div className="text-[11px] font-medium text-neutral-500">Estimated Turnover</div>
          <div className="text-2xl font-bold font-mono text-teal-900 tabular-nums mt-1">
            ₹{totalEstimatedRevenue.toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-neutral-500 mt-1">
            Based on active service tariffs
          </div>
        </div>
      </div>

      {/* Two Column Grid: Staff Workload & Service Demand */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Staff Workload Distribution */}
        <div className="bg-white border border-neutral-200 rounded-xl shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
            <div>
              <h2 className="text-sm font-bold text-neutral-900">
                Staff Workload & Utilization
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Number of visits assigned and completed per clinical team member
              </p>
            </div>
            <Users className="w-4 h-4 text-neutral-400" />
          </div>

          <div className="space-y-3.5">
            {staffWorkload.map(({ member, total, completed }) => {
              const maxVisits = Math.max(...staffWorkload.map((s) => s.total), 1);
              const percentage = Math.round((total / maxVisits) * 100);

              return (
                <div key={member.id} className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-semibold text-neutral-900">{member.name}</span>{' '}
                      <span className="text-neutral-500 text-[11px]">({member.type})</span>
                    </div>
                    <div className="font-mono tabular-nums text-neutral-700">
                      <strong>{total}</strong> visits ({completed} completed)
                    </div>
                  </div>

                  <div className="w-full h-2 bg-neutral-100 rounded-full overflow-hidden flex">
                    <div
                      className="h-full bg-emerald-600 rounded-l-full"
                      style={{ width: `${(completed / maxVisits) * 100}%` }}
                      title={`${completed} completed`}
                    />
                    <div
                      className="h-full bg-teal-800"
                      style={{ width: `${((total - completed) / maxVisits) * 100}%` }}
                      title={`${total - completed} pending`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Service Category Breakdown & Revenue */}
        <div className="bg-white border border-neutral-200 rounded-xl shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
            <div>
              <h2 className="text-sm font-bold text-neutral-900">
                Care Service Demand & Volume
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Breakdown of visits and billing volume by clinical specialty
              </p>
            </div>
            <Stethoscope className="w-4 h-4 text-neutral-400" />
          </div>

          <div className="divide-y divide-neutral-100 text-xs">
            {serviceStats.map(({ service, count, estimatedRevenue }) => (
              <div key={service.id} className="py-3 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-neutral-900">{service.name}</div>
                  <div className="text-[11px] text-neutral-500">
                    Category: {service.category} · Rate: ₹{service.baseRateINR}/{service.billingType === 'per_visit' ? 'visit' : 'day'}
                  </div>
                </div>

                <div className="text-right">
                  <div className="font-bold text-neutral-900 font-mono tabular-nums">
                    {count} visits
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-teal-800 font-medium">
                    ₹{estimatedRevenue.toLocaleString('en-IN')}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
