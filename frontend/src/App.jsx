import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthProvider, useAuth, getDashboardPathByRole } from './context/AuthContext';
import ProtectedRoute from './routes/ProtectedRoute';

// Public & Auth
import LandingPage from './pages/public/LandingPage';
import TrafficFinesPage from './pages/public/TrafficFinesPage';
import LoginPage from './pages/public/LoginPage';
import RegisterPage from './pages/public/RegisterPage';
import ForgotPasswordPage from './pages/public/ForgotPasswordPage';
import ResetPasswordPage from './pages/public/ResetPasswordPage';
import SetupPasswordPage from './pages/public/SetupPasswordPage';
import NotFoundPage from './pages/public/NotFoundPage';

// Shared Authenticated Pages
import NotificationsPage from './pages/shared/NotificationsPage';
import ProfilePage from './pages/shared/ProfilePage';

// Citizen Pages
import CitizenDashboard from './pages/citizen/CitizenDashboard';
import ReportViolationPage from './pages/citizen/ReportViolationPage';
import MyReportsPage from './pages/citizen/MyReportsPage';
import ReportDetailsPage from './pages/citizen/ReportDetailsPage';
import MyVehiclesPage from './pages/citizen/MyVehiclesPage';
import MyChallansPage from './pages/citizen/MyChallansPage';
import ChallanDetailsPage from './pages/citizen/ChallanDetailsPage';
import PaymentPage from './pages/citizen/PaymentPage';
import CitizenPaymentsPage from './pages/citizen/CitizenPaymentsPage';
import CitizenDisputesPage from './pages/citizen/CitizenDisputesPage';

// Officer Pages
import OfficerDashboard from './pages/officer/OfficerDashboard';
import OfficerReportsPage from './pages/officer/OfficerReportsPage';
import OfficerReviewPage from './pages/officer/OfficerReviewPage';
import OfficerFinesPage from './pages/officer/OfficerFinesPage';

// Supervisor Pages
import SupervisorDashboard from './pages/supervisor/SupervisorDashboard';
import SupervisorOversightPage from './pages/supervisor/SupervisorOversightPage';
import SupervisorDisputesPage from './pages/supervisor/SupervisorDisputesPage';
import SupervisorRefundsPage from './pages/supervisor/SupervisorRefundsPage';
import SupervisorAnalyticsPage from './pages/supervisor/SupervisorAnalyticsPage';

// Finance Pages
import FinanceDashboard from './pages/finance/FinanceDashboard';
import FinancePaymentsPage from './pages/finance/FinancePaymentsPage';
import FinanceRefundsPage from './pages/finance/FinanceRefundsPage';
import FinanceReportsPage from './pages/finance/FinanceReportsPage';

// Admin Pages
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminStaffPage from './pages/admin/AdminStaffPage';
import AdminUsersPage from './pages/admin/AdminUsersPage';
import {
  AdminVehiclesPage,
  AdminCategoriesPage,
  AdminFineSchedulesPage,
  AdminRegionsPage,
} from './pages/admin/AdminMasterDataPages';
import AdminAssignmentsPage from './pages/admin/AdminAssignmentsPage';
import AdminRecordsPage from './pages/admin/AdminRecordsPage';
import AdminSettingsPage from './pages/admin/AdminSettingsPage';
import AdminAuditLogsPage from './pages/admin/AdminAuditLogsPage';

