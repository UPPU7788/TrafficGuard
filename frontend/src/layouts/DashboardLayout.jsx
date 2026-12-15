import { useState, useEffect, useRef } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FileWarning,
  FileText,
  Car,
  Receipt,
  CreditCard,
  Scale,
  Bell,
  User,
  LogOut,
  Menu,
  X,
  CheckCircle2,
  ClipboardCheck,
  ShieldAlert,
  BarChart3,
  RefreshCcw,
  Users,
  MapPin,
  Settings,
  Tags,
  IndianRupee,
  UserCheck,
  ChevronDown,
  History,
  FolderSearch,
  BadgeCheck,
} from 'lucide-react';
import { useAuth, getLoginPathByRole } from '../context/AuthContext';
import BrandLogo from '../components/BrandLogo';
import TrafficGuardChatbot from '../components/TrafficGuardChatbot';
import api from '../services/api';
import { ROLE_LABELS, formatDateTime } from '../utils/formatters';

const ROLE_MENUS = {
  citizen: [
    { label: 'Dashboard', to: '/citizen/dashboard', icon: LayoutDashboard },
    { label: 'Report Violation', to: '/citizen/report-violation', icon: FileWarning },
    { label: 'My Reports', to: '/citizen/reports', icon: FileText },
    { label: 'My Vehicles', to: '/citizen/vehicles', icon: Car },
    { label: 'My Challans', to: '/citizen/challans', icon: Receipt },
    { label: 'Payments', to: '/citizen/payments', icon: CreditCard },
    { label: 'Disputes', to: '/citizen/disputes', icon: Scale },
    { label: 'Notifications', to: '/citizen/notifications', icon: Bell },
    { label: 'My Profile', to: '/citizen/profile', icon: User },
  ],
  officer: [
    { label: 'Dashboard', to: '/officer/dashboard', icon: LayoutDashboard },
    { label: 'Assigned Reports', to: '/officer/reports', icon: ClipboardCheck },
    { label: 'Review Evidence', to: '/officer/review-evidence', icon: FolderSearch },
    { label: 'Fine Management', to: '/officer/fines', icon: Receipt },
    { label: 'Case History', to: '/officer/history', icon: History },
    { label: 'Notifications', to: '/officer/notifications', icon: Bell },
    { label: 'My Profile', to: '/officer/profile', icon: User },
  ],
  supervisor: [
    { label: 'Dashboard', to: '/supervisor/dashboard', icon: LayoutDashboard },
    { label: 'Regional Reports', to: '/supervisor/reports', icon: FileText },
    { label: 'Officer Monitoring', to: '/supervisor/officers', icon: UserCheck },
    { label: 'Dispute Management', to: '/supervisor/disputes', icon: Scale },
    { label: 'Fine Decisions', to: '/supervisor/fines', icon: Receipt },
    { label: 'Refund Approvals', to: '/supervisor/refunds', icon: RefreshCcw },
    { label: 'Analytics', to: '/supervisor/analytics', icon: BarChart3 },
    { label: 'Notifications', to: '/supervisor/notifications', icon: Bell },
    { label: 'Profile', to: '/supervisor/profile', icon: User },
  ],
  finance: [
    { label: 'Dashboard', to: '/finance/dashboard', icon: LayoutDashboard },
    { label: 'Payment Records', to: '/finance/payments', icon: CreditCard },
    { label: 'Refund Requests', to: '/finance/refund-requests', icon: RefreshCcw },
    { label: 'Refund Processing', to: '/finance/refunds', icon: CheckCircle2 },
    { label: 'Revenue Reports', to: '/finance/reports', icon: BarChart3 },
    { label: 'Notifications', to: '/finance/notifications', icon: Bell },
    { label: 'Profile', to: '/finance/profile', icon: User },
  ],
  admin: [
    { label: 'Dashboard', to: '/admin/dashboard', icon: LayoutDashboard },
    { label: 'Manage Staff', to: '/admin/staff', icon: BadgeCheck },
    { label: 'User Management', to: '/admin/users', icon: Users },
    { label: 'Vehicle Management', to: '/admin/vehicles', icon: Car },
    { label: 'Violation Categories', to: '/admin/categories', icon: Tags },
    { label: 'Fine Schedules', to: '/admin/fine-schedules', icon: IndianRupee },
    { label: 'Region Management', to: '/admin/regions', icon: MapPin },
    { label: 'Officer Assignment', to: '/admin/assignments', icon: UserCheck },
    { label: 'Report Management', to: '/admin/reports', icon: FileText },
    { label: 'Challan Management', to: '/admin/challans', icon: Receipt },
    { label: 'Payment Management', to: '/admin/payments', icon: CreditCard },
    { label: 'Dispute Management', to: '/admin/disputes', icon: Scale },
    { label: 'Refund Management', to: '/admin/refunds', icon: RefreshCcw },
    { label: 'Analytics & Reports', to: '/admin/analytics', icon: BarChart3 },
    { label: 'Audit Logs', to: '/admin/audit-logs', icon: ShieldAlert },
    { label: 'System Settings', to: '/admin/settings', icon: Settings },
    { label: 'Notifications', to: '/admin/notifications', icon: Bell },
    { label: 'Admin Profile', to: '/admin/profile', icon: User },
  ],
};

