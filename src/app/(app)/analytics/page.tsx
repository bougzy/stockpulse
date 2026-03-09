'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  TrendingUp, Package, Recycle, BarChart3,
  ArrowUpRight, ArrowDownRight, Calendar
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, BarChart, Bar, LineChart, Line, Legend,
  ComposedChart
} from 'recharts';
import { format } from 'date-fns';

interface AnalyticsData {
  weeklyTrend: { week: number; supplied: number; stock: number; empties: number }[];
  locationTrends: { location: string; supplied: number; previous: number }[];
  stockMovement: { week: number; opening: number; closing: number }[];
  ytdSummary: {
    totalSupplied: number;
    totalEmpties: number;
    avgVariance: number;
    totalReports: number;
    supplyTrend: number;
    emptyTrend: number;
  };
  emptiesTracking: { week: number; empties: number; returned: number }[];
}

const customTooltipStyle = {
  background: 'rgba(15,23,42,0.9)',
  border: '1px solid rgba(255,255,255,0.1)',
  borderRadius: '12px',
  backdropFilter: 'blur(16px)',
  color: 'white',
};

function SummaryCard({ title, value, icon: Icon, color, trend, trendLabel, delay }: {
  title: string;
  value: string | number;
  icon: React.ElementType;
  color: string;
  trend?: number;
  trendLabel?: string;
  delay: number;
}) {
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
        {trend !== undefined && (
          <div className={`flex items-center gap-1 text-sm ${trend >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
            {trend >= 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
            {Math.abs(trend).toFixed(1)}%
          </div>
        )}
      </div>
      <div className="text-3xl font-bold text-white mb-1">
        {typeof value === 'number' ? value.toLocaleString() : value}
      </div>
      <div className="text-sm text-white/50">{title}</div>
      {trendLabel && <div className="text-xs text-white/30 mt-1">{trendLabel}</div>}
    </motion.div>
  );
}

function ChartSkeleton() {
  return (
    <div className="glass rounded-2xl p-6">
      <div className="shimmer h-5 w-48 rounded-lg mb-4" />
      <div className="shimmer h-64 rounded-xl" />
    </div>
  );
}

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function fetchAnalytics() {
      try {
        const res = await fetch('/api/analytics');
        if (!res.ok) throw new Error('Failed to fetch analytics');
        const json = await res.json();
        setData(json);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load analytics');
      } finally {
        setLoading(false);
      }
    }
    fetchAnalytics();
  }, []);

  const analytics = data || {
    weeklyTrend: [],
    locationTrends: [],
    stockMovement: [],
    ytdSummary: { totalSupplied: 0, totalEmpties: 0, avgVariance: 0, totalReports: 0, supplyTrend: 0, emptyTrend: 0 },
    emptiesTracking: [],
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <h1 className="text-2xl sm:text-3xl font-bold text-white">Analytics</h1>
          <p className="text-white/50 mt-1">
            Insights and trends across your supply chain
          </p>
        </motion.div>

        {/* Error */}
        {error && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass rounded-2xl p-6 border-red-500/30">
            <p className="text-red-400 text-sm">{error}</p>
          </motion.div>
        )}

        {/* YTD Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <SummaryCard
            title="Total Supplied (YTD)"
            value={analytics.ytdSummary.totalSupplied}
            icon={TrendingUp}
            color="from-indigo-500 to-purple-600"
            trend={analytics.ytdSummary.supplyTrend}
            trendLabel="vs last year"
            delay={0}
          />
          <SummaryCard
            title="Total Empties (YTD)"
            value={analytics.ytdSummary.totalEmpties}
            icon={Recycle}
            color="from-emerald-500 to-teal-600"
            trend={analytics.ytdSummary.emptyTrend}
            trendLabel="vs last year"
            delay={0.1}
          />
          <SummaryCard
            title="Avg Variance"
            value={analytics.ytdSummary.avgVariance}
            icon={BarChart3}
            color="from-amber-500 to-orange-600"
            delay={0.2}
          />
          <SummaryCard
            title="Total Reports"
            value={analytics.ytdSummary.totalReports}
            icon={Package}
            color="from-blue-500 to-cyan-600"
            delay={0.3}
          />
        </div>

        {/* Charts Grid */}
        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ChartSkeleton />
            <ChartSkeleton />
            <ChartSkeleton />
            <ChartSkeleton />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Weekly Supply & Stock Trend */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
              className="glass rounded-2xl p-6"
            >
              <h3 className="text-lg font-semibold text-white mb-4">Weekly Supply & Stock Trend</h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={analytics.weeklyTrend}>
                    <defs>
                      <linearGradient id="gradSupply" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="gradStock" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="week" stroke="rgba(255,255,255,0.3)" fontSize={12} tickFormatter={(w) => `W${w}`} />
                    <YAxis stroke="rgba(255,255,255,0.3)" fontSize={12} />
                    <Tooltip contentStyle={customTooltipStyle} />
                    <Legend wrapperStyle={{ color: 'rgba(255,255,255,0.6)', fontSize: 12 }} />
                    <Area type="monotone" dataKey="supplied" name="Supplied" stroke="#8b5cf6" fillOpacity={1} fill="url(#gradSupply)" strokeWidth={2} />
                    <Area type="monotone" dataKey="stock" name="Stock" stroke="#06b6d4" fillOpacity={1} fill="url(#gradStock)" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </motion.div>

            {/* Location Supply Trends */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
              className="glass rounded-2xl p-6"
            >
              <h3 className="text-lg font-semibold text-white mb-4">Location Supply Trends</h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.locationTrends} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis type="number" stroke="rgba(255,255,255,0.3)" fontSize={12} />
                    <YAxis dataKey="location" type="category" stroke="rgba(255,255,255,0.3)" fontSize={11} width={100} />
                    <Tooltip contentStyle={customTooltipStyle} />
                    <Legend wrapperStyle={{ color: 'rgba(255,255,255,0.6)', fontSize: 12 }} />
                    <Bar dataKey="supplied" name="Current" fill="#8b5cf6" radius={[0, 6, 6, 0]} />
                    <Bar dataKey="previous" name="Previous" fill="#4338ca" radius={[0, 6, 6, 0]} opacity={0.5} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </motion.div>

            {/* Stock Movement */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6 }}
              className="glass rounded-2xl p-6"
            >
              <h3 className="text-lg font-semibold text-white mb-4">Stock Movement (Opening vs Closing)</h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={analytics.stockMovement}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="week" stroke="rgba(255,255,255,0.3)" fontSize={12} tickFormatter={(w) => `W${w}`} />
                    <YAxis stroke="rgba(255,255,255,0.3)" fontSize={12} />
                    <Tooltip contentStyle={customTooltipStyle} />
                    <Legend wrapperStyle={{ color: 'rgba(255,255,255,0.6)', fontSize: 12 }} />
                    <Bar dataKey="opening" name="Opening" fill="#4f46e5" radius={[6, 6, 0, 0]} opacity={0.7} />
                    <Line type="monotone" dataKey="closing" name="Closing" stroke="#22c55e" strokeWidth={2} dot={{ fill: '#22c55e', r: 4 }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </motion.div>

            {/* Empties Tracking */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7 }}
              className="glass rounded-2xl p-6"
            >
              <h3 className="text-lg font-semibold text-white mb-4">Empties Tracking</h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={analytics.emptiesTracking}>
                    <defs>
                      <linearGradient id="gradEmpties" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="gradReturned" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="week" stroke="rgba(255,255,255,0.3)" fontSize={12} tickFormatter={(w) => `W${w}`} />
                    <YAxis stroke="rgba(255,255,255,0.3)" fontSize={12} />
                    <Tooltip contentStyle={customTooltipStyle} />
                    <Legend wrapperStyle={{ color: 'rgba(255,255,255,0.6)', fontSize: 12 }} />
                    <Area type="monotone" dataKey="empties" name="Empties" stroke="#f59e0b" fillOpacity={1} fill="url(#gradEmpties)" strokeWidth={2} />
                    <Area type="monotone" dataKey="returned" name="Returned" stroke="#10b981" fillOpacity={1} fill="url(#gradReturned)" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </motion.div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
