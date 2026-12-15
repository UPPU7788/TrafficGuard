import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Eye,
  EyeOff,
  LogIn,
  ShieldCheck,
  Smartphone,
  KeyRound,
  UserCheck,
  BadgeCheck,
  ArrowRight,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import BrandLogo from '../../components/BrandLogo';
import { useAuth, getDashboardPathByRole } from '../../context/AuthContext';
import api from '../../services/api';

const PORTAL_CONFIG = {
  citizen: {
    title: 'Citizen Portal Login',
    subtitle: 'Manage vehicles, submit violation reports, pay e-challans, and raise disputes',
    badgeText: 'Citizen Services Portal',
    accentBg: 'bg-[#2563EB]',
    badgeStyle: 'bg-blue-50 text-[#2563EB] border-blue-200',
    icon: Users,
    allowOtp: true,
    allowRegister: true,
    identifierLabel: 'Email Address or Mobile Number',
    identifierPlaceholder: 'you@example.com or 9876543210',
  },
  officer: {
    title: 'Traffic Officer Login',
    subtitle: 'Inspect regional violation reports, examine evidence, and generate e-challans',
    badgeText: 'Traffic Enforcement Division',
    accentBg: 'bg-[#1D4ED8]',
    badgeStyle: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    icon: BadgeCheck,
    allowOtp: false,
    allowRegister: false,
    identifierLabel: 'Officer Email, Badge ID, or Mobile',
    identifierPlaceholder: 'Enter official email, badge ID, or mobile',
  },
  admin: {
    title: 'Administration Portal Login',
    subtitle: 'System Administration, Supervisor Adjudication & Finance Operations',
    badgeText: 'Administrative & Governance Access',
    accentBg: 'bg-[#14213D]',
    badgeStyle: 'bg-slate-100 text-[#14213D] border-slate-300',
    icon: ShieldCheck,
    allowOtp: false,
    allowRegister: false,
    identifierLabel: 'Staff Email, Staff ID, or Mobile',
    identifierPlaceholder: 'Enter administrator email, staff ID, or mobile',
  },
};

