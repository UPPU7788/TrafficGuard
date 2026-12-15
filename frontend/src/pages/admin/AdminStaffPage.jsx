import { useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Edit2,
  UserCheck,
  UserX,
  Mail,
  RefreshCw,
  BadgeCheck,
  Copy,
  ExternalLink,
  CheckCircle2,
  Shield,
} from 'lucide-react';
import { toast } from 'sonner';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatCard from '../../components/StatCard';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import EmptyState from '../../components/EmptyState';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import api from '../../services/api';
import { ROLE_LABELS, formatDate } from '../../utils/formatters';

const STAFF_ROLES = [
  { value: 'officer', label: 'Traffic Officer', defaultDept: 'Traffic Enforcement', defaultDesig: 'Inspector' },
  { value: 'supervisor', label: 'Supervisor', defaultDept: 'Regional Supervision', defaultDesig: 'Regional Supervisor' },
  { value: 'finance', label: 'Finance Staff', defaultDept: 'Revenue & Finance', defaultDesig: 'Finance Officer' },
  { value: 'admin', label: 'Administrator', defaultDept: 'System Administration', defaultDesig: 'System Administrator' },
];

const emptyForm = {
  name: '',
  email: '',
  phone: '',
  staffId: '',
  department: 'Traffic Enforcement',
  designation: 'Inspector',
  role: 'officer',
  region: '',
  isActive: true,
};

