import { useEffect, useState } from 'react';
import { FileText, UserCheck, Receipt } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import EvidencePreview from '../../components/EvidencePreview';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import api from '../../services/api';
import { formatCurrency, formatDate } from '../../utils/formatters';

export default function SupervisorOversightPage({ mode = 'reports' }) {
  const [reports, setReports] = useState([]);
  const [officers, setOfficers] = useState([]);
  const [challans, setChallans] = useState([]);
  const [selectedReport, setSelectedReport] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      api.get('/reports?scope=all&limit=100'),
      api.get('/admin/officer-performance'),
      api.get('/challans'),
    ])
      .then(([r, op, ch]) => {
        setReports(r.data.reports || []);
        setOfficers(op.data.performance || []);
        setChallans(ch.data.challans || []);
      })
      .finally(() => setLoading(false));
  }, [mode]);

  const meta = {
    reports: { title: 'Regional Reports Oversight', subtitle: 'Review violation reports across regions and officer remarks' },
    officers: { title: 'Officer Activity Monitoring', subtitle: 'Track review turnaround, approvals, rejections, and challan issuance' },
    fines: { title: 'Fine Decisions & Challans', subtitle: 'Audit generated fines, due dates, and settlement status' },
  };

  return (
    <DashboardLayout title={meta[mode].title} subtitle={meta[mode].subtitle}>
      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : mode === 'officers' ? (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-100">
                <tr>
                  <th className="px-4 py-3.5">Officer</th>
                  <th className="px-4 py-3.5">Badge</th>
                  <th className="px-4 py-3.5">Region</th>
                  <th className="px-4 py-3.5">Assigned</th>
                  <th className="px-4 py-3.5">Pending</th>
                  <th className="px-4 py-3.5">Approved</th>
                  <th className="px-4 py-3.5">Rejected</th>
                  <th className="px-4 py-3.5">Challans Issued</th>
                  <th className="px-4 py-3.5">Total Fines</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {officers.map((o) => (
                  <tr key={o._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 font-bold text-[#14213D]">{o.name}</td>
                    <td className="px-4 py-3.5 font-semibold text-[#2563EB]">{o.badgeNumber}</td>
                    <td className="px-4 py-3.5">{o.region?.name || '—'}</td>
                    <td className="px-4 py-3.5 font-semibold">{o.assignedCount}</td>
                    <td className="px-4 py-3.5 text-amber-600 font-bold">{o.pendingCount}</td>
                    <td className="px-4 py-3.5 text-emerald-600 font-bold">{o.approvedCount}</td>
                    <td className="px-4 py-3.5 text-red-600 font-bold">{o.rejectedCount}</td>
                    <td className="px-4 py-3.5 font-bold">{o.challansIssued}</td>
                    <td className="px-4 py-3.5 font-extrabold text-[#14213D]">{formatCurrency(o.totalFineIssued)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : mode === 'fines' ? (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-100">
                <tr>
                  <th className="px-4 py-3.5">Challan ID</th>
                  <th className="px-4 py-3.5">Vehicle</th>
                  <th className="px-4 py-3.5">Violation</th>
                  <th className="px-4 py-3.5">Issued By</th>
                  <th className="px-4 py-3.5">Fine Amount</th>
                  <th className="px-4 py-3.5">Total Payable</th>
                  <th className="px-4 py-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {challans.map((c) => (
                  <tr key={c._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 font-bold text-[#2563EB]">{c.challanNumber}</td>
                    <td className="px-4 py-3.5 font-semibold">{c.vehicleNumber}</td>
                    <td className="px-4 py-3.5">{c.violationCategory?.name}</td>
                    <td className="px-4 py-3.5">{c.issuedBy?.name}</td>
                    <td className="px-4 py-3.5">{formatCurrency(c.fineAmount)}</td>
                    <td className="px-4 py-3.5 font-bold text-[#14213D]">{formatCurrency(c.totalPayable)}</td>
                    <td className="px-4 py-3.5"><StatusBadge status={c.paymentStatus} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-100">
                <tr>
                  <th className="px-4 py-3.5">Report ID</th>
                  <th className="px-4 py-3.5">Region</th>
                  <th className="px-4 py-3.5">Vehicle</th>
                  <th className="px-4 py-3.5">Category</th>
                  <th className="px-4 py-3.5">Officer</th>
                  <th className="px-4 py-3.5">Date</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reports.map((r) => (
                  <tr key={r._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 font-bold text-[#2563EB]">{r.reportNumber}</td>
                    <td className="px-4 py-3.5">{r.region?.name || r.district}</td>
                    <td className="px-4 py-3.5 font-semibold">{r.vehicleNumber}</td>
                    <td className="px-4 py-3.5">{r.violationCategory?.name}</td>
                    <td className="px-4 py-3.5">{r.assignedOfficer?.name || 'Unassigned'}</td>
                    <td className="px-4 py-3.5 text-slate-500">{formatDate(r.violationDate)}</td>
                    <td className="px-4 py-3.5"><StatusBadge status={r.status} /></td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedReport(r)}
                        className="btn-secondary px-2.5 py-1.5 text-xs"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        isOpen={!!selectedReport}
        onClose={() => setSelectedReport(null)}
        title={`Report ${selectedReport?.reportNumber}`}
        maxWidth="max-w-2xl"
      >
        {selectedReport && (
          <div className="space-y-4 text-xs">
            <div className="flex justify-between items-center">
              <span className="font-bold text-sm text-[#14213D]">
                {selectedReport.vehicleNumber} — {selectedReport.violationCategory?.name}
              </span>
              <StatusBadge status={selectedReport.status} />
            </div>
            <p className="text-slate-600">{selectedReport.description}</p>
            {selectedReport.officerRemarks && (
              <div className="rounded-xl bg-slate-50 p-3 border border-slate-200">
                <span className="font-bold">Officer Remarks:</span> {selectedReport.officerRemarks}
              </div>
            )}
            <EvidencePreview files={selectedReport.evidenceFiles} />
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}
