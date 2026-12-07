import React, { useState, useMemo } from 'react';
import { ServiceItem, UserRole } from '../../types';
import {
  Stethoscope,
  Plus,
  Search,
  Clock,
  UserCheck,
  Edit2,
  CheckCircle2,
  XCircle,
  X,
} from 'lucide-react';
import { ServiceModal } from './ServiceModal';

interface ServicesViewProps {
  services: ServiceItem[];
  currentRole?: UserRole;
  onSaveService: (serviceData: Omit<ServiceItem, 'id'> & { id?: string }) => Promise<void> | void;
  onOpenCreateAppointment: () => void;
}

export const ServicesView: React.FC<ServicesViewProps> = ({
  services,
  onSaveService,
  onOpenCreateAppointment,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedServiceForEdit, setSelectedServiceForEdit] = useState<ServiceItem | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const activeCount = useMemo(() => services.filter((s) => s.isActive).length, [services]);

  const filteredServices = useMemo(() => {
    return services.filter((s) => {
      if (statusFilter === 'ACTIVE' && !s.isActive) return false;
      if (statusFilter === 'INACTIVE' && s.isActive) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        s.name.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.requiredStaffType.toLowerCase().includes(q)
      );
    });
  }, [services, searchQuery, statusFilter]);

  const handleSave = async (serviceData: Omit<ServiceItem, 'id'> & { id?: string }) => {
    setErrorMsg(null);
    await onSaveService(serviceData);
    setFeedback(
      serviceData.id
        ? `Updated service "${serviceData.name}" in your agency catalog.`
        : `Added new service "${serviceData.name}" to your agency catalog.`
    );
  };

  const handleToggleActive = async (service: ServiceItem) => {
    if (togglingId) return;
    setErrorMsg(null);
    setTogglingId(service.id);
    try {
      await onSaveService({
        id: service.id,
        name: service.name,
        category: service.category,
        durationMinutes: service.durationMinutes,
        baseRateINR: service.baseRateINR,
        billingType: service.billingType,
        requiredStaffType: service.requiredStaffType,
        description: service.description,
        isActive: !service.isActive,
      });
      setFeedback(
        `Service "${service.name}" marked ${!service.isActive ? 'Active' : 'Inactive'}.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update service status.');
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-white border border-neutral-200 rounded-xl shadow-xs">
        <div>
          <h1 className="text-xl font-bold text-neutral-900 tracking-tight">
            Homecare Services &amp; Tariff Catalog
          </h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            Add new care offerings, edit pricing tariffs, adjust durations, or pause services anytime.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setSelectedServiceForEdit(null);
            setIsModalOpen(true);
          }}
          className="flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-lg shadow-xs transition-colors shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Service</span>
        </button>
      </div>

      {feedback && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 text-xs flex items-center justify-between gap-2">
          <span className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            {feedback}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-0.5 text-emerald-700 hover:text-emerald-900 cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-900 text-xs flex items-center justify-between gap-2">
          <span className="flex items-center gap-2 font-medium">
            <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
            {errorMsg}
          </span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="p-0.5 text-rose-600 hover:text-rose-900 cursor-pointer"
            aria-label="Dismiss error"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-white border border-neutral-200 rounded-xl shadow-xs">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-neutral-400" />
          <input
            type="text"
            placeholder="Search homecare services, category, or cadre..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs border border-neutral-300 rounded-lg bg-neutral-50/50 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-teal-700"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE')}
            className="px-2.5 py-1.5 border border-neutral-300 rounded-lg bg-white text-xs text-neutral-700"
          >
            <option value="ALL">All Services ({services.length})</option>
            <option value="ACTIVE">Active Only ({activeCount})</option>
            <option value="INACTIVE">Paused / Inactive ({services.length - activeCount})</option>
          </select>

          <span className="text-neutral-500">
            Showing <span className="font-semibold text-neutral-800">{filteredServices.length}</span>
          </span>
        </div>
      </div>

      {/* Empty State or Services Grid */}
      {filteredServices.length === 0 ? (
        <div className="p-10 bg-white border border-neutral-200 rounded-xl text-center space-y-3">
          <div className="w-11 h-11 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 flex items-center justify-center mx-auto">
            <Stethoscope className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-neutral-900">
              {services.length === 0 ? 'No care services added yet' : 'No matching services found'}
            </p>
            <p className="text-xs text-neutral-500 mt-0.5">
              {services.length === 0
                ? 'Create your first homecare service with tariff and visit duration so you can schedule appointments.'
                : 'Try clearing your search term or switching the status filter.'}
            </p>
          </div>
          {services.length === 0 && (
            <button
              type="button"
              onClick={() => {
                setSelectedServiceForEdit(null);
                setIsModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add First Service</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredServices.map((service) => (
            <div
              key={service.id}
              className={`p-4 bg-white border rounded-xl shadow-xs hover:border-teal-700/60 transition-all flex flex-col justify-between space-y-4 ${
                !service.isActive ? 'opacity-80 bg-neutral-50/70 border-neutral-200' : 'border-neutral-200'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] font-semibold text-teal-800 uppercase tracking-wide">
                        {service.category}
                      </span>
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                          service.isActive
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-neutral-100 text-neutral-600 border-neutral-200'
                        }`}
                      >
                        {service.isActive ? 'Active' : 'Paused'}
                      </span>
                    </div>
                    <h3 className="font-bold text-sm text-neutral-900 leading-snug">
                      {service.name}
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedServiceForEdit(service);
                      setIsModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-neutral-700 bg-neutral-50 hover:bg-neutral-100 border border-neutral-200 rounded-md transition-colors shrink-0 cursor-pointer"
                    title="Edit Service"
                  >
                    <Edit2 className="w-3 h-3" />
                    <span>Edit</span>
                  </button>
                </div>

                <p className="text-xs text-neutral-600 line-clamp-3 leading-relaxed">
                  {service.description}
                </p>

                {/* Specs Grid */}
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-neutral-100 text-xs">
                  <div>
                    <div className="text-[10px] text-neutral-500">Duration</div>
                    <div className="font-medium text-neutral-800 flex items-center gap-1 mt-0.5">
                      <Clock className="w-3.5 h-3.5 text-neutral-400" />
                      <span>{service.durationMinutes} mins</span>
                    </div>
                  </div>

                  <div>
                    <div className="text-[10px] text-neutral-500">Staff Cadre</div>
                    <div className="font-medium text-neutral-800 flex items-center gap-1 mt-0.5">
                      <UserCheck className="w-3.5 h-3.5 text-teal-800" />
                      <span>{service.requiredStaffType}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Price & Quick Actions */}
              <div className="pt-3 border-t border-neutral-100 flex items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] text-neutral-400 uppercase font-medium">
                    Standard Tariff
                  </div>
                  <div className="font-mono text-base font-bold text-neutral-900 tabular-nums">
                    ₹{service.baseRateINR}
                    <span className="text-[11px] font-normal text-neutral-500 ml-1">
                      /
                      {service.billingType === 'per_visit'
                        ? 'visit'
                        : service.billingType === 'daily'
                        ? 'day'
                        : 'month'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={togglingId === service.id}
                    onClick={() => handleToggleActive(service)}
                    className={`px-2.5 py-1.5 text-[11px] font-medium rounded-lg border transition-colors cursor-pointer disabled:opacity-50 ${
                      service.isActive
                        ? 'text-neutral-600 bg-white hover:bg-neutral-50 border-neutral-200'
                        : 'text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border-emerald-200'
                    }`}
                  >
                    {togglingId === service.id
                      ? '...'
                      : service.isActive
                      ? 'Pause'
                      : 'Activate'}
                  </button>
                  {service.isActive && (
                    <button
                      type="button"
                      onClick={onOpenCreateAppointment}
                      className="px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors cursor-pointer"
                    >
                      + Book
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {isModalOpen && (
        <ServiceModal
          initialService={selectedServiceForEdit}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedServiceForEdit(null);
          }}
          onSave={handleSave}
        />
      )}
    </div>
  );
};
