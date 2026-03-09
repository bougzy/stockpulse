'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bell, BellOff, CheckCheck, Package, AlertTriangle,
  FileWarning, Clock, TrendingUp, Inbox, Loader2
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { INotification, NotificationType } from '@/types';
import { formatDistanceToNow } from 'date-fns';

const typeConfig: Record<NotificationType, { icon: React.ElementType; color: string; label: string }> = {
  low_stock: { icon: Package, color: 'text-amber-400 bg-amber-500/20', label: 'Low Stock' },
  mismatch: { icon: AlertTriangle, color: 'text-red-400 bg-red-500/20', label: 'Mismatch' },
  missing_report: { icon: FileWarning, color: 'text-orange-400 bg-orange-500/20', label: 'Missing Report' },
  approval_pending: { icon: Clock, color: 'text-blue-400 bg-blue-500/20', label: 'Approval Pending' },
  abnormal_trend: { icon: TrendingUp, color: 'text-purple-400 bg-purple-500/20', label: 'Abnormal Trend' },
};

const filterTabs: { value: string; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'low_stock', label: 'Low Stock' },
  { value: 'mismatch', label: 'Mismatch' },
  { value: 'missing_report', label: 'Missing Report' },
  { value: 'approval_pending', label: 'Approval Pending' },
  { value: 'abnormal_trend', label: 'Abnormal Trend' },
];

function NotificationSkeleton() {
  return (
    <div className="glass rounded-2xl p-5">
      <div className="flex items-start gap-4">
        <div className="shimmer h-10 w-10 rounded-xl shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="shimmer h-4 w-48 rounded-lg" />
          <div className="shimmer h-3 w-72 rounded-lg" />
          <div className="shimmer h-3 w-24 rounded-lg" />
        </div>
      </div>
    </div>
  );
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<INotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [markingAll, setMarkingAll] = useState(false);

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/notifications');
      if (!res.ok) throw new Error('Failed to fetch notifications');
      const data = await res.json();
      setNotifications(Array.isArray(data) ? data : data.notifications || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load notifications');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const markAsRead = async (id: string) => {
    try {
      await fetch(`/api/notifications/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isRead: true }),
      });
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
      );
    } catch {
      // silent
    }
  };

  const markAllAsRead = async () => {
    setMarkingAll(true);
    try {
      const unread = notifications.filter((n) => !n.isRead);
      await Promise.all(
        unread.map((n) =>
          fetch(`/api/notifications/${n._id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ isRead: true }),
          })
        )
      );
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      // silent
    } finally {
      setMarkingAll(false);
    }
  };

  const filtered = filter === 'all'
    ? notifications
    : notifications.filter((n) => n.type === filter);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
        >
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl sm:text-3xl font-bold text-white">Notifications</h1>
              {unreadCount > 0 && (
                <span className="px-2.5 py-1 text-xs font-bold bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-full">
                  {unreadCount}
                </span>
              )}
            </div>
            <p className="text-white/50 mt-1">Stay updated on stock alerts and report activity</p>
          </div>
          {unreadCount > 0 && (
            <button
              onClick={markAllAsRead}
              disabled={markingAll}
              className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-medium rounded-xl transition-all text-sm disabled:opacity-50"
            >
              {markingAll ? <Loader2 size={16} className="animate-spin" /> : <CheckCheck size={16} />}
              Mark All as Read
            </button>
          )}
        </motion.div>

        {/* Filter Tabs */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="flex flex-wrap gap-2"
        >
          {filterTabs.map((tab) => (
            <button
              key={tab.value}
              onClick={() => setFilter(tab.value)}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                filter === tab.value
                  ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-500/25'
                  : 'bg-white/5 border border-white/10 text-white/60 hover:text-white hover:bg-white/10'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </motion.div>

        {/* Error */}
        {error && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass rounded-2xl p-6 border-red-500/30">
            <p className="text-red-400 text-sm">{error}</p>
            <button onClick={fetchNotifications} className="mt-2 text-sm text-white/50 hover:text-white underline">Try again</button>
          </motion.div>
        )}

        {/* Loading */}
        {loading && (
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <NotificationSkeleton key={i} />
            ))}
          </div>
        )}

        {/* Empty State */}
        {!loading && !error && filtered.length === 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass rounded-2xl p-12 text-center"
          >
            <Inbox className="w-16 h-16 mx-auto mb-4 text-white/20" />
            <h3 className="text-lg font-semibold text-white mb-2">No Notifications</h3>
            <p className="text-white/50 max-w-md mx-auto">
              {filter === 'all'
                ? "You're all caught up! No notifications at the moment."
                : `No ${filterTabs.find((t) => t.value === filter)?.label || ''} notifications found.`}
            </p>
          </motion.div>
        )}

        {/* Notification List */}
        {!loading && !error && filtered.length > 0 && (
          <div className="space-y-3">
            <AnimatePresence mode="popLayout">
              {filtered.map((notification, i) => {
                const config = typeConfig[notification.type] || typeConfig.low_stock;
                const TypeIcon = config.icon;

                return (
                  <motion.div
                    key={notification._id}
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ delay: 0.03 * i }}
                    onClick={() => !notification.isRead && markAsRead(notification._id)}
                    className={`glass rounded-2xl p-5 transition-all duration-200 cursor-pointer group ${
                      !notification.isRead
                        ? 'bg-white/[0.12] border-white/20 hover:bg-white/[0.16]'
                        : 'hover:bg-white/[0.08]'
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      <div className={`p-2.5 rounded-xl shrink-0 ${config.color}`}>
                        <TypeIcon className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h3 className={`text-sm font-semibold ${!notification.isRead ? 'text-white' : 'text-white/80'}`}>
                              {notification.title}
                            </h3>
                            <p className={`text-sm mt-1 ${!notification.isRead ? 'text-white/60' : 'text-white/40'}`}>
                              {notification.message}
                            </p>
                          </div>
                          {!notification.isRead && (
                            <div className="w-2.5 h-2.5 rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 shrink-0 mt-1.5 notification-pulse" />
                          )}
                        </div>
                        <div className="flex items-center gap-3 mt-2">
                          <span className={`text-xs px-2 py-0.5 rounded-full ${config.color}`}>
                            {config.label}
                          </span>
                          <span className="text-xs text-white/30">
                            {formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })}
                          </span>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
