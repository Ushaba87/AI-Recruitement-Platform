'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogOut, Bell, Shield, Building } from 'lucide-react';
import { Badge } from './Badge';

interface TopbarProps {
  user: {
    name: string;
    email: string;
    role: 'ADMIN' | 'RECRUITER' | 'CANDIDATE';
    organization?: { name: string } | null;
  };
}

interface UserNotification {
  id: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export const Topbar: React.FC<TopbarProps> = ({ user }) => {
  const router = useRouter();
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await fetch('/api/notifications', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch (error) {
      console.warn('Could not load notifications:', error);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
    const interval = window.setInterval(loadNotifications, 20000);
    const onFocus = () => loadNotifications();
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [loadNotifications]);

  const markNotificationRead = async (notification: UserNotification) => {
    if (notification.is_read) return;
    const res = await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: notification.id }),
    });
    if (!res.ok) return;
    setNotifications((current) => current.map((item) =>
      item.id === notification.id ? { ...item, is_read: true } : item
    ));
    setUnreadCount((count) => Math.max(0, count - 1));
  };

  const openNotification = async (notification: UserNotification) => {
    await markNotificationRead(notification);
    const route = notification.message.match(
      /\/(?:recruiter\/interviews\/[A-Za-z0-9_-]+\/report|candidate\/interviews\/[A-Za-z0-9_-]+\/review)$/
    )?.[0];
    const canOpenRecruiterReport = (user.role === 'RECRUITER' || user.role === 'ADMIN') && route?.startsWith('/recruiter/');
    const canOpenCandidateResult = user.role === 'CANDIDATE' && route?.startsWith('/candidate/');
    if (route && (canOpenRecruiterReport || canOpenCandidateResult)) {
      setShowNotifications(false);
      router.push(route);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/login');
    } catch (e) {
      router.push('/login');
    }
  };

  const roleVariant =
    user.role === 'ADMIN' ? 'danger' : user.role === 'RECRUITER' ? 'primary' : 'success';

  return (
    <header className="h-16 border-b border-slate-800 bg-slate-950/80 backdrop-blur sticky top-0 z-20 px-6 flex items-center justify-between">
      {/* Left side info */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-400 bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-lg">
          <Building className="w-3.5 h-3.5 text-indigo-400" />
          <span>{user.organization?.name || 'InterviewAI Enterprise'}</span>
        </div>
      </div>

      {/* Right side controls */}
      <div className="flex items-center gap-4">
        {/* Notification Bell */}
        <div className="relative">
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="p-2 text-slate-400 hover:text-white bg-slate-900 hover:bg-slate-800 rounded-lg border border-slate-800 transition relative"
            title={`${unreadCount} unread notifications`}
            aria-label={`Notifications, ${unreadCount} unread`}
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 bg-indigo-500 text-white rounded-full text-[9px] font-bold flex items-center justify-center">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 max-h-[28rem] overflow-y-auto bg-slate-900 border border-slate-800 rounded-xl shadow-2xl p-4 z-50">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-sm font-semibold text-white">Notifications</h4>
                {unreadCount > 0 && <span className="text-[10px] text-indigo-300">{unreadCount} unread</span>}
              </div>
              {notifications.length ? (
                <div className="space-y-2 text-xs text-slate-300">
                  {notifications.map((notification) => (
                    <button
                      key={notification.id}
                      type="button"
                      onClick={() => openNotification(notification)}
                      className={`w-full text-left p-3 rounded border transition ${notification.is_read ? 'bg-slate-800/50 border-slate-700/40' : 'bg-indigo-950/40 border-indigo-700/40 hover:bg-indigo-950/70'}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className={`font-semibold ${notification.is_read ? 'text-slate-300' : 'text-indigo-300'}`}>{notification.title}</p>
                        {!notification.is_read && <span className="mt-1 w-1.5 h-1.5 rounded-full bg-indigo-400 shrink-0" />}
                      </div>
                      <p className="text-slate-400 mt-1 leading-relaxed">{notification.message}</p>
                      <p className="text-slate-500 mt-2 text-[10px]">{new Date(notification.created_at).toLocaleString()}</p>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="py-6 text-center text-xs text-slate-500">You’re all caught up.</p>
              )}
            </div>
          )}
        </div>

        {/* User profile */}
        <div className="flex items-center gap-3 pl-2 border-l border-slate-800">
          <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-500 text-white font-bold text-sm flex items-center justify-center shadow-md">
            {user.name.charAt(0).toUpperCase()}
          </div>
          <div className="hidden sm:block">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-white">{user.name}</span>
              <Badge variant={roleVariant} size="sm">
                {user.role}
              </Badge>
            </div>
            <span className="text-xs text-slate-400">{user.email}</span>
          </div>
        </div>

        {/* Logout */}
        <button
          onClick={handleLogout}
          className="p-2 text-slate-400 hover:text-rose-400 bg-slate-900 hover:bg-rose-950/30 rounded-lg border border-slate-800 transition ml-1"
          title="Sign Out"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
