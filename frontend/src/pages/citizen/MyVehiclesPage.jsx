import { useEffect, useState } from 'react';
import { Car, Plus, Edit2, Trash2, Eye } from 'lucide-react';
import { toast } from 'sonner';
import DashboardLayout from '../../layouts/DashboardLayout';
import Breadcrumbs from '../../components/Breadcrumbs';
import Modal from '../../components/Modal';
import ConfirmDialog from '../../components/ConfirmDialog';
import EmptyState from '../../components/EmptyState';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import api from '../../services/api';
import { formatDate } from '../../utils/formatters';

const VEHICLE_TYPES = [
  'Two-Wheeler',
  'Three-Wheeler',
  'Four-Wheeler (Car)',
  'Commercial / Truck',
  'Bus',
  'Other',
];

const emptyForm = {
  registrationNumber: '',
  vehicleType: 'Four-Wheeler (Car)',
  brand: '',
  model: '',
  color: '',
  registrationState: '',
  registrationDate: '',
};

export default function MyVehiclesPage() {
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const loadVehicles = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/vehicles');
      setVehicles(data.vehicles || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVehicles();
  }, []);

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (v) => {
    setEditing(v);
    setForm({
      registrationNumber: v.registrationNumber,
      vehicleType: v.vehicleType,
      brand: v.brand,
      model: v.model,
      color: v.color || '',
      registrationState: v.registrationState,
      registrationDate: v.registrationDate ? v.registrationDate.split('T')[0] : '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/vehicles/${editing._id}`, form);
        toast.success('Vehicle updated successfully.');
      } else {
        await api.post('/vehicles', form);
        toast.success('Vehicle registered successfully.');
      }
      setModalOpen(false);
      loadVehicles();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to save vehicle.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    try {
      await api.delete(`/vehicles/${deleting._id}`);
      toast.success('Vehicle removed.');
      setDeleting(null);
      loadVehicles();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed.');
    }
  };

  return (
    <DashboardLayout title="My Vehicles" subtitle="Register and manage your vehicles">
      <Breadcrumbs
        items={[
          { label: 'Citizen Dashboard', to: '/citizen/dashboard' },
          { label: 'My Vehicles' },
        ]}
      />

      <div className="mb-5 flex items-center justify-between">
        <p className="text-xs text-slate-600">
          Registered Vehicles: <span className="font-bold text-[#14213D]">{vehicles.length}</span>
        </p>
        <button type="button" onClick={openAdd} className="btn-primary">
          <Plus className="h-4 w-4" /> Register Vehicle
        </button>
      </div>

      {loading ? (
        <LoadingSkeleton cards={3} rows={3} />
      ) : vehicles.length === 0 ? (
        <EmptyState
          icon={Car}
          title="No Vehicles Registered"
          description="Add your car, motorcycle, or commercial vehicle to quickly log reports and monitor challans."
          action={
            <button type="button" onClick={openAdd} className="btn-primary">
              <Plus className="h-4 w-4" /> Register Vehicle
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {vehicles.map((v) => (
            <div key={v._id} className="card p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-block rounded-lg bg-[#14213D] px-2.5 py-1 text-xs font-extrabold tracking-wider text-white">
                      {v.registrationNumber}
                    </span>
                    <h3 className="mt-2.5 text-base font-bold text-[#14213D]">
                      {v.brand} {v.model}
                    </h3>
                    <p className="text-xs text-slate-500">{v.vehicleType}</p>
                  </div>
                  <Car className="h-6 w-6 text-[#2563EB]" />
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-xs">
                  <div>
                    <span className="text-slate-400">Reg. State</span>
                    <p className="font-semibold text-slate-800">{v.registrationState}</p>
                  </div>
                  <div>
                    <span className="text-slate-400">Reg. Date</span>
                    <p className="font-semibold text-slate-800">{formatDate(v.registrationDate)}</p>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setViewing(v)}
                  className="btn-secondary px-2.5 py-1.5 text-xs"
                >
                  <Eye className="h-3.5 w-3.5" /> View
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(v)}
                  className="btn-secondary px-2.5 py-1.5 text-xs"
                >
                  <Edit2 className="h-3.5 w-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => setDeleting(v)}
                  className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-[#DC2626] hover:bg-red-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Vehicle Details' : 'Register New Vehicle'}
        subtitle="Duplicate registration numbers under your account are not permitted."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Registration Number *</label>
              <input
                type="text"
                required
                placeholder="AP16TG4821"
                className="input-field uppercase"
                value={form.registrationNumber}
                onChange={(e) => setForm({ ...form, registrationNumber: e.target.value.toUpperCase() })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Vehicle Type *</label>
              <select
                required
                className="input-field"
                value={form.vehicleType}
                onChange={(e) => setForm({ ...form, vehicleType: e.target.value })}
              >
                {VEHICLE_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Brand *</label>
              <input
                type="text"
                required
                placeholder="Hyundai / Honda"
                className="input-field"
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Model *</label>
              <input
                type="text"
                required
                placeholder="Creta SX / Activa 6G"
                className="input-field"
                value={form.model}
                onChange={(e) => setForm({ ...form, model: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Registration State *</label>
              <input
                type="text"
                required
                placeholder="Andhra Pradesh"
                className="input-field"
                value={form.registrationState}
                onChange={(e) => setForm({ ...form, registrationState: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Registration Date *</label>
              <input
                type="date"
                required
                className="input-field"
                value={form.registrationDate}
                onChange={(e) => setForm({ ...form, registrationDate: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Color (Optional)</label>
              <input
                type="text"
                placeholder="Pearl White"
                className="input-field"
                value={form.color}
                onChange={(e) => setForm({ ...form, color: e.target.value })}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : editing ? 'Update Vehicle' : 'Register Vehicle'}
            </button>
          </div>
        </form>
      </Modal>

      {/* View Modal */}
      <Modal
        isOpen={!!viewing}
        onClose={() => setViewing(null)}
        title="Vehicle Record Details"
        maxWidth="max-w-md"
      >
        {viewing && (
          <div className="space-y-3 text-xs">
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">Registration Number</span>
              <span className="font-bold text-[#14213D]">{viewing.registrationNumber}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">Vehicle Type</span>
              <span className="font-semibold">{viewing.vehicleType}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">Brand &amp; Model</span>
              <span className="font-semibold">{viewing.brand} {viewing.model}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">Color</span>
              <span className="font-semibold">{viewing.color || 'Not specified'}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">Registration State</span>
              <span className="font-semibold">{viewing.registrationState}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-slate-500">Registration Date</span>
              <span className="font-semibold">{formatDate(viewing.registrationDate)}</span>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title="Remove Registered Vehicle"
        message={`Are you sure you want to remove ${deleting?.registrationNumber} (${deleting?.brand} ${deleting?.model}) from your account?`}
        confirmText="Remove Vehicle"
      />
    </DashboardLayout>
  );
}
