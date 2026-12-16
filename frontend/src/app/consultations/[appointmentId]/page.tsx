'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, BedDouble, CheckCircle2, Download, Loader2, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '@/components/layout/AppShell';
import { Card, LoadingState, StatusBadge } from '@/components/ui/primitives';
import { useAuth } from '@/context/AuthContext';
import api, { getErrorMessage } from '@/lib/api';
import { downloadPrescriptionPdf } from '@/lib/pdf';
import { Appointment, Consultation, PrescriptionItem } from '@/lib/types';

export default function ConsultationPage() {
  const params = useParams<{ appointmentId: string }>();
  const router = useRouter();
  const { hasRole } = useAuth();
  const canEdit = hasRole('ADMIN', 'DOCTOR');

  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const [consultation, setConsultation] = useState<Consultation | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [vitals, setVitals] = useState({ bp: '', pulse: '', temp: '', spo2: '', weight: '' });
  const [symptoms, setSymptoms] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [notes, setNotes] = useState('');
  const [advice, setAdvice] = useState('');
  const [prescription, setPrescription] = useState<PrescriptionItem[]>([
    { medicine: '', dosage: '', frequency: '1-0-1', duration: '5 days', instructions: 'After food' },
  ]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/consultations/appointment/${params.appointmentId}`);
      const apt: Appointment = res.data.appointment;
      setAppointment(apt);
      setConsultation(res.data.consultation || null);

      if (res.data.consultation) {
        const c = res.data.consultation;
        setVitals({
          bp: c.vitals?.bp || '',
          pulse: c.vitals?.pulse || '',
          temp: c.vitals?.temp || '',
          spo2: c.vitals?.spo2 || '',
          weight: c.vitals?.weight || '',
        });
        setSymptoms(c.symptoms || '');
        setDiagnosis(c.diagnosis || '');
        setNotes(c.notes || '');
        setAdvice(c.advice || '');
        if (Array.isArray(c.prescription) && c.prescription.length > 0) {
          setPrescription(c.prescription);
        }
      } else {
        setSymptoms(apt.reason || '');
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load consultation'));
    } finally {
      setLoading(false);
    }
  }, [params.appointmentId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const addRxRow = () => {
    setPrescription([
      ...prescription,
      { medicine: '', dosage: '', frequency: '1-0-1', duration: '5 days', instructions: '' },
    ]);
  };

  const updateRxRow = (idx: number, field: keyof PrescriptionItem, value: string) => {
    const next = [...prescription];
    next[idx] = { ...next[idx], [field]: value };
    setPrescription(next);
  };

  const removeRxRow = (idx: number) => {
    setPrescription(prescription.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    setSaving(true);
    try {
      const cleanedRx = prescription.filter((item) => item.medicine.trim() !== '');
      await api.post('/consultations', {
        appointmentId: params.appointmentId,
        vitals,
        symptoms,
        diagnosis,
        notes,
        advice,
        prescription: cleanedRx,
        markCompleted: true,
      });
      toast.success('Consultation saved & appointment marked COMPLETED');
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save consultation'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      title="Clinical Consultation"
      subtitle="Record symptoms, diagnosis, visit notes, and prescription"
      actions={
        <div className="flex flex-wrap gap-2">
          <Link
            href="/appointments"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to OPD
          </Link>
          {appointment && consultation && (
            <button
              type="button"
              onClick={() => downloadPrescriptionPdf(appointment, consultation)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Download Rx PDF
            </button>
          )}
          {appointment && hasRole('ADMIN', 'RECEPTION', 'DOCTOR') && (
            <button
              type="button"
              onClick={() => router.push(`/ipd?admitPatientId=${appointment.patientId}&doctorId=${appointment.doctorId}`)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
            >
              <BedDouble className="h-3.5 w-3.5" />
              Admit to IPD
            </button>
          )}
        </div>
      }
    >
      {loading || !appointment ? (
        <LoadingState />
      ) : (
        <div className="space-y-6">
          {/* Patient & Visit Header */}
          <Card className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="text-lg font-bold text-slate-900">
                    {appointment.patient?.fullName}
                  </h2>
                  <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-teal-700">
                    {appointment.patient?.uhid}
                  </span>
                  <StatusBadge status={appointment.status} />
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  {appointment.patient?.age} yrs • {appointment.patient?.gender} • Phone:{' '}
                  {appointment.patient?.phone}
                  {appointment.patient?.allergies && (
                    <span className="ml-2 font-semibold text-rose-700">
                      • Allergies: {appointment.patient.allergies}
                    </span>
                  )}
                </p>
              </div>

              <div className="text-right text-xs text-slate-600">
                <p className="font-semibold text-slate-900">{appointment.doctor?.name}</p>
                <p>
                  {appointment.department} • {appointment.appointmentDate} ({appointment.timeSlot})
                </p>
              </div>
            </div>
          </Card>

          {!canEdit && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800">
              Read-only view: Only a Doctor or Admin can record or update clinical consultations.
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Vitals */}
            <Card className="p-5">
              <h3 className="text-sm font-bold text-slate-900">Vitals</h3>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
                {[
                  { key: 'bp', label: 'BP (mmHg)', placeholder: '120/80' },
                  { key: 'pulse', label: 'Pulse (bpm)', placeholder: '76' },
                  { key: 'temp', label: 'Temp (°F)', placeholder: '98.6' },
                  { key: 'spo2', label: 'SpO2 (%)', placeholder: '98%' },
                  { key: 'weight', label: 'Weight (kg)', placeholder: '68' },
                ].map((v) => (
                  <div key={v.key}>
                    <label className="block text-[11px] font-semibold text-slate-600">
                      {v.label}
                    </label>
                    <input
                      disabled={!canEdit}
                      placeholder={v.placeholder}
                      value={vitals[v.key as keyof typeof vitals]}
                      onChange={(e) => setVitals({ ...vitals, [v.key]: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm disabled:bg-slate-50"
                    />
                  </div>
                ))}
              </div>
            </Card>

            {/* Clinical Findings */}
            <Card className="p-5 space-y-4">
              <h3 className="text-sm font-bold text-slate-900">Clinical Notes &amp; Diagnosis</h3>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Chief Symptoms *
                  </label>
                  <textarea
                    required
                    disabled={!canEdit}
                    rows={3}
                    value={symptoms}
                    onChange={(e) => setSymptoms(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Provisional / Final Diagnosis *
                  </label>
                  <textarea
                    required
                    disabled={!canEdit}
                    rows={3}
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    placeholder="e.g. Acute viral upper respiratory infection"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Visit Notes</label>
                  <textarea
                    disabled={!canEdit}
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Examination observations and clinical plan..."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Patient Advice &amp; Follow-up
                  </label>
                  <textarea
                    disabled={!canEdit}
                    rows={3}
                    value={advice}
                    onChange={(e) => setAdvice(e.target.value)}
                    placeholder="Hydration, rest, warning signs, review in 5 days..."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                  />
                </div>
              </div>
            </Card>

            {/* Prescription */}
            <Card className="p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Prescription Items</h3>
                {canEdit && (
                  <button
                    type="button"
                    onClick={addRxRow}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Medicine
                  </button>
                )}
              </div>

              <div className="mt-3 space-y-2.5">
                {prescription.map((item, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50/50 p-3 sm:grid-cols-12 items-center"
                  >
                    <input
                      disabled={!canEdit}
                      placeholder="Medicine name (e.g. Paracetamol 500mg)"
                      value={item.medicine}
                      onChange={(e) => updateRxRow(idx, 'medicine', e.target.value)}
                      className="sm:col-span-4 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      disabled={!canEdit}
                      placeholder="Dosage (e.g. 1 tab)"
                      value={item.dosage}
                      onChange={(e) => updateRxRow(idx, 'dosage', e.target.value)}
                      className="sm:col-span-2 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      disabled={!canEdit}
                      placeholder="Freq (1-0-1)"
                      value={item.frequency}
                      onChange={(e) => updateRxRow(idx, 'frequency', e.target.value)}
                      className="sm:col-span-2 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      disabled={!canEdit}
                      placeholder="Duration (5 days)"
                      value={item.duration}
                      onChange={(e) => updateRxRow(idx, 'duration', e.target.value)}
                      className="sm:col-span-2 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <div className="sm:col-span-2 flex items-center gap-1.5">
                      <input
                        disabled={!canEdit}
                        placeholder="Notes"
                        value={item.instructions || ''}
                        onChange={(e) => updateRxRow(idx, 'instructions', e.target.value)}
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                      {canEdit && prescription.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeRxRow(idx)}
                          className="rounded p-1 text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {canEdit && (
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 text-[#2bd4bd]" />
                  )}
                  Save Consultation &amp; Mark Completed
                </button>
              </div>
            )}
          </form>
        </div>
      )}
    </AppShell>
  );
}
