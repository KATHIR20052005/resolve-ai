import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { EmptyState } from '../components/EmptyState.jsx';
import { useAppData } from '../context/AppDataContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { formatTimestamp } from '../utils/workflow.js';

export function NotificationsPage() {
  const { notifications, markRead, markAllRead } = useAppData();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleMarkAll = async () => {
    try {
      await markAllRead();
      showToast('All notifications marked as read.');
    } catch (err) {
      showToast(err, 'error');
    }
  };

  const handleOpen = async (n) => {
    try {
      if (!n.read) await markRead(n.id);
    } catch (err) {
      showToast(err, 'error');
    }
    if (n.ticketId) navigate(`/tickets/${n.ticketId}`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-[#17233D] dark:text-white leading-tight">
            Notifications
          </h1>
          <p className="text-sm text-[#64748B] dark:text-[#AAB7CE] mt-1">
            Real-time updates for assignments, replies, escalations, and SLA alerts.
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={handleMarkAll}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-white dark:bg-[#131E36] text-sm font-medium"
          >
            <CheckCheck className="w-4 h-4 text-[#087F83]" />
            Mark all as read
          </button>
        )}
      </div>

      <div className="bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl overflow-hidden divide-y divide-[#E1E7EF] dark:divide-[#293953]">
        {notifications.length === 0 ? (
          <EmptyState icon={Bell} title="You are all caught up" description="New ticket notifications will appear here." />
        ) : (
          notifications.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => handleOpen(n)}
              className={`w-full text-left px-5 py-4 hover:bg-[#F4F7FB] dark:hover:bg-[#1E2C47] transition-colors flex items-start justify-between gap-4 ${
                !n.read ? 'bg-[#EEEDFF]/35 dark:bg-[#23265A]/30' : ''
              }`}
            >
              <div>
                <div className="text-sm font-semibold text-[#17233D] dark:text-white">{n.title}</div>
                <p className="text-xs text-[#64748B] dark:text-[#AAB7CE] mt-0.5">{n.message}</p>
              </div>
              <span className="text-xs text-[#64748B] dark:text-[#AAB7CE] whitespace-nowrap tabular-nums">
                {formatTimestamp(n.createdAtMs)}
              </span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
