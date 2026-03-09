'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MapPin, Plus, X, AlertCircle, Loader2,
  ToggleLeft, ToggleRight, Search, Building2
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { useAuth } from '@/hooks/useAuth';
import { ILocation } from '@/types';

function LocationSkeleton() {
  return (
    <div className="glass rounded-2xl p-5">
      <div className="flex items-center gap-4">
        <div className="shimmer h-10 w-10 rounded-xl shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="shimmer h-4 w-40 rounded-lg" />
          <div className="shimmer h-3 w-28 rounded-lg" />
        </div>
        <div className="shimmer h-7 w-16 rounded-full" />
      </div>
    </div>
  );
}

export default function AdminLocationsPage() {
  const { user, company } = useAuth();
  const [locations, setLocations] = useState<ILocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  // Add form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newZone, setNewZone] = useState('');
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState('');

  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin';

  const fetchLocations = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/locations');
      if (!res.ok) throw new Error('Failed to fetch locations');
      const data = await res.json();
      setLocations(Array.isArray(data) ? data : data.locations || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load locations');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLocations();
  }, [fetchLocations]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newZone) {
      setAddError('Name and zone are required');
      return;
    }
    setAdding(true);
    setAddError('');
    try {
      const res = await fetch('/api/locations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName.trim(), zone: newZone }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to add location');
      }
      setNewName('');
      setNewZone('');
      setShowAddForm(false);
      fetchLocations();
    } catch (err) {
      setAddError(err instanceof Error ? err.message : 'Failed to add location');
    } finally {
      setAdding(false);
    }
  };

  const handleToggleActive = async (locationId: string, isActive: boolean) => {
    try {
      const res = await fetch('/api/locations', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ locationId, isActive }),
      });
      if (res.ok) {
        setLocations((prev) =>
          prev.map((l) => (l._id === locationId ? { ...l, isActive } : l))
        );
      }
    } catch {
      // silent
    }
  };

  // Filter locations
  const filtered = locations.filter(
    (l) =>
      l.name.toLowerCase().includes(search.toLowerCase()) ||
      l.zone.toLowerCase().includes(search.toLowerCase())
  );

  // Group by zone
  const grouped = filtered.reduce<Record<string, ILocation[]>>((acc, loc) => {
    if (!acc[loc.zone]) acc[loc.zone] = [];
    acc[loc.zone].push(loc);
    return acc;
  }, {});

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
          <p className="text-white/50">You need admin privileges to manage locations.</p>
        </motion.div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
        >
          <div className="flex items-center gap-3">
            <MapPin className="w-8 h-8 text-purple-400" />
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white">Location Management</h1>
              <p className="text-white/50 mt-0.5">Manage supply delivery locations</p>
            </div>
          </div>
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-medium rounded-xl transition-all shadow-lg shadow-indigo-500/25"
          >
            {showAddForm ? <X size={18} /> : <Plus size={18} />}
            {showAddForm ? 'Cancel' : 'Add Location'}
          </button>
        </motion.div>

        {/* Add Form */}
        <AnimatePresence>
          {showAddForm && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="glass rounded-2xl p-6">
                <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                  <Plus className="w-5 h-5 text-purple-400" />
                  Add New Location
                </h2>

                {addError && (
                  <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
                    {addError}
                  </div>
                )}

                <form onSubmit={handleAdd} className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Location name"
                    className="flex-1 bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2.5 text-sm focus:outline-none focus:border-purple-500/50"
                    required
                  />
                  <select
                    value={newZone}
                    onChange={(e) => setNewZone(e.target.value)}
                    className="bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2.5 text-sm focus:outline-none focus:border-purple-500/50 sm:w-48"
                    required
                  >
                    <option value="" className="bg-slate-900">Select Zone</option>
                    {(company?.zones || []).map((z) => (
                      <option key={z} value={z} className="bg-slate-900">{z}</option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    disabled={adding}
                    className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-medium transition-all text-sm disabled:opacity-50"
                  >
                    {adding ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
                    Add
                  </button>
                </form>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Search */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="relative"
        >
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search locations or zones..."
            className="w-full bg-white/5 border border-white/10 rounded-xl text-white pl-11 pr-4 py-3 text-sm focus:outline-none focus:border-purple-500/50"
          />
        </motion.div>

        {/* Error */}
        {error && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass rounded-2xl p-6 border-red-500/30">
            <p className="text-red-400 text-sm">{error}</p>
            <button onClick={fetchLocations} className="mt-2 text-sm text-white/50 hover:text-white underline">Try again</button>
          </motion.div>
        )}

        {/* Loading */}
        {loading && (
          <div className="space-y-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <LocationSkeleton key={i} />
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
            <MapPin className="w-16 h-16 mx-auto mb-4 text-white/20" />
            <h3 className="text-lg font-semibold text-white mb-2">
              {locations.length === 0 ? 'No Locations' : 'No Matching Locations'}
            </h3>
            <p className="text-white/50 mb-6">
              {locations.length === 0
                ? 'Add your first delivery location to get started.'
                : 'Try a different search term.'}
            </p>
            {locations.length === 0 && (
              <button
                onClick={() => setShowAddForm(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-medium rounded-xl transition-all"
              >
                <Plus size={18} />
                Add First Location
              </button>
            )}
          </motion.div>
        )}

        {/* Locations grouped by zone */}
        {!loading && !error && Object.keys(grouped).length > 0 && (
          <div className="space-y-6">
            {Object.entries(grouped)
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([zoneName, zoneLocs], zoneIdx) => (
                <motion.div
                  key={zoneName}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 * zoneIdx }}
                >
                  <div className="flex items-center gap-2 mb-3">
                    <Building2 className="w-4 h-4 text-purple-400" />
                    <h2 className="text-sm font-semibold text-white/60 uppercase tracking-wider">
                      {zoneName}
                    </h2>
                    <span className="text-xs text-white/30">({zoneLocs.length})</span>
                  </div>
                  <div className="space-y-2">
                    {zoneLocs.map((loc, i) => (
                      <motion.div
                        key={loc._id}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.02 * i }}
                        className={`glass rounded-2xl p-4 flex items-center justify-between transition-all ${
                          !loc.isActive ? 'opacity-50' : ''
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className="p-2 rounded-xl bg-purple-500/20">
                            <MapPin className="w-4 h-4 text-purple-400" />
                          </div>
                          <div>
                            <h3 className="text-sm font-medium text-white">{loc.name}</h3>
                            <p className="text-xs text-white/40">{loc.zone}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${
                            loc.isActive
                              ? 'bg-emerald-500/20 text-emerald-400'
                              : 'bg-red-500/20 text-red-400'
                          }`}>
                            {loc.isActive ? 'Active' : 'Inactive'}
                          </span>
                          <button
                            onClick={() => handleToggleActive(loc._id, !loc.isActive)}
                            className={`p-1.5 rounded-xl transition-all ${
                              loc.isActive
                                ? 'text-emerald-400 hover:bg-emerald-500/10'
                                : 'text-white/30 hover:bg-white/10'
                            }`}
                            title={loc.isActive ? 'Deactivate' : 'Activate'}
                          >
                            {loc.isActive ? <ToggleRight size={22} /> : <ToggleLeft size={22} />}
                          </button>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </motion.div>
              ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
