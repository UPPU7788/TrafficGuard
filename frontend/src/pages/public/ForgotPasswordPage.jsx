import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { KeyRound, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import BrandLogo from '../../components/BrandLogo';
import api from '../../services/api';

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [demoCode, setDemoCode] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post('/auth/forgot-password', { email });
      setDemoCode(data.demoResetCode);
      toast.success('Reset code generated for academic demo.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to generate reset code.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7FB] flex flex-col justify-center px-4">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="text-center">
          <Link to="/" className="inline-block">
            <BrandLogo />
          </Link>
          <h1 className="mt-5 text-2xl font-extrabold text-[#14213D]">Forgot Password</h1>
          <p className="mt-1 text-xs text-slate-500">
            Generate a temporary reset code to recover your account.
          </p>
        </div>

        <div className="card p-6 sm:p-8 space-y-4">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Registered Email</label>
              <input
                type="email"
                required
                className="input-field"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full">
              <KeyRound className="h-4 w-4" /> {loading ? 'Generating...' : 'Generate Reset Code'}
            </button>
          </form>

          {demoCode && (
            <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-xs text-blue-900 space-y-2">
              <p className="font-bold">Academic Demo Reset Code:</p>
              <p className="text-lg font-extrabold tracking-widest text-[#2563EB]">{demoCode}</p>
              <button
                type="button"
                onClick={() => navigate(`/reset-password?email=${encodeURIComponent(email)}&code=${demoCode}`)}
                className="btn-primary w-full text-xs"
              >
                Proceed to Reset Password <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div className="text-center text-xs">
            <Link to="/login" className="font-semibold text-[#2563EB] hover:underline">
              Back to Login
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
