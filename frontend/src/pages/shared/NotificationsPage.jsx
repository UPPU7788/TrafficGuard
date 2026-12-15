import { useEffect, useState } from 'react';
import { Bell, CheckCheck, Trash2, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import DashboardLayout from '../../layouts/DashboardLayout';
import api from '../../services/api';
import { formatDateTime } from '../../utils/formatters';
import EmptyState from '../../components/EmptyState';
import LoadingSkeleton from '../../components/LoadingSkeleton';

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadNotifications = async () => {
    try {
      const { data } = await api.get('/notifications');
      setNotifications(data.notifications || []);
    } catch {
      toast.error('Failed to load notifications.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const markAllRead = async () => {
    try {
      await api.put('/notifications/read-all');
      toast.success('All notifications marked as read.');
      loadNotifications();
    } catch {
      toast.error('Failed to update notifications.');
    }
  };

  const markRead = async (id) => {
    try {
      await api.put(`/notifications/${id}/read`);
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
      );
    } catch {
      toast.error('Failed to mark as read.');
    }
  };

  const removeNotification = async (id) => {
    try {
      await api.delete(`/notifications/${id}`);
      setNotifications((prev) => prev.filter((n) => n._id !== id));
      toast.success('Notification removed.');
    } catch {
      toast.error('Failed to delete notification.');
    }
  };

  const toneBorder = {
    success: 'border-l-4 border-l-[#16A34A]',
    warning: 'border-l-4 border-l-[#F59E0B]',
    error: 'border-l-4 border-l-[#DC2626]',
    info: 'border-l-4 border-l-[#2563EB]',
  };

  return (
    <DashboardLayout title="Notifications" subtitle="System alerts, status updates, and official notices">
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-slate-600">
          Showing <span className="font-semibold text-[#14213D]">{notifications.length}</span> recent notifications
        </p>
        {notifications.some((n) => !n.isRead) && (
          <button type="button" onClick={markAllRead} className="btn-secondary text-xs">
            <CheckCheck className="h-4 w-4 text-[#2563EB]" /> Mark All as Read
          </button>
        )}
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No Notifications"
          description="You are all caught up! Updates on reports, challans, and disputes will appear here."
        />
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <div
              key={n._id}
              className={`card p-4 transition ${toneBorder[n.type] || toneBorder.info} ${
                !n.isRead ? 'bg-blue-50/30' : ''
              }`}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-[#14213D]">{n.title}</h3>
                    {!n.isRead && (
                      <span className="rounded-full bg-[#2563EB] px-2 py-0.5 text-[10px] font-bold text-white">
                        New
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{n.message}</p>
                  <p className="text-[11px] text-slate-400">{formatDateTime(n.createdAt)}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {n.link && (
                    <Link to={n.link} className="btn-secondary px-3 py-1.5 text-xs">
                      View <ExternalLink className="h-3 w-3" />
                    </Link>
                  )}
                  {!n.isRead && (
                    <button
                      type="button"
                      onClick={() => markRead(n._id)}
                      className="btn-secondary px-3 py-1.5 text-xs"
                    >
                      Mark Read
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => removeNotification(n._id)}
                    className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-[#DC2626]"
                    title="Delete"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}
