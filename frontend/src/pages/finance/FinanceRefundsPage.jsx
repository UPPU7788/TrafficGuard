import { useEffect, useState } from 'react';
import { RefreshCcw, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import EmptyState from '../../components/EmptyState';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import api from '../../services/api';
import { formatCurrency, formatDateTime } from '../../utils/formatters';

export default function FinanceRefundsPage({ mode = 'processing' }) {
  const [refunds, setRefunds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [financeRemarks, setFinanceRemarks] = useState('');
  const [processing, setProcessing] = useState(false);

  const loadRefunds = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/refunds');
      let list = data.refunds || [];
      if (mode === 'requests') {
        list = list.filter((r) => ['Requested', 'Approved'].includes(r.status));
      }
      setRefunds(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRefunds();
  }, [mode]);

  const handleProcess = async (e) => {
    e.preventDefault();
    setProcessing(true);
    try {
      await api.put(`/refunds/${selected._id}/process`, { financeRemarks });
      toast.success('Simulated refund processed and challan updated!');
      setSelected(null);
      setFinanceRemarks('');
      loadRefunds();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Refund processing failed.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <DashboardLayout
      title={mode === 'requests' ? 'Refund Requests Queue' : 'Refund Processing'}
      subtitle="Disburse supervisor-approved refunds and update payment/challan records"
    >
      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : refunds.length === 0 ? (
        <EmptyState icon={RefreshCcw} title="No Refunds Found" description="No refund records in this queue." />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-100">
                <tr>
                  <th className="px-4 py-3.5">Refund ID</th>
                  <th className="px-4 py-3.5">Citizen</th>
                  <th className="px-4 py-3.5">Challan &amp; TXN</th>
                  <th className="px-4 py-3.5">Amount</th>
                  <th className="px-4 py-3.5">Supervisor Approval</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {refunds.map((r) => (
                  <tr key={r._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 font-bold text-[#2563EB]">{r.refundNumber}</td>
                    <td className="px-4 py-3.5 font-semibold">{r.citizen?.name}</td>
                    <td className="px-4 py-3.5">
                      <p className="font-bold">{r.challan?.challanNumber}</p>
                      <p className="text-[10px] text-slate-400">{r.payment?.transactionId}</p>
                    </td>
                    <td className="px-4 py-3.5 font-extrabold text-[#14213D]">{formatCurrency(r.amount)}</td>
                    <td className="px-4 py-3.5">
                      {r.supervisorReviewedBy ? (
                        <span>{r.supervisorReviewedBy.name}</span>
                      ) : (
                        <span className="text-slate-400">Pending</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5"><StatusBadge status={r.status} /></td>
                    <td className="px-4 py-3.5 text-right">
                      {r.status === 'Approved' ? (
                        <button
                          type="button"
                          onClick={() => setSelected(r)}
                          className="btn-success px-3 py-1.5 text-xs"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Process Payout
                        </button>
                      ) : r.refundReferenceId ? (
                        <span className="text-[11px] font-semibold text-emerald-700">
                          {r.refundReferenceId} ({formatDateTime(r.processedAt)})
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400">Awaiting supervisor</span>
                      )}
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
        title={`Process Refund ${selected?.refundNumber}`}
      >
        {selected && (
          <form onSubmit={handleProcess} className="space-y-4 text-xs">
            <div className="rounded-xl bg-[#F4F7FB] p-4 space-y-1.5">
              <p><span className="font-bold">Citizen:</span> {selected.citizen?.name}</p>
              <p><span className="font-bold">Refund Amount:</span> {formatCurrency(selected.amount)}</p>
              <p><span className="font-bold">Supervisor Remarks:</span> {selected.supervisorRemarks}</p>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Finance Processing Notes</label>
              <textarea
                rows={3}
                className="input-field"
                placeholder="e.g. Simulated NEFT/UPI reversal executed."
                value={financeRemarks}
                onChange={(e) => setFinanceRemarks(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSelected(null)} className="btn-secondary">Cancel</button>
              <button type="submit" disabled={processing} className="btn-success">
                {processing ? 'Processing...' : `Confirm Simulated Refund (${formatCurrency(selected.amount)})`}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </DashboardLayout>
  );
}
