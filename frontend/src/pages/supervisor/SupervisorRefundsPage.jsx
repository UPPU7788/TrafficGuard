import { useEffect, useState } from 'react';
import { RefreshCcw, CheckCircle2, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import EmptyState from '../../components/EmptyState';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import api from '../../services/api';
import { formatCurrency, formatDateTime } from '../../utils/formatters';

export default function SupervisorRefundsPage() {
  const [refunds, setRefunds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [remarks, setRemarks] = useState('');
  const [saving, setSaving] = useState(false);

  const loadRefunds = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/refunds');
      setRefunds(data.refunds || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRefunds();
  }, []);

  const handleAction = async (action) => {
    setSaving(true);
    try {
      await api.put(`/refunds/${selected._id}/supervisor-review`, {
        action,
        remarks,
      });
      toast.success(`Refund request ${action === 'approve' ? 'approved' : 'rejected'}.`);
      setSelected(null);
      setRemarks('');
      loadRefunds();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout title="Refund Approvals" subtitle="Authorize or decline refund requests prior to finance disbursement">
      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : refunds.length === 0 ? (
        <EmptyState icon={RefreshCcw} title="No Refund Requests" description="Refund requests submitted by citizens will appear here." />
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
                  <th className="px-4 py-3.5">Reason</th>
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
                    <td className="px-4 py-3.5 max-w-[220px] truncate">{r.reason}</td>
                    <td className="px-4 py-3.5"><StatusBadge status={r.status} /></td>
                    <td className="px-4 py-3.5 text-right">
                      {r.status === 'Requested' ? (
                        <button
                          type="button"
                          onClick={() => setSelected(r)}
                          className="btn-primary px-3 py-1.5 text-xs"
                        >
                          Review
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-400">{formatDateTime(r.supervisorReviewedAt)}</span>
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
        title={`Approve Refund ${selected?.refundNumber}`}
      >
        {selected && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl bg-[#F4F7FB] p-4 space-y-1.5">
              <p><span className="font-bold">Citizen:</span> {selected.citizen?.name}</p>
              <p><span className="font-bold">Amount:</span> {formatCurrency(selected.amount)}</p>
              <p><span className="font-bold">Reason:</span> {selected.reason}</p>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Supervisor Remarks</label>
              <textarea
                rows={3}
                className="input-field"
                placeholder="Add approval or rejection notes..."
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleAction('reject')}
                className="btn-danger"
              >
                <XCircle className="h-4 w-4" /> Reject
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleAction('approve')}
                className="btn-success"
              >
                <CheckCircle2 className="h-4 w-4" /> Approve Refund
              </button>
            </div>
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}
