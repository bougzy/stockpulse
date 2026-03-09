'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FileText, Plus, Search, Filter, Download, Eye,
  ChevronDown, Calendar, Loader2
} from 'lucide-react';
import Link from 'next/link';
import AppLayout from '@/components/layout/AppLayout';
import { useAuth } from '@/hooks/useAuth';
import { IWeeklyReport, ReportStatus } from '@/types';
import { format } from 'date-fns';

const statusColors: Record<ReportStatus, string> = {
  draft: 'bg-amber-500/20 text-amber-400',
  approved: 'bg-emerald-500/20 text-emerald-400',
  locked: 'bg-blue-500/20 text-blue-400',
};

function SkeletonCard() {
  return (
    <div className="glass rounded-2xl p-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-3 flex-1">
          <div className="shimmer h-5 w-48 rounded-lg" />
          <div className="shimmer h-4 w-32 rounded-lg" />
          <div className="shimmer h-3 w-64 rounded-lg" />
        </div>
        <div className="flex items-center gap-3">
          <div className="shimmer h-7 w-20 rounded-full" />
          <div className="shimmer h-9 w-20 rounded-xl" />
        </div>
      </div>
    </div>
  );
}

function ExportDropdown({ reportId, onExport }: { reportId: string; onExport: (id: string, format: string) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(!open); }}
        className="flex items-center gap-1 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white/70 hover:text-white hover:bg-white/10 transition-all text-sm"
      >
        <Download size={14} />
        <ChevronDown size={12} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -5, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -5, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-full mt-1 z-50 glass rounded-xl overflow-hidden min-w-[120px]"
          >
            {['CSV', 'Excel', 'PDF'].map((fmt) => (
              <button
                key={fmt}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onExport(reportId, fmt.toLowerCase());
                  setOpen(false);
                }}
                className="block w-full text-left px-4 py-2.5 text-sm text-white/70 hover:text-white hover:bg-white/10 transition-colors"
              >
                {fmt}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function ReportsPage() {
  const { company } = useAuth();
  const [reports, setReports] = useState<IWeeklyReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [year, setYear] = useState(new Date().getFullYear());
  const [status, setStatus] = useState<string>('all');
  const [zone, setZone] = useState<string>('all');

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 5 }, (_, i) => currentYear - i);

  const fetchReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      params.set('year', year.toString());
      if (status !== 'all') params.set('status', status);
      if (zone !== 'all') params.set('zone', zone);

      const res = await fetch(`/api/reports?${params.toString()}`);
      if (!res.ok) throw new Error('Failed to fetch reports');
      const data = await res.json();
      setReports(Array.isArray(data) ? data : data.reports || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load reports');
    } finally {
      setLoading(false);
    }
  }, [year, status, zone]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const handleExport = async (reportId: string, fmt: string) => {
    try {
      const res = await fetch(`/api/reports/${reportId}`);
      if (!res.ok) throw new Error('Failed to fetch report');
      const report: IWeeklyReport = await res.json();
      const companyName = company?.name || 'StockPulse';

      const exportLib = await import('@/lib/export');

      if (fmt === 'csv') {
        const csv = exportLib.exportToCSV(report, companyName);
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `report-W${report.weekNumber}-${report.year}-${report.zone}.csv`;
        a.click();
        URL.revokeObjectURL(url);
      } else if (fmt === 'excel') {
        const XLSX = await import('xlsx');
        const wb = exportLib.exportToExcel(report, companyName);
        XLSX.writeFile(wb, `report-W${report.weekNumber}-${report.year}-${report.zone}.xlsx`);
      } else if (fmt === 'pdf') {
        const doc = exportLib.exportToPDF(report, companyName, company?.logo);
        doc.save(`report-W${report.weekNumber}-${report.year}-${report.zone}.pdf`);
      }
    } catch {
      // Export error handling silently
    }
  };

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
            <h1 className="text-2xl sm:text-3xl font-bold text-white">Weekly Reports</h1>
            <p className="text-white/50 mt-1">Manage and review weekly supply reports</p>
          </div>
          <Link
            href="/reports/new"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-medium rounded-xl transition-all duration-200 shadow-lg shadow-indigo-500/25"
          >
            <Plus size={18} />
            New Report
          </Link>
        </motion.div>

        {/* Filters */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="glass rounded-2xl p-4"
        >
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
            <div className="flex items-center gap-2 text-white/50">
              <Filter size={16} />
              <span className="text-sm font-medium">Filters</span>
            </div>
            <div className="flex flex-wrap gap-3 flex-1">
              <select
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2 text-sm focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/20"
              >
                {years.map((y) => (
                  <option key={y} value={y} className="bg-slate-900">{y}</option>
                ))}
              </select>

              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2 text-sm focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/20"
              >
                <option value="all" className="bg-slate-900">All Status</option>
                <option value="draft" className="bg-slate-900">Draft</option>
                <option value="approved" className="bg-slate-900">Approved</option>
                <option value="locked" className="bg-slate-900">Locked</option>
              </select>

              <select
                value={zone}
                onChange={(e) => setZone(e.target.value)}
                className="bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2 text-sm focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/20"
              >
                <option value="all" className="bg-slate-900">All Zones</option>
                {(company?.zones || []).map((z) => (
                  <option key={z} value={z} className="bg-slate-900">{z}</option>
                ))}
              </select>
            </div>
          </div>
        </motion.div>

        {/* Error State */}
        {error && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="glass rounded-2xl p-6 border-red-500/30"
          >
            <p className="text-red-400 text-sm">{error}</p>
            <button
              onClick={fetchReports}
              className="mt-2 text-sm text-white/50 hover:text-white underline"
            >
              Try again
            </button>
          </motion.div>
        )}

        {/* Loading State */}
        {loading && (
          <div className="space-y-4">
            {[1, 2, 3, 4].map((i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        )}

        {/* Empty State */}
        {!loading && !error && reports.length === 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass rounded-2xl p-12 text-center"
          >
            <FileText className="w-16 h-16 mx-auto mb-4 text-white/20" />
            <h3 className="text-lg font-semibold text-white mb-2">No Reports Found</h3>
            <p className="text-white/50 mb-6 max-w-md mx-auto">
              No weekly reports match your current filters. Create a new report to get started.
            </p>
            <Link
              href="/reports/new"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-medium rounded-xl transition-all"
            >
              <Plus size={18} />
              Create First Report
            </Link>
          </motion.div>
        )}

        {/* Reports List */}
        {!loading && !error && reports.length > 0 && (
          <div className="space-y-4">
            {reports.map((report, i) => (
              <motion.div
                key={report._id}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05 * i, duration: 0.3 }}
              >
                <Link
                  href={`/reports/${report._id}`}
                  className="block glass rounded-2xl p-6 hover:bg-white/[0.12] transition-all duration-200 group"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex items-start gap-4">
                      <div className="p-3 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 shadow-lg shrink-0">
                        <FileText className="w-5 h-5 text-white" />
                      </div>
                      <div className="space-y-1">
                        <h3 className="text-lg font-semibold text-white group-hover:text-purple-300 transition-colors">
                          Week {report.weekNumber}, {report.year}
                        </h3>
                        <p className="text-sm text-white/50">{report.zone}</p>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-white/30">
                          <span className="flex items-center gap-1">
                            <Calendar size={12} />
                            {report.dateRangeStart} - {report.dateRangeEnd}
                          </span>
                          <span>Prepared by {report.preparedByName}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 sm:shrink-0">
                      <span className={`text-xs px-3 py-1.5 rounded-full font-medium capitalize ${statusColors[report.status]}`}>
                        {report.status}
                      </span>
                      <Link
                        href={`/reports/${report._id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="flex items-center gap-1 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white/70 hover:text-white hover:bg-white/10 transition-all text-sm"
                      >
                        <Eye size={14} />
                        View
                      </Link>
                      <ExportDropdown reportId={report._id} onExport={handleExport} />
                    </div>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
