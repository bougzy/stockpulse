'use client';

import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  Settings, Building2, Image, MapPin, Gauge,
  Bell, Save, Loader2, Plus, X, Upload, AlertCircle
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { useAuth } from '@/hooks/useAuth';
import { ISettings } from '@/types';

function SectionCard({ icon: Icon, title, delay, children }: {
  icon: React.ElementType;
  title: string;
  delay: number;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
      className="glass rounded-2xl p-6"
    >
      <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
        <Icon className="w-5 h-5 text-purple-400" />
        {title}
      </h2>
      {children}
    </motion.div>
  );
}

export default function AdminSettingsPage() {
  const { user, refreshUser } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Settings state
  const [companyName, setCompanyName] = useState('');
  const [logo, setLogo] = useState<string>('');
  const [zones, setZones] = useState<string[]>([]);
  const [newZone, setNewZone] = useState('');
  const [lowStockThreshold, setLowStockThreshold] = useState(50);
  const [varianceThreshold, setVarianceThreshold] = useState(10);
  const [spikePercentage, setSpikePercentage] = useState(30);
  const [notificationEnabled, setNotificationEnabled] = useState(true);

  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin';

  // Fetch settings
  useEffect(() => {
    async function fetchSettings() {
      try {
        const res = await fetch('/api/settings');
        if (!res.ok) throw new Error('Failed to fetch settings');
        const data: ISettings = await res.json();
        setCompanyName(data.companyName || '');
        setLogo(data.logo || '');
        setZones(data.zones || []);
        setLowStockThreshold(data.lowStockThreshold ?? 50);
        setVarianceThreshold(data.varianceThreshold ?? 10);
        setSpikePercentage(data.spikePercentage ?? 30);
        setNotificationEnabled(data.notificationEnabled ?? true);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load settings');
      } finally {
        setLoading(false);
      }
    }
    fetchSettings();
  }, []);

  // Handle logo upload
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setError('Logo must be under 2MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setLogo(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  // Add zone
  const addZone = () => {
    const trimmed = newZone.trim();
    if (trimmed && !zones.includes(trimmed)) {
      setZones([...zones, trimmed]);
      setNewZone('');
    }
  };

  // Remove zone
  const removeZone = (z: string) => {
    setZones(zones.filter((zone) => zone !== z));
  };

  // Save settings
  const handleSave = async () => {
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName,
          logo,
          zones,
          lowStockThreshold,
          varianceThreshold,
          spikePercentage,
          notificationEnabled,
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to save settings');
      }
      setSuccess('Settings saved successfully!');
      await refreshUser();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  // Access check
  if (!isAdmin && !loading) {
    return (
      <AppLayout>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass rounded-2xl p-12 text-center max-w-lg mx-auto mt-12"
        >
          <AlertCircle className="w-16 h-16 mx-auto mb-4 text-red-400/50" />
          <h3 className="text-lg font-semibold text-white mb-2">Access Denied</h3>
          <p className="text-white/50">You need admin privileges to access company settings.</p>
        </motion.div>
      </AppLayout>
    );
  }

  if (loading) {
    return (
      <AppLayout>
        <div className="space-y-6 max-w-3xl mx-auto">
          <div className="shimmer h-10 w-48 rounded-xl" />
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="glass rounded-2xl p-6">
              <div className="shimmer h-5 w-40 rounded-lg mb-4" />
              <div className="shimmer h-10 w-full rounded-xl" />
            </div>
          ))}
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6 max-w-3xl mx-auto">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <div className="flex items-center gap-3">
            <Settings className="w-8 h-8 text-purple-400" />
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white">Company Settings</h1>
              <p className="text-white/50 mt-0.5">Configure your organization preferences</p>
            </div>
          </div>
        </motion.div>

        {/* Status Messages */}
        {error && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass rounded-2xl p-4 border-red-500/30">
            <p className="text-red-400 text-sm">{error}</p>
          </motion.div>
        )}
        {success && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass rounded-2xl p-4 border-emerald-500/30">
            <p className="text-emerald-400 text-sm">{success}</p>
          </motion.div>
        )}

        {/* Company Name */}
        <SectionCard icon={Building2} title="Company Name" delay={0.1}>
          <input
            type="text"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder="Enter company name"
            className="w-full bg-white/5 border border-white/10 rounded-xl text-white px-4 py-3 text-sm focus:outline-none focus:border-purple-500/50"
          />
        </SectionCard>

        {/* Logo */}
        <SectionCard icon={Image} title="Company Logo" delay={0.15}>
          <div className="flex items-center gap-4">
            {logo ? (
              <div className="relative">
                <img
                  src={logo}
                  alt="Company logo"
                  className="w-20 h-20 rounded-xl object-cover border border-white/10"
                />
                <button
                  onClick={() => setLogo('')}
                  className="absolute -top-2 -right-2 p-1 rounded-full bg-red-500/80 text-white hover:bg-red-500 transition-colors"
                >
                  <X size={12} />
                </button>
              </div>
            ) : (
              <div className="w-20 h-20 rounded-xl border-2 border-dashed border-white/10 flex items-center justify-center">
                <Image className="w-8 h-8 text-white/20" />
              </div>
            )}
            <div>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-white/70 hover:text-white hover:bg-white/10 transition-all text-sm"
              >
                <Upload size={16} />
                Upload Logo
              </button>
              <p className="text-xs text-white/30 mt-1.5">PNG or JPG, max 2MB</p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg"
                onChange={handleLogoUpload}
                className="hidden"
              />
            </div>
          </div>
        </SectionCard>

        {/* Zones Management */}
        <SectionCard icon={MapPin} title="Zones" delay={0.2}>
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {zones.map((z) => (
                <motion.span
                  key={z}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-500/20 text-purple-300 text-sm"
                >
                  {z}
                  <button
                    onClick={() => removeZone(z)}
                    className="p-0.5 rounded-full hover:bg-white/10 transition-colors"
                  >
                    <X size={12} />
                  </button>
                </motion.span>
              ))}
              {zones.length === 0 && (
                <p className="text-sm text-white/30">No zones configured yet.</p>
              )}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newZone}
                onChange={(e) => setNewZone(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addZone()}
                placeholder="Add new zone..."
                className="flex-1 bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2 text-sm focus:outline-none focus:border-purple-500/50"
              />
              <button
                onClick={addZone}
                disabled={!newZone.trim()}
                className="flex items-center gap-1 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Plus size={16} />
                Add
              </button>
            </div>
          </div>
        </SectionCard>

        {/* Thresholds */}
        <SectionCard icon={Gauge} title="Threshold Settings" delay={0.25}>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm text-white/50 mb-1.5">Low Stock Threshold</label>
              <input
                type="number"
                min={0}
                value={lowStockThreshold}
                onChange={(e) => setLowStockThreshold(Number(e.target.value) || 0)}
                className="w-full bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2.5 text-sm"
              />
              <p className="text-xs text-white/30 mt-1">Alert when stock below this</p>
            </div>
            <div>
              <label className="block text-sm text-white/50 mb-1.5">Variance Threshold</label>
              <input
                type="number"
                min={0}
                value={varianceThreshold}
                onChange={(e) => setVarianceThreshold(Number(e.target.value) || 0)}
                className="w-full bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2.5 text-sm"
              />
              <p className="text-xs text-white/30 mt-1">Max acceptable variance</p>
            </div>
            <div>
              <label className="block text-sm text-white/50 mb-1.5">Spike Percentage</label>
              <input
                type="number"
                min={0}
                max={100}
                value={spikePercentage}
                onChange={(e) => setSpikePercentage(Number(e.target.value) || 0)}
                className="w-full bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2.5 text-sm"
              />
              <p className="text-xs text-white/30 mt-1">Supply change % alert</p>
            </div>
          </div>
        </SectionCard>

        {/* Notifications Toggle */}
        <SectionCard icon={Bell} title="Notifications" delay={0.3}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-white">Enable Notifications</p>
              <p className="text-xs text-white/40 mt-0.5">Receive alerts for stock issues and report activity</p>
            </div>
            <button
              onClick={() => setNotificationEnabled(!notificationEnabled)}
              className={`relative w-12 h-7 rounded-full transition-all duration-200 ${
                notificationEnabled
                  ? 'bg-gradient-to-r from-indigo-600 to-purple-600'
                  : 'bg-white/10'
              }`}
            >
              <div
                className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow-lg transition-all duration-200 ${
                  notificationEnabled ? 'left-6' : 'left-1'
                }`}
              />
            </button>
          </div>
        </SectionCard>

        {/* Save Button */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="flex justify-end pb-6"
        >
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-medium transition-all shadow-lg shadow-indigo-500/25 disabled:opacity-50"
          >
            {saving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
            Save Settings
          </button>
        </motion.div>
      </div>
    </AppLayout>
  );
}