function RoleRedirect({ section }) {
  const { user, isAuthenticated, loading } = useAuth();
  if (loading) return null;
  if (!isAuthenticated || !user) return <Navigate to="/login" replace />;

  const roleMap = {
    dashboard: {
      citizen: '/citizen/dashboard',
      officer: '/officer/dashboard',
      supervisor: '/supervisor/dashboard',
      finance: '/finance/dashboard',
      admin: '/admin/dashboard',
    },
    challans: {
      citizen: '/citizen/challans',
      officer: '/officer/fines',
      supervisor: '/supervisor/fines',
      finance: '/finance/payments',
      admin: '/admin/challans',
    },
    reports: {
      citizen: '/citizen/reports',
      officer: '/officer/reports',
      supervisor: '/supervisor/reports',
      finance: '/finance/reports',
      admin: '/admin/reports',
    },
    payments: {
      citizen: '/citizen/payments',
      officer: '/officer/fines',
      supervisor: '/supervisor/refunds',
      finance: '/finance/payments',
      admin: '/admin/payments',
    },
    disputes: {
      citizen: '/citizen/disputes',
      officer: '/officer/reports',
      supervisor: '/supervisor/disputes',
      finance: '/finance/refunds',
      admin: '/admin/disputes',
    },
  };

  const target = roleMap[section]?.[user.role] || getDashboardPathByRole(user.role);
  return <Navigate to={target} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <Toaster position="top-right" richColors closeButton />
      <BrowserRouter>
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/traffic-fines" element={<TrafficFinesPage />} />
          <Route path="/login" element={<LoginPage portal="selector" />} />
          <Route path="/citizen/login" element={<LoginPage portal="citizen" />} />
          <Route path="/officer/login" element={<LoginPage portal="officer" />} />
          <Route path="/admin/login" element={<LoginPage portal="admin" />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/setup-password" element={<SetupPasswordPage />} />

          {/* Unified Convenience Routes */}
          <Route path="/dashboard" element={<RoleRedirect section="dashboard" />} />
          <Route path="/challans" element={<RoleRedirect section="challans" />} />
          <Route path="/reports" element={<RoleRedirect section="reports" />} />
          <Route path="/payments" element={<RoleRedirect section="payments" />} />
          <Route path="/disputes" element={<RoleRedirect section="disputes" />} />
          <Route
            path="/profile"
            element={
              <ProtectedRoute allowedRoles={['citizen', 'officer', 'supervisor', 'finance', 'admin']}>
                <ProfilePage />
              </ProtectedRoute>
            }
          />

          {/* Citizen Routes */}
          <Route
            path="/citizen/dashboard"
            element={
              <ProtectedRoute allowedRoles={['citizen']}>
                <CitizenDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/citizen/report-violation"
            element={
              <ProtectedRoute allowedRoles={['citizen']}>
                <ReportViolationPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/citizen/reports"
            element={
              <ProtectedRoute allowedRoles={['citizen']}>
                <MyReportsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/citizen/reports/:id"
            element={
              <ProtectedRoute allowedRoles={['citizen']}>
                <ReportDetailsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/citizen/vehicles"
            element={
              <ProtectedRoute allowedRoles={['citizen']}>
                <MyVehiclesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/citizen/challans"
            element={
              <ProtectedRoute allowedRoles={['citizen']}>
                <MyChallansPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/citizen/challans/:id"
            element={
              <ProtectedRoute allowedRoles={['citizen']}>
                <ChallanDetailsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/citizen/pay/:challanId"
            element={
              <ProtectedRoute allowedRoles={['citizen']}>
                <PaymentPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/citizen/payments"
            element={
              <ProtectedRoute allowedRoles={['citizen']}>
                <CitizenPaymentsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/citizen/disputes"
            element={
              <ProtectedRoute allowedRoles={['citizen']}>
                <CitizenDisputesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/citizen/notifications"
            element={
              <ProtectedRoute allowedRoles={['citizen']}>
                <NotificationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/citizen/profile"
            element={
              <ProtectedRoute allowedRoles={['citizen']}>
                <ProfilePage />
              </ProtectedRoute>
            }
          />

          {/* Traffic Officer Routes */}
          <Route
            path="/officer/dashboard"
            element={
              <ProtectedRoute allowedRoles={['officer']}>
                <OfficerDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/officer/reports"
            element={
              <ProtectedRoute allowedRoles={['officer']}>
                <OfficerReportsPage mode="assigned" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/officer/review-evidence"
            element={
              <ProtectedRoute allowedRoles={['officer']}>
                <OfficerReportsPage mode="evidence" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/officer/history"
            element={
              <ProtectedRoute allowedRoles={['officer']}>
                <OfficerReportsPage mode="history" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/officer/reports/:id"
            element={
              <ProtectedRoute allowedRoles={['officer']}>
                <OfficerReviewPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/officer/fines"
            element={
              <ProtectedRoute allowedRoles={['officer']}>
                <OfficerFinesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/officer/notifications"
            element={
              <ProtectedRoute allowedRoles={['officer']}>
                <NotificationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/officer/profile"
            element={
              <ProtectedRoute allowedRoles={['officer']}>
                <ProfilePage />
              </ProtectedRoute>
            }
          />

          {/* Supervisor Routes */}
          <Route
            path="/supervisor/dashboard"
            element={
              <ProtectedRoute allowedRoles={['supervisor']}>
                <SupervisorDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/supervisor/reports"
            element={
              <ProtectedRoute allowedRoles={['supervisor']}>
                <SupervisorOversightPage mode="reports" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/supervisor/officers"
            element={
              <ProtectedRoute allowedRoles={['supervisor']}>
                <SupervisorOversightPage mode="officers" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/supervisor/fines"
            element={
              <ProtectedRoute allowedRoles={['supervisor']}>
                <SupervisorOversightPage mode="fines" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/supervisor/disputes"
            element={
              <ProtectedRoute allowedRoles={['supervisor']}>
                <SupervisorDisputesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/supervisor/refunds"
            element={
              <ProtectedRoute allowedRoles={['supervisor']}>
                <SupervisorRefundsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/supervisor/analytics"
            element={
              <ProtectedRoute allowedRoles={['supervisor']}>
                <SupervisorAnalyticsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/supervisor/notifications"
            element={
              <ProtectedRoute allowedRoles={['supervisor']}>
                <NotificationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/supervisor/profile"
            element={
              <ProtectedRoute allowedRoles={['supervisor']}>
                <ProfilePage />
              </ProtectedRoute>
            }
          />

          {/* Finance Staff Routes */}
          <Route
            path="/finance/dashboard"
            element={
              <ProtectedRoute allowedRoles={['finance']}>
                <FinanceDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/finance/payments"
            element={
              <ProtectedRoute allowedRoles={['finance']}>
                <FinancePaymentsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/finance/refund-requests"
            element={
              <ProtectedRoute allowedRoles={['finance']}>
                <FinanceRefundsPage mode="requests" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/finance/refunds"
            element={
              <ProtectedRoute allowedRoles={['finance']}>
                <FinanceRefundsPage mode="processing" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/finance/reports"
            element={
              <ProtectedRoute allowedRoles={['finance']}>
                <FinanceReportsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/finance/notifications"
            element={
              <ProtectedRoute allowedRoles={['finance']}>
                <NotificationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/finance/profile"
            element={
              <ProtectedRoute allowedRoles={['finance']}>
                <ProfilePage />
              </ProtectedRoute>
            }
          />

          {/* Administrator Routes */}
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/staff"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminStaffPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/users"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminUsersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/vehicles"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminVehiclesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/categories"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminCategoriesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/fine-schedules"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminFineSchedulesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/regions"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminRegionsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/assignments"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminAssignmentsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/reports"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminRecordsPage entity="reports" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/challans"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminRecordsPage entity="challans" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/payments"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminRecordsPage entity="payments" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/disputes"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminRecordsPage entity="disputes" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/refunds"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminRecordsPage entity="refunds" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/analytics"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <SupervisorAnalyticsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/settings"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminSettingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/audit-logs"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminAuditLogsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/notifications"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <NotificationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/profile"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <ProfilePage />
              </ProtectedRoute>
            }
          />

          <Route path="/404" element={<NotFoundPage />} />
          <Route path="*" element={<Navigate to="/404" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
