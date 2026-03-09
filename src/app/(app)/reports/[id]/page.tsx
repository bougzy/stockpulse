'use client';

import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft, Edit3, CheckCircle, Lock, Download, ChevronDown,
  FileText, AlertTriangle, AlertCircle, Info, Save, Send,
  Loader2, Plus, Trash2, Clock, User, Package, ClipboardList,
  Settings2, ShieldAlert, History
} from 'lucide-react';
import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import AppLayout from '@/components/layout/AppLayout';
import { useAuth } from '@/hooks/useAuth';
import { IWeeklyReport, ISupplyEntry, ILocation, IAuditLog, ValidationWarning, ReportStatus } from '@/types';
import { calculateStockTotals, validateReport, getWeekDateRange } from '@/lib/intelligence';
import { format, formatDistanceToNow } from 'date-fns';

const statusColors: Record<ReportStatus, string> = {
  draft: 'bg-amber-500/20 text-amber-400',
  approved: 'bg-emerald-500/20 text-emerald-400',
  locked: 'bg-blue-500/20 text-blue-400',
};

const statusIcons: Record<ReportStatus, React.ElementType> = {
  draft: Edit3,
  approved: CheckCircle,
  locked: Lock,
};

function ExportDropdown({ onExport }: { onExport: (fmt: string) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-white/70 hover:text-white hover:bg-white/10 transition-all text-sm"
      >
        <Download size={16} /> Export <ChevronDown size={12} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -5, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -5, scale: 0.95 }}
            className="absolute right-0 top-full mt-1 z-50 glass rounded-xl overflow-hidden min-w-[120px]"
          >
            {['CSV', 'Excel', 'PDF'].map((fmt) => (
              <button
                key={fmt}
                onClick={() => { onExport(fmt.toLowerCase()); setOpen(false); }}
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

function ReadOnlyField({ label, value, highlight }: { label: string; value: string | number; highlight?: boolean }) {
  return (
    <div>
      <div className="text-xs text-white/40 mb-1">{label}</div>
      <div className={`text-sm font-medium ${highlight ? 'text-purple-400' : 'text-white'}`}>
        {typeof value === 'number' ? value.toLocaleString() : value}
      </div>
    </div>
  );
}

export default function ReportDetailPage() {
  const params = useParams();
  const router = useRouter();
  const reportId = params.id as string;
  const { user, company } = useAuth();

  const [report, setReport] = useState<IWeeklyReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [auditLogs, setAuditLogs] = useState<IAuditLog[]>([]);
  const [auditLoading, setAuditLoading] = useState(true);

  // Edit mode state
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [locations, setLocations] = useState<ILocation[]>([]);

  // Editable fields
  const [supplyEntries, setSupplyEntries] = useState<ISupplyEntry[]>([]);
  const [openingStock, setOpeningStock] = useState(0);
  const [adjustment, setAdjustment] = useState(0);
  const [manualClosingStock, setManualClosingStock] = useState<string>('');
  const [totalEmpties, setTotalEmpties] = useState(0);
  const [customFields, setCustomFields] = useState<{ label: string; value: string }[]>([]);
  const [warnings, setWarnings] = useState<ValidationWarning[]>([]);

  // Fetch report
  useEffect(() => {
    async function fetchReport() {
      try {
        const res = await fetch(`/api/reports/${reportId}`);
        if (!res.ok) throw new Error('Failed to fetch report');
        const data: IWeeklyReport = await res.json();
        setReport(data);
        // Initialize edit state
        setSupplyEntries(data.supplyEntries || []);
        setOpeningStock(data.stock?.openingStock || 0);
        setAdjustment(data.stock?.adjustment || 0);
        setManualClosingStock(data.stock?.manualClosingStock?.toString() || '');
        setTotalEmpties(data.stock?.totalEmpties || 0);
        setCustomFields(data.customFields || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load report');
      } finally {
        setLoading(false);
      }
    }
    fetchReport();
  }, [reportId]);

  // Fetch audit logs
  useEffect(() => {
    async function fetchAudit() {
      try {
        const res = await fetch(`/api/audit?entity=WeeklyReport&entityId=${reportId}`);
        if (res.ok) {
          const data = await res.json();
          setAuditLogs(Array.isArray(data) ? data : data.logs || []);
        }
      } catch {
        // silent fail
      } finally {
        setAuditLoading(false);
      }
    }
    fetchAudit();
  }, [reportId]);

  // Fetch locations for edit mode
  useEffect(() => {
    if (!editing) return;
    async function fetchLocations() {
      try {
        const res = await fetch('/api/locations');
        if (res.ok) {
          const data = await res.json();
          setLocations(Array.isArray(data) ? data : data.locations || []);
        }
      } catch {
        // silent
      }
    }
    fetchLocations();
  }, [editing]);

  // Stock calculations
  const stockCalc = useMemo(() => {
    const manualVal = manualClosingStock !== '' ? Number(manualClosingStock) : undefined;
    return calculateStockTotals(openingStock, adjustment, supplyEntries, totalEmpties, manualVal);
  }, [openingStock, adjustment, supplyEntries, totalEmpties, manualClosingStock]);

  // Real-time validation for edit mode
  useEffect(() => {
    if (!editing || !report) return;
    const partialReport = {
      zone: report.zone,
      weekNumber: report.weekNumber,
      year: report.year,
      supplyEntries,
      stock: {
        openingStock,
        adjustment,
        totalSupplied: stockCalc.totalSupplied,
        expectedClosingStock: stockCalc.expectedClosingStock,
        manualClosingStock: manualClosingStock !== '' ? Number(manualClosingStock) : undefined,
        totalEmpties,
        variance: stockCalc.variance,
      },
    };
    setWarnings(validateReport(partialReport));
  }, [editing, report, supplyEntries, openingStock, adjustment, manualClosingStock, totalEmpties, stockCalc]);

  // Entry helpers
  const addEntry = () => setSupplyEntries([...supplyEntries, { locationId: '', locationName: '', quantity: 0, notes: '' }]);
  const removeEntry = (i: number) => { if (supplyEntries.length > 1) setSupplyEntries(supplyEntries.filter((_, idx) => idx !== i)); };
  const updateEntry = (index: number, field: keyof ISupplyEntry, value: string | number) => {
    const updated = [...supplyEntries];
    if (field === 'locationId') {
      const loc = locations.find((l) => l._id === value);
      updated[index] = { ...updated[index], locationId: value as string, locationName: loc?.name || '' };
    } else {
      updated[index] = { ...updated[index], [field]: field === 'quantity' ? Number(value) || 0 : value };
    }
    setSupplyEntries(updated);
  };

  // Save edits
  const handleSave = async () => {
    if (!report) return;
    setSaving(true);
    try {
      const body = {
        supplyEntries: supplyEntries.filter((e) => e.locationId),
        stock: {
          openingStock,
          adjustment,
          totalSupplied: stockCalc.totalSupplied,
          expectedClosingStock: stockCalc.expectedClosingStock,
          manualClosingStock: manualClosingStock !== '' ? Number(manualClosingStock) : undefined,
          totalEmpties,
          variance: stockCalc.variance,
        },
        customFields: customFields.filter((f) => f.label),
        warnings: warnings.map((w) => w.message),
      };
      const res = await fetch(`/api/reports/${reportId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error('Failed to save');
      const updated = await res.json();
      setReport(updated);
      setEditing(false);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  // Status actions
  const handleStatusChange = async (newStatus: string) => {
    try {
      const res = await fetch(`/api/reports/${reportId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) throw new Error('Failed to update status');
      const updated = await res.json();
      setReport(updated);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Status update failed');
    }
  };

  // Export
  const handleExport = async (fmt: string) => {
    if (!report) return;
    try {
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
      // silent
    }
  };

  const isManager = user?.role === 'manager' || user?.role === 'admin' || user?.role === 'super_admin';
  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin';
  const isDraft = report?.status === 'draft';
  const canEdit = isDraft;
  const canApprove = isManager && report?.status === 'draft';
  const canLock = isAdmin && report?.status === 'approved';

  // Loading state
  if (loading) {
    return (
      <AppLayout>
        <div className="space-y-6 max-w-4xl mx-auto">
          <div className="shimmer h-10 w-64 rounded-xl" />
          <div className="shimmer h-6 w-48 rounded-lg" />
          <div className="glass rounded-2xl p-6 space-y-4">
            <div className="shimmer h-5 w-40 rounded-lg" />
            <div className="grid grid-cols-2 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="shimmer h-12 rounded-xl" />
              ))}
            </div>
          </div>
          <div className="glass rounded-2xl p-6 space-y-4">
            <div className="shimmer h-5 w-40 rounded-lg" />
            {[1, 2, 3].map((i) => (
              <div key={i} className="shimmer h-14 rounded-xl" />
            ))}
          </div>
        </div>
      </AppLayout>
    );
  }

  // Error state
  if (error || !report) {
    return (
      <AppLayout>
        <div className="max-w-4xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass rounded-2xl p-12 text-center"
          >
            <FileText className="w-16 h-16 mx-auto mb-4 text-white/20" />
            <h3 className="text-lg font-semibold text-white mb-2">Report Not Found</h3>
            <p className="text-white/50 mb-6">{error || 'The requested report could not be found.'}</p>
            <Link
              href="/reports"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-medium rounded-xl transition-all"
            >
              <ArrowLeft size={16} /> Back to Reports
            </Link>
          </motion.div>
        </div>
      </AppLayout>
    );
  }

  const StatusIcon = statusIcons[report.status];

  return (
    <AppLayout>
      <div className="space-y-6 max-w-4xl mx-auto">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <Link
              href="/reports"
              className="p-2 rounded-xl bg-white/5 border border-white/10 text-white/70 hover:text-white hover:bg-white/10 transition-all mt-1"
            >
              <ArrowLeft size={18} />
            </Link>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white">
                Week {report.weekNumber}, {report.year} — {report.zone}
              </h1>
              <div className="flex items-center gap-3 mt-2">
                <span className={`inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full font-medium capitalize ${statusColors[report.status]}`}>
                  <StatusIcon size={12} />
                  {report.status}
                </span>
                <span className="text-sm text-white/40">
                  {report.dateRangeStart} to {report.dateRangeEnd}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canEdit && !editing && (
              <button
                onClick={() => setEditing(true)}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-white/70 hover:text-white hover:bg-white/10 transition-all text-sm"
              >
                <Edit3 size={16} /> Edit
              </button>
            )}
            {canApprove && (
              <button
                onClick={() => handleStatusChange('approved')}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/30 transition-all text-sm"
              >
                <CheckCircle size={16} /> Approve
              </button>
            )}
            {canLock && (
              <button
                onClick={() => handleStatusChange('locked')}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-500/20 border border-blue-500/30 text-blue-400 hover:bg-blue-500/30 transition-all text-sm"
              >
                <Lock size={16} /> Lock
              </button>
            )}
            <ExportDropdown onExport={handleExport} />
          </div>
        </motion.div>

        {/* Report Info Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="glass rounded-2xl p-6"
        >
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <FileText className="w-5 h-5 text-purple-400" /> Report Information
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <ReadOnlyField label="Zone" value={report.zone} />
            <ReadOnlyField label="Week" value={report.weekNumber} />
            <ReadOnlyField label="Year" value={report.year} />
            <ReadOnlyField label="Prepared By" value={report.preparedByName} />
            {report.approvedByName && (
              <ReadOnlyField label="Approved By" value={report.approvedByName} />
            )}
          </div>
        </motion.div>

        {/* Supply Entries */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="glass rounded-2xl p-6"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <Package className="w-5 h-5 text-purple-400" /> Supply Entries
            </h2>
            <div className="text-sm font-medium text-purple-400">
              Total: {(editing ? supplyEntries : report.supplyEntries).reduce((s, e) => s + e.quantity, 0).toLocaleString()}
            </div>
          </div>

          {editing ? (
            <div className="space-y-3">
              {supplyEntries.map((entry, index) => (
                <div key={index} className="flex flex-col sm:flex-row items-start sm:items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/5">
                  <select
                    value={entry.locationId}
                    onChange={(e) => updateEntry(index, 'locationId', e.target.value)}
                    className="flex-1 w-full bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2 text-sm"
                  >
                    <option value="" className="bg-slate-900">Select Location</option>
                    {locations.filter((l) => l.isActive).map((loc) => (
                      <option key={loc._id} value={loc._id} className="bg-slate-900">{loc.name} ({loc.zone})</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={0}
                    value={entry.quantity || ''}
                    onChange={(e) => updateEntry(index, 'quantity', e.target.value)}
                    className="w-full sm:w-28 bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2 text-sm"
                    placeholder="Qty"
                  />
                  <input
                    type="text"
                    value={entry.notes || ''}
                    onChange={(e) => updateEntry(index, 'notes', e.target.value)}
                    className="flex-1 w-full bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2 text-sm"
                    placeholder="Notes"
                  />
                  <button onClick={() => removeEntry(index)} disabled={supplyEntries.length <= 1}
                    className="p-2 rounded-xl text-red-400/60 hover:text-red-400 hover:bg-red-500/10 transition-all disabled:opacity-30">
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
              <button onClick={addEntry}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 border border-white/10 border-dashed text-white/50 hover:text-white hover:bg-white/10 transition-all text-sm">
                <Plus size={16} /> Add Entry
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {report.supplyEntries.length === 0 ? (
                <p className="text-sm text-white/40">No supply entries.</p>
              ) : (
                <>
                  <div className="hidden sm:grid grid-cols-12 gap-3 text-xs text-white/40 px-3 pb-2 border-b border-white/5">
                    <div className="col-span-5">Location</div>
                    <div className="col-span-2 text-right">Quantity</div>
                    <div className="col-span-5">Notes</div>
                  </div>
                  {report.supplyEntries.map((entry, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, x: -5 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.02 * i }}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-3 px-3 py-2.5 rounded-xl bg-white/5"
                    >
                      <div className="sm:col-span-5 text-sm text-white">{entry.locationName}</div>
                      <div className="sm:col-span-2 text-sm text-white font-medium sm:text-right">{entry.quantity.toLocaleString()}</div>
                      <div className="sm:col-span-5 text-sm text-white/50">{entry.notes || '-'}</div>
                    </motion.div>
                  ))}
                </>
              )}
            </div>
          )}
        </motion.div>

        {/* Stock Summary */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="glass rounded-2xl p-6"
        >
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-purple-400" /> Stock Summary
          </h2>

          {editing ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm text-white/50 mb-1.5">Opening Stock</label>
                <input type="number" min={0} value={openingStock || ''}
                  onChange={(e) => setOpeningStock(Number(e.target.value) || 0)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2.5 text-sm" />
              </div>
              <div>
                <label className="block text-sm text-white/50 mb-1.5">Adjustment (+/-)</label>
                <input type="number" value={adjustment || ''}
                  onChange={(e) => setAdjustment(Number(e.target.value) || 0)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2.5 text-sm" />
              </div>
              <div>
                <label className="block text-sm text-white/50 mb-1.5">Total Supplied</label>
                <div className="w-full bg-white/5 border border-white/10 rounded-xl text-white/50 px-3 py-2.5 text-sm cursor-not-allowed">
                  {stockCalc.totalSupplied.toLocaleString()}
                </div>
              </div>
              <div>
                <label className="block text-sm text-white/50 mb-1.5">Expected Closing</label>
                <div className={`w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm cursor-not-allowed ${stockCalc.expectedClosingStock < 0 ? 'text-red-400' : 'text-white/50'}`}>
                  {stockCalc.expectedClosingStock.toLocaleString()}
                </div>
              </div>
              <div>
                <label className="block text-sm text-white/50 mb-1.5">Manual Closing <span className="text-white/30">(optional)</span></label>
                <input type="number" min={0} value={manualClosingStock}
                  onChange={(e) => setManualClosingStock(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2.5 text-sm"
                  placeholder="Leave blank for expected" />
              </div>
              <div>
                <label className="block text-sm text-white/50 mb-1.5">Total Empties</label>
                <input type="number" min={0} value={totalEmpties || ''}
                  onChange={(e) => setTotalEmpties(Number(e.target.value) || 0)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2.5 text-sm" />
              </div>
              <div>
                <label className="block text-sm text-white/50 mb-1.5">Variance</label>
                <div className={`w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm cursor-not-allowed ${stockCalc.variance !== 0 ? (stockCalc.variance > 0 ? 'text-emerald-400' : 'text-red-400') : 'text-white/50'}`}>
                  {stockCalc.variance > 0 ? '+' : ''}{stockCalc.variance.toLocaleString()}
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              <ReadOnlyField label="Opening Stock" value={report.stock.openingStock} />
              <ReadOnlyField label="Adjustment" value={report.stock.adjustment} />
              <ReadOnlyField label="Total Supplied" value={report.stock.totalSupplied} highlight />
              <ReadOnlyField label="Expected Closing" value={report.stock.expectedClosingStock} />
              {report.stock.manualClosingStock !== undefined && (
                <ReadOnlyField label="Manual Closing" value={report.stock.manualClosingStock} />
              )}
              <ReadOnlyField label="Total Empties" value={report.stock.totalEmpties} />
              <ReadOnlyField label="Variance" value={report.stock.variance} />
            </div>
          )}
        </motion.div>

        {/* Custom Fields */}
        {((editing ? customFields : report.customFields) || []).length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35 }}
            className="glass rounded-2xl p-6"
          >
            <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
              <Settings2 className="w-5 h-5 text-purple-400" /> Custom Fields
            </h2>
            {editing ? (
              <div className="space-y-3">
                {customFields.map((field, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <input type="text" placeholder="Label" value={field.label}
                      onChange={(e) => { const u = [...customFields]; u[i] = { ...u[i], label: e.target.value }; setCustomFields(u); }}
                      className="flex-1 bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2 text-sm" />
                    <input type="text" placeholder="Value" value={field.value}
                      onChange={(e) => { const u = [...customFields]; u[i] = { ...u[i], value: e.target.value }; setCustomFields(u); }}
                      className="flex-1 bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2 text-sm" />
                    <button onClick={() => setCustomFields(customFields.filter((_, idx) => idx !== i))}
                      className="p-2 rounded-xl text-red-400/60 hover:text-red-400 hover:bg-red-500/10 transition-all">
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
                <button onClick={() => setCustomFields([...customFields, { label: '', value: '' }])}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 border border-white/10 border-dashed text-white/50 hover:text-white hover:bg-white/10 transition-all text-sm">
                  <Plus size={16} /> Add Field
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {report.customFields.map((field, i) => (
                  <ReadOnlyField key={i} label={field.label} value={field.value} />
                ))}
              </div>
            )}
          </motion.div>
        )}

        {/* Warnings */}
        {((editing ? warnings : report.warnings) || []).length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="glass rounded-2xl p-6"
          >
            <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-amber-400" /> Warnings
            </h2>
            <div className="space-y-2">
              {editing
                ? warnings.map((w, i) => {
                    const Icon = w.type === 'error' ? AlertCircle : w.type === 'warning' ? AlertTriangle : Info;
                    const color = w.type === 'error' ? 'text-red-400 bg-red-500/10 border-red-500/20' : w.type === 'warning' ? 'text-amber-400 bg-amber-500/10 border-amber-500/20' : 'text-blue-400 bg-blue-500/10 border-blue-500/20';
                    return (
                      <div key={i} className={`flex items-start gap-3 p-3 rounded-xl border ${color}`}>
                        <Icon className="w-4 h-4 mt-0.5 shrink-0" />
                        <span className="text-sm">{w.message}</span>
                      </div>
                    );
                  })
                : report.warnings.map((msg, i) => (
                    <div key={i} className="flex items-start gap-3 p-3 rounded-xl border text-amber-400 bg-amber-500/10 border-amber-500/20">
                      <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                      <span className="text-sm">{msg}</span>
                    </div>
                  ))
              }
            </div>
          </motion.div>
        )}

        {/* Edit Actions */}
        {editing && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center justify-end gap-3"
          >
            <button
              onClick={() => {
                setEditing(false);
                // Reset to original values
                if (report) {
                  setSupplyEntries(report.supplyEntries || []);
                  setOpeningStock(report.stock?.openingStock || 0);
                  setAdjustment(report.stock?.adjustment || 0);
                  setManualClosingStock(report.stock?.manualClosingStock?.toString() || '');
                  setTotalEmpties(report.stock?.totalEmpties || 0);
                  setCustomFields(report.customFields || []);
                }
              }}
              className="px-5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white/70 hover:text-white hover:bg-white/10 transition-all text-sm font-medium"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white transition-all text-sm font-medium shadow-lg shadow-indigo-500/25 disabled:opacity-50"
            >
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
              Save Changes
            </button>
          </motion.div>
        )}

        {/* Audit Log */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="glass rounded-2xl p-6"
        >
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <History className="w-5 h-5 text-purple-400" /> Audit Log
          </h2>

          {auditLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="shimmer h-12 rounded-xl" />
              ))}
            </div>
          ) : auditLogs.length === 0 ? (
            <p className="text-sm text-white/40">No audit entries for this report.</p>
          ) : (
            <div className="space-y-2">
              {auditLogs.map((log, i) => (
                <motion.div
                  key={log._id}
                  initial={{ opacity: 0, x: -5 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.02 * i }}
                  className="flex items-start gap-3 p-3 rounded-xl bg-white/5"
                >
                  <div className="p-1.5 rounded-lg bg-purple-500/20 mt-0.5">
                    <User className="w-3 h-3 text-purple-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium text-white">{log.userName}</span>
                      <span className="text-xs text-white/40">{log.action}</span>
                    </div>
                    <div className="text-xs text-white/30 mt-0.5 flex items-center gap-1">
                      <Clock size={10} />
                      {formatDistanceToNow(new Date(log.timestamp), { addSuffix: true })}
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </motion.div>
      </div>
    </AppLayout>
  );
}
