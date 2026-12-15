import { useEffect, useState } from 'react';
import { Save, Settings } from 'lucide-react';
import { toast } from 'sonner';
import DashboardLayout from '../../layouts/DashboardLayout';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import api from '../../services/api';

export default function AdminSettingsPage() {
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/admin/settings').then(({ data }) => setForm(data.settings));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put('/admin/settings', form);
      setForm(data.settings);
      toast.success('System settings saved.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  if (!form) {
    return (
      <DashboardLayout title="System Settings">
        <LoadingSkeleton rows={4} />
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="System Settings" subtitle="Configure global TrafficGuard operational parameters">
      <form onSubmit={handleSave} className="mx-auto max-w-3xl card p-6 sm:p-8 space-y-5 text-xs">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Settings className="h-5 w-5 text-[#2563EB]" />
          <h2 className="text-base font-bold text-[#14213D]">Platform Configuration</h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Platform Name</label>
            <input
              type="text"
              className="input-field"
              value={form.platformName || ''}
              onChange={(e) => setForm({ ...form, platformName: e.target.value })}
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Support Email</label>
            <input
              type="email"
              className="input-field"
              value={form.supportEmail || ''}
              onChange={(e) => setForm({ ...form, supportEmail: e.target.value })}
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Support Helpline</label>
            <input
              type="text"
              className="input-field"
              value={form.supportPhone || ''}
              onChange={(e) => setForm({ ...form, supportPhone: e.target.value })}
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Default Due Period (Days)</label>
            <input
              type="number"
              className="input-field"
              value={form.defaultDueDays || 15}
              onChange={(e) => setForm({ ...form, defaultDueDays: Number(e.target.value) })}
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Default Late Fee / Day (₹)</label>
            <input
              type="number"
              className="input-field"
              value={form.defaultLateFeePerDay || 50}
              onChange={(e) => setForm({ ...form, defaultLateFeePerDay: Number(e.target.value) })}
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Max Evidence Size (MB)</label>
            <input
              type="number"
              className="input-field"
              value={form.maxEvidenceFileSizeMB || 15}
              onChange={(e) => setForm({ ...form, maxEvidenceFileSizeMB: Number(e.target.value) })}
            />
          </div>
        </div>

        <label className="flex items-center gap-2.5 pt-2 cursor-pointer">
          <input
            type="checkbox"
            checked={!!form.autoAssignOfficerByRegion}
            onChange={(e) => setForm({ ...form, autoAssignOfficerByRegion: e.target.checked })}
            className="h-4 w-4 rounded border-slate-300 text-[#2563EB]"
          />
          <span className="font-semibold text-slate-700">
            Automatically assign new violation reports to a regional traffic officer
          </span>
        </label>

        <div className="flex justify-end border-t border-slate-100 pt-4">
          <button type="submit" disabled={saving} className="btn-primary">
            <Save className="h-4 w-4" /> {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>
    </DashboardLayout>
  );
}
