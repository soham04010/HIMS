'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { History, Loader2, Plus, ShieldCheck, Users } from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '@/components/layout/AppShell';
import {
  Card,
  ConfirmModal,
  EmptyState,
  LoadingState,
  Modal,
  StatusBadge,
} from '@/components/ui/primitives';
import { useAuth } from '@/context/AuthContext';
import api, { getErrorMessage } from '@/lib/api';
import { User, UserRole } from '@/lib/types';
import { formatDateTime } from '@/lib/utils';

interface AuditLogEntry {
  id: string;
  action: string;
  entity: string;
  entityId: string;
  details?: Record<string, unknown> | null;
  createdAt: string;
  user?: { id: string; name: string; email: string; role: UserRole } | null;
}

export default function AdminUsersPage() {
  const { hasRole } = useAuth();
  const isAdmin = hasRole('ADMIN');

  const [tab, setTab] = useState<'staff' | 'audit'>('staff');
  const [users, setUsers] = useState<User[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toggleTarget, setToggleTarget] = useState<User | null>(null);
  const [toggling, setToggling] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'RECEPTION' as UserRole,
  });

  const loadData = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const [usersRes, auditRes] = await Promise.all([
        api.get('/users'),
        api.get('/audit-logs'),
      ]);
      setUsers(usersRes.data.users);
      setAuditLogs(auditRes.data.logs);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load admin records'));
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/users', form);
      toast.success('Staff account created');
      setOpen(false);
      setForm({ name: '', email: '', password: '', role: 'RECEPTION' });
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create user'));
    } finally {
      setSaving(false);
    }
  };

  const toggleUser = async (id: string) => {
    setToggling(true);
    try {
      await api.patch(`/users/${id}/toggle`);
      toast.success('Account status updated');
      setToggleTarget(null);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update user'));
    } finally {
      setToggling(false);
    }
  };

  return (
    <AppShell
      title="Staff Governance & Audit Logs"
      subtitle="Provision hospital staff accounts (including Admins) and review audited overrides"
      allowedRoles={['ADMIN']}
      actions={
        isAdmin && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Plus className="h-4 w-4 text-[#2bd4bd]" />
            Add Staff User
          </button>
        )
      }
    >
      {!isAdmin ? (
        <Card className="p-8 text-center">
          <ShieldCheck className="mx-auto h-8 w-8 text-rose-500" />
          <p className="mt-2 text-sm font-semibold text-slate-900">
            Admin Authorization Required
          </p>
        </Card>
      ) : loading ? (
        <LoadingState />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTab('staff')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold ${
                tab === 'staff'
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Staff Accounts ({users.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('audit')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold ${
                tab === 'audit'
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <History className="h-3.5 w-3.5" />
              Audit Trail ({auditLogs.length})
            </button>
          </div>

          {tab === 'staff' ? (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Name</th>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td className="px-4 py-3 font-semibold text-slate-900">{u.name}</td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600">{u.email}</td>
                        <td className="px-4 py-3">
                          <StatusBadge status={u.role} />
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={u.active ? 'AVAILABLE' : 'CANCELLED'} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setToggleTarget(u)}
                            className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            {u.active ? 'Deactivate' : 'Activate'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          ) : (
            <Card className="overflow-hidden">
              {auditLogs.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    title="No audit events yet"
                    description="Sensitive actions such as Admin discharge due-overrides are logged here automatically."
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Timestamp</th>
                        <th className="px-4 py-3">Action</th>
                        <th className="px-4 py-3">Actor</th>
                        <th className="px-4 py-3">Entity</th>
                        <th className="px-4 py-3">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {auditLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-slate-50/60">
                          <td className="px-4 py-3 text-xs text-slate-600">
                            {formatDateTime(log.createdAt)}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs font-bold text-amber-700">
                            {log.action}
                          </td>
                          <td className="px-4 py-3 text-xs">
                            <span className="font-semibold text-slate-900">
                              {log.user?.name || 'System'}
                            </span>
                            {log.user?.role && (
                              <span className="block text-slate-500">{log.user.role}</span>
                            )}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-700">
                            {log.entity} ({log.entityId.slice(0, 8)}…)
                          </td>
                          <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                            {log.details ? JSON.stringify(log.details) : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          )}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Create Staff User">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Full Name *</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Email *</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Password *</label>
              <input
                type="password"
                minLength={6}
                required
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Role *</label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="RECEPTION">RECEPTION</option>
                <option value="DOCTOR">DOCTOR</option>
                <option value="BILLING">BILLING</option>
                <option value="ADMIN">ADMIN</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Create Account
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(toggleTarget)}
        onClose={() => setToggleTarget(null)}
        title={toggleTarget?.active ? 'Deactivate Staff Account?' : 'Activate Staff Account?'}
        message={`${toggleTarget?.active ? 'Deactivating' : 'Activating'} ${toggleTarget?.name || ''} (${toggleTarget?.role || ''}) will immediately ${toggleTarget?.active ? 'revoke' : 'restore'} their API and portal access.`}
        confirmLabel={toggleTarget?.active ? 'Deactivate' : 'Activate'}
        tone={toggleTarget?.active ? 'danger' : 'primary'}
        loading={toggling}
        onConfirm={() => {
          if (toggleTarget) return toggleUser(toggleTarget.id);
        }}
      />
    </AppShell>
  );
}
