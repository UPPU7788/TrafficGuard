import { Navigate } from 'react-router-dom';
import { useAuth, getDashboardPathByRole, getLoginPathByRole } from '../context/AuthContext';
import LoadingSkeleton from '../components/LoadingSkeleton';

export default function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading, isAuthenticated } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F4F7FB] p-8">
        <LoadingSkeleton cards={4} rows={5} />
      </div>
    );
  }

  if (!isAuthenticated) {
    const loginPath =
      allowedRoles && allowedRoles.length === 1
        ? getLoginPathByRole(allowedRoles[0])
        : '/login';
    return <Navigate to={loginPath} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getDashboardPathByRole(user.role)} replace />;
  }

  return children;
}
