import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Camera,
  FileCheck2,
  CreditCard,
  Scale,
  Search,
  CheckCircle2,
  ArrowRight,
  AlertTriangle,
  ChevronDown,
  Phone,
  Mail,
  MapPin,
  Menu,
  X,
  Users,
  FileText,
  Receipt,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import BrandLogo from '../../components/BrandLogo';
import StatusBadge from '../../components/StatusBadge';
import TrafficGuardChatbot from '../../components/TrafficGuardChatbot';
import api from '../../services/api';
import { useAuth, getDashboardPathByRole } from '../../context/AuthContext';
import { formatCurrency, formatDate } from '../../utils/formatters';

const FAQS = [
  {
    q: 'Who can submit a traffic violation report on TrafficGuard?',
    a: 'Any registered citizen can log in, upload photographic or video evidence of a traffic violation, specify location and vehicle details, and track its verification status.',
  },
  {
    q: 'How are fine amounts calculated?',
    a: 'All fine amounts are strictly derived from the official Administrator-configured Fine Schedule per violation category. Unpaid challans past their due date automatically accrue configured daily late fees.',
  },
  {
    q: 'Can I dispute an e-challan if I believe it was issued in error?',
    a: 'Yes. Citizens can raise a dispute directly from their My Challans page, attach supporting evidence, and track supervisor review remarks and final decisions.',
  },
  {
    q: 'Is the online fine payment real?',
    a: 'No. TrafficGuard is an academic demonstration project. All UPI, Debit/Credit Card, and Net Banking transactions are safe simulations that generate demo Transaction IDs and printable receipts.',
  },
];

