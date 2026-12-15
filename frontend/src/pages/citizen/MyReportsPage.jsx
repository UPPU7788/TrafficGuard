import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Eye, Plus, FileText } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import Breadcrumbs from '../../components/Breadcrumbs';
import StatusBadge from '../../components/StatusBadge';
import Pagination from '../../components/Pagination';
import EmptyState from '../../components/EmptyState';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import api from '../../services/api';
import { formatDate } from '../../utils/formatters';

const STATUS_OPTIONS = [
  'Submitted',
  'Under Review',
  'Additional Information Required',
  'Approved',
  'Rejected',
  'Fine Generated',
];

export default function MyReportsPage() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortOrder, setSortOrder] = useState('-createdAt');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, pages: 1 });

  const fetchReports = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/reports', {
        params: {
          search: search || undefined,
          status: statusFilter || undefined,
          sort: sortOrder,
          page,
          limit: 8,
        },
      });
      setReports(data.reports || []);
      setPagination(data.pagination || { total: 0, pages: 1 });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [statusFilter, sortOrder, page]);

  const handleSearch = (e) => {
    e.preventDefault();
    setPage(1);
    fetchReports();
  };

  return (
    <DashboardLayout title="My Violation Reports" subtitle="Track status and officer review progress">
      <Breadcrumbs
        items={[
          { label: 'Citizen Dashboard', to: '/citizen/dashboard' },
          { label: 'My Reports' },
        ]}
      />

      <div className="card p-4 mb-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <form onSubmit={handleSearch} className="flex flex-1 gap-2">
          <div className="relative flex-1 max-w-sm">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search Report ID, Vehicle, Location..."
              className="input-field pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button type="submit" className="btn-secondary">Search</button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <select
            className="input-field w-auto"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Statuses</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <select
            className="input-field w-auto"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
          >
            <option value="-createdAt">Newest First</option>
            <option value="createdAt">Oldest First</option>
          </select>

          <Link to="/citizen/report-violation" className="btn-primary">
            <Plus className="h-4 w-4" /> New Report
          </Link>
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : reports.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No Reports Found"
          description="You have not submitted any traffic violation reports matching these criteria."
          action={
            <Link to="/citizen/report-violation" className="btn-primary">
              Report a Violation
            </Link>
          }
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-100">
                <tr>
                  <th className="px-4 py-3.5">Report ID</th>
                  <th className="px-4 py-3.5">Vehicle No.</th>
                  <th className="px-4 py-3.5">Category</th>
                  <th className="px-4 py-3.5">Submitted On</th>
                  <th className="px-4 py-3.5">Location</th>
                  <th className="px-4 py-3.5">Assigned Officer</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reports.map((r) => (
                  <tr key={r._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 font-bold text-[#2563EB]">{r.reportNumber}</td>
                    <td className="px-4 py-3.5 font-semibold text-[#14213D]">{r.vehicleNumber}</td>
                    <td className="px-4 py-3.5">{r.violationCategory?.name}</td>
                    <td className="px-4 py-3.5 text-slate-500">{formatDate(r.createdAt)}</td>
                    <td className="px-4 py-3.5 max-w-[200px] truncate">{r.location}</td>
                    <td className="px-4 py-3.5">
                      {r.assignedOfficer?.name || <span className="text-slate-400">Pending</span>}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <Link
                        to={`/citizen/reports/${r._id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-[#14213D] hover:border-[#2563EB] hover:text-[#2563EB]"
                      >
                        <Eye className="h-3.5 w-3.5" /> Details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={page}
            totalPages={pagination.pages}
            onPageChange={(p) => setPage(p)}
          />
        </div>
      )}
    </DashboardLayout>
  );
}
