import { useState } from 'react';
import { User, Lock, Save, Shield } from 'lucide-react';
import { toast } from 'sonner';
import DashboardLayout from '../../layouts/DashboardLayout';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { ROLE_LABELS, formatDate } from '../../utils/formatters';

export default function ProfilePage() {
  const { user, updateUserLocal } = useAuth();
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    address: user?.address || '',
    city: user?.city || '',
    state: user?.state || '',
  });
  const [pwdForm, setPwdForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const { data } = await api.put('/auth/profile', profileForm);
      updateUserLocal(data.user);
      toast.success('Profile updated successfully.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      toast.error('New password and confirmation do not match.');
      return;
    }
    setSavingPwd(true);
    try {
      await api.put('/auth/change-password', {
        currentPassword: pwdForm.currentPassword,
        newPassword: pwdForm.newPassword,
      });
      toast.success('Password changed successfully.');
      setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to change password.');
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <DashboardLayout title="My Profile" subtitle="Manage your personal information and security credentials">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Account Overview Card */}
        <div className="card p-6 lg:col-span-1 h-fit">
          <div className="flex flex-col items-center text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#14213D] text-2xl font-extrabold text-white shadow-md">
              {user?.name?.charAt(0)?.toUpperCase() || 'U'}
            </div>
            <h2 className="mt-4 text-lg font-bold text-[#14213D]">{user?.name}</h2>
            <p className="text-xs text-slate-500">{user?.email}</p>
            <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[#2563EB] border border-blue-200">
              <Shield className="h-3.5 w-3.5" />
              {ROLE_LABELS[user?.role]}
            </span>
          </div>

          <div className="mt-6 space-y-3 border-t border-slate-100 pt-4 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Phone</span>
              <span className="font-semibold text-slate-800">{user?.phone || '—'}</span>
            </div>
            {user?.badgeNumber && (
              <div className="flex justify-between">
                <span className="text-slate-500">Badge / Staff ID</span>
                <span className="font-semibold text-slate-800">{user.badgeNumber}</span>
              </div>
            )}
            {user?.region?.name && (
              <div className="flex justify-between">
                <span className="text-slate-500">Assigned Region</span>
                <span className="font-semibold text-slate-800">{user.region.name}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-slate-500">Member Since</span>
              <span className="font-semibold text-slate-800">{formatDate(user?.createdAt)}</span>
            </div>
          </div>
        </div>

        {/* Edit Forms */}
        <div className="space-y-6 lg:col-span-2">
          <form onSubmit={handleProfileSave} className="card p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <User className="h-4 w-4 text-[#2563EB]" />
              <h3 className="text-sm font-bold text-[#14213D]">Personal Details</h3>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  className="input-field"
                  value={profileForm.name}
                  onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
                <input
                  type="text"
                  required
                  className="input-field"
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
                <input
                  type="text"
                  className="input-field"
                  value={profileForm.address}
                  onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">City</label>
                <input
                  type="text"
                  className="input-field"
                  value={profileForm.city}
                  onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">State</label>
                <input
                  type="text"
                  className="input-field"
                  value={profileForm.state}
                  onChange={(e) => setProfileForm({ ...profileForm, state: e.target.value })}
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button type="submit" disabled={savingProfile} className="btn-primary">
                <Save className="h-4 w-4" /> {savingProfile ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>

          <form onSubmit={handlePasswordChange} className="card p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Lock className="h-4 w-4 text-[#2563EB]" />
              <h3 className="text-sm font-bold text-[#14213D]">Change Password</h3>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Current Password</label>
                <input
                  type="password"
                  required
                  className="input-field"
                  value={pwdForm.currentPassword}
                  onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">New Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  className="input-field"
                  value={pwdForm.newPassword}
                  onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Confirm Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  className="input-field"
                  value={pwdForm.confirmPassword}
                  onChange={(e) => setPwdForm({ ...pwdForm, confirmPassword: e.target.value })}
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button type="submit" disabled={savingPwd} className="btn-secondary">
                {savingPwd ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </DashboardLayout>
  );
}
