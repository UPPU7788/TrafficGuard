import { useEffect, useState } from 'react';
import { Scale, CheckCircle2, XCircle, Clock } from 'lucide-react';
import { toast } from 'sonner';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import EvidencePreview from '../../components/EvidencePreview';
import EmptyState from '../../components/EmptyState';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import api from '../../services/api';
import { formatCurrency, formatDateTime } from '../../utils/formatters';

export default function SupervisorDisputesPage() {
  const [disputes, setDisputes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [remarks, setRemarks] = useState('');
  const [saving, setSaving] = useState(false);

  const loadDisputes = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/disputes');
      setDisputes(data.disputes || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDisputes();
  }, []);

  const handleDecision = async (action) => {
    setSaving(true);
    try {
      await api.put(`/disputes/${selected._id}/review`, {
        action,
        supervisorRemarks: remarks,
      });
      toast.success('Dispute decision recorded.');
      setSelected(null);
      setRemarks('');
      loadDisputes();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to update dispute.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout title="Dispute Adjudication" subtitle="Review citizen disputes and issue official decisions">
      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : disputes.length === 0 ? (
        <EmptyState icon={Scale} title="No Disputes Filed" description="Citizen disputes will appear here for review." />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-100">
                <tr>
                  <th className="px-4 py-3.5">Dispute ID</th>
                  <th className="px-4 py-3.5">Citizen</th>
                  <th className="px-4 py-3.5">Challan</th>
                  <th className="px-4 py-3.5">Reason</th>
                  <th className="px-4 py-3.5">Submitted</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {disputes.map((d) => (
                  <tr key={d._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 font-bold text-[#2563EB]">{d.disputeNumber}</td>
                    <td className="px-4 py-3.5 font-semibold">{d.citizen?.name}</td>
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-[#14213D]">{d.challan?.challanNumber}</p>
                      <p className="text-[10px] text-slate-500">
                        {d.challan?.vehicleNumber} • {formatCurrency(d.challan?.fineAmount)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">{d.reason}</td>
                    <td className="px-4 py-3.5 text-slate-500">{formatDateTime(d.createdAt)}</td>
                    <td className="px-4 py-3.5"><StatusBadge status={d.status} /></td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setSelected(d);
                          setRemarks(d.supervisorRemarks || '');
                        }}
                        className="btn-primary px-3 py-1.5 text-xs"
                      >
                        Review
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
        title={`Review Dispute ${selected?.disputeNumber}`}
        maxWidth="max-w-2xl"
      >
        {selected && (
          <div className="space-y-4 text-xs">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div>
                <p className="font-bold text-sm text-[#14213D]">{selected.reason}</p>
                <p className="text-slate-500">
                  Challan {selected.challan?.challanNumber} • Status: {selected.challan?.paymentStatus}
                </p>
              </div>
              <StatusBadge status={selected.status} />
            </div>

            <div className="rounded-xl bg-[#F4F7FB] p-4">
              <p className="font-bold text-slate-500 uppercase mb-1">Citizen Explanation</p>
              <p className="text-slate-700 leading-relaxed">{selected.explanation}</p>
            </div>

            {selected.supportingFiles?.length > 0 && (
              <div>
                <p className="font-bold text-slate-500 uppercase mb-2">Supporting Evidence</p>
                <EvidencePreview files={selected.supportingFiles} />
              </div>
            )}

            {['Submitted', 'Under Review'].includes(selected.status) ? (
              <div className="space-y-3 border-t border-slate-100 pt-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Supervisor Remarks (Mandatory for Approve/Reject)
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Document your verification findings and decision rationale..."
                    className="input-field"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                  />
                </div>
                <div className="flex flex-wrap justify-end gap-2">
                  {selected.status === 'Submitted' && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleDecision('under_review')}
                      className="btn-secondary"
                    >
                      <Clock className="h-4 w-4 text-amber-600" /> Mark Under Review
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleDecision('reject')}
                    className="btn-danger"
                  >
                    <XCircle className="h-4 w-4" /> Reject Dispute
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleDecision('approve')}
                    className="btn-success"
                  >
                    <CheckCircle2 className="h-4 w-4" /> Approve Dispute
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="font-bold">Final Remarks:</p>
                <p className="mt-1">{selected.supervisorRemarks}</p>
              </div>
            )}
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}
