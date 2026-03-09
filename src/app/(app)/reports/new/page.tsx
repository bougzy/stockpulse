'use client';

import { useState, useEffect, useCallback, useMemo, Suspense } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft, Plus, Trash2, AlertTriangle, AlertCircle,
  Info, Save, Send, Copy, Loader2, MapPin, Hash,
  Package, ClipboardList, Settings2, ShieldAlert
} from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import AppLayout from '@/components/layout/AppLayout';
import { useAuth } from '@/hooks/useAuth';
import { ISupplyEntry, ILocation, ValidationWarning } from '@/types';
import { calculateStockTotals, validateReport, getWeekNumber, getWeekDateRange } from '@/lib/intelligence';
import { format } from 'date-fns';

interface CustomField {
  label: string;
  value: string;
}

const sectionIcons = {
  info: Hash,
  supply: Package,
  stock: ClipboardList,
  custom: Settings2,
  warnings: ShieldAlert,
};

function SectionHeader({ icon: Icon, title, step }: { icon: React.ElementType; title: string; step: number }) {
  return (
    <div className="flex items-center gap-3 mb-4">
      <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 text-white text-sm font-bold">
        {step}
      </div>
      <Icon className="w-5 h-5 text-purple-400" />
      <h2 className="text-lg font-semibold text-white">{title}</h2>
    </div>
  );
}

function WarningBadge({ warning }: { warning: ValidationWarning }) {
  const styles = {
    error: { icon: AlertCircle, color: 'text-red-400 bg-red-500/10 border-red-500/20' },
    warning: { icon: AlertTriangle, color: 'text-amber-400 bg-amber-500/10 border-amber-500/20' },
    info: { icon: Info, color: 'text-blue-400 bg-blue-500/10 border-blue-500/20' },
  };
  const style = styles[warning.type];
  const WarnIcon = style.icon;

  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -10 }}
      className={`flex items-start gap-3 p-3 rounded-xl border ${style.color}`}
    >
      <WarnIcon className="w-4 h-4 mt-0.5 shrink-0" />
      <span className="text-sm">{warning.message}</span>
    </motion.div>
  );
}

export default function NewReportPageWrapper() {
  return (
    <Suspense fallback={
      <AppLayout>
        <div className="flex items-center justify-center min-h-[50vh]">
          <Loader2 className="w-8 h-8 animate-spin text-purple-400" />
        </div>
      </AppLayout>
    }>
      <NewReportPage />
    </Suspense>
  );
}

function NewReportPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const cloneFromId = searchParams.get('cloneFromId');
  const { user, company } = useAuth();

  // Report info state
  const [zone, setZone] = useState('');
  const [weekNumber, setWeekNumber] = useState(getWeekNumber(new Date()));
  const [year, setYear] = useState(new Date().getFullYear());

  // Supply entries state
  const [supplyEntries, setSupplyEntries] = useState<ISupplyEntry[]>([
    { locationId: '', locationName: '', quantity: 0, notes: '' },
  ]);

  // Stock state
  const [openingStock, setOpeningStock] = useState(0);
  const [adjustment, setAdjustment] = useState(0);
  const [manualClosingStock, setManualClosingStock] = useState<string>('');
  const [totalEmpties, setTotalEmpties] = useState(0);

  // Custom fields
  const [customFields, setCustomFields] = useState<CustomField[]>([]);

  // Locations
  const [locations, setLocations] = useState<ILocation[]>([]);
  const [locationsLoading, setLocationsLoading] = useState(true);

  // UI state
  const [saving, setSaving] = useState(false);
  const [warnings, setWarnings] = useState<ValidationWarning[]>([]);

  // Auto-calculate date range
  const dateRange = useMemo(() => {
    const range = getWeekDateRange(weekNumber, year);
    return {
      start: format(range.start, 'yyyy-MM-dd'),
      end: format(range.end, 'yyyy-MM-dd'),
      display: `${format(range.start, 'MMM d')} - ${format(range.end, 'MMM d, yyyy')}`,
    };
  }, [weekNumber, year]);

  // Auto-calculate stock totals
  const stockCalc = useMemo(() => {
    const manualVal = manualClosingStock !== '' ? Number(manualClosingStock) : undefined;
    return calculateStockTotals(openingStock, adjustment, supplyEntries, totalEmpties, manualVal);
  }, [openingStock, adjustment, supplyEntries, totalEmpties, manualClosingStock]);

  // Running total of supply entries
  const supplyTotal = useMemo(
    () => supplyEntries.reduce((sum, e) => sum + (e.quantity || 0), 0),
    [supplyEntries]
  );

  // Fetch locations
  useEffect(() => {
    async function fetchLocations() {
      try {
        const res = await fetch('/api/locations');
        if (res.ok) {
          const data = await res.json();
          setLocations(Array.isArray(data) ? data : data.locations || []);
        }
      } catch {
        // silently fail
      } finally {
        setLocationsLoading(false);
      }
    }
    fetchLocations();
  }, []);

  // Clone from previous report
  useEffect(() => {
    if (!cloneFromId) return;
    async function cloneReport() {
      try {
        const res = await fetch(`/api/reports/${cloneFromId}`);
        if (res.ok) {
          const report = await res.json();
          setZone(report.zone || '');
          setSupplyEntries(
            report.supplyEntries?.length
              ? report.supplyEntries.map((e: ISupplyEntry) => ({ ...e, quantity: 0, notes: '' }))
              : [{ locationId: '', locationName: '', quantity: 0, notes: '' }]
          );
          setOpeningStock(report.stock?.expectedClosingStock || report.stock?.manualClosingStock || 0);
          setAdjustment(0);
          setTotalEmpties(0);
          setManualClosingStock('');
          setCustomFields(report.customFields?.map((f: CustomField) => ({ ...f, value: '' })) || []);
        }
      } catch {
        // silently fail
      }
    }
    cloneReport();
  }, [cloneFromId]);

  // Real-time validation
  useEffect(() => {
    const partialReport = {
      zone,
      weekNumber,
      year,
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
    const newWarnings = validateReport(partialReport);
    setWarnings(newWarnings);
  }, [zone, weekNumber, year, supplyEntries, openingStock, adjustment, manualClosingStock, totalEmpties, stockCalc]);

  // Add supply entry
  const addEntry = () => {
    setSupplyEntries([...supplyEntries, { locationId: '', locationName: '', quantity: 0, notes: '' }]);
  };

  // Remove supply entry
  const removeEntry = (index: number) => {
    if (supplyEntries.length <= 1) return;
    setSupplyEntries(supplyEntries.filter((_, i) => i !== index));
  };

  // Update supply entry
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

  // Add/remove custom fields
  const addCustomField = () => {
    setCustomFields([...customFields, { label: '', value: '' }]);
  };

  const removeCustomField = (index: number) => {
    setCustomFields(customFields.filter((_, i) => i !== index));
  };

  const updateCustomField = (index: number, field: 'label' | 'value', value: string) => {
    const updated = [...customFields];
    updated[index] = { ...updated[index], [field]: value };
    setCustomFields(updated);
  };

  // Save report
  const handleSave = async (submitForApproval: boolean) => {
    setSaving(true);
    try {
      const body = {
        zone,
        weekNumber,
        year,
        dateRangeStart: dateRange.start,
        dateRangeEnd: dateRange.end,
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
        status: submitForApproval ? 'approved' : 'draft',
      };

      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to save report');
      }

      router.push('/reports');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to save report');
    } finally {
      setSaving(false);
    }
  };

  // Filter locations by selected zone
  const filteredLocations = zone
    ? locations.filter((l) => l.zone === zone && l.isActive)
    : locations.filter((l) => l.isActive);

  return (
    <AppLayout>
      <div className="space-y-6 max-w-4xl mx-auto">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
        >
          <div className="flex items-center gap-3">
            <Link
              href="/reports"
              className="p-2 rounded-xl bg-white/5 border border-white/10 text-white/70 hover:text-white hover:bg-white/10 transition-all"
            >
              <ArrowLeft size={18} />
            </Link>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white">New Weekly Report</h1>
              <p className="text-white/50 mt-0.5 text-sm">
                {cloneFromId ? 'Cloned from previous report' : 'Create a new weekly supply report'}
              </p>
            </div>
          </div>
          {!cloneFromId && (
            <button
              onClick={() => {
                const id = prompt('Enter report ID to clone from:');
                if (id) router.push(`/reports/new?cloneFromId=${id}`);
              }}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-white/70 hover:text-white hover:bg-white/10 transition-all text-sm"
            >
              <Copy size={16} />
              Clone from Previous
            </button>
          )}
        </motion.div>

        {/* Section 1: Report Info */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="glass rounded-2xl p-6"
        >
          <SectionHeader icon={sectionIcons.info} title="Report Information" step={1} />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm text-white/50 mb-1.5">Zone</label>
              <select
                value={zone}
                onChange={(e) => setZone(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2.5 text-sm focus:outline-none focus:border-purple-500/50"
              >
                <option value="" className="bg-slate-900">Select Zone</option>
                {(company?.zones || []).map((z) => (
                  <option key={z} value={z} className="bg-slate-900">{z}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm text-white/50 mb-1.5">Week Number</label>
              <input
                type="number"
                min={1}
                max={53}
                value={weekNumber}
                onChange={(e) => setWeekNumber(Number(e.target.value) || 1)}
                className="w-full bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm text-white/50 mb-1.5">Year</label>
              <input
                type="number"
                min={2020}
                max={2030}
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="w-full bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm text-white/50 mb-1.5">Date Range</label>
              <div className="w-full bg-white/5 border border-white/10 rounded-xl text-white/70 px-3 py-2.5 text-sm">
                {dateRange.display}
              </div>
            </div>
          </div>
        </motion.div>

        {/* Section 2: Supply Entries */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="glass rounded-2xl p-6"
        >
          <div className="flex items-center justify-between mb-4">
            <SectionHeader icon={sectionIcons.supply} title="Supply Entries" step={2} />
            <div className="text-sm font-medium text-purple-400">
              Total: {supplyTotal.toLocaleString()}
            </div>
          </div>

          <div className="space-y-3">
            {supplyEntries.map((entry, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.03 }}
                className="flex flex-col sm:flex-row items-start sm:items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/5"
              >
                <div className="flex-1 w-full sm:w-auto">
                  <select
                    value={entry.locationId}
                    onChange={(e) => updateEntry(index, 'locationId', e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2 text-sm focus:outline-none focus:border-purple-500/50"
                  >
                    <option value="" className="bg-slate-900">Select Location</option>
                    {filteredLocations.map((loc) => (
                      <option key={loc._id} value={loc._id} className="bg-slate-900">
                        {loc.name} ({loc.zone})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="w-full sm:w-32">
                  <input
                    type="number"
                    min={0}
                    placeholder="Qty"
                    value={entry.quantity || ''}
                    onChange={(e) => updateEntry(index, 'quantity', e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex-1 w-full sm:w-auto">
                  <input
                    type="text"
                    placeholder="Notes (optional)"
                    value={entry.notes || ''}
                    onChange={(e) => updateEntry(index, 'notes', e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2 text-sm"
                  />
                </div>
                <button
                  onClick={() => removeEntry(index)}
                  disabled={supplyEntries.length <= 1}
                  className="p-2 rounded-xl text-red-400/60 hover:text-red-400 hover:bg-red-500/10 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <Trash2 size={16} />
                </button>
              </motion.div>
            ))}
          </div>

          <button
            onClick={addEntry}
            className="mt-3 flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 border border-white/10 border-dashed text-white/50 hover:text-white hover:bg-white/10 transition-all text-sm"
          >
            <Plus size={16} />
            Add Entry
          </button>
        </motion.div>

        {/* Section 3: Stock Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="glass rounded-2xl p-6"
        >
          <SectionHeader icon={sectionIcons.stock} title="Stock Summary" step={3} />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm text-white/50 mb-1.5">Opening Stock</label>
              <input
                type="number"
                min={0}
                value={openingStock || ''}
                onChange={(e) => setOpeningStock(Number(e.target.value) || 0)}
                className="w-full bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm text-white/50 mb-1.5">Adjustment (+/-)</label>
              <input
                type="number"
                value={adjustment || ''}
                onChange={(e) => setAdjustment(Number(e.target.value) || 0)}
                className="w-full bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm text-white/50 mb-1.5">Total Supplied</label>
              <div className="w-full bg-white/5 border border-white/10 rounded-xl text-white/50 px-3 py-2.5 text-sm cursor-not-allowed">
                {stockCalc.totalSupplied.toLocaleString()}
              </div>
            </div>
            <div>
              <label className="block text-sm text-white/50 mb-1.5">Expected Closing Stock</label>
              <div className={`w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm cursor-not-allowed ${stockCalc.expectedClosingStock < 0 ? 'text-red-400' : 'text-white/50'}`}>
                {stockCalc.expectedClosingStock.toLocaleString()}
              </div>
            </div>
            <div>
              <label className="block text-sm text-white/50 mb-1.5">Manual Closing Stock <span className="text-white/30">(optional)</span></label>
              <input
                type="number"
                min={0}
                value={manualClosingStock}
                onChange={(e) => setManualClosingStock(e.target.value)}
                placeholder="Leave blank to use expected"
                className="w-full bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm text-white/50 mb-1.5">Total Empties</label>
              <input
                type="number"
                min={0}
                value={totalEmpties || ''}
                onChange={(e) => setTotalEmpties(Number(e.target.value) || 0)}
                className="w-full bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm text-white/50 mb-1.5">Variance</label>
              <div className={`w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm cursor-not-allowed ${stockCalc.variance !== 0 ? (stockCalc.variance > 0 ? 'text-emerald-400' : 'text-red-400') : 'text-white/50'}`}>
                {stockCalc.variance > 0 ? '+' : ''}{stockCalc.variance.toLocaleString()}
              </div>
            </div>
          </div>
        </motion.div>

        {/* Section 4: Custom Fields */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="glass rounded-2xl p-6"
        >
          <SectionHeader icon={sectionIcons.custom} title="Custom Fields" step={4} />
          {customFields.length === 0 ? (
            <p className="text-sm text-white/30 mb-3">No custom fields added yet.</p>
          ) : (
            <div className="space-y-3 mb-3">
              {customFields.map((field, index) => (
                <div key={index} className="flex items-center gap-3">
                  <input
                    type="text"
                    placeholder="Label"
                    value={field.label}
                    onChange={(e) => updateCustomField(index, 'label', e.target.value)}
                    className="flex-1 bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    placeholder="Value"
                    value={field.value}
                    onChange={(e) => updateCustomField(index, 'value', e.target.value)}
                    className="flex-1 bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2 text-sm"
                  />
                  <button
                    onClick={() => removeCustomField(index)}
                    className="p-2 rounded-xl text-red-400/60 hover:text-red-400 hover:bg-red-500/10 transition-all"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          )}
          <button
            onClick={addCustomField}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 border border-white/10 border-dashed text-white/50 hover:text-white hover:bg-white/10 transition-all text-sm"
          >
            <Plus size={16} />
            Add Custom Field
          </button>
        </motion.div>

        {/* Section 5: Warnings */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="glass rounded-2xl p-6"
        >
          <SectionHeader icon={sectionIcons.warnings} title="Validation Warnings" step={5} />
          {warnings.length === 0 ? (
            <div className="text-sm text-emerald-400/70 flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-emerald-400" />
              No warnings detected. Report looks good!
            </div>
          ) : (
            <div className="space-y-2">
              <AnimatePresence>
                {warnings.map((warning, i) => (
                  <WarningBadge key={`${warning.type}-${i}`} warning={warning} />
                ))}
              </AnimatePresence>
            </div>
          )}
        </motion.div>

        {/* Action Buttons */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 pb-6"
        >
          <Link
            href="/reports"
            className="px-5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white/70 hover:text-white hover:bg-white/10 transition-all text-center text-sm font-medium"
          >
            Cancel
          </Link>
          <button
            onClick={() => handleSave(false)}
            disabled={saving || !zone}
            className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 border border-white/15 text-white hover:bg-white/15 transition-all text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            Save as Draft
          </button>
          <button
            onClick={() => handleSave(true)}
            disabled={saving || !zone || warnings.some((w) => w.type === 'error')}
            className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white transition-all text-sm font-medium shadow-lg shadow-indigo-500/25 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            Submit for Approval
          </button>
        </motion.div>
      </div>
    </AppLayout>
  );
}
