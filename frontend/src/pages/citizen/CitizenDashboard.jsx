import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  CreditCard,
  FileWarning,
  Car,
  Receipt,
  Scale,
  ArrowRight,
  Bell,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
} from 'recharts';
import dayjs from 'dayjs';
import { toast } from 'sonner';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatCard from '../../components/StatCard';
import StatusBadge from '../../components/StatusBadge';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { formatCurrency, formatDateTime } from '../../utils/formatters';

const PIE_COLORS = ['#2563EB', '#F59E0B', '#16A34A', '#DC2626', '#6366F1', '#F97316'];

export default function CitizenDashboard() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [reports, setReports] = useState([]);
  const [challans, setChallans] = useState([]);
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    Promise.all([
      api.get('/reports?limit=100'),
      api.get('/challans'),
      api.get('/notifications'),
    ])
      .then(([repRes, chRes, notRes]) => {
        setReports(repRes.data.reports || []);
        setChallans(chRes.data.challans || []);
        setNotifications(notRes.data.notifications || []);
      })
      .catch((err) => {
        toast.error(err.response?.data?.message || 'Unable to load citizen dashboard summary.');
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <DashboardLayout title="Citizen Dashboard" subtitle="Loading your overview...">
        <LoadingSkeleton cards={6} rows={4} />
      </DashboardLayout>
    );
  }

  const pendingReports = reports.filter((r) =>
    ['Submitted', 'Under Review', 'Additional Information Required'].includes(r.status)
  ).length;
  const approvedReports = reports.filter((r) =>
    ['Approved', 'Fine Generated'].includes(r.status)
  ).length;
  const rejectedReports = reports.filter((r) => r.status === 'Rejected').length;
  const unpaidChallans = challans.filter((c) => c.paymentStatus === 'Unpaid');
  const paidChallans = challans.filter((c) => c.paymentStatus === 'Paid');

  // Monthly violation reports (last 6 months)
  const monthlyData = [];
  for (let i = 5; i >= 0; i--) {
    const m = dayjs().subtract(i, 'month');
    const key = m.format('YYYY-MM');
    monthlyData.push({
      month: m.format('MMM'),
      reports: reports.filter((r) => dayjs(r.createdAt).format('YYYY-MM') === key).length,
    });
  }

  // Report status distribution
  const statusMap = {};
  reports.forEach((r) => {
    statusMap[r.status] = (statusMap[r.status] || 0) + 1;
  });
  const statusPieData = Object.entries(statusMap).map(([name, value]) => ({ name, value }));

  // Fine payment overview
  const fineOverviewData = [
    {
      name: 'Unpaid',
      amount: unpaidChallans.reduce((s, c) => s + (c.totalPayable || c.fineAmount), 0),
    },
    {
      name: 'Paid',
      amount: paidChallans.reduce((s, c) => s + (c.totalPayable || c.fineAmount), 0),
    },
  ];

  return (
    <DashboardLayout
      title={`Welcome back, ${user?.name?.split(' ')[0] || 'Citizen'}`}
      subtitle="Manage your vehicles, track violation reports, and settle e-challans"
    >
      {/* Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard title="Total Reports" value={reports.length} icon={FileText} tone="blue" />
        <StatCard title="Pending" value={pendingReports} icon={Clock} tone="amber" />
        <StatCard title="Approved" value={approvedReports} icon={CheckCircle2} tone="green" />
        <StatCard title="Rejected" value={rejectedReports} icon={XCircle} tone="red" />
        <StatCard
          title="Unpaid Fines"
          value={unpaidChallans.length}
          subtitle={formatCurrency(unpaidChallans.reduce((s, c) => s + c.totalPayable, 0))}
          icon={AlertCircle}
          tone="amber"
        />
        <StatCard
          title="Paid Fines"
          value={paidChallans.length}
          subtitle={formatCurrency(paidChallans.reduce((s, c) => s + c.totalPayable, 0))}
          icon={CreditCard}
          tone="green"
        />
      </div>

      {/* Quick Actions */}
      <div className="mt-6 card p-5">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
          Quick Actions
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[
            { label: 'Report a Violation', to: '/citizen/report-violation', icon: FileWarning, color: 'bg-[#2563EB] text-white' },
            { label: 'My Vehicles', to: '/citizen/vehicles', icon: Car, color: 'bg-slate-100 text-[#14213D]' },
            { label: 'View Challans', to: '/citizen/challans', icon: Receipt, color: 'bg-amber-50 text-amber-700' },
            { label: 'Raise a Dispute', to: '/citizen/disputes', icon: Scale, color: 'bg-purple-50 text-purple-700' },
            { label: 'Payment History', to: '/citizen/payments', icon: CreditCard, color: 'bg-emerald-50 text-emerald-700' },
          ].map((act) => {
            const Icon = act.icon;
            return (
              <Link
                key={act.to}
                to={act.to}
                className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-xs font-bold text-[#14213D] transition hover:border-[#2563EB] hover:shadow-sm"
              >
                <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${act.color}`}>
                  <Icon className="h-4 w-4" />
                </div>
                <span>{act.label}</span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Charts */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="card p-5">
          <h3 className="text-sm font-bold text-[#14213D] mb-4">Monthly Violation Reports</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="reports" fill="#2563EB" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <h3 className="text-sm font-bold text-[#14213D] mb-4">Report Status Distribution</h3>
          <div className="h-56">
            {statusPieData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                No reports submitted yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusPieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={75}
                    paddingAngle={3}
                  >
                    {statusPieData.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="card p-5">
          <h3 className="text-sm font-bold text-[#14213D] mb-4">Fine Payment Overview (₹)</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={fineOverviewData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(val) => formatCurrency(val)} />
                <Bar dataKey="amount" fill="#14213D" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Activities & Notifications */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-[#14213D]">Recent Violation Reports</h3>
            <Link to="/citizen/reports" className="text-xs font-semibold text-[#2563EB] hover:underline flex items-center gap-1">
              View All <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {reports.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">No recent reports.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {reports.slice(0, 5).map((r) => (
                <Link
                  key={r._id}
                  to={`/citizen/reports/${r._id}`}
                  className="flex items-center justify-between py-3 hover:bg-slate-50 px-2 rounded-lg transition"
                >
                  <div>
                    <p className="text-xs font-bold text-[#14213D]">
                      {r.reportNumber} • {r.vehicleNumber}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {r.violationCategory?.name} • {r.location}
                    </p>
                  </div>
                  <StatusBadge status={r.status} />
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-[#14213D]">Recent Notifications</h3>
            <Link to="/citizen/notifications" className="text-xs font-semibold text-[#2563EB] hover:underline flex items-center gap-1">
              View All <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {notifications.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">No notifications yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {notifications.slice(0, 5).map((n) => (
                <div key={n._id} className="flex items-start gap-3 py-3">
                  <Bell className="h-4 w-4 text-[#2563EB] mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#14213D]">{n.title}</p>
                    <p className="text-[11px] text-slate-600">{n.message}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">{formatDateTime(n.createdAt)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
