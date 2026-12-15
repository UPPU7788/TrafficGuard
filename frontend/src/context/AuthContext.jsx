import { createContext, useContext, useEffect, useState } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export const getDashboardPathByRole = (role) => {
  const routes = {
    citizen: '/citizen/dashboard',
    officer: '/officer/dashboard',
    supervisor: '/supervisor/dashboard',
    finance: '/finance/dashboard',
    admin: '/admin/dashboard',
  };
  return routes[role] || '/';
};

export const getLoginPathByRole = (role) => {
  if (role === 'officer') return '/officer/login';
  if (['admin', 'supervisor', 'finance'].includes(role)) return '/admin/login';
  if (role === 'citizen') return '/citizen/login';
  return '/login';
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('tg_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  const refreshProfile = async () => {
    const token = localStorage.getItem('tg_token');
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
      localStorage.setItem('tg_user', JSON.stringify(data.user));
    } catch {
      localStorage.removeItem('tg_token');
      localStorage.removeItem('tg_user');
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshProfile();
  }, []);

  const login = async (identifier, password, portal) => {
    const { data } = await api.post('/auth/login', { identifier, password, portal });
    localStorage.setItem('tg_token', data.token);
    localStorage.setItem('tg_user', JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  };

  const loginWithOtp = async (phone, otp, portal) => {
    const { data } = await api.post('/auth/verify-otp', { phone, otp, portal });
    localStorage.setItem('tg_token', data.token);
    localStorage.setItem('tg_user', JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    localStorage.setItem('tg_token', data.token);
    localStorage.setItem('tg_user', JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem('tg_token');
    localStorage.removeItem('tg_user');
    setUser(null);
  };

  const updateUserLocal = (updatedUser) => {
    setUser(updatedUser);
    localStorage.setItem('tg_user', JSON.stringify(updatedUser));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: !!user,
        login,
        loginWithOtp,
        register,
        logout,
        refreshProfile,
        updateUserLocal,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