export default function LandingPage() {
  const { user, isAuthenticated } = useAuth();
  const [mobileMenu, setMobileMenu] = useState(false);
  const [landingData, setLandingData] = useState({
    stats: { totalReports: 0, totalChallans: 0, paidChallans: 0, totalVehicles: 0, activeRegions: 0 },
    schedules: [],
  });
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupResults, setLookupResults] = useState(null);
  const [openFaq, setOpenFaq] = useState(0);
  const [contactForm, setContactForm] = useState({ name: '', email: '', message: '' });

  useEffect(() => {
    api
      .get('/public/landing')
      .then(({ data }) => setLandingData(data))
      .catch(() => {});
  }, []);

  const handleChallanLookup = async (e) => {
    e.preventDefault();
    if (!lookupQuery.trim()) {
      toast.error('Enter a Challan ID or Vehicle Registration Number.');
      return;
    }
    setLookupLoading(true);
    try {
      const { data } = await api.get('/public/challan-lookup', {
        params: { query: lookupQuery },
      });
      setLookupResults(data.challans || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to check challan status.');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleContactSubmit = (e) => {
    e.preventDefault();
    toast.success('Thank you! Your inquiry has been logged for the TrafficGuard academic support desk.');
    setContactForm({ name: '', email: '', message: '' });
  };

  return (
    <div className="min-h-screen bg-[#F4F7FB] text-slate-800">
      {/* Top Official Banner */}
      <div className="bg-[#0B132B] px-4 py-1.5 text-center text-[11px] font-medium text-slate-300">
        TrafficGuard Academic Demonstration Portal • Intelligent Traffic Violation, Fine &amp; Challan Management System
      </div>

      {/* Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/">
            <BrandLogo />
          </Link>

          <nav className="hidden items-center gap-5 text-xs font-semibold text-slate-600 lg:flex">
            <a href="#home" className="hover:text-[#2563EB] transition">Home</a>
            <a href="#about" className="hover:text-[#2563EB] transition">About TrafficGuard</a>
            <Link to="/traffic-fines" className="hover:text-[#2563EB] transition">Traffic Fine Information</Link>
            <Link
              to={isAuthenticated && user?.role === 'citizen' ? '/citizen/report-violation' : '/citizen/login'}
              className="hover:text-[#2563EB] transition"
            >
              Report Violation
            </Link>
            <a href="#check-challan" className="hover:text-[#2563EB] transition">Check Challan</a>
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            {isAuthenticated ? (
              <Link to={getDashboardPathByRole(user?.role)} className="btn-primary">
                Go to Dashboard <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link to="/citizen/login" className="btn-secondary px-3 py-2 text-xs">
                  Citizen Login
                </Link>
                <Link to="/officer/login" className="btn-secondary px-3 py-2 text-xs">
                  Officer Login
                </Link>
                <Link to="/admin/login" className="btn-secondary px-3 py-2 text-xs">
                  Admin Login
                </Link>
                <Link to="/register" className="btn-primary px-3.5 py-2 text-xs">
                  Register
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileMenu(!mobileMenu)}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
          >
            {mobileMenu ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenu && (
          <div className="border-t border-slate-100 bg-white px-4 py-4 space-y-3 lg:hidden">
            <div className="flex flex-col space-y-2 text-sm font-semibold text-slate-700">
              <a href="#home" onClick={() => setMobileMenu(false)} className="py-1">Home</a>
              <a href="#about" onClick={() => setMobileMenu(false)} className="py-1">About TrafficGuard</a>
              <Link to="/traffic-fines" onClick={() => setMobileMenu(false)} className="py-1">Traffic Fine Information</Link>
              <Link
                to={isAuthenticated && user?.role === 'citizen' ? '/citizen/report-violation' : '/login'}
                onClick={() => setMobileMenu(false)}
                className="py-1"
              >
                Report Violation
              </Link>
              <a href="#check-challan" onClick={() => setMobileMenu(false)} className="py-1">Check Challan</a>
            </div>
            <div className="flex flex-col gap-2 pt-2 border-t border-slate-100">
              {isAuthenticated ? (
                <Link to={getDashboardPathByRole(user?.role)} className="btn-primary w-full">
                  Go to Dashboard
                </Link>
              ) : (
                <>
                  <Link to="/citizen/login" className="btn-secondary w-full">Citizen Login</Link>
                  <Link to="/officer/login" className="btn-secondary w-full">Traffic Officer Login</Link>
                  <Link to="/admin/login" className="btn-secondary w-full">Administration Login</Link>
                  <Link to="/register" className="btn-primary w-full">Citizen Register</Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section
        id="home"
        className="relative overflow-hidden bg-gradient-to-br from-[#14213D] via-[#1B2D52] to-[#1E3A8A] text-white"
      >
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:24px_24px]" />
        <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-24">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-500/15 px-3.5 py-1.5 text-xs font-semibold text-blue-200">
              <Sparkles className="h-3.5 w-3.5 text-amber-400" />
              Next-Generation Digital Traffic Enforcement Platform
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl lg:leading-[1.12]">
              Safer Roads Through{' '}
              <span className="text-blue-400">Intelligent Violation</span> &amp; E-Challan Governance
            </h1>
            <p className="max-w-2xl text-base text-slate-200 leading-relaxed sm:text-lg">
              TrafficGuard empowers citizens and traffic authorities with streamlined violation
              reporting, evidence verification, automated fine schedules, transparent challan
              payments, and fair dispute resolution.
            </p>
            <div className="flex flex-wrap gap-4 pt-2">
              <Link
                to={isAuthenticated && user?.role === 'citizen' ? '/citizen/report-violation' : '/login'}
                className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-950/40 transition hover:bg-blue-500"
              >
                <Camera className="h-4 w-4" /> Report a Violation
              </Link>
              <a
                href="#check-challan"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-6 py-3.5 text-sm font-bold text-white backdrop-blur transition hover:bg-white/20"
              >
                <Search className="h-4 w-4" /> Check Challan Status
              </a>
            </div>
            <div className="flex flex-wrap items-center gap-6 pt-3 text-xs text-slate-300">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" /> 5 Role-Based Portals
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Evidence Upload &amp; Audit Trail
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Printable E-Challan Receipts
              </span>
            </div>
          </div>

          {/* Custom TrafficGuard Visual Illustration */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-white/15 bg-white/10 p-5 shadow-2xl backdrop-blur-md">
              <svg viewBox="0 0 460 320" className="w-full h-auto rounded-xl bg-[#0F172A]">
                <rect width="460" height="320" fill="#0F172A" rx="12" />
                <rect x="0" y="210" width="460" height="110" fill="#1E293B" />
                <line x1="0" y1="265" x2="460" y2="265" stroke="#F59E0B" strokeWidth="4" strokeDasharray="20 14" />
                {/* Traffic Signal */}
                <rect x="365" y="45" width="44" height="125" rx="10" fill="#1E293B" stroke="#475569" strokeWidth="2" />
                <rect x="383" y="170" width="8" height="45" fill="#475569" />
                <circle cx="387" cy="76" r="12" fill="#DC2626" />
                <circle cx="387" cy="108" r="12" fill="#F59E0B" opacity="0.35" />
                <circle cx="387" cy="140" r="12" fill="#16A34A" opacity="0.35" />
                {/* Stylized Vehicle */}
                <rect x="85" y="175" width="175" height="58" rx="14" fill="#2563EB" />
                <path d="M120 175 L145 140 L215 140 L238 175 Z" fill="#60A5FA" />
                <circle cx="130" cy="236" r="18" fill="#0B132B" stroke="#E2E8F0" strokeWidth="4" />
                <circle cx="220" cy="236" r="18" fill="#0B132B" stroke="#E2E8F0" strokeWidth="4" />
                <rect x="148" y="206" width="66" height="16" rx="3" fill="#FFFFFF" />
                <text x="181" y="217" textAnchor="middle" fontSize="9" fontWeight="bold" fill="#14213D">
                  AP16TG4821
                </text>
                {/* Floating Digital Verification Card */}
                <rect x="24" y="24" width="215" height="84" rx="10" fill="#14213D" stroke="#3B82F6" strokeWidth="1.5" />
                <circle cx="48" cy="52" r="12" fill="#16A34A" />
                <path d="M43 52 L47 56 L54 48" stroke="#FFF" strokeWidth="2.5" fill="none" strokeLinecap="round" />
                <text x="70" y="49" fontSize="11" fontWeight="bold" fill="#F8FAFC">E-Challan Verified</text>
                <text x="70" y="65" fontSize="9.5" fill="#94A3B8">CHL-2026-200001 • ₹1,000</text>
                <rect x="36" y="80" width="188" height="16" rx="4" fill="#2563EB" opacity="0.25" />
                <text x="130" y="91" textAnchor="middle" fontSize="8.5" fontWeight="bold" fill="#93C5FD">
                  REAL-TIME EVIDENCE AUDIT ACTIVE
                </text>
              </svg>
            </div>
          </div>
        </div>
      </section>

      {/* Platform Statistics Section */}
      <section className="mx-auto -mt-8 max-w-6xl px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {[
            { label: 'Violations Logged', value: landingData.stats.totalReports || 6, icon: FileText, color: 'text-[#2563EB]' },
            { label: 'Challans Issued', value: landingData.stats.totalChallans || 3, icon: Receipt, color: 'text-amber-600' },
            { label: 'Registered Vehicles', value: landingData.stats.totalVehicles || 3, icon: Users, color: 'text-indigo-600' },
            { label: 'Enforcement Zones', value: landingData.stats.activeRegions || 4, icon: MapPin, color: 'text-emerald-600' },
          ].map((s, idx) => {
            const Icon = s.icon;
            return (
              <div key={idx} className="card p-5 text-center shadow-elevated">
                <Icon className={`mx-auto h-6 w-6 ${s.color}`} />
                <p className="mt-2 text-2xl font-extrabold text-[#14213D] sm:text-3xl">{s.value}</p>
                <p className="mt-0.5 text-xs font-semibold text-slate-500">{s.label}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Check Challan Lookup Section */}
      <section id="check-challan" className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="card p-6 sm:p-8 border-t-4 border-t-[#2563EB]">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-xl font-extrabold text-[#14213D]">Public E-Challan Status Lookup</h2>
              <p className="mt-1 text-xs text-slate-500">
                Try sample numbers like <code className="font-bold text-[#2563EB]">CHL-2026-200002</code> or vehicle{' '}
                <code className="font-bold text-[#2563EB]">KA01AB9032</code>
              </p>
            </div>
            <form onSubmit={handleChallanLookup} className="flex w-full gap-2 md:w-auto md:min-w-[380px]">
              <input
                type="text"
                placeholder="Enter Challan ID or Vehicle Number..."
                className="input-field"
                value={lookupQuery}
                onChange={(e) => setLookupQuery(e.target.value)}
              />
              <button type="submit" disabled={lookupLoading} className="btn-primary shrink-0">
                <Search className="h-4 w-4" /> {lookupLoading ? 'Checking...' : 'Check'}
              </button>
            </form>
          </div>

          {lookupResults !== null && (
            <div className="mt-6 border-t border-slate-100 pt-5">
              {lookupResults.length === 0 ? (
                <p className="text-center text-sm text-slate-500 py-4">
                  No challan records matched <span className="font-semibold">{lookupQuery}</span>.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 uppercase">
                      <tr>
                        <th className="px-4 py-3">Challan ID</th>
                        <th className="px-4 py-3">Vehicle</th>
                        <th className="px-4 py-3">Violation</th>
                        <th className="px-4 py-3">Due Date</th>
                        <th className="px-4 py-3">Total Payable</th>
                        <th className="px-4 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {lookupResults.map((c) => (
                        <tr key={c._id}>
                          <td className="px-4 py-3 font-bold text-[#14213D]">{c.challanNumber}</td>
                          <td className="px-4 py-3 font-semibold">{c.vehicleNumber}</td>
                          <td className="px-4 py-3">{c.violationCategory?.name}</td>
                          <td className="px-4 py-3">{formatDate(c.dueDate)}</td>
                          <td className="px-4 py-3 font-bold text-[#14213D]">
                            {formatCurrency(c.totalPayable)}
                            {c.lateFee > 0 && (
                              <span className="block text-[10px] text-[#DC2626]">
                                incl. {formatCurrency(c.lateFee)} late fee
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={c.paymentStatus} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* About & Traffic Safety Awareness */}
      <section id="about" className="bg-white py-16 border-y border-slate-200/70">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-2 lg:items-center">
            <div className="space-y-4">
              <span className="text-xs font-bold uppercase tracking-widest text-[#2563EB]">
                About TrafficGuard &amp; Road Safety
              </span>
              <h2 className="text-2xl font-extrabold text-[#14213D] sm:text-3xl">
                Built for Accountability, Road Discipline &amp; Citizen Participation
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                TrafficGuard bridges the gap between everyday road users and regional enforcement
                authorities. By combining structured citizen reporting, officer evidence verification,
                and supervisor oversight, the platform models end-to-end e-governance in traffic management.
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-2">
                {[
                  { title: 'Wear Certified Helmets', desc: 'Reduces fatal two-wheeler head injuries by over 60%.' },
                  { title: 'Obey Traffic Signals', desc: 'Prevents high-impact T-bone collisions at urban junctions.' },
                  { title: 'Zero Wrong-Side Driving', desc: 'Protects pedestrians and oncoming lanes on highways.' },
                  { title: 'Hands-Free Focus', desc: 'Eliminating phone distractions saves lives every single day.' },
                ].map((tip, i) => (
                  <div key={i} className="rounded-xl border border-slate-200 bg-[#F4F7FB] p-3.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#14213D]">
                      <AlertTriangle className="h-4 w-4 text-[#F59E0B]" />
                      {tip.title}
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{tip.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Official Fine Schedule Preview */}
            <div className="card overflow-hidden">
              <div className="bg-[#14213D] px-5 py-4 text-white flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold">Configured Fine Schedule</h3>
                  <p className="text-[11px] text-slate-300">Standardized penalty rates across regions</p>
                </div>
                <ShieldCheck className="h-5 w-5 text-blue-400" />
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {(landingData.schedules || []).map((s) => (
                  <div key={s._id} className="flex items-center justify-between px-5 py-3 text-xs">
                    <div>
                      <p className="font-bold text-[#14213D]">{s.violationCategory?.name}</p>
                      <p className="text-[11px] text-slate-500">
                        Due within {s.dueDays} days • Late fee {formatCurrency(s.lateFeePerDay)}/day
                      </p>
                    </div>
                    <span className="rounded-lg bg-blue-50 px-3 py-1 font-extrabold text-[#2563EB]">
                      {formatCurrency(s.baseFineAmount)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto">
          <span className="text-xs font-bold uppercase tracking-widest text-[#2563EB]">End-to-End Workflow</span>
          <h2 className="mt-2 text-2xl font-extrabold text-[#14213D] sm:text-3xl">How TrafficGuard Works</h2>
          <p className="mt-2 text-sm text-slate-600">
            Every violation follows a transparent, auditable lifecycle from submission to resolution.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-4">
          {[
            {
              step: '01',
              title: 'Report Violation',
              desc: 'Citizens log vehicle details, location, category, and upload image/video evidence.',
              icon: Camera,
            },
            {
              step: '02',
              title: 'Officer Review',
              desc: 'Regional traffic officers inspect evidence, request info if needed, and approve/reject.',
              icon: FileCheck2,
            },
            {
              step: '03',
              title: 'Challan & Payment',
              desc: 'Approved reports generate scheduled e-challans payable via Razorpay Test Mode (UPI, Card, or NetBanking).',
              icon: CreditCard,
            },
            {
              step: '04',
              title: 'Dispute & Refund',
              desc: 'Supervisors adjudicate disputes; finance staff process approved refunds seamlessly.',
              icon: Scale,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.step} className="card p-6 relative">
                <span className="text-3xl font-extrabold text-blue-100 absolute top-4 right-5">
                  {item.step}
                </span>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-[#14213D]">{item.title}</h3>
                <p className="mt-2 text-xs text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Services & Citizen Benefits */}
      <section id="services" className="bg-white py-16 border-y border-slate-200/70">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-[#2563EB]">Platform Services</span>
              <h2 className="mt-2 text-2xl font-extrabold text-[#14213D]">Core Capabilities Across All Roles</h2>
              <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {[
                  'Vehicle Registry Management',
                  'Multi-Format Evidence Uploads',
                  'Regional Officer Routing',
                  'Automated Late Fee Calculation',
                  'Razorpay Test Payments & Receipts',
                  'Supervisor Dispute Adjudication',
                ].map((srv, idx) => (
                  <div key={idx} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3.5">
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-[#16A34A]" />
                    <span className="text-xs font-bold text-[#14213D]">{srv}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-[#14213D] p-8 text-white">
              <span className="text-xs font-bold uppercase tracking-widest text-blue-300">Citizen Benefits</span>
              <h3 className="mt-2 text-2xl font-extrabold">Why Citizens Trust TrafficGuard</h3>
              <ul className="mt-5 space-y-3 text-sm text-slate-200">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 mt-0.5 shrink-0" />
                  Real-time status tracking timeline for every submitted report.
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 mt-0.5 shrink-0" />
                  Instant downloadable and printable e-challan &amp; payment receipts.
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 mt-0.5 shrink-0" />
                  Fair, documented dispute resolution reviewed by senior supervisors.
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 mt-0.5 shrink-0" />
                  Centralized dashboard to manage all family vehicles and notifications.
                </li>
              </ul>
              <div className="mt-6">
                <Link to="/register" className="btn-primary">
                  Create Citizen Account <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="text-center">
          <h2 className="text-2xl font-extrabold text-[#14213D]">Frequently Asked Questions</h2>
        </div>
        <div className="mt-8 space-y-3">
          {FAQS.map((faq, idx) => (
            <div key={idx} className="card overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenFaq(openFaq === idx ? -1 : idx)}
                className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-bold text-[#14213D]"
              >
                <span>{faq.q}</span>
                <ChevronDown
                  className={`h-4 w-4 text-slate-400 transition-transform ${
                    openFaq === idx ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {openFaq === idx && (
                <div className="border-t border-slate-100 px-5 py-3.5 text-xs text-slate-600 leading-relaxed">
                  {faq.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="bg-white py-16 border-t border-slate-200/70">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 gap-10 lg:grid-cols-2">
          <div className="space-y-4">
            <span className="text-xs font-bold uppercase tracking-widest text-[#2563EB]">Contact Support</span>
            <h2 className="text-2xl font-extrabold text-[#14213D]">Need Help With a Report or Challan?</h2>
            <p className="text-sm text-slate-600">
              Reach out to the TrafficGuard academic project helpdesk for portal assistance or demonstrations.
            </p>
            <div className="space-y-3 pt-2 text-sm text-slate-700">
              <div className="flex items-center gap-3">
                <Phone className="h-4 w-4 text-[#2563EB]" /> +91 1800-112-2026 (Toll-Free Demo)
              </div>
              <div className="flex items-center gap-3">
                <Mail className="h-4 w-4 text-[#2563EB]" /> helpdesk@trafficguard.edu.demo
              </div>
              <div className="flex items-center gap-3">
                <MapPin className="h-4 w-4 text-[#2563EB]" /> Central Traffic Command Wing, Academic Campus
              </div>
            </div>
          </div>

          <form onSubmit={handleContactSubmit} className="card p-6 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <input
                type="text"
                required
                placeholder="Your Name"
                className="input-field"
                value={contactForm.name}
                onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
              />
              <input
                type="email"
                required
                placeholder="Email Address"
                className="input-field"
                value={contactForm.email}
                onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
              />
            </div>
            <textarea
              rows={3}
              required
              placeholder="Write your query or feedback..."
              className="input-field"
              value={contactForm.message}
              onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
            />
            <button type="submit" className="btn-primary w-full">
              Send Message
            </button>
          </form>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#14213D] text-slate-300">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 grid grid-cols-1 gap-8 md:grid-cols-3">
          <div>
            <BrandLogo darkText={false} />
            <p className="mt-3 text-xs text-slate-400 leading-relaxed">
              TrafficGuard is a college-level MERN Stack academic demonstration platform for traffic
              violation reporting, fine management, and e-challan workflows.
            </p>
          </div>
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-white">Quick Links</h4>
            <ul className="mt-3 space-y-2 text-xs">
              <li><a href="#home" className="hover:text-white">Home</a></li>
              <li><a href="#check-challan" className="hover:text-white">Check Challan</a></li>
              <li><Link to="/login" className="hover:text-white">Login Portal</Link></li>
              <li><Link to="/register" className="hover:text-white">Citizen Registration</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-white">Academic Disclaimer</h4>
            <p className="mt-3 text-xs text-slate-400 leading-relaxed">
              Not affiliated with any government RTO or police department. All payment gateways and
              records are simulated for educational evaluation.
            </p>
          </div>
        </div>
        <div className="border-t border-white/10 py-4 text-center text-xs text-slate-400">
          © {new Date().getFullYear()} TrafficGuard Project. Built with MERN Stack (MongoDB, Express.js, React.js, Node.js).
        </div>
      </footer>
      <TrafficGuardChatbot />
    </div>
  );
}
