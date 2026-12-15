'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Clock, Edit3, Loader2, Plus, Stethoscope } from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '@/components/layout/AppShell';
import { Card, EmptyState, LoadingState, Modal, StatusBadge } from '@/components/ui/primitives';
import { useAuth } from '@/context/AuthContext';
import api, { getErrorMessage } from '@/lib/api';
import { Doctor } from '@/lib/types';
import { formatCurrency } from '@/lib/utils';

const DEFAULT_FORM = {
  name: '',
  department: 'General Medicine',
  speciality: '',
  qualification: '',
  phone: '',
  consultationFee: '600',
  days: 'Mon, Tue, Wed, Thu, Fri',
  startTime: '09:00',
  endTime: '17:00',
  slotMinutes: '30',
  active: true,
};

export default function DoctorsPage() {
  const { hasRole } = useAuth();
  const isAdmin = hasRole('ADMIN');

  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Doctor | null>(null);
  const [form, setForm] = useState(DEFAULT_FORM);
  const [saving, setSaving] = useState(false);

  const loadDoctors = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/doctors');
      setDoctors(res.data.doctors);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load doctors'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDoctors();
  }, [loadDoctors]);

  const openCreate = () => {
    setEditing(null);
    setForm(DEFAULT_FORM);
    setModalOpen(true);
  };

  const openEdit = (d: Doctor) => {
    setEditing(d);
    setForm({
      name: d.name,
      department: d.department,
      speciality: d.speciality,
      qualification: d.qualification || '',
      phone: d.phone || '',
      consultationFee: String(d.consultationFee),
      days: d.availability.days.join(', '),
      startTime: d.availability.startTime,
      endTime: d.availability.endTime,
      slotMinutes: String(d.availability.slotMinutes),
      active: d.active,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        department: form.department,
        speciality: form.speciality,
        qualification: form.qualification || null,
        phone: form.phone || null,
        consultationFee: Number(form.consultationFee),
        availability: {
          days: form.days
            .split(',')
            .map((d) => d.trim())
            .filter(Boolean),
          startTime: form.startTime,
          endTime: form.endTime,
          slotMinutes: Number(form.slotMinutes),
        },
        active: form.active,
      };
      if (editing) {
        await api.put(`/doctors/${editing.id}`, payload);
        toast.success('Doctor profile updated');
      } else {
        await api.post('/doctors', payload);
        toast.success('Doctor profile added');
      }
      setModalOpen(false);
      await loadDoctors();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save doctor'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      title="Doctors & Specialities"
      subtitle="Clinical departments, consultation fees, and OPD schedules"
      actions={
        isAdmin && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Plus className="h-4 w-4 text-[#2bd4bd]" />
            Add Doctor
          </button>
        )
      }
    >
      {loading ? (
        <LoadingState />
      ) : doctors.length === 0 ? (
        <EmptyState
          title="No doctors configured"
          description="Add a doctor profile to start accepting OPD bookings and IPD admissions."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {doctors.map((doc) => (
            <Card key={doc.id} className="p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                      <Stethoscope className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900">{doc.name}</h3>
                      <p className="text-xs font-medium text-teal-700">{doc.department}</p>
                    </div>
                  </div>
                  <StatusBadge status={doc.active ? 'CONFIRMED' : 'CANCELLED'} className="text-[10px]" />
                </div>

                <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                  <p>
                    <span className="font-semibold text-slate-800">Speciality:</span> {doc.speciality}
                  </p>
                  {doc.qualification && (
                    <p>
                      <span className="font-semibold text-slate-800">Qualification:</span>{' '}
                      {doc.qualification}
                    </p>
                  )}
                  <p>
                    <span className="font-semibold text-slate-800">OPD Fee:</span>{' '}
                    {formatCurrency(doc.consultationFee)}
                  </p>
                  <p className="flex items-center gap-1.5 pt-1 text-slate-500">
                    <Clock className="h-3.5 w-3.5 text-slate-400" />
                    {doc.availability.days.join(', ')} ({doc.availability.startTime}–
                    {doc.availability.endTime})
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                <span>
                  {doc._count?.appointments ?? 0} OPD • {doc._count?.admissions ?? 0} IPD
                </span>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => openEdit(doc)}
                    className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-teal-700"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Doctor Profile' : 'Add Doctor Profile'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">Doctor Name *</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Department *</label>
              <input
                required
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Speciality *</label>
              <input
                required
                value={form.speciality}
                onChange={(e) => setForm({ ...form, speciality: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Qualification</label>
              <input
                value={form.qualification}
                onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Consultation Fee (INR)</label>
              <input
                type="number"
                min={0}
                required
                value={form.consultationFee}
                onChange={(e) => setForm({ ...form, consultationFee: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">
                Available Days (comma-separated)
              </label>
              <input
                required
                value={form.days}
                onChange={(e) => setForm({ ...form, days: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Start Time</label>
              <input
                type="time"
                required
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">End Time</label>
              <input
                type="time"
                required
                value={form.endTime}
                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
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
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {editing ? 'Update Doctor' : 'Create Doctor'}
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
