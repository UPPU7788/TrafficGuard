import { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import ConfirmDialog from '../../components/ConfirmDialog';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import api from '../../services/api';
import { formatCurrency, formatDate } from '../../utils/formatters';

export function AdminVehiclesPage() {
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/vehicles');
      setVehicles(data.vehicles || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleDelete = async () => {
    await api.delete(`/vehicles/${deleting._id}`);
    toast.success('Vehicle deleted.');
    setDeleting(null);
    load();
  };

  return (
    <DashboardLayout title="Vehicle Registry Management" subtitle="Inspect and manage all citizen-registered vehicles">
      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-100">
                <tr>
                  <th className="px-4 py-3.5">Registration No.</th>
                  <th className="px-4 py-3.5">Owner</th>
                  <th className="px-4 py-3.5">Type</th>
                  <th className="px-4 py-3.5">Brand &amp; Model</th>
                  <th className="px-4 py-3.5">State</th>
                  <th className="px-4 py-3.5">Reg. Date</th>
                  <th className="px-4 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {vehicles.map((v) => (
                  <tr key={v._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 font-bold text-[#14213D]">{v.registrationNumber}</td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold">{v.owner?.name}</p>
                      <p className="text-[10px] text-slate-400">{v.owner?.email}</p>
                    </td>
                    <td className="px-4 py-3.5">{v.vehicleType}</td>
                    <td className="px-4 py-3.5">{v.brand} {v.model}</td>
                    <td className="px-4 py-3.5">{v.registrationState}</td>
                    <td className="px-4 py-3.5 text-slate-500">{formatDate(v.registrationDate)}</td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => setDeleting(v)}
                        className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs text-[#DC2626]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <ConfirmDialog
        isOpen={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title="Remove Vehicle Record"
        message={`Delete vehicle ${deleting?.registrationNumber}?`}
      />
    </DashboardLayout>
  );
}

export function AdminCategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', code: '', severity: 'Medium', description: '' });

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/categories');
      setCategories(data.categories || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.put(`/admin/categories/${editing._id}`, form);
        toast.success('Category updated.');
      } else {
        await api.post('/admin/categories', form);
        toast.success('Category created.');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Save failed.');
    }
  };

  const handleDelete = async (id) => {
    await api.delete(`/admin/categories/${id}`);
    toast.success('Category deleted.');
    load();
  };

  return (
    <DashboardLayout title="Violation Category Management" subtitle="Configure official traffic offense categories">
      <div className="mb-4 flex justify-end">
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setForm({ name: '', code: '', severity: 'Medium', description: '' });
            setModalOpen(true);
          }}
          className="btn-primary"
        >
          <Plus className="h-4 w-4" /> Add Category
        </button>
      </div>
      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-100">
              <tr>
                <th className="px-4 py-3.5">Code</th>
                <th className="px-4 py-3.5">Category Name</th>
                <th className="px-4 py-3.5">Severity</th>
                <th className="px-4 py-3.5">Description</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {categories.map((c) => (
                <tr key={c._id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3.5 font-bold text-[#2563EB]">{c.code}</td>
                  <td className="px-4 py-3.5 font-bold text-[#14213D]">{c.name}</td>
                  <td className="px-4 py-3.5"><StatusBadge status={c.severity} /></td>
                  <td className="px-4 py-3.5 text-slate-600">{c.description}</td>
                  <td className="px-4 py-3.5 text-right">
                    <div className="inline-flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(c);
                          setForm({ name: c.name, code: c.code, severity: c.severity, description: c.description });
                          setModalOpen(true);
                        }}
                        className="btn-secondary px-2.5 py-1.5 text-xs"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(c._id)}
                        className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs text-[#DC2626]"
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
      )}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Category' : 'New Violation Category'}>
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Category Name *</label>
              <input required className="input-field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <label className="block font-semibold mb-1">Code *</label>
              <input required className="input-field uppercase" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} />
            </div>
          </div>
          <div>
            <label className="block font-semibold mb-1">Severity</label>
            <select className="input-field" value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value })}>
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Critical">Critical</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Description</label>
            <textarea rows={2} className="input-field" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Save Category</button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}

