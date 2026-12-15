import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Eye, EyeOff, KeyRound, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import BrandLogo from '../../components/BrandLogo';
import api from '../../services/api';
import { getLoginPathByRole } from '../../context/AuthContext';
import { ROLE_LABELS } from '../../utils/formatters';

export default function SetupPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') || '';
  const email = params.get('email') || '';

  const [verifying, setVerifying] = useState(true);
  const [staffInfo, setStaffInfo] = useState(null);
  const [inviteError, setInviteError] = useState('');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!token || !email) {
      setInviteError('Missing invitation token or email address.');
      setVerifying(false);
      return;
    }

    api
      .get('/auth/verify-invite', { params: { token, email } })
      .then(({ data }) => {
        setStaffInfo(data.staff);
      })
      .catch((err) => {
        setInviteError(err.response?.data?.message || 'Invitation link is invalid or expired.');
      })
      .finally(() => setVerifying(false));
  }, [token, email]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password.length < 6) {
      toast.error('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      toast.error('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const { data } = await api.post('/auth/setup-password', {
        email,
        token,
        password,
        confirmPassword,
      });
      toast.success(data.message || 'Password set successfully!');
      navigate(getLoginPathByRole(data.role || staffInfo?.role), { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to set password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7FB] flex flex-col justify-center py-10 px-4">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="text-center">
          <Link to="/" className="inline-block">
            <BrandLogo />
          </Link>
          <h1 className="mt-5 text-2xl font-extrabold text-[#14213D]">Staff Password Setup</h1>
          <p className="mt-1 text-xs text-slate-500">
            Activate your TrafficGuard staff credentials securely
          </p>
        </div>

        <div className="card p-6 sm:p-8">
          {verifying ? (
            <p className="text-center text-xs text-slate-500 py-6">Verifying invitation link...</p>
          ) : inviteError ? (
            <div className="text-center space-y-4 py-4">
              <ShieldAlert className="mx-auto h-10 w-10 text-[#DC2626]" />
              <p className="text-sm font-bold text-[#14213D]">Invalid or Expired Link</p>
              <p className="text-xs text-slate-600">{inviteError}</p>
              <Link to="/login" className="btn-primary inline-flex">
                Go to Login Portals
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-[#F4F7FB] p-4 text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">Staff Name</span>
                  <span className="font-bold text-[#14213D]">{staffInfo.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Staff ID</span>
                  <span className="font-extrabold text-[#2563EB]">{staffInfo.staffId}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Role</span>
                  <span className="font-semibold">{ROLE_LABELS[staffInfo.role]}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Department / Designation</span>
                  <span className="font-semibold">
                    {staffInfo.department} • {staffInfo.designation}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Create Password *
                </label>
                <div className="relative">
                  <input
                    type={showPwd ? 'text' : 'password'}
                    required
                    minLength={6}
                    placeholder="Minimum 6 characters"
                    className="input-field pr-10"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd(!showPwd)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                  >
                    {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Confirm Password *
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="Re-enter password"
                  className="input-field"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>

              <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
                <KeyRound className="h-4 w-4" />
                {submitting ? 'Setting Password...' : 'Set Password & Activate Login'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
