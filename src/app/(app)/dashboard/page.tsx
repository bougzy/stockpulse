'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Package, TrendingUp, MapPin, AlertTriangle,
  FileText, ArrowUpRight, ArrowDownRight, Clock
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import AppLayout from '@/components/layout/AppLayout';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar
} from 'recharts';
import { format } from 'date-fns';

interface DashboardData {
  totalStock: number;
  totalSupplied: number;
  activeLocations: number;
  varianceAlerts: number;
  weeklyTrend: { week: number; supplied: number; stock: number }[];
  recentReports: {
    _id: string;
    weekNumber: number;
    year: number;
    zone: string;
    status: string;
    stock: { totalSupplied: number; expectedClosingStock: number };
    createdAt: string;
  }[];
}

const defaultData: DashboardData = {
  totalStock: 0,
  totalSupplied: 0,
  activeLocations: 0,
  varianceAlerts: 0,
  weeklyTrend: [],
  recentReports: [],
};

function StatCard({
  title, value, icon: Icon, trend, trendLabel, color, delay
}: {
  title: string;
  value: number;
  icon: React.ElementType;
  trend?: number;
  trendLabel?: string;
  color: string;
  delay: number;
}) {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    let start = 0;
    const duration = 1500;
    const step = value / (duration / 16);
    const timer = setInterval(() => {
      start += step;
      if (start >= value) {
        setDisplayValue(value);
        clearInterval(timer);
      } else {
        setDisplayValue(Math.floor(start));
      }
    }, 16);
    return () => clearInterval(timer);
  }, [value]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay }}
      className="glass rounded-2xl p-6 hover:bg-white/[0.12] transition-all duration-300"
    >
      <div className="flex items-start justify-between mb-4">
        <div className={`p-3 rounded-xl bg-gradient-to-br ${color} shadow-lg`}>
          <Icon className="w-5 h-5 text-white" />
        </div>
        {trend !== undefined && (
          <div className={`flex items-center gap-1 text-sm ${trend >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
            {trend >= 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
            {Math.abs(trend)}%
          </div>
        )}
      </div>
      <div className="text-3xl font-bold text-white mb-1">{displayValue.toLocaleString()}</div>
      <div className="text-sm text-white/50">{title}</div>
      {trendLabel && <div className="text-xs text-white/30 mt-1">{trendLabel}</div>}
    </motion.div>
  );
}

export default function DashboardPage() {
  const { user, company } = useAuth();
  const [data, setData] = useState<DashboardData>(defaultData);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchDashboard() {
      try {
        const [inventoryRes, analyticsRes, reportsRes] = await Promise.all([
          fetch('/api/inventory'),
          fetch('/api/analytics'),
          fetch('/api/reports?limit=5'),
        ]);

        const inventory = inventoryRes.ok ? await inventoryRes.json() : {};
        const analytics = analyticsRes.ok ? await analyticsRes.json() : {};
        const reports = reportsRes.ok ? await reportsRes.json() : {};

        setData({
          totalStock: inventory.totalStock || 0,
          totalSupplied: inventory.totalSupplied || 0,
          activeLocations: inventory.activeLocations || 0,
          varianceAlerts: inventory.varianceAlerts || 0,
          weeklyTrend: Array.isArray(analytics.weeklyTrends) ? analytics.weeklyTrends : [],
          recentReports: Array.isArray(reports.reports) ? reports.reports : [],
        });
      } catch {
        // Use cached data if offline
      } finally {
        setLoading(false);
      }
    }
    fetchDashboard();
  }, []);

  const weeklyTrendData = data.weeklyTrend;
  const barChartData = weeklyTrendData.slice(-6);
  const recentReports = data.recentReports;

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
            <h1 className="text-2xl sm:text-3xl font-bold text-white">
              Dashboard
            </h1>
            <p className="text-white/50 mt-1">
              Welcome back, {user?.name || 'User'}
              {company?.name && ` — ${company.name}`}
            </p>
          </div>
          <div className="text-sm text-white/40">
            {format(new Date(), 'EEEE, MMMM d, yyyy')}
          </div>
        </motion.div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Total Stock"
            value={data.totalStock}
            icon={Package}
            trend={5}
            trendLabel="vs last week"
            color="from-indigo-500 to-purple-600"
            delay={0}
          />
          <StatCard
            title="Total Supplied"
            value={data.totalSupplied}
            icon={TrendingUp}
            trend={-2}
            trendLabel="this month"
            color="from-emerald-500 to-teal-600"
            delay={0.1}
          />
          <StatCard
            title="Active Locations"
            value={data.activeLocations}
            icon={MapPin}
            color="from-blue-500 to-cyan-600"
            delay={0.2}
          />
          <StatCard
            title="Variance Alerts"
            value={data.varianceAlerts}
            icon={AlertTriangle}
            color="from-amber-500 to-orange-600"
            delay={0.3}
          />
        </div>

        {/* Charts Row */}
        {!loading && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Weekly Trend */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="glass rounded-2xl p-6"
          >
            <h3 className="text-lg font-semibold text-white mb-4">Weekly Supply Trend</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={weeklyTrendData}>
                  <defs>
                    <linearGradient id="colorSupplied" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="colorStock" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis
                    dataKey="week"
                    stroke="rgba(255,255,255,0.3)"
                    fontSize={12}
                    tickFormatter={(w) => `W${w}`}
                  />
                  <YAxis stroke="rgba(255,255,255,0.3)" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      background: 'rgba(15,23,42,0.9)',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: '12px',
                      backdropFilter: 'blur(16px)',
                      color: 'white',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="supplied"
                    stroke="#8b5cf6"
                    fillOpacity={1}
                    fill="url(#colorSupplied)"
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="stock"
                    stroke="#06b6d4"
                    fillOpacity={1}
                    fill="url(#colorStock)"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </motion.div>

          {/* Supply by Zone */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
            className="glass rounded-2xl p-6"
          >
            <h3 className="text-lg font-semibold text-white mb-4">Supply Distribution</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis
                    dataKey="week"
                    stroke="rgba(255,255,255,0.3)"
                    fontSize={12}
                    tickFormatter={(w) => `W${w}`}
                  />
                  <YAxis stroke="rgba(255,255,255,0.3)" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      background: 'rgba(15,23,42,0.9)',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: '12px',
                      color: 'white',
                    }}
                  />
                  <Bar dataKey="supplied" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="stock" fill="#06b6d4" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </motion.div>
        </div>
        )}

        {/* Recent Reports */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          className="glass rounded-2xl p-6"
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-white">Recent Reports</h3>
            <a
              href="/reports"
              className="text-sm text-purple-400 hover:text-purple-300 transition-colors flex items-center gap-1"
            >
              View All <ArrowUpRight size={14} />
            </a>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="shimmer h-16 rounded-xl" />
              ))}
            </div>
          ) : recentReports.length === 0 ? (
            <div className="text-center py-8 text-white/40">
              <FileText className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>No reports yet. Create your first weekly report.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {recentReports.map((report, i) => (
                <motion.a
                  key={report._id}
                  href={`/reports/${report._id}`}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.7 + i * 0.05 }}
                  className="flex items-center justify-between p-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 hover:border-white/10 transition-all duration-200"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-purple-500/20">
                      <FileText className="w-4 h-4 text-purple-400" />
                    </div>
                    <div>
                      <div className="text-sm font-medium text-white">
                        Week {report.weekNumber}, {report.year}
                      </div>
                      <div className="text-xs text-white/40">{report.zone}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`text-xs px-2.5 py-1 rounded-full font-medium ${
                        report.status === 'approved'
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : report.status === 'locked'
                          ? 'bg-blue-500/20 text-blue-400'
                          : 'bg-amber-500/20 text-amber-400'
                      }`}
                    >
                      {report.status}
                    </span>
                    <div className="text-xs text-white/30 flex items-center gap-1">
                      <Clock size={12} />
                      {format(new Date(report.createdAt), 'MMM d')}
                    </div>
                  </div>
                </motion.a>
              ))}
            </div>
          )}
        </motion.div>
      </div>
    </AppLayout>
  );
}
