import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Car,
  Shield,
  FileText,
  Clock,
  CheckCircle2,
  Receipt,
  IndianRupee,
  AlertCircle,
  CreditCard,
  BadgeCheck,
  Plus,
  ArrowRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { toast } from 'sonner';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatCard from '../../components/StatCard';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import api from '../../services/api';
import { formatCurrency } from '../../utils/formatters';

const COLORS = ['#2563EB', '#16A34A', '#F59E0B', '#DC2626', '#6366F1', '#F97316'];

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/admin/analytics')
      .then((res) => setData(res.data))
      .catch((err) => {
        toast.error(err.response?.data?.message || 'Unable to load admin analytics.');
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <DashboardLayout title="Administrator Dashboard">
        <LoadingSkeleton cards={8} rows={4} />
      </DashboardLayout>
    );
  }

  const s = data?.summary || {};
  const charts = data?.charts || {};

  return (
    <DashboardLayout
      title="Administrator Command Center"
      subtitle="System-wide oversight across citizens, staff, violations, challans, and revenue"
    >
      {/* 10 Key Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard title="Registered Citizens" value={s.totalCitizens || 0} icon={Users} tone="blue" />
        <StatCard title="Vehicles" value={s.totalVehicles || 0} icon={Car} tone="navy" />
        <StatCard title="Traffic Officers" value={s.totalOfficers || 0} icon={Shield} tone="blue" />
        <StatCard title="Total Reports" value={s.totalReports || 0} icon={FileText} tone="navy" />
        <StatCard title="Pending Reports" value={s.pendingReports || 0} icon={Clock} tone="amber" />
        <StatCard title="Approved Reports" value={s.approvedReports || 0} icon={CheckCircle2} tone="green" />
        <StatCard title="Total Challans" value={s.totalChallans || 0} icon={Receipt} tone="blue" />
        <StatCard title="Paid Fines" value={s.paidChallans || 0} icon={CreditCard} tone="green" />
        <StatCard title="Unpaid Fines" value={s.unpaidChallans || 0} icon={AlertCircle} tone="red" />
        <StatCard
          title="Test-Mode Collections"
          value={formatCurrency(s.totalCollections || 0)}
          icon={IndianRupee}
          tone="green"
        />
      </div>

      {/* Manage Staff Quick Section */}
      <div className="mt-6 card p-5 border-l-4 border-l-[#2563EB] flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
            <BadgeCheck className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-[#14213D]">Manage Staff &amp; Officer Accounts</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Create Traffic Officers ({s.totalOfficers || 0}), Supervisors ({s.totalSupervisors || 0}), Finance Staff ({s.totalFinance || 0}), and Administrators with auto-generated Staff IDs and SMTP invitations.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <Link to="/admin/staff" className="btn-primary text-xs">
            <Plus className="h-4 w-4" /> Manage Staff
          </Link>
          <Link to="/admin/users" className="btn-secondary text-xs">
            All Users <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* 5 Required Charts */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <h3 className="text-sm font-bold text-[#14213D] mb-4">Monthly Violation Trends</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={charts.monthlyTrends || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="reports" stroke="#2563EB" strokeWidth={3} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <h3 className="text-sm font-bold text-[#14213D] mb-4">Monthly Payment Trends (₹)</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.monthlyTrends || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(val) => formatCurrency(val)} />
                <Bar dataKey="revenue" fill="#16A34A" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <h3 className="text-sm font-bold text-[#14213D] mb-4">Regional Violation Statistics</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.regionalStats || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#14213D" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <h3 className="text-sm font-bold text-[#14213D] mb-4">Report Status Distribution</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={charts.reportStatusDistribution || []}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={85}
                  label
                >
                  {(charts.reportStatusDistribution || []).map((_, idx) => (
                    <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-[#14213D]">Violation Category Distribution</h3>
            <Link to="/admin/fine-schedules" className="text-xs font-semibold text-[#2563EB] hover:underline">
              Configure Fine Schedules →
            </Link>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.categoryDistribution || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#2563EB" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
