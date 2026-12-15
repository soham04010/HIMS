'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, Plus, Receipt, Search } from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '@/components/layout/AppShell';
import { Card, EmptyState, LoadingState, Modal, StatusBadge } from '@/components/ui/primitives';
import { useAuth } from '@/context/AuthContext';
import api, { getErrorMessage } from '@/lib/api';
import { Admission, Bill, Patient } from '@/lib/types';
import { formatCurrency, formatDateTime } from '@/lib/utils';

export default function BillingListPage() {
  const { hasRole } = useAuth();
  const router = useRouter();
  const canEdit = hasRole('ADMIN', 'BILLING', 'RECEPTION');

  const [bills, setBills] = useState<Bill[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [admissions, setAdmissions] = useState<Admission[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [q, setQ] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    patientId: '',
    admissionId: '',
    taxPercent: '0',
    discount: '0',
    notes: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [billsRes, patRes, admRes] = await Promise.all([
        api.get('/bills', {
          params: {
            ...(statusFilter !== 'ALL' ? { paymentStatus: statusFilter } : {}),
            ...(q ? { q } : {}),
          },
        }),
        api.get('/patients'),
        api.get('/admissions', { params: { status: 'ADMITTED' } }),
      ]);
      setBills(billsRes.data.bills);
      setPatients(patRes.data.patients);
      setAdmissions(admRes.data.admissions);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load bills'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, q]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.post('/bills', {
        patientId: form.patientId,
        admissionId: form.admissionId || null,
        discount: Number(form.discount || 0),
        taxPercent: Number(form.taxPercent || 0),
        notes: form.notes || null,
      });
      toast.success(`Created bill ${res.data.bill.billNumber}`);
      setCreateOpen(false);
      router.push(`/billing/${res.data.bill.id}`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create bill'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      title="Billing & Payments"
      subtitle="Itemised invoices, tax/discount calculations, and payment ledger"
      actions={
        canEdit && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Plus className="h-4 w-4 text-[#2bd4bd]" />
            New Bill
          </button>
        )
      }
    >
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {['ALL', 'UNPAID', 'PARTIALLY_PAID', 'PAID'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  statusFilter === st
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {st.replace('_', ' ')}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search bill #, UHID, patient..."
              className="w-60 rounded-lg border border-slate-200 pl-8 pr-3 py-1.5 text-xs"
            />
          </div>
        </div>

        {loading ? (
          <LoadingState />
        ) : bills.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No bills found"
              description="Bills are created automatically on IPD admission or manually via New Bill."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Bill #</th>
                  <th className="px-4 py-3">Patient</th>
                  <th className="px-4 py-3">Context</th>
                  <th className="px-4 py-3">Grand Total</th>
                  <th className="px-4 py-3">Paid</th>
                  <th className="px-4 py-3">Balance</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bills.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 font-mono text-xs font-bold text-slate-900">
                      {b.billNumber}
                      <span className="block font-sans font-normal text-[11px] text-slate-400">
                        {formatDateTime(b.createdAt)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{b.patient?.fullName}</p>
                      <p className="text-xs font-mono text-slate-500">{b.patient?.uhid}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {b.admission?.bed
                        ? `IPD (${b.admission.bed.wardName} / ${b.admission.bed.bedNumber})`
                        : 'OPD / General'}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-slate-800">
                      {formatCurrency(b.grandTotal)}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-emerald-700">
                      {formatCurrency(b.paidAmount)}
                    </td>
                    <td className="px-4 py-3 text-xs font-bold text-rose-700">
                      {formatCurrency(b.balance)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={b.paymentStatus} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/billing/${b.id}`}
                        className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                      >
                        <Receipt className="h-3.5 w-3.5 text-[#2bd4bd]" />
                        Open
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create New Bill">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Patient *</label>
            <select
              required
              value={form.patientId}
              onChange={(e) => setForm({ ...form, patientId: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">Select patient...</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.uhid} — {p.fullName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Link Active IPD Admission (Optional)
            </label>
            <select
              value={form.admissionId}
              onChange={(e) => setForm({ ...form, admissionId: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">None (OPD / Direct Bill)</option>
              {admissions
                .filter((a) => !form.patientId || a.patientId === form.patientId)
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.patient?.fullName} — {a.bed?.bedNumber} ({a.bed?.wardName})
                  </option>
                ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Discount (INR)</label>
              <input
                type="number"
                min={0}
                value={form.discount}
                onChange={(e) => setForm({ ...form, discount: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Tax (%)</label>
              <input
                type="number"
                min={0}
                max={50}
                value={form.taxPercent}
                onChange={(e) => setForm({ ...form, taxPercent: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Notes</label>
            <input
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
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
              Create Bill
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
