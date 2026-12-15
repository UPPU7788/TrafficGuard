import { useEffect, useState } from 'react';
import { ShieldCheck, Eye, CreditCard, Download } from 'lucide-react';
import { toast } from 'sonner';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import EmptyState from '../../components/EmptyState';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import api from '../../services/api';
import { formatCurrency, formatDateTime } from '../../utils/formatters';
import { downloadProtectedBlob } from '../../utils/download';

export default function FinancePaymentsPage() {
  const [payments, setPayments] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadPayments = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/payments', {
        params: { status: statusFilter || undefined },
      });
      setPayments(data.payments || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPayments();
  }, [statusFilter]);

  const handleVerify = async (id) => {
    try {
      await api.put(`/payments/${id}/verify`);
      toast.success('Transaction verified by finance staff.');
      loadPayments();
      setSelected(null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Verification failed.');
    }
  };

  return (
    <DashboardLayout title="Payment Records & Verification" subtitle="Inspect and verify Razorpay test-mode challan transactions">
      <div className="mb-5 flex flex-wrap items-center justify-end gap-3">
        <button
          type="button"
          onClick={() => downloadProtectedBlob('/payments/export/csv', 'trafficguard-payments.csv')}
          className="btn-secondary text-xs"
        >
          <Download className="h-3.5 w-3.5" /> Export CSV
        </button>
        <select
          className="input-field w-auto"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All Statuses</option>
          <option value="Success">Success</option>
          <option value="Pending">Pending</option>
          <option value="Failed">Failed</option>
          <option value="Refunded">Refunded</option>
        </select>
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : payments.length === 0 ? (
        <EmptyState icon={CreditCard} title="No Transactions Found" description="No payment records match this filter." />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-100">
                <tr>
                  <th className="px-4 py-3.5">Transaction ID</th>
                  <th className="px-4 py-3.5">Citizen</th>
                  <th className="px-4 py-3.5">Challan</th>
                  <th className="px-4 py-3.5">Method</th>
                  <th className="px-4 py-3.5">Total Amount</th>
                  <th className="px-4 py-3.5">Verification</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((p) => (
                  <tr key={p._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 font-bold text-[#2563EB]">{p.transactionId}</td>
                    <td className="px-4 py-3.5 font-semibold">{p.citizen?.name}</td>
                    <td className="px-4 py-3.5">
                      <p className="font-bold">{p.challan?.challanNumber}</p>
                      <p className="text-[10px] text-slate-400">{p.challan?.vehicleNumber}</p>
                    </td>
                    <td className="px-4 py-3.5">{p.paymentMethod}</td>
                    <td className="px-4 py-3.5 font-extrabold text-[#14213D]">{formatCurrency(p.totalAmount)}</td>
                    <td className="px-4 py-3.5">
                      {p.verifiedBy ? (
                        <span className="text-emerald-700 font-semibold">Verified ({p.verifiedBy.name})</span>
                      ) : (
                        <span className="text-amber-600 font-semibold">Unverified</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5"><StatusBadge status={p.status} /></td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => setSelected(p)}
                        className="btn-secondary px-2.5 py-1.5 text-xs"
                      >
                        <Eye className="h-3.5 w-3.5" /> Details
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
        isOpen={!!selected}
        onClose={() => setSelected(null)}
        title={`Transaction ${selected?.transactionId}`}
      >
        {selected && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl bg-[#F4F7FB] p-4 space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-500">Receipt No.</span>
                <span className="font-bold">{selected.receiptNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Challan</span>
                <span className="font-bold">{selected.challan?.challanNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Method / Ref</span>
                <span className="font-semibold">
                  {selected.paymentMethod} ({selected.paymentDetails?.reference || 'N/A'})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Fine + Late Fee</span>
                <span className="font-bold">
                  {formatCurrency(selected.fineAmount)} + {formatCurrency(selected.lateFee)}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2">
                <span className="font-bold">Total Amount</span>
                <span className="font-extrabold text-[#14213D]">{formatCurrency(selected.totalAmount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Timestamp</span>
                <span>{formatDateTime(selected.paidAt)}</span>
              </div>
            </div>

            {selected.status === 'Success' && !selected.verifiedBy && (
              <button
                type="button"
                onClick={() => handleVerify(selected._id)}
                className="btn-success w-full"
              >
                <ShieldCheck className="h-4 w-4" /> Verify Payment Record
              </button>
            )}
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}
