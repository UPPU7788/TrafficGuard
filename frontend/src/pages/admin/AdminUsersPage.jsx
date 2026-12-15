import { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, Search, UserCheck, UserX } from 'lucide-react';
import { toast } from 'sonner';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import ConfirmDialog from '../../components/ConfirmDialog';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import api from '../../services/api';
import { ROLE_LABELS } from '../../utils/formatters';

const ROLES = [
  { key: '', label: 'All Users' },
  { key: 'citizen', label: 'Citizens' },
  { key: 'officer', label: 'Traffic Officers' },
  { key: 'supervisor', label: 'Supervisors' },
  { key: 'finance', label: 'Finance Staff' },
  { key: 'admin', label: 'Administrators' },
];

const emptyForm = {
  name: '',
  email: '',
  password: 'Password@123',
  phone: '',
  role: 'officer',
  region: '',
  badgeNumber: '',
  city: '',
  state: '',
  isActive: true,
};

export default function AdminUsersPage() {
  const [users, setUsers] = useState([]);
  const [regions, setRegions] = useState([]);
  const [roleTab, setRoleTab] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [uRes, rRes] = await Promise.all([
        api.get('/admin/users', {
          params: { role: roleTab || undefined, search: search || undefined },
        }),
        api.get('/admin/regions'),
      ]);
      setUsers(uRes.data.users || []);
      setRegions(rRes.data.regions || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [roleTab]);

  const openAdd = () => {
    setEditing(null);
    setForm({ ...emptyForm, role: roleTab || 'officer' });
    setModalOpen(true);
  };

  const openEdit = (u) => {
    setEditing(u);
    setForm({
      name: u.name,
      email: u.email,
      password: '',
      phone: u.phone || '',
      role: u.role,
      region: u.region?._id || '',
      badgeNumber: u.badgeNumber || '',
      city: u.city || '',
      state: u.state || '',
      isActive: u.isActive,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/admin/users/${editing._id}`, form);
        toast.success('User account updated.');
      } else {
        await api.post('/admin/users', form);
        toast.success('User account created.');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (u) => {
    try {
      await api.put(`/admin/users/${u._id}`, { isActive: !u.isActive });
      toast.success(`Account ${!u.isActive ? 'activated' : 'deactivated'}.`);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update status.');
    }
  };

  const confirmDelete = async () => {
    try {
      await api.delete(`/admin/users/${deleting._id}`);
      toast.success('User deleted.');
      setDeleting(null);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed.');
    }
  };

  return (
    <DashboardLayout
      title="User & Staff Management"
      subtitle="Manage citizens, traffic officers, supervisors, finance staff, and administrators"
    >
      {/* Role Filter Tabs */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 rounded-xl bg-white p-1 border border-slate-200">
          {ROLES.map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => setRoleTab(r.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                roleTab === r.key
                  ? 'bg-[#14213D] text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadData();
            }}
            className="flex gap-2"
          >
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search name, email, badge..."
                className="input-field pl-9 w-56"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <button type="submit" className="btn-secondary">Filter</button>
          </form>
          <button type="button" onClick={openAdd} className="btn-primary">
            <Plus className="h-4 w-4" /> Add Account
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-100">
                <tr>
                  <th className="px-4 py-3.5">Name &amp; Email</th>
                  <th className="px-4 py-3.5">Role</th>
                  <th className="px-4 py-3.5">Badge / Phone</th>
                  <th className="px-4 py-3.5">Region</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-[#14213D]">{u.name}</p>
                      <p className="text-[11px] text-slate-500">{u.email}</p>
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-[#2563EB]">
                      {ROLE_LABELS[u.role]}
                    </td>
                    <td className="px-4 py-3.5">
                      <p>{u.badgeNumber || '—'}</p>
                      <p className="text-[11px] text-slate-500">{u.phone}</p>
                    </td>
                    <td className="px-4 py-3.5">{u.region?.name || '—'}</td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={u.isActive ? 'Active' : 'Inactive'} />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(u)}
                          className="btn-secondary px-2.5 py-1.5 text-xs"
                          title="Edit"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleActive(u)}
                          className="btn-secondary px-2.5 py-1.5 text-xs"
                          title={u.isActive ? 'Deactivate' : 'Activate'}
                        >
                          {u.isActive ? (
                            <UserX className="h-3.5 w-3.5 text-amber-600" />
                          ) : (
                            <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleting(u)}
                          className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs text-[#DC2626] hover:bg-red-100"
                          title="Delete"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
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

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit User Account' : 'Create User / Staff Account'}
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                required
                className="input-field"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Email *</label>
              <input
                type="email"
                required
                disabled={!!editing}
                className="input-field disabled:bg-slate-100"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            {!editing && (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Initial Password *</label>
                <input
                  type="text"
                  required
                  className="input-field"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
              </div>
            )}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Phone *</label>
              <input
                type="text"
                required
                className="input-field"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Role *</label>
              <select
                className="input-field"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
              >
                <option value="citizen">Citizen</option>
                <option value="officer">Traffic Officer</option>
                <option value="supervisor">Supervisor</option>
                <option value="finance">Finance Staff</option>
                <option value="admin">Administrator</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Assigned Region</label>
              <select
                className="input-field"
                value={form.region}
                onChange={(e) => setForm({ ...form, region: e.target.value })}
              >
                <option value="">None / Global</option>
                {regions.map((r) => (
                  <option key={r._id} value={r._id}>
                    {r.name} ({r.district})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Badge / Staff ID</label>
              <input
                type="text"
                placeholder="TG-OFF-105"
                className="input-field"
                value={form.badgeNumber}
                onChange={(e) => setForm({ ...form, badgeNumber: e.target.value })}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">City</label>
              <input
                type="text"
                className="input-field"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Account'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        title="Delete User Account"
        message={`Permanently delete ${deleting?.name} (${deleting?.email})?`}
        confirmText="Delete User"
      />
    </DashboardLayout>
  );
}
