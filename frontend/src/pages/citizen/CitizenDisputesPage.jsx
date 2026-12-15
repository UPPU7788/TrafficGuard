import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Scale, Plus, Eye } from 'lucide-react';
import { toast } from 'sonner';
import DashboardLayout from '../../layouts/DashboardLayout';
import Breadcrumbs from '../../components/Breadcrumbs';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import FileUploadZone from '../../components/FileUploadZone';
import EvidencePreview from '../../components/EvidencePreview';
import EmptyState from '../../components/EmptyState';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import api from '../../services/api';
import { formatCurrency, formatDateTime } from '../../utils/formatters';

const DISPUTE_REASONS = [
  'Wrong Vehicle Identification',
  'Vehicle Was Not Present at Location',
  'Signal/Signage Malfunction',
  'Duplicate Challan Issued',
  'Valid Emergency Exemption',
  'Other Reason',
];

export default function CitizenDisputesPage() {
  const [params] = useSearchParams();
  const [disputes, setDisputes] = useState([]);
  const [challans, setChallans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(!!params.get('challanId'));
  const [selectedDispute, setSelectedDispute] = useState(null);
  const [files, setFiles] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    challanId: params.get('challanId') || '',
    reason: DISPUTE_REASONS[0],
    explanation: '',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [dRes, cRes] = await Promise.all([api.get('/disputes'), api.get('/challans')]);
      setDisputes(dRes.data.disputes || []);
      const chList = cRes.data.challans || [];
      setChallans(chList);
      if (!form.challanId && chList.length > 0) {
        setForm((p) => ({ ...p, challanId: chList[0]._id }));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.challanId) {
      toast.error('Please select a challan to dispute.');
      return;
    }
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('challanId', form.challanId);
      formData.append('reason', form.reason);
      formData.append('explanation', form.explanation);
      files.forEach((f) => formData.append('supportingFiles', f));

      await api.post('/disputes', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('Dispute submitted for supervisor review.');
      setModalOpen(false);
      setFiles([]);
      setForm((p) => ({ ...p, explanation: '' }));
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit dispute.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout title="Dispute Management" subtitle="Challenge incorrect challans and track supervisor decisions">
      <Breadcrumbs
        items={[
          { label: 'Citizen Dashboard', to: '/citizen/dashboard' },
          { label: 'Disputes' },
        ]}
      />

      <div className="mb-5 flex items-center justify-between">
        <p className="text-xs text-slate-600">
          Total Disputes Filed: <span className="font-bold text-[#14213D]">{disputes.length}</span>
        </p>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          disabled={challans.length === 0}
          className="btn-primary"
        >
          <Plus className="h-4 w-4" /> Raise a Dispute
        </button>
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : disputes.length === 0 ? (
        <EmptyState
          icon={Scale}
          title="No Disputes Raised"
          description="If you believe an e-challan was issued erroneously, you can submit a formal dispute with supporting evidence."
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-100">
                <tr>
                  <th className="px-4 py-3.5">Dispute ID</th>
                  <th className="px-4 py-3.5">Challan &amp; Vehicle</th>
                  <th className="px-4 py-3.5">Reason</th>
                  <th className="px-4 py-3.5">Submitted On</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {disputes.map((d) => (
                  <tr key={d._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 font-bold text-[#2563EB]">{d.disputeNumber}</td>
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-[#14213D]">{d.challan?.challanNumber}</p>
                      <p className="text-[10px] text-slate-500">
                        {d.challan?.vehicleNumber} • {formatCurrency(d.challan?.fineAmount)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 font-medium">{d.reason}</td>
                    <td className="px-4 py-3.5 text-slate-500">{formatDateTime(d.createdAt)}</td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={d.status} />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedDispute(d)}
                        className="btn-secondary px-2.5 py-1.5 text-xs"
                      >
                        <Eye className="h-3.5 w-3.5" /> Track
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Raise Dispute Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Raise Challan Dispute"
        subtitle="Provide clear justification and supporting documentation"
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Select Challan *</label>
            <select
              required
              className="input-field"
              value={form.challanId}
              onChange={(e) => setForm({ ...form, challanId: e.target.value })}
            >
              {challans.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.challanNumber} — {c.vehicleNumber} ({c.violationCategory?.name}, {formatCurrency(c.fineAmount)})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Dispute Reason *</label>
            <select
              required
              className="input-field"
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
            >
              {DISPUTE_REASONS.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Detailed Explanation *
            </label>
            <textarea
              rows={4}
              required
              placeholder="Explain why this challan should be reviewed or cancelled..."
              className="input-field"
              value={form.explanation}
              onChange={(e) => setForm({ ...form, explanation: e.target.value })}
            />
          </div>
          <FileUploadZone
            files={files}
            onChange={setFiles}
            label="Supporting Evidence (Optional)"
            hint="Upload dashcam image, parking ticket, or PDF proof"
          />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Submitting...' : 'Submit Dispute'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Dispute Tracking Modal */}
      <Modal
        isOpen={!!selectedDispute}
        onClose={() => setSelectedDispute(null)}
        title={`Dispute ${selectedDispute?.disputeNumber}`}
        maxWidth="max-w-2xl"
      >
        {selectedDispute && (
          <div className="space-y-5 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <p className="font-bold text-[#14213D] text-sm">{selectedDispute.reason}</p>
                <p className="text-slate-500">
                  Related Challan: {selectedDispute.challan?.challanNumber} ({selectedDispute.challan?.vehicleNumber})
                </p>
              </div>
              <StatusBadge status={selectedDispute.status} />
            </div>

            <div>
              <p className="font-bold text-slate-500 uppercase mb-1">Citizen Explanation</p>
              <p className="rounded-xl bg-[#F4F7FB] p-3.5 text-slate-700 leading-relaxed">
                {selectedDispute.explanation}
              </p>
            </div>

            {selectedDispute.supervisorRemarks && (
              <div className="rounded-xl border border-blue-200 bg-blue-50 p-3.5 text-blue-900">
                <p className="font-bold">Supervisor Remarks</p>
                <p className="mt-1">{selectedDispute.supervisorRemarks}</p>
              </div>
            )}

            {selectedDispute.supportingFiles?.length > 0 && (
              <div>
                <p className="font-bold text-slate-500 uppercase mb-2">Supporting Files</p>
                <EvidencePreview files={selectedDispute.supportingFiles} />
              </div>
            )}

            <div>
              <p className="font-bold text-slate-500 uppercase mb-3">Decision History</p>
              <ol className="relative border-l border-slate-200 ml-2 space-y-4">
                {(selectedDispute.decisionHistory || []).map((h, i) => (
                  <li key={i} className="ml-4">
                    <span className="absolute -left-1.5 mt-1 h-3 w-3 rounded-full bg-[#2563EB] border-2 border-white" />
                    <p className="font-bold text-[#14213D]">{h.status}</p>
                    <p className="text-slate-600">{h.remark}</p>
                    <p className="text-[10px] text-slate-400">{formatDateTime(h.changedAt)}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}
