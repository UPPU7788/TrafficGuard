import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('tg_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && localStorage.getItem('tg_token')) {
      const currentPath = window.location.pathname;
      if (!['/login', '/register', '/forgot-password', '/reset-password', '/'].includes(currentPath)) {
        localStorage.removeItem('tg_token');
        localStorage.removeItem('tg_user');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export const getFileUrl = (relativeUrl) => {
  if (!relativeUrl) return '';
  if (relativeUrl.startsWith('http')) return relativeUrl;
  let base = '';
  if (import.meta.env.VITE_UPLOADS_URL && import.meta.env.VITE_UPLOADS_URL.startsWith('http')) {
    base = import.meta.env.VITE_UPLOADS_URL.replace(/\/uploads\/?$/, '');
  } else if (import.meta.env.VITE_API_URL && import.meta.env.VITE_API_URL.startsWith('http')) {
    base = import.meta.env.VITE_API_URL.replace(/\/api\/?$/, '');
  }
  return `${base}${relativeUrl.startsWith('/') ? '' : '/'}${relativeUrl}`;
};

export default api;