export default function AdminStaffPage() {
  const [staff, setStaff] = useState([]);
  const [summary, setSummary] = useState({});
  const [regions, setRegions] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');

  // Modals
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [generatingId, setGeneratingId] = useState(false);
  const [inviteInfo, setInviteInfo] = useState(null);

  const loadStaff = async () => {
    setLoading(true);
    try {
      const [sRes, rRes] = await Promise.all([
        api.get('/admin/staff', {
          params: {
            search: search || undefined,
            role: roleFilter || undefined,
            status: statusFilter || undefined,
            department: deptFilter || undefined,
          },
        }),
        api.get('/admin/regions'),
      ]);
      setStaff(sRes.data.staff || []);
      setSummary(sRes.data.summary || {});
      setRegions(rRes.data.regions || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load staff accounts.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStaff();
  }, [roleFilter, statusFilter]);

  const fetchNextStaffId = async (role) => {
    setGeneratingId(true);
    try {
      const { data } = await api.get('/admin/staff/next-id', { params: { role } });
      setForm((prev) => ({ ...prev, staffId: data.staffId }));
    } catch {
      // ignore
    } finally {
      setGeneratingId(false);
    }
  };

  const openAddModal = async () => {
    setEditing(null);
    const initialRole = roleFilter || 'officer';
    const roleMeta = STAFF_ROLES.find((r) => r.value === initialRole) || STAFF_ROLES[0];
    setForm({
      ...emptyForm,
      role: roleMeta.value,
      department: roleMeta.defaultDept,
      designation: roleMeta.defaultDesig,
    });
    setModalOpen(true);
    await fetchNextStaffId(roleMeta.value);
  };

  const openEditModal = (member) => {
    setEditing(member);
    setForm({
      name: member.name || '',
      email: member.email || '',
      phone: member.phone || '',
      staffId: member.staffId || member.badgeNumber || '',
      department: member.department || '',
      designation: member.designation || '',
      role: member.role || 'officer',
      region: member.region?._id || '',
      isActive: member.isActive,
    });
    setModalOpen(true);
  };

  const handleRoleChange = async (newRole) => {
    const meta = STAFF_ROLES.find((r) => r.value === newRole);
    setForm((prev) => ({
      ...prev,
      role: newRole,
      ...(editing
        ? {}
        : {
            department: meta?.defaultDept || prev.department,
            designation: meta?.defaultDesig || prev.designation,
          }),
    }));
    if (!editing) {
      await fetchNextStaffId(newRole);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/admin/staff/${editing._id}`, form);
        toast.success('Staff account updated successfully.');
        setModalOpen(false);
      } else {
        const { data } = await api.post('/admin/staff', form);
        toast.success(data.message || 'Staff account created.');
        setModalOpen(false);
        setInviteInfo({
          staff: data.staff,
          invitation: data.invitation,
        });
      }
      loadStaff();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to save staff account.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (member) => {
    try {
      const { data } = await api.patch(`/admin/staff/${member._id}/status`, {
        isActive: !member.isActive,
      });
      toast.success(data.message);
      loadStaff();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update status.');
    }
  };

  const handleResendInvite = async (member) => {
    try {
      const { data } = await api.post(`/admin/staff/${member._id}/resend-invite`);
      toast.success(data.message || 'Invitation link resent.');
      setInviteInfo({
        staff: member,
        invitation: data.invitation,
      });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to resend invitation.');
    }
  };

  const copySetupLink = (url) => {
    navigator.clipboard.writeText(url);
    toast.success('Password setup link copied to clipboard.');
  };

  return (
    <DashboardLayout
      title="Manage Staff & Officer Accounts"
      subtitle="Provision Traffic Officers, Supervisors, Finance Staff, and Administrators with secure SMTP onboarding"
    >
      {/* Staff Summary Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6 mb-6">
        <StatCard title="Total Staff" value={summary.total || 0} icon={BadgeCheck} tone="navy" />
        <StatCard title="Active Staff" value={summary.active || 0} icon={UserCheck} tone="green" />
        <StatCard title="Deactivated" value={summary.inactive || 0} icon={UserX} tone="red" />
        <StatCard title="Officers" value={summary.officer || 0} icon={Shield} tone="blue" />
        <StatCard title="Supervisors" value={summary.supervisor || 0} icon={Shield} tone="amber" />
        <StatCard title="Finance & Admin" value={(summary.finance || 0) + (summary.admin || 0)} icon={Shield} tone="purple" />
      </div>

      {/* Search & Filter Toolbar */}
      <div className="card p-4 mb-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadStaff();
          }}
          className="flex flex-wrap flex-1 gap-2"
        >
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search name, email, phone, Staff ID, dept..."
              className="input-field pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <input
            type="text"
            placeholder="Department..."
            className="input-field w-40"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
          />
          <button type="submit" className="btn-secondary">Search</button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <select
            className="input-field w-auto"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            <option value="">All Staff Roles</option>
            {STAFF_ROLES.map((r) => (
              <option key={r.value} value={r.value}>{r.label}</option>
            ))}
          </select>

          <select
            className="input-field w-auto"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="inactive">Deactivated Only</option>
          </select>

          <button type="button" onClick={openAddModal} className="btn-primary">
            <Plus className="h-4 w-4" /> Add New Staff
          </button>
        </div>
      </div>

      {/* Staff Directory Table */}
      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : staff.length === 0 ? (
        <EmptyState
          icon={BadgeCheck}
          title="No Staff Accounts Found"
          description="No staff records match your current search or filter criteria."
          action={
            <button type="button" onClick={openAddModal} className="btn-primary">
              <Plus className="h-4 w-4" /> Add New Staff
            </button>
          }
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-100">
                <tr>
                  <th className="px-4 py-3.5">Staff ID</th>
                  <th className="px-4 py-3.5">Full Name &amp; Contact</th>
                  <th className="px-4 py-3.5">Role</th>
                  <th className="px-4 py-3.5">Department &amp; Designation</th>
                  <th className="px-4 py-3.5">Region</th>
                  <th className="px-4 py-3.5">Onboarding</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {staff.map((m) => (
                  <tr key={m._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 font-extrabold text-[#2563EB]">
                      {m.staffId || m.badgeNumber || '—'}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-[#14213D]">{m.name}</p>
                      <p className="text-[11px] text-slate-500">{m.email}</p>
                      <p className="text-[11px] text-slate-400">{m.phone}</p>
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-[#14213D]">
                      {ROLE_LABELS[m.role]}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-slate-800">{m.department || '—'}</p>
                      <p className="text-[11px] text-slate-500">{m.designation || '—'}</p>
                    </td>
                    <td className="px-4 py-3.5">{m.region?.name || 'All Regions'}</td>
                    <td className="px-4 py-3.5">
                      {m.passwordSet === false ? (
                        <span className="inline-flex items-center rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                          Invite Pending
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          Configured
                        </span>
                      )}
                      <p className="text-[10px] text-slate-400 mt-0.5">{formatDate(m.createdAt)}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={m.isActive ? 'Active' : 'Inactive'} />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(m)}
                          className="btn-secondary px-2.5 py-1.5 text-xs"
                          title="Edit Staff Account"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResendInvite(m)}
                          className="btn-secondary px-2.5 py-1.5 text-xs text-[#2563EB]"
                          title="Send / Resend Password Setup Invite"
                        >
                          <Mail className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(m)}
                          className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                            m.isActive
                              ? 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          }`}
                          title={m.isActive ? 'Deactivate Account' : 'Activate Account'}
                        >
                          {m.isActive ? (
                            <UserX className="h-3.5 w-3.5" />
                          ) : (
                            <UserCheck className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Staff Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Update Staff Account (${editing.staffId || editing.badgeNumber})` : 'Add New Staff Account'}
        subtitle={
          editing
            ? 'Modify role, department, designation, or contact details'
            : 'Automatically generates unique Staff ID and sends an encrypted setup link via SMTP'
        }
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. Ravi Teja Reddy"
                className="input-field"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Role *</label>
              <select
                required
                className="input-field"
                value={form.role}
                onChange={(e) => handleRoleChange(e.target.value)}
              >
                {STAFF_ROLES.map((r) => (
                  <option key={r.value} value={r.value}>{r.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Email Address *</label>
              <input
                type="email"
                required
                placeholder="staff.name@trafficguard.gov.in"
                className="input-field"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Mobile Number *</label>
              <input
                type="tel"
                required
                placeholder="9848012345"
                className="input-field"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Unique Staff ID *</label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  required
                  placeholder="TG-OFF-001"
                  className="input-field uppercase font-bold"
                  value={form.staffId}
                  onChange={(e) => setForm({ ...form, staffId: e.target.value.toUpperCase() })}
                />
                {!editing && (
                  <button
                    type="button"
                    disabled={generatingId}
                    onClick={() => fetchNextStaffId(form.role)}
                    className="btn-secondary px-2.5 shrink-0"
                    title="Auto-generate next unique Staff ID"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${generatingId ? 'animate-spin' : ''}`} />
                  </button>
                )}
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Assigned Region</label>
              <select
                className="input-field"
                value={form.region}
                onChange={(e) => setForm({ ...form, region: e.target.value })}
              >
                <option value="">All Regions / HQ</option>
                {regions.map((reg) => (
                  <option key={reg._id} value={reg._id}>
                    {reg.name} ({reg.district})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Department *</label>
              <input
                type="text"
                required
                placeholder="e.g. Traffic Enforcement"
                className="input-field"
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Designation *</label>
              <input
                type="text"
                required
                placeholder="e.g. Sub-Inspector"
                className="input-field"
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
              />
            </div>
          </div>

          {!editing && (
            <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-[11px] text-blue-900">
              <strong>Security Notice:</strong> Plain-text passwords are never stored. Submitting this form
              creates the staff account in MongoDB and dispatches a time-limited password setup link via SMTP
              to the staff member&apos;s email address.
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : editing ? 'Update Staff Account' : 'Create Staff & Send Invite'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Invitation Confirmation Modal */}
      <Modal
        isOpen={!!inviteInfo}
        onClose={() => setInviteInfo(null)}
        title="Staff Invitation Dispatched"
        maxWidth="max-w-lg"
      >
        {inviteInfo && (
          <div className="space-y-4 text-xs">
            <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
              <CheckCircle2 className="h-5 w-5 text-[#16A34A] shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">
                  Invitation email dispatched for {inviteInfo.staff?.name} ({inviteInfo.staff?.staffId})
                </p>
                <p className="mt-1">
                  Recipient: <span className="font-semibold">{inviteInfo.staff?.email}</span> • Delivery Mode:{' '}
                  <span className="uppercase font-bold">{inviteInfo.invitation?.mode}</span>
                </p>
              </div>
            </div>

            {inviteInfo.invitation?.setupUrlPreview && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-2 text-amber-900">
                <p className="font-bold">
                  Local Demo Preview (SMTP credentials not configured in .env):
                </p>
                <p className="break-all rounded-lg bg-white p-2.5 font-mono text-[11px] border border-amber-200 text-slate-800">
                  {inviteInfo.invitation.setupUrlPreview}
                </p>
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => copySetupLink(inviteInfo.invitation.setupUrlPreview)}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy Setup Link
                  </button>
                  <a
                    href={inviteInfo.invitation.setupUrlPreview}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-primary px-3 py-1.5 text-xs"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> Open Password Setup
                  </a>
                </div>
              </div>
            )}

            <div className="flex justify-end">
              <button type="button" onClick={() => setInviteInfo(null)} className="btn-primary">
                Done
              </button>
            </div>
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}
