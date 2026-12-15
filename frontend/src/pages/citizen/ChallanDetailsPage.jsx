import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Printer, Download, CreditCard, Scale, ArrowLeft, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import DashboardLayout from '../../layouts/DashboardLayout';
import Breadcrumbs from '../../components/Breadcrumbs';
import StatusBadge from '../../components/StatusBadge';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import api from '../../services/api';
import { formatCurrency, formatDate, formatDateTime } from '../../utils/formatters';
import { downloadProtectedBlob } from '../../utils/download';

export default function ChallanDetailsPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get(`/challans/${id}`)
      .then((res) => setData(res.data))
      .catch(() => toast.error('Failed to load challan details.'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <DashboardLayout title="Challan Receipt">
        <LoadingSkeleton rows={6} />
      </DashboardLayout>
    );
  }

  if (!data?.challan) {
    return (
      <DashboardLayout title="Challan Not Found">
        <div className="card p-8 text-center">
          <p className="text-sm text-slate-600">Challan record could not be located.</p>
          <Link to="/citizen/challans" className="btn-primary mt-4">Back to My Challans</Link>
        </div>
      </DashboardLayout>
    );
  }

  const { challan, payments = [], disputes = [] } = data;
  const successPayment = payments.find((p) => p.status === 'Success');

  return (
    <DashboardLayout title={`E-Challan ${challan.challanNumber}`} subtitle="Official printable challan & fine breakdown">
      <Breadcrumbs
        items={[
          { label: 'Citizen Dashboard', to: '/citizen/dashboard' },
          { label: 'My Challans', to: '/citizen/challans' },
          { label: challan.challanNumber },
        ]}
      />

      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link to="/citizen/challans" className="btn-secondary text-xs">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Challans
        </Link>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              downloadProtectedBlob(
                `/challans/${challan._id}/pdf`,
                `TrafficGuard-Challan-${challan.challanNumber}.pdf`
              )
            }
            className="btn-secondary text-xs"
          >
            <Download className="h-4 w-4" /> Download Challan PDF
          </button>
          <button type="button" onClick={() => window.print()} className="btn-secondary text-xs">
            <Printer className="h-4 w-4" /> Print
          </button>
          {challan.paymentStatus === 'Unpaid' && (
            <>
              <Link to={`/citizen/disputes?challanId=${challan._id}`} className="btn-secondary text-xs">
                <Scale className="h-4 w-4" /> Raise Dispute
              </Link>
              <Link to={`/citizen/pay/${challan._id}`} className="btn-primary text-xs">
                <CreditCard className="h-4 w-4" /> Pay {formatCurrency(challan.totalPayable)}
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Printable Official Receipt-Style Challan */}
      <div className="print-container mx-auto max-w-3xl card overflow-hidden">
        <div className="bg-[#14213D] px-6 py-5 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-8 w-8 text-blue-400" />
            <div>
              <h2 className="text-lg font-extrabold tracking-tight">TRAFFICGUARD E-CHALLAN NOTICE</h2>
              <p className="text-xs text-slate-300">Digital Traffic Violation &amp; Fine Management Receipt</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-[11px] uppercase text-slate-300">Challan Reference</p>
            <p className="text-base font-extrabold text-blue-300">{challan.challanNumber}</p>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <p className="text-xs text-slate-400 uppercase font-semibold">Issued To</p>
              <p className="text-base font-bold text-[#14213D]">{challan.citizen?.name}</p>
              <p className="text-xs text-slate-500">
                {challan.citizen?.email} • {challan.citizen?.phone}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-400 uppercase font-semibold mb-1">Current Status</p>
              <StatusBadge status={challan.paymentStatus} className="text-sm px-3 py-1" />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
            <div className="rounded-xl bg-[#F4F7FB] p-4 space-y-2">
              <h3 className="font-bold uppercase tracking-wider text-slate-500">Vehicle &amp; Incident</h3>
              <div className="flex justify-between">
                <span className="text-slate-500">Vehicle Number</span>
                <span className="font-bold text-[#14213D]">{challan.vehicleNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Vehicle Type</span>
                <span className="font-semibold">{challan.vehicleType || '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Violation</span>
                <span className="font-bold text-[#DC2626]">{challan.violationCategory?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Violation Date</span>
                <span className="font-semibold">{formatDate(challan.violationDate)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Location</span>
                <span className="font-semibold text-right max-w-[180px]">{challan.location}</span>
              </div>
            </div>

            <div className="rounded-xl bg-[#F4F7FB] p-4 space-y-2">
              <h3 className="font-bold uppercase tracking-wider text-slate-500">Issuance &amp; Dates</h3>
              <div className="flex justify-between">
                <span className="text-slate-500">Linked Report</span>
                <span className="font-bold">{challan.report?.reportNumber || '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Region</span>
                <span className="font-semibold">{challan.region?.name || 'Central'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Issued By Officer</span>
                <span className="font-semibold">
                  {challan.issuedBy?.name} ({challan.issuedBy?.badgeNumber})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Issue Date</span>
                <span className="font-semibold">{formatDate(challan.issueDate)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Due Date</span>
                <span className="font-bold text-[#14213D]">{formatDate(challan.dueDate)}</span>
              </div>
            </div>
          </div>

          {/* Financial Breakdown */}
          <div className="rounded-xl border border-slate-200 overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3 text-left">Fee Component</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="px-4 py-3 font-medium">
                    Base Violation Penalty ({challan.violationCategory?.name})
                  </td>
                  <td className="px-4 py-3 text-right font-semibold">{formatCurrency(challan.fineAmount)}</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium">
                    Late Fee ({challan.daysOverdue || 0} overdue days @ {formatCurrency(challan.lateFeePerDay)}/day)
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-[#DC2626]">
                    {formatCurrency(challan.lateFee)}
                  </td>
                </tr>
                <tr className="bg-blue-50/60">
                  <td className="px-4 py-3.5 text-sm font-extrabold text-[#14213D]">Total Payable Amount</td>
                  <td className="px-4 py-3.5 text-right text-base font-extrabold text-[#2563EB]">
                    {formatCurrency(challan.totalPayable)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {successPayment && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
              <p className="font-bold">Payment Verified &amp; Settled (Razorpay Test Mode)</p>
              <p className="mt-1">
                Transaction ID: <span className="font-bold">{successPayment.transactionId}</span> • Receipt:{' '}
                <span className="font-bold">{successPayment.receiptNumber}</span> • Paid via{' '}
                {successPayment.paymentMethod} on {formatDateTime(successPayment.paidAt)}
              </p>
            </div>
          )}

          {disputes.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
              <p className="font-bold text-[#14213D]">Related Disputes</p>
              {disputes.map((d) => (
                <div key={d._id} className="mt-2 flex items-center justify-between">
                  <span>{d.disputeNumber} — {d.reason}</span>
                  <StatusBadge status={d.status} />
                </div>
              ))}
            </div>
          )}

          <p className="text-[11px] text-slate-400 text-center border-t border-slate-100 pt-4">
            This is a system-generated academic demonstration document from TrafficGuard. No actual legal or banking liability applies.
          </p>
        </div>
      </div>
    </DashboardLayout>
  );
}
