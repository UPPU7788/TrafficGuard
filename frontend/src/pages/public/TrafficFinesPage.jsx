import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, IndianRupee, Search, ShieldAlert, ArrowLeft } from 'lucide-react';
import BrandLogo from '../../components/BrandLogo';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import TrafficGuardChatbot from '../../components/TrafficGuardChatbot';
import api from '../../services/api';
import { useAuth, getDashboardPathByRole } from '../../context/AuthContext';
import { formatCurrency } from '../../utils/formatters';

export default function TrafficFinesPage() {
  const { user, isAuthenticated } = useAuth();
  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    api
      .get('/fines')
      .then(({ data }) => setSchedules(data.schedules || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filtered = schedules.filter((s) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      s.violationCategory?.name?.toLowerCase().includes(q) ||
      s.violationCategory?.code?.toLowerCase().includes(q) ||
      s.description?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-screen bg-[#F4F7FB] text-slate-800 flex flex-col">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/">
            <BrandLogo />
          </Link>

          <nav className="hidden items-center gap-5 text-xs font-semibold text-slate-600 lg:flex">
            <Link to="/" className="hover:text-[#2563EB] transition">Home</Link>
            <a href="/#about" className="hover:text-[#2563EB] transition">About TrafficGuard</a>
            <Link to="/traffic-fines" className="text-[#2563EB] font-bold">
              Traffic Fine Information
            </Link>
            <Link
              to={isAuthenticated && user?.role === 'citizen' ? '/citizen/report-violation' : '/login'}
              className="hover:text-[#2563EB] transition"
            >
              Report Violation
            </Link>
            <a href="/#check-challan" className="hover:text-[#2563EB] transition">Check Challan</a>
          </nav>

          <div className="flex items-center gap-2.5">
            {isAuthenticated ? (
              <Link to={getDashboardPathByRole(user?.role)} className="btn-primary text-xs">
                Dashboard <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn-secondary text-xs">Login</Link>
                <Link to="/register" className="btn-primary text-xs">Register</Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:underline mb-2">
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
            </Link>
            <h1 className="text-2xl font-extrabold text-[#14213D]">
              Traffic Fine Schedules &amp; Penalty Rules
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Live fine schedules retrieved from the TrafficGuard MongoDB database
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              className="input-field pl-9 text-xs"
              placeholder="Search violation category..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 flex items-start gap-2.5">
          <ShieldAlert className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
          <p>
            <strong>Schedule Governance Notice:</strong> Fine amounts shown below are{' '}
            <strong>Administrator-configured sample/demonstration fine schedules</strong> stored in MongoDB.
            Unpaid challans accrue configured daily late fees past their due date up to the configured cap.
          </p>
        </div>

        {loading ? (
          <LoadingSkeleton rows={6} />
        ) : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-100">
                  <tr>
                    <th className="px-4 py-3.5">Code</th>
                    <th className="px-4 py-3.5">Violation Category</th>
                    <th className="px-4 py-3.5">Severity</th>
                    <th className="px-4 py-3.5">Base Fine</th>
                    <th className="px-4 py-3.5">Late Fee / Day</th>
                    <th className="px-4 py-3.5">Max Late Fee</th>
                    <th className="px-4 py-3.5">Due Days</th>
                    <th className="px-4 py-3.5">Classification</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((s) => (
                    <tr key={s._id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 font-mono font-bold text-[#2563EB]">
                        {s.violationCategory?.code || '—'}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-bold text-[#14213D]">{s.violationCategory?.name}</p>
                        <p className="text-[11px] text-slate-500">{s.description}</p>
                      </td>
                      <td className="px-4 py-3.5 font-semibold">{s.violationCategory?.severity}</td>
                      <td className="px-4 py-3.5 font-extrabold text-[#14213D]">
                        <span className="inline-flex items-center gap-0.5">
                          <IndianRupee className="h-3 w-3" />
                          {formatCurrency(s.baseFineAmount).replace('₹', '')}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">{formatCurrency(s.lateFeePerDay)}</td>
                      <td className="px-4 py-3.5">{formatCurrency(s.maxLateFee)}</td>
                      <td className="px-4 py-3.5">{s.dueDays} days</td>
                      <td className="px-4 py-3.5">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-700">
                          {s.scheduleType || 'Sample / Demonstration'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
      <TrafficGuardChatbot />
    </div>
  );
}
