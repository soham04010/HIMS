'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Edit3, Eye, Loader2, Search, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '@/components/layout/AppShell';
import { Card, EmptyState, LoadingState, Modal } from '@/components/ui/primitives';
import { useAuth } from '@/context/AuthContext';
import api, { getErrorMessage } from '@/lib/api';
import { Gender, Patient } from '@/lib/types';

const EMPTY_FORM = {
  fullName: '',
  age: '',
  dateOfBirth: '',
  gender: 'MALE' as Gender,
  bloodGroup: '',
  phone: '',
  email: '',
  address: '',
  emergencyContactName: '',
  emergencyContactPhone: '',
  allergies: '',
};

function PatientsContent() {
  const { hasRole } = useAuth();
  const searchParams = useSearchParams();
  const canEdit = hasRole('ADMIN', 'RECEPTION');

  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Patient | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadPatients = useCallback(async (query = '') => {
    setLoading(true);
    try {
      const res = await api.get('/patients', { params: query ? { q: query } : undefined });
      setPatients(res.data.patients);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load patients'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPatients();
  }, [loadPatients]);

  useEffect(() => {
    if (searchParams.get('new') === '1' && canEdit) {
      setEditing(null);
      setForm(EMPTY_FORM);
      setModalOpen(true);
    }
  }, [searchParams, canEdit]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (p: Patient) => {
    setEditing(p);
    setForm({
      fullName: p.fullName,
      age: String(p.age),
      dateOfBirth: p.dateOfBirth ? p.dateOfBirth.slice(0, 10) : '',
      gender: p.gender,
      bloodGroup: p.bloodGroup || '',
      phone: p.phone,
      email: p.email || '',
      address: p.address,
      emergencyContactName: p.emergencyContactName,
      emergencyContactPhone: p.emergencyContactPhone,
      allergies: p.allergies || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        age: Number(form.age),
        dateOfBirth: form.dateOfBirth || null,
        email: form.email || null,
        bloodGroup: form.bloodGroup || null,
        allergies: form.allergies || null,
      };
      if (editing) {
        await api.put(`/patients/${editing.id}`, payload);
        toast.success(`Updated patient ${editing.uhid}`);
      } else {
        const res = await api.post('/patients', payload);
        toast.success(`Registered patient with UHID: ${res.data.patient.uhid}`);
      }
      setModalOpen(false);
      await loadPatients(q);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save patient'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      title="Patient Registration & Records"
      subtitle="Search by UHID, name, or phone and access complete patient history"
      actions={
        canEdit && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <UserPlus className="h-4 w-4 text-[#2bd4bd]" />
            Register Patient
          </button>
        )
      }
    >
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadPatients(q);
            }}
            className="flex w-full max-w-md items-center gap-2"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search by UHID, full name, or phone..."
                className="w-full rounded-lg border border-slate-200 pl-9 pr-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Search
            </button>
          </form>
          <p className="text-xs text-slate-500">{patients.length} patient record(s)</p>
        </div>

        {loading ? (
          <LoadingState />
        ) : patients.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No patients found"
              description="Register a new patient to automatically generate their unique Hospital UHID."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">UHID</th>
                  <th className="px-4 py-3">Patient</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Emergency Contact</th>
                  <th className="px-4 py-3">Activity</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {patients.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 font-mono text-xs font-bold text-teal-700">
                      {p.uhid}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{p.fullName}</p>
                      <p className="text-xs text-slate-500">
                        {p.age} yrs • {p.gender} {p.bloodGroup ? `• ${p.bloodGroup}` : ''}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">{p.phone}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <span className="font-medium text-slate-800">{p.emergencyContactName}</span>
                      <span className="block">{p.emergencyContactPhone}</span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {p._count?.appointments ?? 0} OPD • {p._count?.admissions ?? 0} IPD •{' '}
                      {p._count?.bills ?? 0} Bills
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Link
                          href={`/patients/${p.id}`}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Profile
                        </Link>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Edit
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Patient (${editing.uhid})` : 'Register New Patient'}
        subtitle="UHID is auto-generated on registration."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">Full Name *</label>
              <input
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Age (Years) *</label>
              <input
                type="number"
                min={0}
                max={130}
                required
                value={form.age}
                onChange={(e) => setForm({ ...form, age: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Date of Birth</label>
              <input
                type="date"
                value={form.dateOfBirth}
                onChange={(e) => {
                  const dob = e.target.value;
                  let computedAge = form.age;
                  if (dob) {
                    const birth = new Date(dob);
                    if (!Number.isNaN(birth.getTime())) {
                      const diff = Math.floor((Date.now() - birth.getTime()) / (365.25 * 24 * 60 * 60 * 1000));
                      if (diff >= 0 && diff <= 130) computedAge = String(diff);
                    }
                  }
                  setForm({ ...form, dateOfBirth: dob, age: computedAge });
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Gender *</label>
              <select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value as Gender })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
                <option value="OTHER">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Blood Group</label>
              <input
                placeholder="e.g. O+"
                value={form.bloodGroup}
                onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Phone *</label>
              <input
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">Address *</label>
              <input
                required
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Emergency Contact Name *
              </label>
              <input
                required
                value={form.emergencyContactName}
                onChange={(e) => setForm({ ...form, emergencyContactName: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Emergency Contact Phone *
              </label>
              <input
                required
                value={form.emergencyContactPhone}
                onChange={(e) => setForm({ ...form, emergencyContactPhone: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">Known Allergies</label>
              <input
                placeholder="e.g. Penicillin, Sulfa drugs"
                value={form.allergies}
                onChange={(e) => setForm({ ...form, allergies: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {editing ? 'Save Changes' : 'Register Patient'}
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}

export default function PatientsPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <PatientsContent />
    </Suspense>
  );
}
