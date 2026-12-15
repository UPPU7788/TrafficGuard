import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  Scale,
  RefreshCcw,
  UserCheck,
  Receipt,
  Clock,
  ArrowRight,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { toast } from 'sonner';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatCard from '../../components/StatCard';
import StatusBadge from '../../components/StatusBadge';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import api from '../../services/api';
import { formatCurrency } from '../../utils/formatters';

export default function SupervisorDashboard() {
  const [reports, setReports] = useState([]);
  const [disputes, setDisputes] = useState([]);
  const [refunds, setRefunds] = useState([]);
  const [officers, setOfficers] = useState([]);
  const [challans, setChallans] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/reports?scope=all&limit=100'),
      api.get('/disputes'),
      api.get('/refunds'),
      api.get('/admin/officer-performance'),
      api.get('/challans'),
    ])
      .then(([r, d, rf, op, ch]) => {
        setReports(r.data.reports || []);
        setDisputes(d.data.disputes || []);
        setRefunds(rf.data.refunds || []);
        setOfficers(op.data.performance || []);
        setChallans(ch.data.challans || []);
      })
      .catch((err) => {
        toast.error(err.response?.data?.message || 'Unable to load supervisor dashboard data.');
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <DashboardLayout title="Supervisor Dashboard">
        <LoadingSkeleton cards={5} rows={4} />
      </DashboardLayout>
    );
  }

  const pendingSupervision = reports.filter((r) =>
    ['Submitted', 'Under Review', 'Additional Information Required'].includes(r.status)
  ).length;
  const pendingDisputes = disputes.filter((d) => ['Submitted', 'Under Review'].includes(d.status));
  const pendingRefunds = refunds.filter((r) => r.status === 'Requested');
  const totalFineAmount = challans.reduce((s, c) => s + (c.fineAmount || 0), 0);

  return (
    <DashboardLayout
      title="Supervisor Oversight Dashboard"
      subtitle="Monitor regional officers, adjudicate disputes, and approve refund requests"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard title="Regional Reports" value={reports.length} icon={FileText} tone="blue" />
        <StatCard title="Awaiting Supervision" value={pendingSupervision} icon={Clock} tone="amber" />
        <StatCard title="Disputes Pending" value={pendingDisputes.length} icon={Scale} tone="red" />
        <StatCard title="Refunds Pending" value={pendingRefunds.length} icon={RefreshCcw} tone="purple" />
        <StatCard
          title="Fine Decisions"
          value={challans.length}
          subtitle={formatCurrency(totalFineAmount)}
          icon={Receipt}
          tone="green"
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-[#14213D]">Officer Activity Overview</h2>
            <Link to="/supervisor/officers" className="text-xs font-semibold text-[#2563EB] hover:underline flex items-center gap-1">
              Details <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={officers}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="approvedCount" name="Approved" fill="#16A34A" radius={[4, 4, 0, 0]} />
                <Bar dataKey="pendingCount" name="Pending" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                <Bar dataKey="challansIssued" name="Challans" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-[#14213D]">Disputes Awaiting Decision</h2>
            <Link to="/supervisor/disputes" className="text-xs font-semibold text-[#2563EB] hover:underline flex items-center gap-1">
              Manage All <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {pendingDisputes.length === 0 ? (
            <p className="py-12 text-center text-xs text-slate-400">No disputes pending review.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {pendingDisputes.slice(0, 5).map((d) => (
                <div key={d._id} className="flex items-center justify-between py-3 text-xs">
                  <div>
                    <p className="font-bold text-[#14213D]">{d.disputeNumber} — {d.reason}</p>
                    <p className="text-slate-500">
                      Challan {d.challan?.challanNumber} • Citizen: {d.citizen?.name}
                    </p>
                  </div>
                  <StatusBadge status={d.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