export default function LoginPage({ portal = 'selector' }) {
  const { login, loginWithOtp, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  const [authMode, setAuthMode] = useState('password');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otpPhone, setOtpPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpRequested, setOtpRequested] = useState(false);
  const [demoOtpHint, setDemoOtpHint] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setAuthMode('password');
    setIdentifier('');
    setPassword('');
    setOtpPhone('');
    setOtpCode('');
    setOtpRequested(false);
    setDemoOtpHint('');
  }, [portal]);

  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(getDashboardPathByRole(user.role), { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  // Portal Selector Hub at /login
  if (portal === 'selector') {
    const portals = [
      {
        key: 'citizen',
        to: '/citizen/login',
        title: 'Citizen Login',
        desc: 'Register vehicles, report violations, pay e-challans, and track disputes.',
        icon: Users,
        accent: 'border-t-4 border-t-[#2563EB]',
        iconBg: 'bg-blue-50 text-[#2563EB]',
        btnClass: 'btn-primary w-full',
      },
      {
        key: 'officer',
        to: '/officer/login',
        title: 'Traffic Officer Login',
        desc: 'Review regional reports, examine uploaded evidence, and issue e-challans.',
        icon: BadgeCheck,
        accent: 'border-t-4 border-t-indigo-600',
        iconBg: 'bg-indigo-50 text-indigo-700',
        btnClass: 'btn-primary w-full bg-indigo-600 hover:bg-indigo-700',
      },
      {
        key: 'admin',
        to: '/admin/login',
        title: 'Administration Login',
        desc: 'System Administrators, Supervisors, and Finance Staff governance portal.',
        icon: ShieldCheck,
        accent: 'border-t-4 border-t-[#14213D]',
        iconBg: 'bg-slate-100 text-[#14213D]',
        btnClass: 'btn-primary w-full bg-[#14213D] hover:bg-[#1D2D50]',
      },
    ];

    return (
      <div className="min-h-screen bg-[#F4F7FB] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-4xl space-y-8">
          <div className="text-center">
            <Link to="/" className="inline-block">
              <BrandLogo />
            </Link>
            <h1 className="mt-5 text-2xl font-extrabold text-[#14213D] sm:text-3xl">
              Select Your TrafficGuard Login Portal
            </h1>
            <p className="mt-1.5 text-sm text-slate-500">
              Separate authentication portals for Citizens, Traffic Officers, and Administration
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {portals.map((p) => {
              const Icon = p.icon;
              return (
                <div key={p.key} className={`card p-6 flex flex-col justify-between ${p.accent}`}>
                  <div>
                    <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${p.iconBg}`}>
                      <Icon className="h-6 w-6" />
                    </div>
                    <h2 className="mt-4 text-lg font-extrabold text-[#14213D]">{p.title}</h2>
                    <p className="mt-2 text-xs text-slate-600 leading-relaxed">{p.desc}</p>
                  </div>
                  <div className="mt-6">
                    <Link to={p.to} className={p.btnClass}>
                      Continue to {p.title} <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="text-center space-y-2">
            <p className="text-xs text-slate-600">
              New citizen?{' '}
              <Link to="/register" className="font-bold text-[#2563EB] hover:underline">
                Create a Citizen Account
              </Link>
            </p>
            <div>
              <Link to="/" className="text-xs font-semibold text-slate-500 hover:text-[#14213D]">
                ← Back to Public Home
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const cfg = PORTAL_CONFIG[portal] || PORTAL_CONFIG.citizen;
  const PortalIcon = cfg.icon;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const loggedInUser = await login(identifier, password, portal);
      toast.success(`Welcome back, ${loggedInUser.name}!`);
      navigate(getDashboardPathByRole(loggedInUser.role), { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Login failed. Please check credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestOtp = async () => {
    if (!otpPhone.trim()) {
      toast.error('Please enter your registered mobile number.');
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.post('/auth/request-otp', { phone: otpPhone });
      setOtpRequested(true);
      setDemoOtpHint(data.demoOtpPreview || '');
      toast.success(data.message || 'OTP generated.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleOtpSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const loggedInUser = await loginWithOtp(otpPhone, otpCode, portal);
      toast.success(`Welcome back, ${loggedInUser.name}!`);
      navigate(getDashboardPathByRole(loggedInUser.role), { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.message || 'OTP verification failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7FB] flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="text-center">
          <Link to="/" className="inline-block">
            <BrandLogo />
          </Link>

          <div className="mt-4 flex justify-center">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${cfg.badgeStyle}`}
            >
              <PortalIcon className="h-3.5 w-3.5" />
              {cfg.badgeText}
            </span>
          </div>

          <h1 className="mt-3 text-2xl font-extrabold text-[#14213D]">{cfg.title}</h1>
          <p className="mt-1 text-xs text-slate-500">{cfg.subtitle}</p>
        </div>

        {/* Quick Portal Switcher Tabs */}
        <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-white p-1 border border-slate-200 text-xs font-bold shadow-sm">
          <Link
            to="/citizen/login"
            className={`rounded-lg py-2 text-center transition ${
              portal === 'citizen'
                ? 'bg-[#2563EB] text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Citizen
          </Link>
          <Link
            to="/officer/login"
            className={`rounded-lg py-2 text-center transition ${
              portal === 'officer'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Traffic Officer
          </Link>
          <Link
            to="/admin/login"
            className={`rounded-lg py-2 text-center transition ${
              portal === 'admin'
                ? 'bg-[#14213D] text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Administration
          </Link>
        </div>

        <div className="card p-6 sm:p-8">
          {cfg.allowOtp && (
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1 mb-5 text-xs font-bold">
              <button
                type="button"
                onClick={() => setAuthMode('password')}
                className={`rounded-lg py-2 transition ${
                  authMode === 'password'
                    ? 'bg-white text-[#14213D] shadow-sm'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                Email / Mobile + Password
              </button>
              <button
                type="button"
                onClick={() => setAuthMode('otp')}
                className={`rounded-lg py-2 transition ${
                  authMode === 'otp'
                    ? 'bg-white text-[#14213D] shadow-sm'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                Mobile + OTP
              </button>
            </div>
          )}

          {authMode === 'password' ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {cfg.identifierLabel}
                </label>
                <input
                  type="text"
                  required
                  className="input-field"
                  placeholder={cfg.identifierPlaceholder}
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">Password</label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-semibold text-[#2563EB] hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    className="input-field pr-10"
                    placeholder="Enter password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className={`btn-primary w-full py-3 ${cfg.accentBg}`}
              >
                <LogIn className="h-4 w-4" /> {loading ? 'Signing in...' : `Sign In to ${cfg.title.replace(' Login', '')}`}
              </button>
            </form>
          ) : (
            <form onSubmit={handleOtpSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Registered Mobile Number
                </label>
                <div className="flex gap-2">
                  <input
                    type="tel"
                    required
                    className="input-field"
                    placeholder="e.g. 9876543210"
                    value={otpPhone}
                    onChange={(e) => setOtpPhone(e.target.value)}
                  />
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleRequestOtp}
                    className="btn-secondary text-xs shrink-0"
                  >
                    <Smartphone className="h-3.5 w-3.5" /> Send OTP
                  </button>
                </div>
              </div>

              {demoOtpHint && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800">
                  Local Demo Mode OTP (SMS provider not configured):{' '}
                  <span className="font-extrabold tracking-widest">{demoOtpHint}</span>
                </div>
              )}

              {otpRequested && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    6-Digit OTP Code
                  </label>
                  <input
                    type="text"
                    required
                    className="input-field tracking-widest"
                    placeholder="Enter 6-digit OTP"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={loading || !otpRequested}
                className="btn-primary w-full py-3"
              >
                <KeyRound className="h-4 w-4" /> {loading ? 'Verifying...' : 'Verify OTP & Sign In'}
              </button>
            </form>
          )}

          {cfg.allowRegister ? (
            <p className="mt-6 text-center text-xs text-slate-600">
              New citizen?{' '}
              <Link to="/register" className="font-bold text-[#2563EB] hover:underline">
                Create a Citizen Account
              </Link>
            </p>
          ) : (
            <p className="mt-6 text-center text-[11px] text-slate-500 flex items-center justify-center gap-1">
              <UserCheck className="h-3.5 w-3.5 text-slate-400" />
              Staff accounts are provisioned by System Administrators.
            </p>
          )}
        </div>

        <div className="text-center">
          <Link to="/" className="text-xs font-semibold text-slate-500 hover:text-[#14213D]">
            ← Back to Public Home
          </Link>
        </div>
      </div>
    </div>
  );
}
