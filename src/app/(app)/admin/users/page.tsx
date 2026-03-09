'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Users, Plus, X, Shield, Mail, Clock,
  Loader2, AlertCircle, UserCheck, UserX, Edit3
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { useAuth } from '@/hooks/useAuth';
import { IUser, UserRole } from '@/types';
import { format, formatDistanceToNow } from 'date-fns';

const roleColors: Record<UserRole, string> = {
  super_admin: 'bg-red-500/20 text-red-400',
  admin: 'bg-purple-500/20 text-purple-400',
  manager: 'bg-blue-500/20 text-blue-400',
  data_entry: 'bg-emerald-500/20 text-emerald-400',
  auditor: 'bg-amber-500/20 text-amber-400',
};

const roles: UserRole[] = ['super_admin', 'admin', 'manager', 'data_entry', 'auditor'];

function UserSkeleton() {
  return (
    <div className="glass rounded-2xl p-5">
      <div className="flex items-center gap-4">
        <div className="shimmer h-10 w-10 rounded-full shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="shimmer h-4 w-40 rounded-lg" />
          <div className="shimmer h-3 w-56 rounded-lg" />
        </div>
        <div className="shimmer h-7 w-20 rounded-full" />
      </div>
    </div>
  );
}

interface AddUserModalProps {
  onClose: () => void;
  onSave: (data: { name: string; email: string; password: string; role: UserRole }) => Promise<void>;
}

