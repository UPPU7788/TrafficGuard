import { useEffect, useState } from 'react';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import api from '../../services/api';
import { formatCurrency, formatDate, formatDateTime } from '../../utils/formatters';

export default function AdminRecordsPage({ entity = 'reports' }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const meta = {
    reports: { title: 'All Violation Reports', endpoint: '/reports?limit=100', key: 'reports' },
    challans: { title: 'All E-Challans', endpoint: '/challans', key: 'challans' },
    payments: { title: 'All Payment Transactions', endpoint: '/payments', key: 'payments' },
    disputes: { title: 'All Challan Disputes', endpoint: '/disputes', key: 'disputes' },
    refunds: { title: 'All Refund Requests', endpoint: '/refunds', key: 'refunds' },
  };

  useEffect(() => {
    setLoading(true);
    const cfg = meta[entity];
    api
      .get(cfg.endpoint)
      .then(({ data }) => setItems(data[cfg.key] || []))
      .finally(() => setLoading(false));
  }, [entity]);

  return (
    <DashboardLayout title={meta[entity].title} subtitle="System-wide administrative oversight log">
      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            {entity === 'reports' && (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-100">
                  <tr>
                    <th className="px-4 py-3.5">Report ID</th>
                    <th className="px-4 py-3.5">Citizen</th>
                    <th className="px-4 py-3.5">Vehicle</th>
                    <th className="px-4 py-3.5">Category</th>
                    <th className="px-4 py-3.5">Region</th>
                    <th className="px-4 py-3.5">Officer</th>
                    <th className="px-4 py-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((r) => (
                    <tr key={r._id}>
                      <td className="px-4 py-3.5 font-bold text-[#2563EB]">{r.reportNumber}</td>
                      <td className="px-4 py-3.5">{r.citizen?.name}</td>
                      <td className="px-4 py-3.5 font-semibold">{r.vehicleNumber}</td>
                      <td className="px-4 py-3.5">{r.violationCategory?.name}</td>
                      <td className="px-4 py-3.5">{r.region?.name || r.district}</td>
                      <td className="px-4 py-3.5">{r.assignedOfficer?.name || 'Unassigned'}</td>
                      <td className="px-4 py-3.5"><StatusBadge status={r.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {entity === 'challans' && (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-100">
                  <tr>
                    <th className="px-4 py-3.5">Challan ID</th>
                    <th className="px-4 py-3.5">Citizen</th>
                    <th className="px-4 py-3.5">Vehicle</th>
                    <th className="px-4 py-3.5">Violation</th>
                    <th className="px-4 py-3.5">Total Payable</th>
                    <th className="px-4 py-3.5">Due Date</th>
                    <th className="px-4 py-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((c) => (
                    <tr key={c._id}>
                      <td className="px-4 py-3.5 font-bold text-[#2563EB]">{c.challanNumber}</td>
                      <td className="px-4 py-3.5">{c.citizen?.name}</td>
                      <td className="px-4 py-3.5 font-semibold">{c.vehicleNumber}</td>
                      <td className="px-4 py-3.5">{c.violationCategory?.name}</td>
                      <td className="px-4 py-3.5 font-bold">{formatCurrency(c.totalPayable)}</td>
                      <td className="px-4 py-3.5">{formatDate(c.dueDate)}</td>
                      <td className="px-4 py-3.5"><StatusBadge status={c.paymentStatus} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {entity === 'payments' && (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-100">
                  <tr>
                    <th className="px-4 py-3.5">Transaction ID</th>
                    <th className="px-4 py-3.5">Citizen</th>
                    <th className="px-4 py-3.5">Challan</th>
                    <th className="px-4 py-3.5">Method</th>
                    <th className="px-4 py-3.5">Amount</th>
                    <th className="px-4 py-3.5">Date</th>
                    <th className="px-4 py-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((p) => (
                    <tr key={p._id}>
                      <td className="px-4 py-3.5 font-bold text-[#2563EB]">{p.transactionId}</td>
                      <td className="px-4 py-3.5">{p.citizen?.name}</td>
                      <td className="px-4 py-3.5">{p.challan?.challanNumber}</td>
                      <td className="px-4 py-3.5">{p.paymentMethod}</td>
                      <td className="px-4 py-3.5 font-bold">{formatCurrency(p.totalAmount)}</td>
                      <td className="px-4 py-3.5">{formatDateTime(p.paidAt)}</td>
                      <td className="px-4 py-3.5"><StatusBadge status={p.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {entity === 'disputes' && (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-100">
                  <tr>
                    <th className="px-4 py-3.5">Dispute ID</th>
                    <th className="px-4 py-3.5">Citizen</th>
                    <th className="px-4 py-3.5">Challan</th>
                    <th className="px-4 py-3.5">Reason</th>
                    <th className="px-4 py-3.5">Reviewed By</th>
                    <th className="px-4 py-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((d) => (
                    <tr key={d._id}>
                      <td className="px-4 py-3.5 font-bold text-[#2563EB]">{d.disputeNumber}</td>
                      <td className="px-4 py-3.5">{d.citizen?.name}</td>
                      <td className="px-4 py-3.5">{d.challan?.challanNumber}</td>
                      <td className="px-4 py-3.5">{d.reason}</td>
                      <td className="px-4 py-3.5">{d.reviewedBy?.name || 'Pending'}</td>
                      <td className="px-4 py-3.5"><StatusBadge status={d.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {entity === 'refunds' && (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-100">
                  <tr>
                    <th className="px-4 py-3.5">Refund ID</th>
                    <th className="px-4 py-3.5">Citizen</th>
                    <th className="px-4 py-3.5">Challan</th>
                    <th className="px-4 py-3.5">Amount</th>
                    <th className="px-4 py-3.5">Supervisor</th>
                    <th className="px-4 py-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((rf) => (
                    <tr key={rf._id}>
                      <td className="px-4 py-3.5 font-bold text-[#2563EB]">{rf.refundNumber}</td>
                      <td className="px-4 py-3.5">{rf.citizen?.name}</td>
                      <td className="px-4 py-3.5">{rf.challan?.challanNumber}</td>
                      <td className="px-4 py-3.5 font-bold">{formatCurrency(rf.amount)}</td>
                      <td className="px-4 py-3.5">{rf.supervisorReviewedBy?.name || 'Pending'}</td>
                      <td className="px-4 py-3.5"><StatusBadge status={rf.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
