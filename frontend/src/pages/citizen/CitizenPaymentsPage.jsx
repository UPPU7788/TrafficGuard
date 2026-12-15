import { useEffect, useState } from 'react';
import { CreditCard, Printer, Download, RefreshCcw } from 'lucide-react';
import { toast } from 'sonner';
import DashboardLayout from '../../layouts/DashboardLayout';
import Breadcrumbs from '../../components/Breadcrumbs';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import EmptyState from '../../components/EmptyState';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import api from '../../services/api';
import { formatCurrency, formatDateTime } from '../../utils/formatters';
import { downloadProtectedBlob } from '../../utils/download';

export default function CitizenPaymentsPage() {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedReceipt, setSelectedReceipt] = useState(null);
  const [refundTarget, setRefundTarget] = useState(null);
  const [refundReason, setRefundReason] = useState('');
  const [submittingRefund, setSubmittingRefund] = useState(false);

  const loadPayments = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/payments');
      setPayments(data.payments || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPayments();
  }, []);

  const handleRefundSubmit = async (e) => {
    e.preventDefault();
    setSubmittingRefund(true);
    try {
      await api.post('/refunds', {
        paymentId: refundTarget._id,
        reason: refundReason,
      });
      toast.success('Refund request submitted for supervisor approval.');
      setRefundTarget(null);
      setRefundReason('');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to submit refund request.');
    } finally {
      setSubmittingRefund(false);
    }
  };

  return (
    <DashboardLayout title="Payment History & Receipts" subtitle="View verified Razorpay test-mode transactions and download receipts">
      <Breadcrumbs
        items={[
          { label: 'Citizen Dashboard', to: '/citizen/dashboard' },
          { label: 'Payments' },
        ]}
      />

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : payments.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="No Payment Records"
          description="Your completed and attempted challan payments will appear here."
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-100">
                <tr>
                  <th className="px-4 py-3.5">Transaction ID</th>
                  <th className="px-4 py-3.5">Receipt No.</th>
                  <th className="px-4 py-3.5">Challan</th>
                  <th className="px-4 py-3.5">Method</th>
                  <th className="px-4 py-3.5">Amount</th>
                  <th className="px-4 py-3.5">Date</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((p) => (
                  <tr key={p._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 font-bold text-[#2563EB]">{p.transactionId}</td>
                    <td className="px-4 py-3.5 font-semibold">{p.receiptNumber}</td>
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-[#14213D]">{p.challan?.challanNumber}</p>
                      <p className="text-[10px] text-slate-500">{p.challan?.vehicleNumber}</p>
                    </td>
                    <td className="px-4 py-3.5">{p.paymentMethod}</td>
                    <td className="px-4 py-3.5 font-extrabold text-[#14213D]">
                      {formatCurrency(p.totalAmount)}
                    </td>
                    <td className="px-4 py-3.5 text-slate-500">{formatDateTime(p.paidAt)}</td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedReceipt(p)}
                          className="btn-secondary px-2.5 py-1.5 text-xs"
                        >
                          <Printer className="h-3.5 w-3.5" /> View
                        </button>
                        {['Success', 'Paid'].includes(p.status) && (
                          <button
                            type="button"
                            onClick={() =>
                              downloadProtectedBlob(
                                `/payments/${p._id}/receipt-pdf`,
                                `TrafficGuard-Receipt-${p.receiptNumber}.pdf`
                              )
                            }
                            className="btn-secondary px-2.5 py-1.5 text-xs text-[#2563EB] border-blue-200 hover:bg-blue-50"
                          >
                            <Download className="h-3.5 w-3.5" /> PDF
                          </button>
                        )}
                        {p.status === 'Success' && (
                          <button
                            type="button"
                            onClick={() => setRefundTarget(p)}
                            className="btn-secondary px-2.5 py-1.5 text-xs text-purple-700 border-purple-200 hover:bg-purple-50"
                          >
                            <RefreshCcw className="h-3.5 w-3.5" /> Refund
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Printable Receipt Modal */}
      <Modal
        isOpen={!!selectedReceipt}
        onClose={() => setSelectedReceipt(null)}
        title={`Payment Receipt — ${selectedReceipt?.receiptNumber}`}
      >
        {selectedReceipt && (
          <div className="print-container space-y-4 text-xs">
            <div className="rounded-xl bg-[#14213D] p-4 text-white flex justify-between items-center">
              <div>
                <p className="font-bold text-sm">TrafficGuard Official Payment Receipt</p>
                <p className="text-[11px] text-slate-300">Academic Razorpay Test-Mode Receipt</p>
              </div>
              <StatusBadge status={selectedReceipt.status} />
            </div>
            <div className="space-y-2 border border-slate-200 rounded-xl p-4">
              <div className="flex justify-between">
                <span className="text-slate-500">Transaction ID</span>
                <span className="font-bold">{selectedReceipt.transactionId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Receipt Number</span>
                <span className="font-bold">{selectedReceipt.receiptNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Challan Number</span>
                <span className="font-semibold">{selectedReceipt.challan?.challanNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Vehicle Number</span>
                <span className="font-semibold">{selectedReceipt.challan?.vehicleNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Method</span>
                <span className="font-semibold">{selectedReceipt.paymentMethod}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Date &amp; Time</span>
                <span className="font-semibold">{formatDateTime(selectedReceipt.paidAt)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-sm">
                <span className="font-bold text-[#14213D]">Total Paid</span>
                <span className="font-extrabold text-[#16A34A]">
                  {formatCurrency(selectedReceipt.totalAmount)}
                </span>
              </div>
            </div>
            <div className="no-print flex justify-end gap-2">
              <button type="button" onClick={() => window.print()} className="btn-primary">
                <Printer className="h-4 w-4" /> Print / Save PDF
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Request Refund Modal */}
      <Modal
        isOpen={!!refundTarget}
        onClose={() => setRefundTarget(null)}
        title="Request Fine Refund"
        subtitle={`Transaction ${refundTarget?.transactionId} • ${formatCurrency(refundTarget?.totalAmount)}`}
      >
        <form onSubmit={handleRefundSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Reason for Refund Request *
            </label>
            <textarea
              rows={3}
              required
              placeholder="e.g. Approved dispute on challan, duplicate payment, etc."
              className="input-field"
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRefundTarget(null)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submittingRefund} className="btn-primary">
              {submittingRefund ? 'Submitting...' : 'Submit Refund Request'}
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
