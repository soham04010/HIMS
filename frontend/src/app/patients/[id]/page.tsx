'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, BedDouble, CalendarClock, CalendarPlus, CreditCard, FileText } from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '@/components/layout/AppShell';
import { Card, EmptyState, LoadingState, StatusBadge } from '@/components/ui/primitives';
import { useAuth } from '@/context/AuthContext';
import api, { getErrorMessage } from '@/lib/api';
import { Patient } from '@/lib/types';
import { formatCurrency, formatDateTime } from '@/lib/utils';

export default function PatientProfilePage() {
  const params = useParams<{ id: string }>();
  const { hasRole } = useAuth();
  const [patient, setPatient] = useState<Patient | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'appointments' | 'admissions' | 'bills'>('appointments');

  const fetchPatient = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/patients/${params.id}`);
      setPatient(res.data.patient);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load patient profile'));
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    fetchPatient();
  }, [fetchPatient]);

  return (
    <AppShell
      title={patient ? `${patient.fullName}` : 'Patient Profile'}
      subtitle={patient ? `UHID: ${patient.uhid}` : 'Complete clinical & financial history'}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/patients"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Patients
          </Link>
          {patient && hasRole('ADMIN', 'RECEPTION', 'DOCTOR') && (
            <Link
              href={`/appointments?new=1&patientId=${patient.id}`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <CalendarPlus className="h-3.5 w-3.5 text-[#2bd4bd]" />
              Book OPD
            </Link>
          )}
          {patient && hasRole('ADMIN', 'RECEPTION', 'DOCTOR') && (
            <Link
              href={`/ipd?admitPatientId=${patient.id}`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-700"
            >
              <BedDouble className="h-3.5 w-3.5" />
              Admit IPD
            </Link>
          )}
        </div>
      }
    >
      {loading || !patient ? (
        <LoadingState />
      ) : (
        <div className="space-y-6">
          {/* Demographics Card */}
          <Card className="p-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 text-sm">
              <div>
                <p className="text-xs font-semibold uppercase text-slate-400">UHID &amp; Demographics</p>
                <p className="mt-1 font-mono font-bold text-teal-700">{patient.uhid}</p>
                <p className="text-slate-700">
                  {patient.age} yrs • {patient.gender}{' '}
                  {patient.bloodGroup ? `• ${patient.bloodGroup}` : ''}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase text-slate-400">Contact Details</p>
                <p className="mt-1 font-medium text-slate-900">{patient.phone}</p>
                <p className="text-xs text-slate-500">{patient.email || 'No email recorded'}</p>
                <p className="mt-0.5 text-xs text-slate-600">{patient.address}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase text-slate-400">Emergency Contact</p>
                <p className="mt-1 font-medium text-slate-900">{patient.emergencyContactName}</p>
                <p className="text-xs text-slate-600">{patient.emergencyContactPhone}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase text-slate-400">Allergies / Alerts</p>
                <p className="mt-1 font-medium text-rose-700">
                  {patient.allergies || 'No known allergies'}
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  Registered: {formatDateTime(patient.createdAt)}
                </p>
              </div>
            </div>
          </Card>

          {/* History Tabs */}
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'appointments', label: `Appointments & Consultations (${patient.appointments?.length || 0})`, icon: CalendarClock, visible: true },
              { id: 'admissions', label: `IPD Admissions & Discharges (${patient.admissions?.length || 0})`, icon: BedDouble, visible: true },
              { id: 'bills', label: `Billing & Payments (${patient.bills?.length || 0})`, icon: CreditCard, visible: hasRole('ADMIN', 'RECEPTION', 'BILLING') },
            ]
              .filter((t) => t.visible)
              .map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id as typeof tab)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
                    tab === item.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          {tab === 'appointments' && (
            <div className="space-y-3">
              {!patient.appointments?.length ? (
                <EmptyState
                  title="No appointments recorded"
                  description="OPD appointments and doctor consultations for this patient will appear here."
                />
              ) : (
                patient.appointments.map((apt) => (
                  <Card key={apt.id} className="p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900">
                            {apt.doctor?.name} ({apt.department})
                          </span>
                          <StatusBadge status={apt.status} />
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          {apt.appointmentDate} at {apt.timeSlot} • Reason: {apt.reason}
                        </p>
                      </div>
                      {hasRole('ADMIN', 'RECEPTION', 'DOCTOR') && (
                        <Link
                          href={`/consultations/${apt.id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-50"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          {apt.consultation ? 'View Consultation' : 'Open Consultation'}
                        </Link>
                      )}
                    </div>
                    {apt.consultation && (
                      <div className="mt-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-700 space-y-1">
                        <p>
                          <span className="font-semibold">Diagnosis:</span> {apt.consultation.diagnosis}
                        </p>
                        <p>
                          <span className="font-semibold">Notes:</span> {apt.consultation.notes || '—'}
                        </p>
                        <p>
                          <span className="font-semibold">Advice:</span> {apt.consultation.advice || '—'}
                        </p>
                      </div>
                    )}
                  </Card>
                ))
              )}
            </div>
          )}

          {tab === 'admissions' && (
            <div className="space-y-3">
              {!patient.admissions?.length ? (
                <EmptyState
                  title="No inpatient admissions"
                  description="IPD admissions, allocated beds, and discharge summaries will appear here."
                />
              ) : (
                patient.admissions.map((adm) => (
                  <Card key={adm.id} className="p-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900">
                            {adm.bed?.wardName} — Bed {adm.bed?.bedNumber}
                          </span>
                          <StatusBadge status={adm.status} />
                        </div>
                        <p className="mt-1 text-xs text-slate-600">
                          Doctor: {adm.doctor?.name} ({adm.department}) • Admitted:{' '}
                          {formatDateTime(adm.admittedAt)}
                        </p>
                        <p className="mt-1 text-xs text-slate-700">Reason: {adm.reason}</p>
                      </div>
                    </div>
                    {adm.discharge && (
                      <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 text-xs text-slate-800 space-y-1">
                        <p className="font-semibold text-emerald-800">
                          Discharged on {formatDateTime(adm.discharge.dischargeAt)} ({adm.discharge.finalStatus})
                        </p>
                        <p>
                          <span className="font-semibold">Final Diagnosis:</span>{' '}
                          {adm.discharge.finalDiagnosis}
                        </p>
                        <p>
                          <span className="font-semibold">Summary:</span> {adm.discharge.summary}
                        </p>
                        <p>
                          <span className="font-semibold">Advice:</span> {adm.discharge.advice}
                        </p>
                      </div>
                    )}
                  </Card>
                ))
              )}
            </div>
          )}

          {tab === 'bills' && (
            <div className="space-y-3">
              {!patient.bills?.length ? (
                <EmptyState
                  title="No bills generated"
                  description="Itemised invoices and payment records for this patient will appear here."
                />
              ) : (
                patient.bills.map((bill) => (
                  <Card key={bill.id} className="p-5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-bold text-slate-900">
                          {bill.billNumber}
                        </span>
                        <StatusBadge status={bill.paymentStatus} />
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        Grand Total: <span className="font-semibold">{formatCurrency(bill.grandTotal)}</span>{' '}
                        • Paid: <span className="font-semibold text-emerald-700">{formatCurrency(bill.paidAmount)}</span>{' '}
                        • Balance: <span className="font-semibold text-rose-700">{formatCurrency(bill.balance)}</span>
                      </p>
                    </div>
                    <Link
                      href={`/billing/${bill.id}`}
                      className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      Open Invoice →
                    </Link>
                  </Card>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
