import React, { useState, useMemo } from 'react';
import { ActivityLogEntry } from '../../types';
import { storageService } from '../../services/storageService';
import { 
  ShieldCheck, 
  X, 
  Search, 
  Filter, 
  Download, 
  Clock, 
  User, 
  FileText, 
  CheckCircle2, 
  AlertTriangle,
  Calendar
} from 'lucide-react';

interface AuditLedgerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AuditLedgerModal: React.FC<AuditLedgerModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [filterType, setFilterType] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  if (!isOpen) return null;

  const currentSession = storageService.getCurrentSession();
  const allLogs = storageService.getAgencyAuditLogs(currentSession);

  const filteredLogs = useMemo(() => {
    return allLogs.filter((log) => {
      if (filterType !== 'ALL' && log.type !== filterType) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesAction = log.action.toLowerCase().includes(q);
        const matchesActor = log.actor.toLowerCase().includes(q);
        const matchesDetails = (log.details || '').toLowerCase().includes(q);
        if (!matchesAction && !matchesActor && !matchesDetails) return false;
      }
      return true;
    });
  }, [allLogs, filterType, searchQuery]);

  const handleExportCSV = () => {
    const headers = ['Timestamp', 'Action Type', 'Action', 'Actor', 'Actor Role', 'Details'];
    const rows = filteredLogs.map((l) => [
      l.timestamp,
      l.type,
      `"${l.action.replace(/"/g, '""')}"`,
      `"${l.actor.replace(/"/g, '""')}"`,
      l.actorRole || 'SYSTEM',
      `"${(l.details || '').replace(/"/g, '""')}"`,
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `caresaathi_audit_ledger_${currentSession.agencyId}_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="bg-white border border-neutral-200 rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in">
        {/* Header */}
        <div className="p-4 sm:p-5 bg-teal-900 text-white flex items-center justify-between shrink-0">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-teal-300" />
              <h2 className="text-base font-bold tracking-tight">
                Agency Security & Operational Audit Ledger
              </h2>
            </div>
            <p className="text-xs text-teal-200">
              Immutable audit trail of all dispatch events, appointments, status updates, and notes for {currentSession.agencyName}.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-teal-300 hover:text-white rounded-lg hover:bg-teal-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter Controls */}
        <div className="p-3.5 border-b border-neutral-200 bg-neutral-50/80 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0 text-xs">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search action, actor, details..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs border border-neutral-300 rounded-lg bg-white focus:outline-hidden focus:ring-1 focus:ring-teal-700"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="px-2.5 py-1.5 border border-neutral-300 rounded-lg bg-white text-xs text-neutral-700"
            >
              <option value="ALL">All Event Types</option>
              <option value="CREATED">Booking Created</option>
              <option value="STATUS_CHANGE">Status Changes</option>
              <option value="ASSIGNMENT">Staff Assignments</option>
              <option value="ISSUE_REPORTED">Field Issues</option>
              <option value="NOTE_ADDED">Operational Notes</option>
            </select>

            <button
              type="button"
              onClick={handleExportCSV}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-neutral-800 bg-white hover:bg-neutral-100 border border-neutral-200 rounded-lg shadow-xs transition-colors cursor-pointer shrink-0"
              title="Download audit records as CSV"
            >
              <Download className="w-3.5 h-3.5 text-teal-800" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* Logs List View */}
        <div className="p-4 overflow-y-auto space-y-2.5 flex-1 divide-y divide-neutral-100 text-xs">
          {filteredLogs.length === 0 ? (
            <div className="py-12 text-center text-neutral-400 text-xs">
              No audit ledger events match the selected criteria.
            </div>
          ) : (
            filteredLogs.map((log) => (
              <div key={log.id} className="pt-2.5 first:pt-0 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-bold text-neutral-900 text-xs flex items-center gap-1.5">
                    <span className="font-semibold">{log.action}</span>
                  </div>
                  <span className="text-[10px] font-mono tabular-nums text-neutral-500 whitespace-nowrap bg-neutral-100 px-1.5 py-0.5 rounded">
                    {new Date(log.timestamp).toLocaleString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </span>
                </div>

                <div className="flex items-center gap-3 text-[11px] text-neutral-500">
                  <span className="flex items-center gap-1">
                    <User className="w-3 h-3 text-neutral-400" />
                    <strong className="text-neutral-700">{log.actor}</strong>
                  </span>
                  <span>·</span>
                  <span className="font-mono text-neutral-600 bg-neutral-50 px-1 py-0.2 rounded border border-neutral-200/60">
                    {log.type}
                  </span>
                </div>

                {log.details && (
                  <p className="text-[11px] text-neutral-600 bg-neutral-50 p-2 rounded-lg border border-neutral-100 leading-relaxed font-mono">
                    {log.details}
                  </p>
                )}
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="p-3.5 bg-neutral-50 border-t border-neutral-200 flex items-center justify-between text-xs text-neutral-500 shrink-0">
          <span>
            Displaying <strong className="text-neutral-800">{filteredLogs.length}</strong> authenticated audit records
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 text-xs text-neutral-700 hover:bg-neutral-200/60 rounded-lg border border-neutral-200"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
