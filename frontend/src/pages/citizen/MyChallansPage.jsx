import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, CreditCard, Eye, Download, Receipt } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import Breadcrumbs from '../../components/Breadcrumbs';
import StatusBadge from '../../components/StatusBadge';
import EmptyState from '../../components/EmptyState';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import api from '../../services/api';
import { formatCurrency, formatDate } from '../../utils/formatters';

export default function MyChallansPage() {
  const [challans, setChallans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const loadChallans = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/challans', {
        params: {
          search: search || undefined,
          paymentStatus: statusFilter || undefined,
        },
      });
      setChallans(data.challans || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadChallans();
  }, [statusFilter]);

  const handleSearch = (e) => {
    e.preventDefault();
    loadChallans();
  };

  return (
    <DashboardLayout title="My Challans & Fines" subtitle="View issued e-challans, late fees, and pay online">
      <Breadcrumbs
        items={[
          { label: 'Citizen Dashboard', to: '/citizen/dashboard' },
          { label: 'My Challans' },
        ]}
      />

      <div className="card p-4 mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <form onSubmit={handleSearch} className="flex flex-1 gap-2">
          <div className="relative flex-1 max-w-sm">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search Challan ID or Vehicle Number..."
              className="input-field pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button type="submit" className="btn-secondary">Search</button>
        </form>

        <select
          className="input-field w-auto"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All Payment Statuses</option>
          <option value="Unpaid">Unpaid</option>
          <option value="Paid">Paid</option>
          <option value="Refunded">Refunded</option>
          <option value="Cancelled">Cancelled</option>
        </select>
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : challans.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="No Challans Found"
          description="You have no e-challans matching your filter."
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-100">
                <tr>
                  <th className="px-4 py-3.5">Challan ID</th>
                  <th className="px-4 py-3.5">Vehicle</th>
                  <th className="px-4 py-3.5">Violation</th>
                  <th className="px-4 py-3.5">Issue / Due Date</th>
                  <th className="px-4 py-3.5">Base Fine</th>
                  <th className="px-4 py-3.5">Late Fee</th>
                  <th className="px-4 py-3.5">Total Payable</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {challans.map((c) => (
                  <tr key={c._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 font-bold text-[#2563EB]">{c.challanNumber}</td>
                    <td className="px-4 py-3.5 font-semibold text-[#14213D]">{c.vehicleNumber}</td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-slate-800">{c.violationCategory?.name}</p>
                      <p className="text-[10px] text-slate-400">{formatDate(c.violationDate)}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p>Issued: {formatDate(c.issueDate)}</p>
                      <p className={c.daysOverdue > 0 ? 'text-[#DC2626] font-semibold' : 'text-slate-500'}>
                        Due: {formatDate(c.dueDate)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 font-medium">{formatCurrency(c.fineAmount)}</td>
                    <td className="px-4 py-3.5 text-[#DC2626] font-semibold">
                      {c.lateFee > 0 ? formatCurrency(c.lateFee) : '₹0'}
                    </td>
                    <td className="px-4 py-3.5 font-extrabold text-[#14213D]">
                      {formatCurrency(c.totalPayable)}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={c.paymentStatus} />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {c.paymentStatus === 'Unpaid' && (
                          <Link
                            to={`/citizen/pay/${c._id}`}
                            className="btn-primary px-3 py-1.5 text-xs"
                          >
                            <CreditCard className="h-3.5 w-3.5" /> Pay Now
                          </Link>
                        )}
                        <Link
                          to={`/citizen/challans/${c._id}`}
                          className="btn-secondary px-2.5 py-1.5 text-xs"
                        >
                          {c.paymentStatus === 'Paid' ? (
                            <>
                              <Download className="h-3.5 w-3.5" /> Receipt
                            </>
                          ) : (
                            <>
                              <Eye className="h-3.5 w-3.5" /> View
                            </>
                          )}
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
