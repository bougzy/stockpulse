'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Package, TrendingDown, Recycle, AlertTriangle,
  Filter, ArrowUpRight, ArrowDownRight
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { useAuth } from '@/hooks/useAuth';
import { IInventoryLedger } from '@/types';

interface StatCardProps {
  title: string;
  value: number;
  icon: React.ElementType;
  color: string;
  trend?: number;
  delay: number;
}

function StatCard({ title, value, icon: Icon, color, trend, delay }: StatCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay }}
      className="glass rounded-2xl p-6"
    >
      <div className="flex items-start justify-between mb-3">
        <div className={`p-3 rounded-xl bg-gradient-to-br ${color} shadow-lg`}>
          <Icon className="w-5 h-5 text-white" />
        </div>
        {trend !== undefined && trend !== 0 && (
          <div className={`flex items-center gap-1 text-sm ${trend >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
            {trend >= 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
            {Math.abs(trend)}%
          </div>
        )}
      </div>
      <div className="text-3xl font-bold text-white mb-1">{value.toLocaleString()}</div>
      <div className="text-sm text-white/50">{title}</div>
    </motion.div>
  );
}

function SkeletonTable() {
  return (
    <div className="space-y-3">
      <div className="shimmer h-10 rounded-xl" />
      {[1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="shimmer h-14 rounded-xl" />
      ))}
    </div>
  );
}

export default function InventoryPage() {
  const { company } = useAuth();
  const [ledger, setLedger] = useState<IInventoryLedger[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [year, setYear] = useState(new Date().getFullYear());
  const [zone, setZone] = useState<string>('all');

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 5 }, (_, i) => currentYear - i);

  const fetchLedger = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      params.set('year', year.toString());
      if (zone !== 'all') params.set('zone', zone);

      const res = await fetch(`/api/inventory/ledger?${params.toString()}`);
      if (!res.ok) throw new Error('Failed to fetch inventory data');
      const data = await res.json();
      setLedger(Array.isArray(data) ? data : data.ledger || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load inventory');
    } finally {
      setLoading(false);
    }
  }, [year, zone]);

  useEffect(() => {
    fetchLedger();
  }, [fetchLedger]);

  // Compute summary stats from ledger
  const stats = {
    openingStock: ledger.length > 0 ? ledger[0].openingStock : 0,
    closingStock: ledger.length > 0 ? ledger[ledger.length - 1].closingStock : 0,
    totalEmpties: ledger.reduce((sum, row) => sum + (row.empties || 0), 0),
    totalVariance: ledger.reduce((sum, row) => sum + (row.variance || 0), 0),
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <h1 className="text-2xl sm:text-3xl font-bold text-white">Inventory</h1>
          <p className="text-white/50 mt-1">Track stock movements and inventory ledger</p>
        </motion.div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Opening Stock"
            value={stats.openingStock}
            icon={Package}
            color="from-indigo-500 to-purple-600"
            delay={0}
          />
          <StatCard
            title="Closing Stock"
            value={stats.closingStock}
            icon={Package}
            color="from-emerald-500 to-teal-600"
            delay={0.1}
          />
          <StatCard
            title="Total Empties"
            value={stats.totalEmpties}
            icon={Recycle}
            color="from-blue-500 to-cyan-600"
            delay={0.2}
          />
          <StatCard
            title="Total Variance"
            value={stats.totalVariance}
            icon={AlertTriangle}
            color="from-amber-500 to-orange-600"
            delay={0.3}
          />
        </div>

        {/* Filters */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="glass rounded-2xl p-4"
        >
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
            <div className="flex items-center gap-2 text-white/50">
              <Filter size={16} />
              <span className="text-sm font-medium">Filters</span>
            </div>
            <div className="flex flex-wrap gap-3">
              <select
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2 text-sm focus:outline-none focus:border-purple-500/50"
              >
                {years.map((y) => (
                  <option key={y} value={y} className="bg-slate-900">{y}</option>
                ))}
              </select>
              <select
                value={zone}
                onChange={(e) => setZone(e.target.value)}
                className="bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2 text-sm focus:outline-none focus:border-purple-500/50"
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
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass rounded-2xl p-6 border-red-500/30">
            <p className="text-red-400 text-sm">{error}</p>
            <button onClick={fetchLedger} className="mt-2 text-sm text-white/50 hover:text-white underline">Try again</button>
          </motion.div>
        )}

        {/* Inventory Ledger Table */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="glass rounded-2xl p-6"
        >
          <h2 className="text-lg font-semibold text-white mb-4">Inventory Ledger</h2>

          {loading ? (
            <SkeletonTable />
          ) : ledger.length === 0 ? (
            <div className="text-center py-12">
              <Package className="w-16 h-16 mx-auto mb-4 text-white/20" />
              <h3 className="text-lg font-semibold text-white mb-2">No Inventory Data</h3>
              <p className="text-white/50">No ledger entries found for the selected filters.</p>
            </div>
          ) : (
            <div className="overflow-x-auto -mx-6 px-6">
              <table className="w-full responsive-table">
                <thead>
                  <tr className="border-b border-white/10">
                    <th className="text-left text-xs font-medium text-white/40 uppercase tracking-wider py-3 px-3">Week</th>
                    <th className="text-right text-xs font-medium text-white/40 uppercase tracking-wider py-3 px-3">Opening</th>
                    <th className="text-right text-xs font-medium text-white/40 uppercase tracking-wider py-3 px-3">Adjustment</th>
                    <th className="text-right text-xs font-medium text-white/40 uppercase tracking-wider py-3 px-3">Supplied</th>
                    <th className="text-right text-xs font-medium text-white/40 uppercase tracking-wider py-3 px-3">Closing</th>
                    <th className="text-right text-xs font-medium text-white/40 uppercase tracking-wider py-3 px-3">Empties</th>
                    <th className="text-right text-xs font-medium text-white/40 uppercase tracking-wider py-3 px-3">Variance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {ledger.map((row, i) => (
                    <motion.tr
                      key={row._id}
                      initial={{ opacity: 0, x: -5 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.02 * i }}
                      className="hover:bg-white/5 transition-colors"
                    >
                      <td data-label="Week" className="py-3.5 px-3 text-sm text-white font-medium">
                        W{row.weekNumber}
                        {row.zone && <span className="text-white/30 ml-2 text-xs">{row.zone}</span>}
                      </td>
                      <td data-label="Opening" className="py-3.5 px-3 text-sm text-white/70 text-right">{row.openingStock.toLocaleString()}</td>
                      <td data-label="Adjustment" className={`py-3.5 px-3 text-sm text-right ${row.adjustment !== 0 ? (row.adjustment > 0 ? 'text-emerald-400' : 'text-red-400') : 'text-white/70'}`}>
                        {row.adjustment > 0 ? '+' : ''}{row.adjustment.toLocaleString()}
                      </td>
                      <td data-label="Supplied" className="py-3.5 px-3 text-sm text-purple-400 font-medium text-right">{row.totalSupplied.toLocaleString()}</td>
                      <td data-label="Closing" className="py-3.5 px-3 text-sm text-white font-medium text-right">{row.closingStock.toLocaleString()}</td>
                      <td data-label="Empties" className="py-3.5 px-3 text-sm text-white/70 text-right">{row.empties.toLocaleString()}</td>
                      <td data-label="Variance" className={`py-3.5 px-3 text-sm font-medium text-right ${row.variance !== 0 ? (Math.abs(row.variance) > 10 ? 'text-red-400' : 'text-amber-400') : 'text-white/40'}`}>
                        {row.variance > 0 ? '+' : ''}{row.variance.toLocaleString()}
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </motion.div>
      </div>
    </AppLayout>
  );
}