function AddUserModal({ onClose, onSave }: AddUserModalProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('data_entry');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !password) {
      setError('All fields are required');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave({ name, email, password, role });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add user');
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="glass rounded-2xl p-6 w-full max-w-md"
      >
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-semibold text-white">Add New User</h3>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-white/50 hover:text-white hover:bg-white/10 transition-all"
          >
            <X size={18} />
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm text-white/50 mb-1.5">Full Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="John Doe"
              className="w-full bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2.5 text-sm focus:outline-none focus:border-purple-500/50"
              required
            />
          </div>
          <div>
            <label className="block text-sm text-white/50 mb-1.5">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="john@example.com"
              className="w-full bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2.5 text-sm focus:outline-none focus:border-purple-500/50"
              required
            />
          </div>
          <div>
            <label className="block text-sm text-white/50 mb-1.5">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="w-full bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2.5 text-sm focus:outline-none focus:border-purple-500/50"
              required
              minLength={8}
            />
          </div>
          <div>
            <label className="block text-sm text-white/50 mb-1.5">Role</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="w-full bg-white/5 border border-white/10 rounded-xl text-white px-3 py-2.5 text-sm focus:outline-none focus:border-purple-500/50"
            >
              {roles.map((r) => (
                <option key={r} value={r} className="bg-slate-900">
                  {r.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white/70 hover:text-white hover:bg-white/10 transition-all text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-medium transition-all text-sm disabled:opacity-50"
            >
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
              Add User
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}

export default function AdminUsersPage() {
  const { user } = useAuth();
  const [users, setUsers] = useState<IUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);

  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin';

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/me');
      if (!res.ok) throw new Error('Failed to fetch users');
      // We need a users endpoint; fallback to using a custom query
      const usersRes = await fetch('/api/settings');
      if (usersRes.ok) {
        // Try fetching users list from a dedicated endpoint
        const userListRes = await fetch('/api/auth/register?list=true');
        if (userListRes.ok) {
          const data = await userListRes.json();
          setUsers(Array.isArray(data) ? data : data.users || []);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load users');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleAddUser = async (data: { name: string; email: string; password: string; role: UserRole }) => {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to create user');
    }
    fetchUsers();
  };

  const handleRoleChange = async (userId: string, newRole: UserRole) => {
    try {
      const res = await fetch(`/api/auth/register`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, role: newRole }),
      });
      if (res.ok) {
        setUsers((prev) =>
          prev.map((u) => (u._id === userId ? { ...u, role: newRole } : u))
        );
      }
    } catch {
      // silent
    }
  };

  const handleToggleActive = async (userId: string, isActive: boolean) => {
    try {
      const res = await fetch(`/api/auth/register`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, isActive }),
      });
      if (res.ok) {
        setUsers((prev) =>
          prev.map((u) => (u._id === userId ? { ...u, isActive } : u))
        );
      }
    } catch {
      // silent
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
          <p className="text-white/50">You need admin privileges to manage users.</p>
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
            <Users className="w-8 h-8 text-purple-400" />
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white">User Management</h1>
              <p className="text-white/50 mt-0.5">Manage team members and access roles</p>
            </div>
          </div>
          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-medium rounded-xl transition-all shadow-lg shadow-indigo-500/25"
          >
            <Plus size={18} />
            Add User
          </button>
        </motion.div>

        {/* Error */}
        {error && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass rounded-2xl p-6 border-red-500/30">
            <p className="text-red-400 text-sm">{error}</p>
          </motion.div>
        )}

        {/* Loading */}
        {loading && (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <UserSkeleton key={i} />
            ))}
          </div>
        )}

        {/* Empty State */}
        {!loading && !error && users.length === 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass rounded-2xl p-12 text-center"
          >
            <Users className="w-16 h-16 mx-auto mb-4 text-white/20" />
            <h3 className="text-lg font-semibold text-white mb-2">No Users Found</h3>
            <p className="text-white/50 mb-6">Add team members to get started.</p>
            <button
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-medium rounded-xl transition-all"
            >
              <Plus size={18} />
              Add First User
            </button>
          </motion.div>
        )}

        {/* Users List */}
        {!loading && users.length > 0 && (
          <div className="space-y-3">
            {users.map((u, i) => (
              <motion.div
                key={u._id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.03 * i }}
                className={`glass rounded-2xl p-5 transition-all ${!u.isActive ? 'opacity-60' : ''}`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-sm shrink-0">
                      {u.name?.charAt(0)?.toUpperCase() || '?'}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-white truncate">{u.name}</h3>
                        {!u.isActive && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-red-500/20 text-red-400">
                            Inactive
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 mt-0.5">
                        <span className="text-xs text-white/40 flex items-center gap-1 truncate">
                          <Mail size={10} /> {u.email}
                        </span>
                        {u.lastLogin && (
                          <span className="text-xs text-white/30 flex items-center gap-1 shrink-0">
                            <Clock size={10} />
                            {formatDistanceToNow(new Date(u.lastLogin), { addSuffix: true })}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <select
                      value={u.role}
                      onChange={(e) => handleRoleChange(u._id, e.target.value as UserRole)}
                      disabled={u._id === user?._id}
                      className={`text-xs px-3 py-1.5 rounded-full font-medium border-0 cursor-pointer focus:outline-none ${roleColors[u.role]} disabled:cursor-not-allowed`}
                    >
                      {roles.map((r) => (
                        <option key={r} value={r} className="bg-slate-900 text-white">
                          {r.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                        </option>
                      ))}
                    </select>

                    <button
                      onClick={() => handleToggleActive(u._id, !u.isActive)}
                      disabled={u._id === user?._id}
                      className={`p-2 rounded-xl transition-all disabled:opacity-30 disabled:cursor-not-allowed ${
                        u.isActive
                          ? 'text-emerald-400/70 hover:text-emerald-400 hover:bg-emerald-500/10'
                          : 'text-red-400/70 hover:text-red-400 hover:bg-red-500/10'
                      }`}
                      title={u.isActive ? 'Deactivate user' : 'Activate user'}
                    >
                      {u.isActive ? <UserCheck size={18} /> : <UserX size={18} />}
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}

        {/* Add User Modal */}
        <AnimatePresence>
          {showAddModal && (
            <AddUserModal
              onClose={() => setShowAddModal(false)}
              onSave={handleAddUser}
            />
          )}
        </AnimatePresence>
      </div>
    </AppLayout>
  );
}