export function AdminFineSchedulesPage() {
  const [schedules, setSchedules] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    violationCategory: '',
    baseFineAmount: 1000,
    lateFeePerDay: 50,
    maxLateFee: 2000,
    dueDays: 15,
    description: '',
    isActive: true,
  });

  const load = async () => {
    setLoading(true);
    try {
      const [sRes, cRes] = await Promise.all([api.get('/admin/fine-schedules'), api.get('/admin/categories')]);
      setSchedules(sRes.data.schedules || []);
      setCategories(cRes.data.categories || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/fine-schedules', form);
      toast.success('Fine schedule updated.');
      setModalOpen(false);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Save failed.');
    }
  };

  return (
    <DashboardLayout title="Fine Schedule Configuration" subtitle="Set official fine amounts, due periods, and late fee penalties">
      <div className="mb-4 flex justify-end">
        <button
          type="button"
          onClick={() => {
            setForm({
              violationCategory: categories[0]?._id || '',
              baseFineAmount: 1000,
              lateFeePerDay: 50,
              maxLateFee: 2000,
              dueDays: 15,
              description: '',
              isActive: true,
            });
            setModalOpen(true);
          }}
          className="btn-primary"
        >
          <Plus className="h-4 w-4" /> Add / Update Schedule
        </button>
      </div>
      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-100">
              <tr>
                <th className="px-4 py-3.5">Violation Category</th>
                <th className="px-4 py-3.5">Base Fine</th>
                <th className="px-4 py-3.5">Due Days</th>
                <th className="px-4 py-3.5">Late Fee / Day</th>
                <th className="px-4 py-3.5">Max Late Fee</th>
                <th className="px-4 py-3.5 text-right">Edit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {schedules.map((s) => (
                <tr key={s._id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3.5 font-bold text-[#14213D]">{s.violationCategory?.name}</td>
                  <td className="px-4 py-3.5 font-extrabold text-[#2563EB]">{formatCurrency(s.baseFineAmount)}</td>
                  <td className="px-4 py-3.5">{s.dueDays} days</td>
                  <td className="px-4 py-3.5">{formatCurrency(s.lateFeePerDay)}</td>
                  <td className="px-4 py-3.5">{formatCurrency(s.maxLateFee)}</td>
                  <td className="px-4 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setForm({
                          violationCategory: s.violationCategory?._id,
                          baseFineAmount: s.baseFineAmount,
                          lateFeePerDay: s.lateFeePerDay,
                          maxLateFee: s.maxLateFee,
                          dueDays: s.dueDays,
                          description: s.description || '',
                          isActive: s.isActive,
                        });
                        setModalOpen(true);
                      }}
                      className="btn-secondary px-2.5 py-1.5 text-xs"
                    >
                      <Edit2 className="h-3.5 w-3.5" /> Configure
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Configure Fine Schedule">
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold mb-1">Violation Category *</label>
            <select
              className="input-field"
              value={form.violationCategory}
              onChange={(e) => setForm({ ...form, violationCategory: e.target.value })}
            >
              {categories.map((c) => (
                <option key={c._id} value={c._id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Base Fine Amount (₹) *</label>
              <input type="number" min="0" required className="input-field" value={form.baseFineAmount} onChange={(e) => setForm({ ...form, baseFineAmount: Number(e.target.value) })} />
            </div>
            <div>
              <label className="block font-semibold mb-1">Due Period (Days) *</label>
              <input type="number" min="1" required className="input-field" value={form.dueDays} onChange={(e) => setForm({ ...form, dueDays: Number(e.target.value) })} />
            </div>
            <div>
              <label className="block font-semibold mb-1">Late Fee Per Day (₹)</label>
              <input type="number" min="0" required className="input-field" value={form.lateFeePerDay} onChange={(e) => setForm({ ...form, lateFeePerDay: Number(e.target.value) })} />
            </div>
            <div>
              <label className="block font-semibold mb-1">Max Late Fee Cap (₹)</label>
              <input type="number" min="0" required className="input-field" value={form.maxLateFee} onChange={(e) => setForm({ ...form, maxLateFee: Number(e.target.value) })} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Save Fine Schedule</button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}

export function AdminRegionsPage() {
  const [regions, setRegions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', code: '', state: '', district: '', description: '' });

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/regions');
      setRegions(data.regions || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.put(`/admin/regions/${editing._id}`, form);
        toast.success('Region updated.');
      } else {
        await api.post('/admin/regions', form);
        toast.success('Region created.');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Save failed.');
    }
  };

  const handleDelete = async (id) => {
    await api.delete(`/admin/regions/${id}`);
    toast.success('Region deleted.');
    load();
  };

  return (
    <DashboardLayout title="Enforcement Region Management" subtitle="Define traffic enforcement zones, districts, and jurisdictions">
      <div className="mb-4 flex justify-end">
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setForm({ name: '', code: '', state: '', district: '', description: '' });
            setModalOpen(true);
          }}
          className="btn-primary"
        >
          <Plus className="h-4 w-4" /> Add Region
        </button>
      </div>
      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-100">
              <tr>
                <th className="px-4 py-3.5">Code</th>
                <th className="px-4 py-3.5">Region Name</th>
                <th className="px-4 py-3.5">District</th>
                <th className="px-4 py-3.5">State</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {regions.map((r) => (
                <tr key={r._id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3.5 font-bold text-[#2563EB]">{r.code}</td>
                  <td className="px-4 py-3.5 font-bold text-[#14213D]">{r.name}</td>
                  <td className="px-4 py-3.5">{r.district}</td>
                  <td className="px-4 py-3.5">{r.state}</td>
                  <td className="px-4 py-3.5 text-right">
                    <div className="inline-flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(r);
                          setForm({ name: r.name, code: r.code, state: r.state, district: r.district, description: r.description || '' });
                          setModalOpen(true);
                        }}
                        className="btn-secondary px-2.5 py-1.5 text-xs"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(r._id)}
                        className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs text-[#DC2626]"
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
      )}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Region' : 'New Enforcement Region'}>
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Region Name *</label>
              <input required className="input-field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <label className="block font-semibold mb-1">Code *</label>
              <input required className="input-field uppercase" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} />
            </div>
            <div>
              <label className="block font-semibold mb-1">District *</label>
              <input required className="input-field" value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} />
            </div>
            <div>
              <label className="block font-semibold mb-1">State *</label>
              <input required className="input-field" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="block font-semibold mb-1">Description</label>
            <textarea rows={2} className="input-field" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Save Region</button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
