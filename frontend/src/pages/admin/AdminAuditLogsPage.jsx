import { useEffect, useState } from 'react';
import { ShieldAlert, Search } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import Breadcrumbs from '../../components/Breadcrumbs';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import Pagination from '../../components/Pagination';
import api from '../../services/api';
import { formatDateTime } from '../../utils/formatters';

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [entityType, setEntityType] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, pages: 1 });

  const loadLogs = async (targetPage = page) => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/audit-logs', {
        params: {
          page: targetPage,
          limit: 20,
          search: search || undefined,
          entityType: entityType || undefined,
        },
      });
      setLogs(data.logs || []);
      setPagination(data.pagination || { total: 0, pages: 1 });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs(1);
  }, [entityType]);

  return (
    <DashboardLayout
      title="Security & Audit Logs"
      subtitle="Immutable trail of authentication, enforcement, payment, dispute, and admin actions"
    >
      <Breadcrumbs
        items={[
          { label: 'Admin Dashboard', to: '/admin/dashboard' },
          { label: 'Audit Logs' },
        ]}
      />

      <div className="card p-4 mb-5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            className="input-field pl-9 text-xs"
            placeholder="Search action, actor name, reference..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                setPage(1);
                loadLogs(1);
              }
            }}
          />
        </div>
        <select
          className="input-field w-48 text-xs"
          value={entityType}
          onChange={(e) => {
            setPage(1);
            setEntityType(e.target.value);
          }}
        >
          <option value="">All Entity Types</option>
          <option value="Auth">Auth</option>
          <option value="ViolationReport">ViolationReport</option>
          <option value="Challan">Challan</option>
          <option value="Payment">Payment</option>
          <option value="Dispute">Dispute</option>
          <option value="Refund">Refund</option>
          <option value="FineSchedule">FineSchedule</option>
          <option value="Vehicle">Vehicle</option>
          <option value="User">User</option>
        </select>
        <button
          type="button"
          onClick={() => {
            setPage(1);
            loadLogs(1);
          }}
          className="btn-primary text-xs"
        >
          Filter Logs
        </button>
      </div>

      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-100">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Entity</th>
                  <th className="px-4 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => (
                  <tr key={log._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 whitespace-nowrap text-slate-500">
                      {formatDateTime(log.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-[#14213D]">{log.actorName}</p>
                      <p className="text-[10px] uppercase text-slate-400">{log.actorRole}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-[#2563EB]">
                        <ShieldAlert className="h-3 w-3" /> {log.action}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-700">{log.entityType}</p>
                      {log.entityRef && (
                        <p className="text-[10px] font-mono text-slate-500">{log.entityRef}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600 max-w-md">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="p-4 border-t border-slate-100">
            <Pagination
              currentPage={page}
              totalPages={pagination.pages || 1}
              onPageChange={(next) => {
                setPage(next);
                loadLogs(next);
              }}
            />
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
