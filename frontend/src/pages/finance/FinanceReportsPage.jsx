import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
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
import LoadingSkeleton from '../../components/LoadingSkeleton';
import api from '../../services/api';
import { formatCurrency, formatDateTime } from '../../utils/formatters';

const COLORS = ['#2563EB', '#16A34A', '#F59E0B'];

export default function FinanceReportsPage() {
  const [payments, setPayments] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.get('/payments'), api.get('/admin/analytics')])
      .then(([p, a]) => {
        setPayments(p.data.payments || []);
        setAnalytics(a.data);
      })
      .catch((err) => {
        toast.error(err.response?.data?.message || 'Unable to load financial reports.');
      })
      .finally(() => setLoading(false));
  }, []);

  const exportCsv = () => {
    const header = 'TransactionID,ReceiptNo,ChallanNo,Citizen,Method,Amount,Status,PaidAt\n';
    const rows = payments
      .map(
        (p) =>
          `${p.transactionId},${p.receiptNumber},${p.challan?.challanNumber || ''},"${p.citizen?.name || ''}",${p.paymentMethod},${p.totalAmount},${p.status},"${formatDateTime(p.paidAt)}"`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'trafficguard-financial-report.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <DashboardLayout title="Financial & Revenue Reports">
        <LoadingSkeleton rows={4} />
      </DashboardLayout>
    );
  }

  const methodMap = {};
  payments
    .filter((p) => p.status === 'Success')
    .forEach((p) => {
      methodMap[p.paymentMethod] = (methodMap[p.paymentMethod] || 0) + p.totalAmount;
    });
  const methodData = Object.entries(methodMap).map(([name, value]) => ({ name, value }));

  return (
    <DashboardLayout title="Revenue & Financial Reports" subtitle="Generate downloadable Razorpay test-mode revenue summaries">
      <div className="mb-5 flex justify-end">
        <button type="button" onClick={exportCsv} className="btn-primary">
          <Download className="h-4 w-4" /> Export Financial CSV
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <h2 className="text-sm font-bold text-[#14213D] mb-4">Monthly Revenue Collection (₹)</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.charts?.monthlyTrends || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(val) => formatCurrency(val)} />
                <Bar dataKey="revenue" fill="#2563EB" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-6">
          <h2 className="text-sm font-bold text-[#14213D] mb-4">Collections by Payment Method</h2>
          <div className="h-72">
            {methodData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                No successful payments recorded yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={methodData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={95}
                    label={({ name, value }) => `${name}: ${formatCurrency(value)}`}
                  >
                    {methodData.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val) => formatCurrency(val)} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
