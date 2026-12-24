import { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAppData } from '../context/AppDataContext.jsx';
import { formatRelativeTime } from '../utils/workflow.js';

export function NotificationDropdown() {
  const { notifications, markRead, markAllRead } = useAppData();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();

  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const onOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
        aria-expanded={open}
        className="relative w-10 h-10 rounded-lg flex items-center justify-center text-[#64748B] hover:text-[#17233D] hover:bg-[#F4F7FB] dark:text-[#AAB7CE] dark:hover:text-white dark:hover:bg-[#1E2C47] transition-colors"
      >
        <Bell className="w-[18px] h-[18px]" />
        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#B42318] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl shadow-lg z-40 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#E1E7EF] dark:border-[#293953]">
            <span className="text-sm font-semibold text-[#17233D] dark:text-white">
              Notifications
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#4D54D6] hover:text-[#4046BD] dark:text-[#93A3FF]"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-80 overflow-y-auto divide-y divide-[#E1E7EF] dark:divide-[#293953]">
            {notifications.length === 0 ? (
              <div className="py-8 text-center text-sm text-[#64748B] dark:text-[#AAB7CE]">
                No notifications yet.
              </div>
            ) : (
              notifications.slice(0, 8).map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    markRead(n.id);
                    setOpen(false);
                    if (n.ticketId) navigate(`/tickets/${n.ticketId}`);
                  }}
                  className={`w-full text-left px-4 py-3 hover:bg-[#F4F7FB] dark:hover:bg-[#1B2A48] transition-colors ${
                    !n.read ? 'bg-[#EEEDFF]/40 dark:bg-[#23265A]/30' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className={`text-xs font-semibold ${!n.read ? 'text-[#17233D] dark:text-white' : 'text-[#64748B] dark:text-[#AAB7CE]'}`}>
                      {n.title}
                    </span>
                    <span className="text-[11px] text-[#64748B] dark:text-[#AAB7CE] whitespace-nowrap shrink-0 tabular-nums">
                      {formatRelativeTime(n.createdAtMs)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#AAB7CE] line-clamp-2">
                    {n.message}
                  </p>
                </button>
              ))
            )}
          </div>
          <div className="border-t border-[#E1E7EF] dark:border-[#293953] px-4 py-2.5">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                navigate('/notifications');
              }}
              className="w-full text-center text-xs font-medium text-[#4D54D6] hover:text-[#4046BD] dark:text-[#93A3FF]"
            >
              View all notifications
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
