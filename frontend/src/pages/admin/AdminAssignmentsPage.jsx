import { useEffect, useState } from 'react';
import { UserCheck } from 'lucide-react';
import { toast } from 'sonner';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import api from '../../services/api';
import { formatDate } from '../../utils/formatters';

export default function AdminAssignmentsPage() {
  const [reports, setReports] = useState([]);
  const [officers, setOfficers] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const [rRes, uRes] = await Promise.all([
        api.get('/reports?limit=100'),
        api.get('/admin/users?role=officer'),
      ]);
      setReports(rRes.data.reports || []);
      setOfficers(uRes.data.users || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAssign = async (reportId, officerId) => {
    if (!officerId) return;
    try {
      await api.post('/admin/assign-officer', { reportId, officerId });
      toast.success('Officer assigned to violation report.');
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Assignment failed.');
    }
  };

  return (
    <DashboardLayout
      title="Officer Assignment"
      subtitle="Assign or reassign traffic officers to pending and regional violation reports"
    >
      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-100">
                <tr>
                  <th className="px-4 py-3.5">Report ID</th>
                  <th className="px-4 py-3.5">Vehicle &amp; Category</th>
                  <th className="px-4 py-3.5">Region</th>
                  <th className="px-4 py-3.5">Date</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Assigned Officer</th>
                  <th className="px-4 py-3.5">Assign / Reassign</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reports.map((r) => (
                  <tr key={r._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 font-bold text-[#2563EB]">{r.reportNumber}</td>
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-[#14213D]">{r.vehicleNumber}</p>
                      <p className="text-[10px] text-slate-500">{r.violationCategory?.name}</p>
                    </td>
                    <td className="px-4 py-3.5">{r.region?.name || r.district}</td>
                    <td className="px-4 py-3.5 text-slate-500">{formatDate(r.violationDate)}</td>
                    <td className="px-4 py-3.5"><StatusBadge status={r.status} /></td>
                    <td className="px-4 py-3.5 font-semibold">
                      {r.assignedOfficer?.name || <span className="text-amber-600">Unassigned</span>}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <UserCheck className="h-4 w-4 text-[#2563EB] shrink-0" />
                        <select
                          className="input-field py-1.5 text-xs"
                          value={r.assignedOfficer?._id || ''}
                          onChange={(e) => handleAssign(r._id, e.target.value)}
                        >
                          <option value="">-- Select Officer --</option>
                          {officers.map((off) => (
                            <option key={off._id} value={off._id}>
                              {off.name} ({off.region?.name || 'Global'})
                            </option>
                          ))}
                        </select>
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