export default function DashboardLayout({ title, subtitle, children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const notifRef = useRef(null);
  const profileRef = useRef(null);

  const menuItems = ROLE_MENUS[user?.role] || [];
  const notifPath = `/${user?.role || 'citizen'}/notifications`;
  const profilePath = `/${user?.role || 'citizen'}/profile`;

  const fetchNotifications = async () => {
    try {
      const { data } = await api.get('/notifications');
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // ignore transient error
    }
  };

  useEffect(() => {
    fetchNotifications();
    const timer = setInterval(fetchNotifications, 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleMarkRead = async (id, link) => {
    try {
      await api.put(`/notifications/${id}/read`);
      fetchNotifications();
      setNotifOpen(false);
      if (link) navigate(link);
    } catch {
      // ignore
    }
  };

  const handleLogout = () => {
    const targetLogin = getLoginPathByRole(user?.role);
    logout();
    navigate(targetLogin);
  };

  const SidebarContent = () => (
    <div className="flex h-full flex-col bg-[#14213D] text-slate-200">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
        <Link to="/" onClick={() => setSidebarOpen(false)}>
          <BrandLogo darkText={false} />
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-4 py-3 border-b border-white/10 bg-white/[0.03]">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#2563EB] text-sm font-bold text-white">
            {user?.name?.charAt(0)?.toUpperCase() || 'U'}
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-white">{user?.name}</p>
            <p className="truncate text-[11px] font-medium text-blue-300">
              {ROLE_LABELS[user?.role]}
              {user?.badgeNumber ? ` • ${user.badgeNumber}` : ''}
            </p>
          </div>
        </div>
        {user?.region?.name && (
          <div className="mt-2 flex items-center gap-1 text-[11px] text-slate-300">
            <MapPin className="h-3 w-3 text-blue-400 shrink-0" />
            <span className="truncate">{user.region.name}</span>
          </div>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {menuItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-semibold transition-all ${
                  isActive
                    ? 'bg-[#2563EB] text-white shadow-md shadow-blue-950/40'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              <span className="flex items-center gap-3">
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </span>
              {item.label === 'Notifications' && unreadCount > 0 && (
                <span className="rounded-full bg-[#DC2626] px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-3">
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-red-300 transition hover:bg-red-500/15 hover:text-red-200"
        >
          <LogOut className="h-4 w-4" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4F7FB] flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 lg:block">
        <div className="fixed inset-y-0 left-0 z-30 w-64 shadow-xl">
          <SidebarContent />
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#14213D]/60 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[80vw]">
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Navbar */}
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold text-[#14213D] sm:text-lg">
                {title || 'Dashboard'}
              </h1>
              {subtitle && (
                <p className="hidden truncate text-xs text-slate-500 sm:block">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Notification Dropdown */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-50 hover:text-[#14213D]"
                aria-label="Notifications"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-white">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-elevated z-40">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#14213D]">
                      Notifications ({unreadCount} unread)
                    </span>
                    <Link
                      to={notifPath}
                      onClick={() => setNotifOpen(false)}
                      className="text-xs font-semibold text-[#2563EB] hover:underline"
                    >
                      View all
                    </Link>
                  </div>
                  <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-400">
                        No notifications yet.
                      </div>
                    ) : (
                      notifications.slice(0, 5).map((n) => (
                        <button
                          key={n._id}
                          type="button"
                          onClick={() => handleMarkRead(n._id, n.link)}
                          className={`w-full px-4 py-3 text-left transition hover:bg-slate-50 ${
                            !n.isRead ? 'bg-blue-50/40' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-bold text-[#14213D]">{n.title}</p>
                            {!n.isRead && (
                              <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#2563EB]" />
                            )}
                          </div>
                          <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-600">{n.message}</p>
                          <p className="mt-1 text-[10px] text-slate-400">
                            {formatDateTime(n.createdAt)}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => setProfileOpen((prev) => !prev)}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white py-1.5 pl-2 pr-3 transition hover:bg-slate-50"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#14213D] text-xs font-bold text-white">
                  {user?.name?.charAt(0)?.toUpperCase() || 'U'}
                </div>
                <div className="hidden text-left sm:block">
                  <p className="text-xs font-bold text-[#14213D] leading-none">{user?.name}</p>
                  <p className="mt-0.5 text-[10px] font-medium text-slate-500 leading-none">
                    {ROLE_LABELS[user?.role]}
                  </p>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-52 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-elevated z-40">
                  <Link
                    to={profilePath}
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <User className="h-4 w-4 text-slate-400" /> My Profile
                  </Link>
                  <Link
                    to={notifPath}
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Bell className="h-4 w-4 text-slate-400" /> Notifications
                  </Link>
                  <div className="my-1 border-t border-slate-100" />
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-[#DC2626] hover:bg-red-50"
                  >
                    <LogOut className="h-4 w-4" /> Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>

        <footer className="no-print border-t border-slate-200 bg-white px-6 py-3 text-center text-xs text-slate-500">
          TrafficGuard — AI-Assisted Traffic Violation, Fine &amp; Challan Management System
        </footer>
      </div>
      <TrafficGuardChatbot />
    </div>
  );
}
