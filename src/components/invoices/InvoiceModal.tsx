import React from 'react';
import { Appointment, Patient, ServiceItem, StaffMember, AgencySettings } from '../../types';
import { 
  X, 
  Printer, 
  Download, 
  CheckCircle2, 
  FileText, 
  Building2, 
  Phone, 
  Mail, 
  MapPin, 
  Calendar, 
  Clock, 
  ShieldCheck,
  Stethoscope,
  HeartPulse
} from 'lucide-react';

interface InvoiceModalProps {
  appointment: Appointment;
  patient?: Patient | null;
  service?: ServiceItem | null;
  caregiver?: StaffMember | null;
  settings: AgencySettings;
  onClose: () => void;
}

export const InvoiceModal: React.FC<InvoiceModalProps> = ({
  appointment,
  patient,
  service,
  caregiver,
  settings,
  onClose,
}) => {
  const invoiceNumber = `INV-${appointment.date.replace(/-/g, '')}-${appointment.id.replace('apt-', '')}`;
  const baseRate = service?.baseRateINR || 850;
  const isCompleted = appointment.status === 'Completed';

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadHTML = () => {
    const invoiceElement = document.getElementById('printable-invoice');
    if (!invoiceElement) return;

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <title>${invoiceNumber} - CareSaathi Invoice</title>
          <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
          <style>
            body { font-family: 'Plus Jakarta Sans', sans-serif; margin: 20px; color: #1e293b; line-height: 1.5; }
            .invoice-box { max-width: 800px; margin: auto; padding: 30px; border: 1px solid #e2e8f0; border-radius: 8px; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th { background: #f8fafc; text-align: left; padding: 10px; font-size: 12px; border-bottom: 2px solid #cbd5e1; }
            td { padding: 10px; border-bottom: 1px solid #f1f5f9; font-size: 13px; }
            .badge { display: inline-block; padding: 4px 8px; border-radius: 4px; font-size: 11px; font-weight: 600; background: #ecfdf5; color: #065f46; }
            .text-right { text-align: right; }
          </style>
        </head>
        <body>
          <div class="invoice-box">
            ${invoiceElement.innerHTML}
          </div>
          <script>window.print();</script>
        </body>
      </html>
    `;

    const blob = new Blob([htmlContent], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CareSaathi_${invoiceNumber}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div id="printable-invoice-wrapper" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white border border-neutral-200 rounded-xl shadow-2xl w-full max-w-3xl my-8 overflow-hidden">
        {/* Top Control Bar (Hidden on print) */}
        <div className="no-print flex items-center justify-between p-4 bg-neutral-900 text-white border-b border-neutral-800">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-teal-400" />
            <span className="text-sm font-semibold">
              Tax Invoice & Clinical Service Receipt · {invoiceNumber}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-600 rounded-md transition-colors shadow-xs"
              title="Print directly or save as PDF via system print dialog"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save to PDF</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadHTML}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-300 hover:text-white hover:bg-neutral-800 rounded-md transition-colors"
              title="Download standalone HTML receipt"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Receipt</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-neutral-400 hover:text-white rounded-md transition-colors ml-2"
              title="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Invoice Container */}
        <div id="printable-invoice" className="p-6 md:p-8 bg-white text-neutral-900 space-y-6 text-xs">
          {/* Header & Agency Branding */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-neutral-200 pb-5">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <div className="w-8 h-8 rounded-lg bg-teal-800 text-white flex items-center justify-center font-bold text-sm tracking-tight">
                  CS
                </div>
                <div>
                  <div className="text-lg font-bold text-neutral-900 leading-tight">
                    {settings.agencyName}
                  </div>
                  <div className="text-[11px] text-teal-800 font-medium leading-none">
                    CareSaathi Homecare Network
                  </div>
                </div>
              </div>
              <div className="text-[11px] text-neutral-500 mt-2 space-y-0.5 leading-relaxed">
                <div>{settings.headquarters}, {settings.city}</div>
                <div>Clinical Reg No: <strong>{settings.registrationNumber}</strong> · GSTIN: <strong>{settings.gstin}</strong></div>
                <div>Phone: {settings.contactPhone} · 24/7 Helpline: {settings.emergencyHotline}</div>
                <div>Email: {settings.contactEmail}</div>
              </div>
            </div>

            <div className="sm:text-right space-y-1">
              <span className="text-xs uppercase tracking-wider font-bold text-neutral-400 block">
                TAX INVOICE / CARE RECEIPT
              </span>
              <div className="font-mono text-base font-bold text-neutral-900 tabular-nums">
                {invoiceNumber}
              </div>
              <div className="text-neutral-600 font-mono text-[11px] tabular-nums">
                Date: {appointment.date}
              </div>
              <div className="pt-1">
                <span
                  className={`inline-block px-2.5 py-0.5 text-[10px] font-bold rounded uppercase tracking-wider ${
                    isCompleted
                      ? 'bg-emerald-100 text-emerald-900'
                      : 'bg-teal-100 text-teal-900'
                  }`}
                >
                  {isCompleted ? 'PAID / COMPLETED' : appointment.status}
                </span>
              </div>
            </div>
          </div>

          {/* Bill To & Attending Staff Meta */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-neutral-50 rounded-lg border border-neutral-200/80">
            <div>
              <div className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider mb-1">
                PATIENT / BILL TO:
              </div>
              <div className="text-sm font-bold text-neutral-900">
                {appointment.patientName}
              </div>
              <div className="text-neutral-600 text-[11px] mt-0.5">
                {patient ? `${patient.age} yrs · ${patient.gender}` : 'Enrolled Homecare Patient'}
              </div>
              <div className="text-neutral-700 text-[11px] mt-1 leading-relaxed">
                {appointment.patientAddress}
              </div>
              <div className="text-neutral-600 text-[11px] mt-0.5">
                Phone: <span className="font-mono tabular-nums">{appointment.patientPhone}</span>
              </div>
              {patient?.contactPerson && (
                <div className="text-neutral-500 text-[10px] mt-0.5">
                  Coordinator: {patient.contactPerson} ({patient.contactPersonRelation})
                </div>
              )}
            </div>

            <div>
              <div className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider mb-1">
                ATTENDING CLINICAL DISPATCH:
              </div>
              <div className="text-sm font-bold text-neutral-900">
                {appointment.caregiverName || 'Designated Homecare Specialist'}
              </div>
              <div className="text-neutral-600 text-[11px] mt-0.5">
                Cadre: {caregiver?.type || 'Licensed Clinical Staff'}
              </div>
              <div className="text-neutral-600 text-[11px]">
                Shift: {caregiver?.shift || 'Scheduled Dispatch'}
              </div>
              <div className="mt-2 pt-2 border-t border-neutral-200/80 text-[11px] space-y-0.5">
                <div>Visit Date: <strong className="font-mono tabular-nums">{appointment.date}</strong></div>
                <div>Slot: <strong className="font-mono tabular-nums">{appointment.startTime} - {appointment.endTime}</strong> ({appointment.durationMinutes} mins)</div>
              </div>
            </div>
          </div>

          {/* Itemized Table */}
          <div className="border border-neutral-200 rounded-lg overflow-hidden">
            <table className="w-full text-left">
              <thead className="bg-neutral-100 text-[11px] font-semibold text-neutral-600 uppercase tracking-wider border-b border-neutral-200">
                <tr>
                  <th className="p-3">#</th>
                  <th className="p-3">Service Description</th>
                  <th className="p-3">SAC Code</th>
                  <th className="p-3 text-center">Duration</th>
                  <th className="p-3 text-right">Rate (₹)</th>
                  <th className="p-3 text-right">Total (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                <tr>
                  <td className="p-3 text-neutral-400 font-mono">01</td>
                  <td className="p-3">
                    <div className="font-bold text-neutral-900">{appointment.serviceName}</div>
                    <div className="text-[11px] text-neutral-500 mt-0.5 leading-relaxed">
                      {service?.description || 'Home-based professional healthcare assistance and vital sign monitoring.'}
                    </div>
                  </td>
                  <td className="p-3 font-mono text-neutral-600">
                    {service?.category.includes('Nursing') ? '999312' : service?.category.includes('Rehab') ? '999313' : '999319'}
                  </td>
                  <td className="p-3 text-center font-mono tabular-nums text-neutral-700">
                    {appointment.durationMinutes} mins
                  </td>
                  <td className="p-3 text-right font-mono tabular-nums text-neutral-800">
                    ₹{baseRate.toLocaleString('en-IN')}
                  </td>
                  <td className="p-3 text-right font-mono font-bold text-neutral-900 tabular-nums">
                    ₹{baseRate.toLocaleString('en-IN')}
                  </td>
                </tr>

                <tr>
                  <td className="p-3 text-neutral-400 font-mono">02</td>
                  <td className="p-3">
                    <div className="font-medium text-neutral-800">Clinical Sanitization & Infection Control Kit</div>
                    <div className="text-[11px] text-neutral-500">
                      Sterile gloves, surface disinfectants, bio-waste collection protocol.
                    </div>
                  </td>
                  <td className="p-3 font-mono text-neutral-600">999319</td>
                  <td className="p-3 text-center text-neutral-500">1 kit</td>
                  <td className="p-3 text-right font-mono tabular-nums text-neutral-800">₹0</td>
                  <td className="p-3 text-right font-mono text-neutral-700 tabular-nums">Inclusive</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Totals & GST Exemption Section */}
          <div className="flex flex-col sm:flex-row justify-between items-start gap-4">
            <div className="max-w-xs text-[11px] text-neutral-500 space-y-1">
              <div className="font-semibold text-neutral-700 uppercase tracking-wide">
                Statutory GST Exemption Note:
              </div>
              <p className="leading-relaxed">
                Health care services provided by a clinical establishment, an authorised medical practitioner or paramedics are exempted from Goods and Services Tax vide Notification No. 12/2017-Central Tax (Rate).
              </p>
            </div>

            <div className="w-full sm:w-64 space-y-1.5 text-xs bg-neutral-50 p-3.5 rounded-lg border border-neutral-200">
              <div className="flex justify-between text-neutral-600">
                <span>Subtotal:</span>
                <span className="font-mono tabular-nums">₹{baseRate.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-neutral-600">
                <span>CGST (0%):</span>
                <span className="font-mono tabular-nums">₹0.00</span>
              </div>
              <div className="flex justify-between text-neutral-600">
                <span>SGST (0%):</span>
                <span className="font-mono tabular-nums">₹0.00</span>
              </div>
              <div className="border-t border-neutral-300 pt-1.5 flex justify-between font-bold text-neutral-900 text-sm">
                <span>Total Amount:</span>
                <span className="font-mono tabular-nums text-teal-900">
                  ₹{baseRate.toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          </div>

          {/* Clinical Vitals & Visit Notes Summary (Key proof of visit for Insurance/Mediclaim) */}
          {(appointment.clinicalVitals || appointment.visitNotes) && (
            <div className="p-3.5 bg-neutral-50 rounded-lg border border-neutral-200 space-y-2">
              <div className="font-semibold text-teal-900 flex items-center gap-1.5">
                <HeartPulse className="w-3.5 h-3.5 text-teal-700" />
                <span>Certified Clinical Observations & Vitals at Visit</span>
              </div>

              {appointment.clinicalVitals && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 font-mono text-[11px] text-neutral-800">
                  <div className="p-1.5 bg-white rounded border border-neutral-200">
                    <span className="text-[10px] text-neutral-400 block">BP:</span>
                    <strong>{appointment.clinicalVitals.bloodPressure || '120/80'}</strong>
                  </div>
                  <div className="p-1.5 bg-white rounded border border-neutral-200">
                    <span className="text-[10px] text-neutral-400 block">Pulse:</span>
                    <strong>{appointment.clinicalVitals.pulse || '74'} bpm</strong>
                  </div>
                  <div className="p-1.5 bg-white rounded border border-neutral-200">
                    <span className="text-[10px] text-neutral-400 block">SpO2:</span>
                    <strong>{appointment.clinicalVitals.spo2 || '98'}%</strong>
                  </div>
                  <div className="p-1.5 bg-white rounded border border-neutral-200">
                    <span className="text-[10px] text-neutral-400 block">Blood Glucose:</span>
                    <strong>{appointment.clinicalVitals.bloodSugar || '135'} mg/dL</strong>
                  </div>
                </div>
              )}

              {appointment.visitNotes && (
                <div className="text-[11px] text-neutral-700 pt-1">
                  <span className="font-medium text-neutral-900">Field Notes: </span>
                  {appointment.visitNotes}
                </div>
              )}
            </div>
          )}

          {/* Banking / UPI & Authorized Signature */}
          <div className="pt-4 border-t border-neutral-200 grid grid-cols-1 sm:grid-cols-2 gap-4 items-end text-[11px]">
            <div className="space-y-1 text-neutral-600">
              <div className="font-semibold text-neutral-900">Agency Settlement Details:</div>
              <div>Account Name: <strong>Aarogya HomeCare Solutions Pvt Ltd</strong></div>
              <div>Bank: ICICI Bank, Koramangala Branch · IFSC: ICIC0000123</div>
              <div>A/C No: <strong className="font-mono">50200088912345</strong></div>
              <div>Direct UPI VPA: <strong className="font-mono text-teal-800">aarogya.homecare@icici</strong></div>
            </div>

            <div className="text-right space-y-1">
              <div className="inline-block p-2 border border-dashed border-teal-800/40 rounded bg-teal-50/50 text-center">
                <div className="w-32 h-6 border-b border-neutral-300 mx-auto mb-1 flex items-center justify-center font-serif italic text-teal-900 text-xs">
                  A. Swaminathan
                </div>
                <div className="font-bold text-neutral-900 text-[10px]">
                  Authorized Medical Signatory
                </div>
                <div className="text-[9px] text-teal-800 font-mono">
                  Digitally Authenticated by CareSaathi
                </div>
              </div>
            </div>
          </div>

          {/* Footer Terms */}
          <div className="text-[10px] text-neutral-400 text-center border-t border-neutral-100 pt-3">
            This is a computer-generated clinical tax invoice and home visit delivery certificate. Verified by CareSaathi Agency Operations.
          </div>
        </div>

        {/* Modal Bottom Footer (Hidden on print) */}
        <div className="no-print flex items-center justify-between p-4 bg-neutral-50 border-t border-neutral-200">
          <span className="text-xs text-neutral-500">
            For insurance claims and reimbursement filings.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-neutral-700 bg-white hover:bg-neutral-100 border border-neutral-200 rounded-lg transition-colors"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-lg shadow-xs transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Export to PDF / Print</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
