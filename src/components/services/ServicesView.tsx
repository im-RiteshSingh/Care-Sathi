import React, { useState } from 'react';
import { ServiceItem } from '../../types';
import { 
  Stethoscope, 
  Plus, 
  Search, 
  Clock, 
  IndianRupee, 
  UserCheck, 
  Edit2, 
  CheckCircle2, 
  XCircle,
  FileText
} from 'lucide-react';
import { ServiceModal } from './ServiceModal';

interface ServicesViewProps {
  services: ServiceItem[];
  onSaveService: (serviceData: Omit<ServiceItem, 'id'> & { id?: string }) => void;
  onOpenCreateAppointment: () => void;
}

export const ServicesView: React.FC<ServicesViewProps> = ({
  services,
  onSaveService,
  onOpenCreateAppointment,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedServiceForEdit, setSelectedServiceForEdit] = useState<ServiceItem | null>(null);

  const filteredServices = services.filter((s) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return s.name.toLowerCase().includes(q) || s.category.toLowerCase().includes(q) || s.description.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-5">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-white border border-neutral-200 rounded-xl shadow-xs">
        <div>
          <h1 className="text-xl font-bold text-neutral-900 tracking-tight">
            Homecare Services & Clinical Catalog
          </h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            Define pricing tariffs, visit durations, and care delivery protocols.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setSelectedServiceForEdit(null);
            setIsModalOpen(true);
          }}
          className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-lg shadow-xs transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Service</span>
        </button>
      </div>

      {/* Search */}
      <div className="flex items-center justify-between gap-3 p-3 bg-white border border-neutral-200 rounded-xl shadow-xs">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-neutral-400" />
          <input
            type="text"
            placeholder="Search homecare services, category, or procedures..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs border border-neutral-300 rounded-lg bg-neutral-50/50 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-teal-700"
          />
        </div>

        <div className="text-xs text-neutral-500">
          Showing <span className="font-semibold text-neutral-800">{filteredServices.length}</span> Active Catalog Offerings
        </div>
      </div>

      {/* Services Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredServices.map((service) => (
          <div
            key={service.id}
            className={`p-4 bg-white border rounded-xl shadow-xs hover:border-teal-700/60 transition-all flex flex-col justify-between space-y-4 ${
              !service.isActive ? 'opacity-70 bg-neutral-50/60' : 'border-neutral-200'
            }`}
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="text-[11px] font-semibold text-teal-800 uppercase tracking-wide">
                    {service.category}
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
                  className="p-1.5 text-neutral-400 hover:text-neutral-800 hover:bg-neutral-100 rounded-md transition-colors"
                  title="Edit Service"
                >
                  <Edit2 className="w-4 h-4" />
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

            {/* Price & Booking Trigger */}
            <div className="pt-3 border-t border-neutral-100 flex items-center justify-between">
              <div>
                <div className="text-[10px] text-neutral-400 uppercase font-medium">Standard Tariff</div>
                <div className="font-mono text-base font-bold text-neutral-900 tabular-nums">
                  ₹{service.baseRateINR}
                  <span className="text-[11px] font-normal text-neutral-500 ml-1">
                    /{service.billingType === 'per_visit' ? 'visit' : service.billingType === 'daily' ? 'day' : 'month'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenCreateAppointment}
                className="px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors"
              >
                + Book Visit
              </button>
            </div>
          </div>
        ))}
      </div>

      {isModalOpen && (
        <ServiceModal
          initialService={selectedServiceForEdit}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedServiceForEdit(null);
          }}
          onSave={onSaveService}
        />
      )}
    </div>
  );
};
