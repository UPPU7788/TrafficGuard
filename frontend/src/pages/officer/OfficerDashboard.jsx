import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ClipboardCheck,
  Clock,
  CheckCircle2,
  XCircle,
  Receipt,
  ArrowRight,
  IndianRupee,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { toast } from 'sonner';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatCard from '../../components/StatCard';
import StatusBadge from '../../components/StatusBadge';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { formatCurrency, formatDate } from '../../utils/formatters';

export default function OfficerDashboard() {
  const { user } = useAuth();
  const [reports, setReports] = useState([]);
  const [challans, setChallans] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.get('/reports?limit=100'), api.get('/challans')])
      .then(([rRes, cRes]) => {
        setReports(rRes.data.reports || []);
        setChallans(cRes.data.challans || []);
      })
      .catch((err) => {
        toast.error(err.response?.data?.message || 'Unable to load officer dashboard data.');
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <DashboardLayout title="Traffic Officer Dashboard">
        <LoadingSkeleton cards={5} rows={4} />
      </DashboardLayout>
    );
  }

  const pending = reports.filter((r) =>
    ['Submitted', 'Under Review', 'Additional Information Required'].includes(r.status)
  );
  const approved = reports.filter((r) => ['Approved', 'Fine Generated'].includes(r.status));
  const rejected = reports.filter((r) => r.status === 'Rejected');
  const totalFines = challans.reduce((s, c) => s + (c.fineAmount || 0), 0);

  const chartData = [
    { name: 'Pending', count: pending.length },
    { name: 'Approved', count: approved.length },
    { name: 'Rejected', count: rejected.length },
    { name: 'Challans', count: challans.length },
  ];

  return (
    <DashboardLayout
      title="Traffic Officer Command Center"
      subtitle={`${user?.name} • ${user?.region?.name || 'All Regions'} (${user?.badgeNumber || 'Officer'})`}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard title="Assigned Reports" value={reports.length} icon={ClipboardCheck} tone="blue" />
        <StatCard title="Pending Reviews" value={pending.length} icon={Clock} tone="amber" />
        <StatCard title="Approved" value={approved.length} icon={CheckCircle2} tone="green" />
        <StatCard title="Rejected" value={rejected.length} icon={XCircle} tone="red" />
        <StatCard
          title="Fines Issued"
          value={challans.length}
          subtitle={formatCurrency(totalFines)}
          icon={IndianRupee}
          tone="navy"
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-[#14213D]">Recent Assigned Cases</h2>
            <Link to="/officer/reports" className="text-xs font-semibold text-[#2563EB] hover:underline flex items-center gap-1">
              Open Queue <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase">
                <tr>
                  <th className="px-3 py-2.5">Report ID</th>
                  <th className="px-3 py-2.5">Vehicle</th>
                  <th className="px-3 py-2.5">Category</th>
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right">Review</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reports.slice(0, 6).map((r) => (
                  <tr key={r._id} className="hover:bg-slate-50">
                    <td className="px-3 py-3 font-bold text-[#2563EB]">{r.reportNumber}</td>
                    <td className="px-3 py-3 font-semibold">{r.vehicleNumber}</td>
                    <td className="px-3 py-3">{r.violationCategory?.name}</td>
                    <td className="px-3 py-3 text-slate-500">{formatDate(r.violationDate)}</td>
                    <td className="px-3 py-3"><StatusBadge status={r.status} /></td>
                    <td className="px-3 py-3 text-right">
                      <Link to={`/officer/reports/${r._id}`} className="btn-secondary px-2.5 py-1 text-xs">
                        Inspect
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card p-5">
          <h2 className="text-sm font-bold text-[#14213D] mb-4">Case Workload Summary</h2>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#2563EB" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex justify-between text-xs">
            <Link to="/officer/fines" className="font-semibold text-[#2563EB] hover:underline flex items-center gap-1">
              <Receipt className="h-3.5 w-3.5" /> Manage Fines &amp; Challans
            </Link>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
