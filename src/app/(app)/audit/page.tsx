'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Shield, Filter, ChevronDown, ChevronRight, User,
  Clock, FileText, Settings, MapPin, Loader2, Search
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { IAuditLog } from '@/types';
import { format, formatDistanceToNow } from 'date-fns';

const entityIcons: Record<string, React.ElementType> = {
  User: User,
  WeeklyReport: FileText,
  Location: MapPin,
  Settings: Settings,
};

const entityTypes = ['All', 'User', 'WeeklyReport', 'Location', 'Settings'];

function AuditSkeleton() {
  return (
    <div className="glass rounded-2xl p-5">
      <div className="flex items-start gap-4">
        <div className="shimmer h-10 w-10 rounded-xl shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="shimmer h-4 w-64 rounded-lg" />
          <div className="shimmer h-3 w-40 rounded-lg" />
          <div className="shimmer h-3 w-32 rounded-lg" />
        </div>
      </div>
    </div>
  );
}

function AuditLogEntry({ log, index }: { log: IAuditLog; index: number }) {
  const [expanded, setExpanded] = useState(false);
  const EntityIcon = entityIcons[log.entity] || FileText;
  const hasDetails = log.oldValue || log.newValue;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.03 * index }}
      className="glass rounded-2xl p-5 hover:bg-white/[0.08] transition-all"
    >
      <div
        className={`flex items-start gap-4 ${hasDetails ? 'cursor-pointer' : ''}`}
        onClick={() => hasDetails && setExpanded(!expanded)}
      >
        <div className="p-2.5 rounded-xl bg-purple-500/20 shrink-0">
          <EntityIcon className="w-5 h-5 text-purple-400" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-semibold text-white">{log.userName}</span>
                <span className="text-sm text-white/50">{log.action}</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-white/10 text-white/60">{log.entity}</span>
              </div>
              <div className="flex items-center gap-3 mt-1.5 text-xs text-white/30">
                <span className="flex items-center gap-1">
                  <Clock size={10} />
                  {format(new Date(log.timestamp), 'MMM d, yyyy HH:mm')}
                </span>
                <span>{formatDistanceToNow(new Date(log.timestamp), { addSuffix: true })}</span>
              </div>
            </div>
            {hasDetails && (
              <motion.div
                animate={{ rotate: expanded ? 90 : 0 }}
                transition={{ duration: 0.2 }}
                className="text-white/40 mt-1"
              >
                <ChevronRight size={16} />
              </motion.div>
            )}
          </div>
        </div>
      </div>

      {/* Expandable Details */}
      <AnimatePresence>
        {expanded && hasDetails && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="mt-4 pt-4 border-t border-white/5 grid grid-cols-1 lg:grid-cols-2 gap-4">
              {log.oldValue && (
                <div>
                  <div className="text-xs font-medium text-red-400/70 uppercase tracking-wider mb-2">Previous Value</div>
                  <pre className="text-xs text-white/50 bg-red-500/5 border border-red-500/10 rounded-xl p-3 overflow-x-auto max-h-40 overflow-y-auto">
                    {JSON.stringify(log.oldValue, null, 2)}
                  </pre>
                </div>
              )}
              {log.newValue && (
                <div>
                  <div className="text-xs font-medium text-emerald-400/70 uppercase tracking-wider mb-2">New Value</div>
                  <pre className="text-xs text-white/50 bg-emerald-500/5 border border-emerald-500/10 rounded-xl p-3 overflow-x-auto max-h-40 overflow-y-auto">
                    {JSON.stringify(log.newValue, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export default function AuditPage() {
  const [logs, setLogs] = useState<IAuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [entity, setEntity] = useState('All');
  const [userFilter, setUserFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const pageSize = 20;

  const fetchLogs = useCallback(async (pageNum: number, append = false) => {
    if (!append) setLoading(true);
    else setLoadingMore(true);
    setError('');

    try {
      const params = new URLSearchParams();
      if (entity !== 'All') params.set('entity', entity);
      if (userFilter) params.set('user', userFilter);
      if (dateFrom) params.set('dateFrom', dateFrom);
      if (dateTo) params.set('dateTo', dateTo);
      params.set('page', pageNum.toString());
      params.set('limit', pageSize.toString());

      const res = await fetch(`/api/audit?${params.toString()}`);
      if (!res.ok) throw new Error('Failed to fetch audit logs');
      const data = await res.json();
      const newLogs: IAuditLog[] = Array.isArray(data) ? data : data.logs || [];

      if (append) {
        setLogs((prev) => [...prev, ...newLogs]);
      } else {
        setLogs(newLogs);
      }
      setHasMore(newLogs.length >= pageSize);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load audit logs');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [entity, userFilter, dateFrom, dateTo]);

  useEffect(() => {
    setPage(1);
    fetchLogs(1);
  }, [fetchLogs]);

  const loadMore = () => {
    const nextPage = page + 1;
    setPage(nextPage);
    fetchLogs(nextPage, true);
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <div className="flex items-center gap-3">
            <Shield className="w-8 h-8 text-purple-400" />
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white">Audit Trail</h1>
              <p className="text-white/50 mt-0.5">Track all system changes and user actions</p>
            </div>
          </div>
        </motion.div>

        {/* Filters */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="glass rounded-2xl p-4"
        >
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2 text-white/50">
              <Filter size={16} />
              <span className="text-sm font-medium">Filters</span>
            </div>
            <div className="flex flex-wrap gap-3">
              <select
                value={entity}
                onChange={(e) => setEntity(e.target.value)}
                className="bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2 text-sm focus:outline-none focus:border-purple-500/50"
              >
                {entityTypes.map((t) => (
                  <option key={t} value={t} className="bg-slate-900">{t}</option>
                ))}
              </select>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
                <input
                  type="text"
                  placeholder="Filter by user..."
                  value={userFilter}
                  onChange={(e) => setUserFilter(e.target.value)}
                  className="bg-white/5 border border-white/10 rounded-xl text-white pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-purple-500/50 w-48"
                />
              </div>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                placeholder="From"
                className="bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2 text-sm focus:outline-none focus:border-purple-500/50"
              />
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                placeholder="To"
                className="bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2 text-sm focus:outline-none focus:border-purple-500/50"
              />
            </div>
          </div>
        </motion.div>

        {/* Error */}
        {error && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass rounded-2xl p-6 border-red-500/30">
            <p className="text-red-400 text-sm">{error}</p>
            <button onClick={() => fetchLogs(1)} className="mt-2 text-sm text-white/50 hover:text-white underline">Try again</button>
          </motion.div>
        )}

        {/* Loading */}
        {loading && (
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <AuditSkeleton key={i} />
            ))}
          </div>
        )}

        {/* Empty State */}
        {!loading && !error && logs.length === 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass rounded-2xl p-12 text-center"
          >
            <Shield className="w-16 h-16 mx-auto mb-4 text-white/20" />
            <h3 className="text-lg font-semibold text-white mb-2">No Audit Entries</h3>
            <p className="text-white/50 max-w-md mx-auto">
              No audit log entries match your current filters.
            </p>
          </motion.div>
        )}

        {/* Audit Log List */}
        {!loading && !error && logs.length > 0 && (
          <div className="space-y-3">
            {logs.map((log, i) => (
              <AuditLogEntry key={log._id} log={log} index={i} />
            ))}

            {/* Load More */}
            {hasMore && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex justify-center pt-4"
              >
                <button
                  onClick={loadMore}
                  disabled={loadingMore}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white/70 hover:text-white hover:bg-white/10 transition-all text-sm font-medium disabled:opacity-50"
                >
                  {loadingMore ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      Loading...
                    </>
                  ) : (
                    <>
                      <ChevronDown size={16} />
                      Load More
                    </>
                  )}
                </button>
              </motion.div>
            )}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
