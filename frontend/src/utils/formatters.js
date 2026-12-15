import dayjs from 'dayjs';

export const formatCurrency = (amount) => {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
};

export const formatDate = (date, pattern = 'DD MMM YYYY') => {
  if (!date) return '—';
  return dayjs(date).format(pattern);
};

export const formatDateTime = (date) => {
  if (!date) return '—';
  return dayjs(date).format('DD MMM YYYY, hh:mm A');
};

export const STATUS_COLORS = {
  Submitted: 'bg-blue-50 text-blue-700 border-blue-200',
  'Under Review': 'bg-amber-50 text-amber-700 border-amber-200',
  'Additional Information Required': 'bg-orange-50 text-orange-700 border-orange-200',
  Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Rejected: 'bg-red-50 text-red-700 border-red-200',
  'Fine Generated': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Unpaid: 'bg-amber-50 text-amber-700 border-amber-200',
  Paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  Failed: 'bg-red-50 text-red-700 border-red-200',
  Refunded: 'bg-purple-50 text-purple-700 border-purple-200',
  Cancelled: 'bg-slate-100 text-slate-600 border-slate-200',
  Requested: 'bg-amber-50 text-amber-700 border-amber-200',
  Processed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Low: 'bg-slate-100 text-slate-700 border-slate-200',
  Medium: 'bg-amber-50 text-amber-700 border-amber-200',
  High: 'bg-orange-50 text-orange-700 border-orange-200',
  Critical: 'bg-red-50 text-red-700 border-red-200',
  Active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Inactive: 'bg-slate-100 text-slate-600 border-slate-200',
};

export const ROLE_LABELS = {
  citizen: 'Citizen',
  officer: 'Traffic Officer',
  supervisor: 'Supervisor',
  finance: 'Finance Staff',
  admin: 'Administrator',
};
