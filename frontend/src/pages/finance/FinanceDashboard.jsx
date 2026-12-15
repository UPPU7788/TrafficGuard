import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  IndianRupee,
  CheckCircle2,
  Clock,
  XCircle,
  RefreshCcw,
  ArrowRight,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { toast } from 'sonner';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatCard from '../../components/StatCard';
import StatusBadge from '../../components/StatusBadge';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import api from '../../services/api';
import { formatCurrency, formatDateTime } from '../../utils/formatters';

export default function FinanceDashboard() {
  const [payments, setPayments] = useState([]);
  const [refunds, setRefunds] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.get('/payments'), api.get('/refunds'), api.get('/admin/analytics')])
      .then(([p, r, a]) => {
        setPayments(p.data.payments || []);
        setRefunds(r.data.refunds || []);
        setAnalytics(a.data);
      })
      .catch((err) => {
        toast.error(err.response?.data?.message || 'Unable to load finance dashboard data.');
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <DashboardLayout title="Finance Dashboard">
        <LoadingSkeleton cards={5} rows={4} />
      </DashboardLayout>
    );
  }

  const successTxns = payments.filter((p) => p.status === 'Success');
  const pendingTxns = payments.filter((p) => p.status === 'Pending');
  const failedTxns = payments.filter((p) => p.status === 'Failed');
  const totalCollections = successTxns.reduce((s, p) => s + p.totalAmount, 0);
  const readyRefunds = refunds.filter((r) => r.status === 'Approved');

  return (
    <DashboardLayout
      title="Finance & Revenue Dashboard"
      subtitle="Monitor Razorpay test-mode challan collections, verify payments, and process approved refunds"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          title="Total Collections"
          value={formatCurrency(totalCollections)}
          icon={IndianRupee}
          tone="green"
        />
        <StatCard title="Successful Txns" value={successTxns.length} icon={CheckCircle2} tone="blue" />
        <StatCard title="Pending Txns" value={pendingTxns.length} icon={Clock} tone="amber" />
        <StatCard title="Failed Txns" value={failedTxns.length} icon={XCircle} tone="red" />
        <StatCard
          title="Refunds Ready"
          value={readyRefunds.length}
          subtitle={`${refunds.length} total requests`}
          icon={RefreshCcw}
          tone="purple"
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-[#14213D]">Recent Payment Transactions</h2>
            <Link to="/finance/payments" className="text-xs font-semibold text-[#2563EB] hover:underline flex items-center gap-1">
              All Records <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase">
                <tr>
                  <th className="px-3 py-2.5">Transaction ID</th>
                  <th className="px-3 py-2.5">Citizen</th>
                  <th className="px-3 py-2.5">Method</th>
                  <th className="px-3 py-2.5">Amount</th>
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.slice(0, 6).map((p) => (
                  <tr key={p._id} className="hover:bg-slate-50">
                    <td className="px-3 py-3 font-bold text-[#2563EB]">{p.transactionId}</td>
                    <td className="px-3 py-3 font-semibold">{p.citizen?.name}</td>
                    <td className="px-3 py-3">{p.paymentMethod}</td>
                    <td className="px-3 py-3 font-bold text-[#14213D]">{formatCurrency(p.totalAmount)}</td>
                    <td className="px-3 py-3 text-slate-500">{formatDateTime(p.paidAt)}</td>
                    <td className="px-3 py-3"><StatusBadge status={p.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card p-5">
          <h2 className="text-sm font-bold text-[#14213D] mb-4">Monthly Collection Trend (₹)</h2>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.charts?.monthlyTrends || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip formatter={(val) => formatCurrency(val)} />
                <Bar dataKey="revenue" fill="#16A34A" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
