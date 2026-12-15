import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Receipt, PlusCircle } from 'lucide-react';
import { toast } from 'sonner';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import api from '../../services/api';
import { formatCurrency, formatDate } from '../../utils/formatters';

export default function OfficerFinesPage() {
  const [approvedReports, setApprovedReports] = useState([]);
  const [challans, setChallans] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const [repRes, chRes] = await Promise.all([
        api.get('/reports?status=Approved&limit=50'),
        api.get('/challans'),
      ]);
      setApprovedReports(repRes.data.reports || []);
      setChallans(chRes.data.challans || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const quickGenerate = async (reportId) => {
    try {
      const { data } = await api.post('/challans', { reportId });
      toast.success(`Challan ${data.challan.challanNumber} issued!`);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to issue challan.');
    }
  };

  return (
    <DashboardLayout title="Fine & Challan Management" subtitle="Issue challans for approved reports and track payment status">
      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : (
        <div className="space-y-6">
          {/* Approved reports ready for Fine generation */}
          <div className="card p-5">
            <h2 className="text-sm font-bold text-[#14213D] mb-3">
              Approved Reports Pending Fine Generation ({approvedReports.length})
            </h2>
            {approvedReports.length === 0 ? (
              <p className="text-xs text-slate-400">All approved reports already have challans generated.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {approvedReports.map((r) => (
                  <div key={r._id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                    <div>
                      <p className="font-bold text-[#14213D]">
                        {r.reportNumber} • {r.vehicleNumber} ({r.violationCategory?.name})
                      </p>
                      <p className="text-slate-500">{r.location}</p>
                    </div>
                    <div className="flex gap-2">
                      <Link to={`/officer/reports/${r._id}`} className="btn-secondary px-3 py-1.5 text-xs">
                        Configure Details
                      </Link>
                      <button
                        type="button"
                        onClick={() => quickGenerate(r._id)}
                        className="btn-success px-3 py-1.5 text-xs"
                      >
                        <PlusCircle className="h-3.5 w-3.5" /> Quick Issue Challan
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Issued Challans Table */}
          <div className="card overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-4 flex items-center gap-2">
              <Receipt className="h-4 w-4 text-[#2563EB]" />
              <h2 className="text-sm font-bold text-[#14213D]">Issued E-Challans ({challans.length})</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-100">
                  <tr>
                    <th className="px-4 py-3">Challan ID</th>
                    <th className="px-4 py-3">Citizen</th>
                    <th className="px-4 py-3">Vehicle</th>
                    <th className="px-4 py-3">Violation</th>
                    <th className="px-4 py-3">Fine + Late Fee</th>
                    <th className="px-4 py-3">Due Date</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {challans.map((c) => (
                    <tr key={c._id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-bold text-[#2563EB]">{c.challanNumber}</td>
                      <td className="px-4 py-3 font-semibold">{c.citizen?.name}</td>
                      <td className="px-4 py-3 font-semibold">{c.vehicleNumber}</td>
                      <td className="px-4 py-3">{c.violationCategory?.name}</td>
                      <td className="px-4 py-3 font-bold text-[#14213D]">
                        {formatCurrency(c.totalPayable)}
                      </td>
                      <td className="px-4 py-3 text-slate-500">{formatDate(c.dueDate)}</td>
                      <td className="px-4 py-3"><StatusBadge status={c.paymentStatus} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
