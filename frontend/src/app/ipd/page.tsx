'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  BedDouble,
  CreditCard,
  Loader2,
  Plus,
  UserCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '@/components/layout/AppShell';
import { Card, EmptyState, LoadingState, Modal, StatusBadge } from '@/components/ui/primitives';
import { useAuth } from '@/context/AuthContext';
import api, { getErrorMessage } from '@/lib/api';
import { Admission, Bed, BedStatus, BedType, Doctor, Patient } from '@/lib/types';
import { formatCurrency, formatDateTime } from '@/lib/utils';

function IpdContent() {
  const { hasRole } = useAuth();
  const searchParams = useSearchParams();
  const canAdmit = hasRole('ADMIN', 'RECEPTION', 'DOCTOR');
  const canManageBeds = hasRole('ADMIN', 'RECEPTION');
  const isAdmin = hasRole('ADMIN');

  const [beds, setBeds] = useState<Bed[]>([]);
  const [admissions, setAdmissions] = useState<Admission[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [bedStatusFilter, setBedStatusFilter] = useState('ALL');

  const nowLocalInput = () => {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  // Admit Modal
  const [admitOpen, setAdmitOpen] = useState(false);
  const [admitSaving, setAdmitSaving] = useState(false);
  const [admitForm, setAdmitForm] = useState({
    patientId: '',
    doctorId: '',
    bedId: '',
    department: 'General Medicine',
    admittedAt: nowLocalInput(),
    reason: '',
    autoAddInitialBedCharge: false,
  });

  // Add Bed Modal (Admin)
  const [bedOpen, setBedOpen] = useState(false);
  const [bedSaving, setBedSaving] = useState(false);
  const [bedForm, setBedForm] = useState({
    wardName: 'General Ward A',
    roomNumber: '103',
    bedNumber: '',
    bedType: 'GENERAL' as BedType,
    dailyRate: '1500',
  });

  // Discharge Modal
  const [dischargeTarget, setDischargeTarget] = useState<Admission | null>(null);
  const [dischargeSaving, setDischargeSaving] = useState(false);
  const [dischargeForm, setDischargeForm] = useState({
    dischargeAt: nowLocalInput(),
    finalDiagnosis: '',
    summary: '',
    advice: '',
    followUpDate: '',
    overrideDue: false,
    overrideReason: '',
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [bedsRes, admRes, patRes, docRes] = await Promise.all([
        api.get('/beds'),
        api.get('/admissions'),
        api.get('/patients'),
        api.get('/doctors', { params: { active: 'true' } }),
      ]);
      setBeds(bedsRes.data.beds);
      setAdmissions(admRes.data.admissions);
      setPatients(patRes.data.patients);
      setDoctors(docRes.data.doctors);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load IPD & bed data'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    const pid = searchParams.get('admitPatientId');
    const did = searchParams.get('doctorId');
    if (pid && canAdmit) {
      setAdmitForm((prev) => ({
        ...prev,
        patientId: pid,
        doctorId: did || prev.doctorId,
      }));
      setAdmitOpen(true);
    }
  }, [searchParams, canAdmit]);

  const availableBeds = useMemo(() => beds.filter((b) => b.status === 'AVAILABLE'), [beds]);

  const bedsByWard = useMemo(() => {
    const filtered = beds.filter(
      (b) => bedStatusFilter === 'ALL' || b.status === bedStatusFilter
    );
    const groups: Record<string, Bed[]> = {};
    for (const b of filtered) {
      if (!groups[b.wardName]) groups[b.wardName] = [];
      groups[b.wardName].push(b);
    }
    return groups;
  }, [beds, bedStatusFilter]);

  const activeAdmissions = useMemo(
    () => admissions.filter((a) => a.status === 'ADMITTED'),
    [admissions]
  );

  const handleAdmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdmitSaving(true);
    try {
      await api.post('/admissions', admitForm);
      toast.success('Patient admitted and bed allocated (Occupied)');
      setAdmitOpen(false);
      setAdmitForm({
        patientId: '',
        doctorId: '',
        bedId: '',
        department: 'General Medicine',
        admittedAt: nowLocalInput(),
        reason: '',
        autoAddInitialBedCharge: false,
      });
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Admission failed'));
    } finally {
      setAdmitSaving(false);
    }
  };

  const handleBedStatusChange = async (bedId: string, status: BedStatus) => {
    try {
      await api.patch(`/beds/${bedId}/status`, { status });
      toast.success(`Bed marked ${status}`);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not change bed status'));
    }
  };

  const handleCreateBed = async (e: React.FormEvent) => {
    e.preventDefault();
    setBedSaving(true);
    try {
      await api.post('/beds', {
        ...bedForm,
        dailyRate: Number(bedForm.dailyRate),
      });
      toast.success(`Added bed ${bedForm.bedNumber}`);
      setBedOpen(false);
      setBedForm({ ...bedForm, bedNumber: '' });
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to add bed'));
    } finally {
      setBedSaving(false);
    }
  };

  const openDischargeModal = async (adm: Admission) => {
    try {
      const res = await api.get(`/admissions/${adm.id}`);
      setDischargeTarget(res.data.admission);
      setDischargeForm({
        dischargeAt: nowLocalInput(),
        finalDiagnosis: '',
        summary: '',
        advice: '',
        followUpDate: '',
        overrideDue: false,
        overrideReason: '',
      });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load admission billing status'));
    }
  };

  const targetPendingBalance = useMemo(() => {
    if (!dischargeTarget?.bills?.length) return 0;
    return (
      Math.round(dischargeTarget.bills.reduce((s, b) => s + b.balance, 0) * 100) / 100
    );
  }, [dischargeTarget]);

  const handleDischarge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dischargeTarget) return;
    setDischargeSaving(true);
    try {
      await api.post('/discharges', {
        admissionId: dischargeTarget.id,
        dischargeAt: dischargeForm.dischargeAt || undefined,
        finalDiagnosis: dischargeForm.finalDiagnosis,
        summary: dischargeForm.summary,
        advice: dischargeForm.advice,
        followUpDate: dischargeForm.followUpDate || null,
        overrideDue: dischargeForm.overrideDue,
        overrideReason: dischargeForm.overrideReason || null,
      });
      toast.success('Patient discharged and bed released to Available');
      setDischargeTarget(null);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Discharge blocked'));
    } finally {
      setDischargeSaving(false);
    }
  };

  return (
    <AppShell
      title="IPD Admissions & Bed Management"
      subtitle="Live ward occupancy board, patient admissions, and discharge workflow"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <button
              type="button"
              onClick={() => setBedOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <BedDouble className="h-4 w-4 text-teal-600" />
              Add Bed
            </button>
          )}
          {canAdmit && (
            <button
              type="button"
              onClick={() => setAdmitOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Plus className="h-4 w-4 text-[#2bd4bd]" />
              Admit Patient
            </button>
          )}
        </div>
      }
    >
      {loading ? (
        <LoadingState />
      ) : (
        <div className="space-y-8">
          {/* Active Inpatients */}
          <Card className="overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-4 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Current Inpatients ({activeAdmissions.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Manage running IPD charges or initiate discharge once billing is settled.
                </p>
              </div>
            </div>

            {activeAdmissions.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No active inpatients"
                  description="Click Admit Patient to assign an available bed."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Patient</th>
                      <th className="px-4 py-3">Ward / Bed</th>
                      <th className="px-4 py-3">Doctor &amp; Reason</th>
                      <th className="px-4 py-3">Admitted</th>
                      <th className="px-4 py-3">Billing Balance</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeAdmissions.map((adm) => {
                      const mainBill = adm.bills?.[0];
                      return (
                        <tr key={adm.id} className="hover:bg-slate-50/60">
                          <td className="px-4 py-3">
                            <Link
                              href={`/patients/${adm.patientId}`}
                              className="font-semibold text-slate-900 hover:text-teal-700"
                            >
                              {adm.patient?.fullName}
                            </Link>
                            <p className="text-xs font-mono text-slate-500">{adm.patient?.uhid}</p>
                          </td>
                          <td className="px-4 py-3">
                            <span className="font-bold text-slate-900">{adm.bed?.bedNumber}</span>
                            <span className="block text-xs text-slate-500">{adm.bed?.wardName}</span>
                          </td>
                          <td className="px-4 py-3 text-xs">
                            <p className="font-semibold text-slate-800">{adm.doctor?.name}</p>
                            <p className="text-slate-500 max-w-xs truncate">{adm.reason}</p>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">
                            {formatDateTime(adm.admittedAt)}
                          </td>
                          <td className="px-4 py-3">
                            {mainBill ? (
                              <div className="space-y-0.5">
                                <StatusBadge status={mainBill.paymentStatus} />
                                <p className="text-xs font-semibold text-slate-800">
                                  Due: {formatCurrency(mainBill.balance)}
                                </p>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400">No bill</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              {mainBill && hasRole('ADMIN', 'RECEPTION', 'BILLING') && (
                                <Link
                                  href={`/billing/${mainBill.id}`}
                                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                                >
                                  <CreditCard className="h-3.5 w-3.5" />
                                  Bill
                                </Link>
                              )}
                              <button
                                type="button"
                                onClick={() => openDischargeModal(adm)}
                                className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                              >
                                <UserCheck className="h-3.5 w-3.5 text-[#2bd4bd]" />
                                Discharge
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* Visual Ward & Bed Matrix */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">Ward &amp; Bed Matrix</h2>
                <p className="text-xs text-slate-500">
                  Occupied beds cannot be reassigned until the patient is discharged.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {['ALL', 'AVAILABLE', 'OCCUPIED', 'CLEANING', 'MAINTENANCE'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setBedStatusFilter(st)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                      bedStatusFilter === st
                        ? 'bg-slate-900 text-white'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {Object.entries(bedsByWard).map(([wardName, wardBeds]) => (
              <Card key={wardName} className="p-5">
                <h3 className="text-sm font-bold text-slate-900 mb-3">{wardName}</h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {wardBeds.map((bed) => {
                    const occupant = bed.admissions?.[0];
                    return (
                      <div
                        key={bed.id}
                        className={`rounded-xl border p-4 transition-colors ${
                          bed.status === 'AVAILABLE'
                            ? 'border-emerald-200 bg-emerald-50/40'
                            : bed.status === 'OCCUPIED'
                              ? 'border-rose-200 bg-rose-50/40'
                              : 'border-slate-200 bg-slate-50/60'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <BedDouble className="h-4 w-4 text-slate-700" />
                            <div>
                              <p className="text-sm font-bold text-slate-900">{bed.bedNumber}</p>
                              <p className="text-[11px] text-slate-500">
                                Room {bed.roomNumber} • {bed.bedType.replace('_', ' ')}
                              </p>
                            </div>
                          </div>
                          <StatusBadge status={bed.status} className="text-[10px]" />
                        </div>

                        <p className="mt-2 text-xs font-semibold text-slate-700">
                          {formatCurrency(bed.dailyRate)} / day
                        </p>

                        {occupant ? (
                          <div className="mt-2 rounded-md bg-white/80 p-2 text-xs border border-rose-100">
                            <p className="font-semibold text-slate-900">{occupant.patient.fullName}</p>
                            <p className="font-mono text-[11px] text-slate-500">
                              {occupant.patient.uhid}
                            </p>
                          </div>
                        ) : (
                          canManageBeds && (
                            <div className="mt-3 flex items-center gap-1.5">
                              <select
                                value={bed.status}
                                onChange={(e) =>
                                  handleBedStatusChange(bed.id, e.target.value as BedStatus)
                                }
                                className="w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700"
                              >
                                <option value="AVAILABLE">Set Available</option>
                                <option value="CLEANING">Set Cleaning</option>
                                <option value="MAINTENANCE">Set Maintenance</option>
                              </select>
                            </div>
                          )
                        )}
                      </div>
                    );
                  })}
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Admit Patient Modal */}
      <Modal
        open={admitOpen}
        onClose={() => setAdmitOpen(false)}
        title="Admit Patient (IPD)"
        subtitle="Select an available bed; occupied or maintenance beds cannot be assigned."
      >
        <form onSubmit={handleAdmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Patient *</label>
            <select
              required
              value={admitForm.patientId}
              onChange={(e) => setAdmitForm({ ...admitForm, patientId: e.target.value })}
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Attending Doctor *</label>
              <select
                required
                value={admitForm.doctorId}
                onChange={(e) => {
                  const d = doctors.find((doc) => doc.id === e.target.value);
                  setAdmitForm({
                    ...admitForm,
                    doctorId: e.target.value,
                    department: d?.department || admitForm.department,
                  });
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Select doctor...</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.department})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Department *</label>
              <input
                required
                value={admitForm.department}
                onChange={(e) => setAdmitForm({ ...admitForm, department: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Allocate Available Bed * ({availableBeds.length} available)
            </label>
            <select
              required
              value={admitForm.bedId}
              onChange={(e) => setAdmitForm({ ...admitForm, bedId: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">Select an available bed...</option>
              {availableBeds.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.wardName} — {b.bedNumber} ({b.bedType}, {formatCurrency(b.dailyRate)}/day)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Admission Date &amp; Time *
            </label>
            <input
              type="datetime-local"
              required
              value={admitForm.admittedAt}
              onChange={(e) => setAdmitForm({ ...admitForm, admittedAt: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Reason for Admission *
            </label>
            <textarea
              required
              rows={2}
              value={admitForm.reason}
              onChange={(e) => setAdmitForm({ ...admitForm, reason: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAdmitOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={admitSaving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {admitSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Confirm Admission
            </button>
          </div>
        </form>
      </Modal>

      {/* Discharge Modal with Final Bill Check & Audited Admin Override */}
      <Modal
        open={Boolean(dischargeTarget)}
        onClose={() => setDischargeTarget(null)}
        title={`Discharge Patient — ${dischargeTarget?.patient?.fullName || ''}`}
        subtitle={
          dischargeTarget
            ? `Bed ${dischargeTarget.bed?.bedNumber} will be released to Available upon discharge.`
            : undefined
        }
        maxWidth="max-w-2xl"
      >
        {dischargeTarget && (
          <form onSubmit={handleDischarge} className="space-y-4">
            {/* Billing Check Banner */}
            <div
              className={`rounded-xl border p-4 ${
                targetPendingBalance > 0
                  ? 'border-rose-200 bg-rose-50'
                  : 'border-emerald-200 bg-emerald-50'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Final Billing Clearance Check
                  </p>
                  <p className="mt-1 text-sm font-bold text-slate-900">
                    Outstanding Balance: {formatCurrency(targetPendingBalance)}
                  </p>
                </div>
                {dischargeTarget.bills?.[0] && hasRole('ADMIN', 'RECEPTION', 'BILLING') && (
                  <Link
                    href={`/billing/${dischargeTarget.bills[0].id}`}
                    className="rounded-lg bg-white border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    Open Bill ({dischargeTarget.bills[0].billNumber}) →
                  </Link>
                )}
              </div>

              {targetPendingBalance > 0 && (
                <div className="mt-3 space-y-2 border-t border-rose-200 pt-3">
                  <p className="flex items-center gap-1.5 text-xs font-medium text-rose-800">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    Discharge is blocked while dues remain unpaid. Settle the bill first
                    {isAdmin ? ' or apply an audited Admin override below.' : '.'}
                  </p>

                  {isAdmin && (
                    <div className="space-y-2 rounded-lg bg-white/80 p-3 border border-rose-200">
                      <label className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                        <input
                          type="checkbox"
                          checked={dischargeForm.overrideDue}
                          onChange={(e) =>
                            setDischargeForm({ ...dischargeForm, overrideDue: e.target.checked })
                          }
                        />
                        Admin Override: Allow discharge with pending balance
                      </label>
                      {dischargeForm.overrideDue && (
                        <input
                          required
                          placeholder="Mandatory audit reason (min 5 chars)..."
                          value={dischargeForm.overrideReason}
                          onChange={(e) =>
                            setDischargeForm({ ...dischargeForm, overrideReason: e.target.value })
                          }
                          className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs"
                        />
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Discharge Date &amp; Time *
                </label>
                <input
                  type="datetime-local"
                  required
                  value={dischargeForm.dischargeAt}
                  onChange={(e) =>
                    setDischargeForm({ ...dischargeForm, dischargeAt: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Final Diagnosis *</label>
                <input
                  required
                  value={dischargeForm.finalDiagnosis}
                  onChange={(e) =>
                    setDischargeForm({ ...dischargeForm, finalDiagnosis: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Clinical Discharge Summary *
              </label>
              <textarea
                required
                rows={3}
                value={dischargeForm.summary}
                onChange={(e) => setDischargeForm({ ...dischargeForm, summary: e.target.value })}
                placeholder="Course in hospital, procedures done, condition at discharge..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Discharge Advice &amp; Medications *
                </label>
                <textarea
                  required
                  rows={2}
                  value={dischargeForm.advice}
                  onChange={(e) => setDischargeForm({ ...dischargeForm, advice: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Follow-Up Date</label>
                <input
                  type="date"
                  value={dischargeForm.followUpDate}
                  onChange={(e) =>
                    setDischargeForm({ ...dischargeForm, followUpDate: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDischargeTarget(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={dischargeSaving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
              >
                {dischargeSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Finalize Discharge &amp; Release Bed
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Admin Add Bed Modal */}
      <Modal open={bedOpen} onClose={() => setBedOpen(false)} title="Add Hospital Bed">
        <form onSubmit={handleCreateBed} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">Ward Name *</label>
              <input
                required
                value={bedForm.wardName}
                onChange={(e) => setBedForm({ ...bedForm, wardName: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Room Number *</label>
              <input
                required
                value={bedForm.roomNumber}
                onChange={(e) => setBedForm({ ...bedForm, roomNumber: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Bed Number *</label>
              <input
                required
                placeholder="e.g. GW-103-A"
                value={bedForm.bedNumber}
                onChange={(e) => setBedForm({ ...bedForm, bedNumber: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Bed Type *</label>
              <select
                value={bedForm.bedType}
                onChange={(e) => setBedForm({ ...bedForm, bedType: e.target.value as BedType })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="GENERAL">GENERAL</option>
                <option value="SEMI_PRIVATE">SEMI_PRIVATE</option>
                <option value="PRIVATE">PRIVATE</option>
                <option value="ICU">ICU</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Daily Rate (INR) *</label>
              <input
                type="number"
                min={0}
                required
                value={bedForm.dailyRate}
                onChange={(e) => setBedForm({ ...bedForm, dailyRate: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setBedOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={bedSaving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
            >
              {bedSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Create Bed
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}

export default function IpdPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <IpdContent />
    </Suspense>
  );
}
