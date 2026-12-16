'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CalendarPlus, Loader2, Search, Stethoscope } from 'lucide-react';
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
import { Appointment, AppointmentStatus, Doctor, Patient } from '@/lib/types';

const STATUS_TABS: Array<{ value: string; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'BOOKED', label: 'Booked' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'CHECKED_IN', label: 'Checked In' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

function AppointmentsContent() {
  const { hasRole, user } = useAuth();
  const searchParams = useSearchParams();
  const canBook = hasRole('ADMIN', 'RECEPTION', 'DOCTOR');

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [q, setQ] = useState('');
  const [mineOnly, setMineOnly] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [bookedSlots, setBookedSlots] = useState<string[]>([]);
  const [form, setForm] = useState({
    patientId: '',
    doctorId: '',
    appointmentDate: new Date().toISOString().slice(0, 10),
    timeSlot: '10:30',
    reason: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [aptRes, patRes, docRes] = await Promise.all([
        api.get('/appointments', {
          params: {
            ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
            ...(q ? { q } : {}),
            ...(mineOnly ? { mine: 'true' } : {}),
          },
        }),
        api.get('/patients'),
        api.get('/doctors', { params: { active: 'true' } }),
      ]);
      setAppointments(aptRes.data.appointments);
      setPatients(patRes.data.patients);
      setDoctors(docRes.data.doctors);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load appointments'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, q, mineOnly]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const pid = searchParams.get('patientId');
    if (pid) {
      setForm((prev) => ({ ...prev, patientId: pid }));
    }
    if (searchParams.get('new') === '1' && canBook) {
      setModalOpen(true);
    }
  }, [searchParams, canBook]);

  // Fetch booked slots for selected doctor + date so UI highlights conflicts
  useEffect(() => {
    if (!modalOpen || !form.doctorId || !form.appointmentDate) {
      setBookedSlots([]);
      return;
    }
    api
      .get('/appointments', {
        params: { doctorId: form.doctorId, date: form.appointmentDate },
      })
      .then((res) => {
        const taken = (res.data.appointments as Appointment[])
          .filter((a) => a.status !== 'CANCELLED')
          .map((a) => a.timeSlot);
        setBookedSlots(taken);
      })
      .catch(() => setBookedSlots([]));
  }, [modalOpen, form.doctorId, form.appointmentDate]);

  const ALL_SLOTS = useMemo(
    () => [
      '09:00',
      '09:30',
      '10:00',
      '10:30',
      '11:00',
      '11:30',
      '12:00',
      '14:00',
      '14:30',
      '15:00',
      '15:30',
      '16:00',
      '16:30',
    ],
    []
  );

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const doc = doctors.find((d) => d.id === form.doctorId);
      await api.post('/appointments', {
        ...form,
        department: doc?.department,
      });
      toast.success('Appointment booked successfully');
      setModalOpen(false);
      setForm({ ...form, reason: '' });
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not book appointment'));
    } finally {
      setSaving(false);
    }
  };

  const transitionStatus = async (id: string, status: AppointmentStatus) => {
    try {
      await api.patch(`/appointments/${id}/status`, { status });
      toast.success(`Appointment marked ${status.replace('_', ' ')}`);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update status'));
    }
  };

  return (
    <AppShell
      title="OPD Appointments"
      subtitle="Schedule consultations, manage queue check-ins, and prevent slot conflicts"
      actions={
        canBook && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <CalendarPlus className="h-4 w-4 text-[#2bd4bd]" />
            Book Appointment
          </button>
        )
      }
    >
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {STATUS_TABS.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => setStatusFilter(t.value)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  statusFilter === t.value
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {user?.role === 'DOCTOR' && (
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 mr-2">
                <input
                  type="checkbox"
                  checked={mineOnly}
                  onChange={(e) => setMineOnly(e.target.checked)}
                  className="rounded border-slate-300"
                />
                My Appointments Only
              </label>
            )}
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search patient, UHID, doctor..."
                className="w-56 rounded-lg border border-slate-200 pl-8 pr-3 py-1.5 text-xs"
              />
            </div>
          </div>
        </div>

        {loading ? (
          <LoadingState />
        ) : appointments.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No appointments match your filter"
              description="Book a new OPD appointment or change the status filter above."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Date &amp; Slot</th>
                  <th className="px-4 py-3">Patient</th>
                  <th className="px-4 py-3">Doctor &amp; Dept</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {appointments.map((apt) => (
                  <tr key={apt.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 text-xs">
                      <p className="font-semibold text-slate-900">{apt.appointmentDate}</p>
                      <p className="font-mono text-teal-700">{apt.timeSlot}</p>
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/patients/${apt.patientId}`}
                        className="font-semibold text-slate-900 hover:text-teal-700"
                      >
                        {apt.patient?.fullName}
                      </Link>
                      <p className="text-xs font-mono text-slate-500">{apt.patient?.uhid}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">{apt.doctor?.name}</p>
                      <p className="text-xs text-slate-500">{apt.department}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 max-w-xs truncate">
                      {apt.reason}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={apt.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        {canBook && apt.status === 'BOOKED' && (
                          <button
                            type="button"
                            onClick={() => transitionStatus(apt.id, 'CONFIRMED')}
                            className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                          >
                            Confirm
                          </button>
                        )}
                        {canBook && (apt.status === 'BOOKED' || apt.status === 'CONFIRMED') && (
                          <button
                            type="button"
                            onClick={() => transitionStatus(apt.id, 'CHECKED_IN')}
                            className="rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-700 hover:bg-amber-100"
                          >
                            Check In
                          </button>
                        )}
                        {apt.status !== 'CANCELLED' && (
                          <Link
                            href={`/consultations/${apt.id}`}
                            className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800"
                          >
                            <Stethoscope className="h-3 w-3 text-[#2bd4bd]" />
                            {apt.status === 'COMPLETED' ? 'View Rx' : 'Consult'}
                          </Link>
                        )}
                        {canBook &&
                          apt.status !== 'COMPLETED' &&
                          apt.status !== 'CANCELLED' && (
                            <button
                              type="button"
                              onClick={() => setCancelTarget(apt)}
                              className="rounded-md border border-rose-200 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50"
                            >
                              Cancel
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
        title="Book OPD Appointment"
        subtitle="Double bookings for the same doctor, date, and time slot are blocked automatically."
      >
        <form onSubmit={handleBook} className="space-y-4">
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
                  {p.uhid} — {p.fullName} ({p.phone})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Doctor *</label>
            <select
              required
              value={form.doctorId}
              onChange={(e) => setForm({ ...form, doctorId: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">Select doctor...</option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} — {d.department} ({d.speciality})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Date *</label>
              <input
                type="date"
                required
                value={form.appointmentDate}
                onChange={(e) => setForm({ ...form, appointmentDate: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Time Slot *{' '}
                {bookedSlots.length > 0 && (
                  <span className="font-normal text-amber-700">
                    ({bookedSlots.length} booked)
                  </span>
                )}
              </label>
              <select
                value={form.timeSlot}
                onChange={(e) => setForm({ ...form, timeSlot: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {ALL_SLOTS.map((slot) => {
                  const isTaken = bookedSlots.includes(slot);
                  return (
                    <option key={slot} value={slot} disabled={isTaken}>
                      {slot} {isTaken ? '(Booked)' : ''}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Reason for Visit *</label>
            <textarea
              required
              rows={2}
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              placeholder="Chief complaint or follow-up details..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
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
              Confirm Booking
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Cancel OPD Appointment?"
        message={`Cancel appointment for ${cancelTarget?.patient?.fullName || 'this patient'} on ${cancelTarget?.appointmentDate} at ${cancelTarget?.timeSlot}? This frees the time slot for other bookings.`}
        confirmLabel="Cancel Appointment"
        loading={cancelling}
        onConfirm={async () => {
          if (!cancelTarget) return;
          setCancelling(true);
          await transitionStatus(cancelTarget.id, 'CANCELLED');
          setCancelling(false);
          setCancelTarget(null);
        }}
      />
    </AppShell>
  );
}

export default function AppointmentsPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <AppointmentsContent />
    </Suspense>
  );
}
