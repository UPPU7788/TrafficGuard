import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Eye, ClipboardCheck, Download } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import EmptyState from '../../components/EmptyState';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import api from '../../services/api';
import { formatDate } from '../../utils/formatters';
import { downloadProtectedBlob } from '../../utils/download';

export default function OfficerReportsPage({ mode = 'assigned' }) {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const titles = {
    assigned: {
      title: 'Assigned Violation Reports',
      subtitle: 'Regional violation queue assigned for verification',
    },
    evidence: {
      title: 'Review Evidence Queue',
      subtitle: 'Inspect uploaded photographic & video proof before approving',
    },
    history: {
      title: 'Officer Case History',
      subtitle: 'Completed, approved, rejected, and fined reports',
    },
  };

  const loadReports = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/reports', {
        params: {
          limit: 100,
          search: search || undefined,
          status: statusFilter || undefined,
        },
      });
      let list = data.reports || [];
      if (mode === 'evidence' && !statusFilter) {
        list = list.filter((r) =>
          ['Submitted', 'Under Review', 'Additional Information Required'].includes(r.status)
        );
      } else if (mode === 'history' && !statusFilter) {
        list = list.filter((r) =>
          ['Approved', 'Rejected', 'Fine Generated'].includes(r.status)
        );
      }
      setReports(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, [mode, statusFilter]);

  const handleSearch = (e) => {
    e.preventDefault();
    loadReports();
  };

  return (
    <DashboardLayout title={titles[mode].title} subtitle={titles[mode].subtitle}>
      <div className="card p-4 mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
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

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => downloadProtectedBlob('/reports/export/csv', 'trafficguard-reports.csv')}
            className="btn-secondary text-xs"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
          <select
            className="input-field w-auto"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
          <option value="">All Relevant Statuses</option>
          <option value="Submitted">Submitted</option>
          <option value="Under Review">Under Review</option>
          <option value="Additional Information Required">Additional Info Required</option>
          <option value="Approved">Approved</option>
          <option value="Rejected">Rejected</option>
          <option value="Fine Generated">Fine Generated</option>
        </select>
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : reports.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="No Matching Reports"
          description="There are no regional violation reports in this queue right now."
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-100">
                <tr>
                  <th className="px-4 py-3.5">Report ID</th>
                  <th className="px-4 py-3.5">Citizen</th>
                  <th className="px-4 py-3.5">Vehicle</th>
                  <th className="px-4 py-3.5">Category</th>
                  <th className="px-4 py-3.5">Evidence</th>
                  <th className="px-4 py-3.5">Violation Date</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reports.map((r) => (
                  <tr key={r._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 font-bold text-[#2563EB]">{r.reportNumber}</td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-[#14213D]">{r.citizen?.name}</p>
                      <p className="text-[10px] text-slate-400">{r.citizen?.phone}</p>
                    </td>
                    <td className="px-4 py-3.5 font-semibold">{r.vehicleNumber}</td>
                    <td className="px-4 py-3.5">{r.violationCategory?.name}</td>
                    <td className="px-4 py-3.5">{r.evidenceFiles?.length || 0} file(s)</td>
                    <td className="px-4 py-3.5 text-slate-500">{formatDate(r.violationDate)}</td>
                    <td className="px-4 py-3.5"><StatusBadge status={r.status} /></td>
                    <td className="px-4 py-3.5 text-right">
                      <Link to={`/officer/reports/${r._id}`} className="btn-primary px-3 py-1.5 text-xs">
                        <Eye className="h-3.5 w-3.5" /> Review
                      </Link>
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
