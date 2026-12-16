'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BedDouble,
  CalendarClock,
  CreditCard,
  Plus,
  RefreshCcw,
  Search,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '@/components/layout/AppShell';
import { Card, EmptyState, LoadingState, StatusBadge } from '@/components/ui/primitives';
import { useAuth } from '@/context/AuthContext';
import api, { getErrorMessage } from '@/lib/api';
import { DashboardResponse, UserRole } from '@/lib/types';
import { formatCurrency, formatDateTime } from '@/lib/utils';

type ReportTab = 'appointments' | 'admissions' | 'dues';

const ROLE_TABS: Record<UserRole, Array<{ id: ReportTab; label: string }>> = {
  ADMIN: [
    { id: 'appointments', label: 'Recent Appointments' },
    { id: 'admissions', label: 'Active Inpatients' },
    { id: 'dues', label: 'Pending Dues Report' },
  ],
  RECEPTION: [
    { id: 'appointments', label: 'OPD Appointments' },
    { id: 'admissions', label: 'Active Inpatients' },
    { id: 'dues', label: 'Pending Dues' },
  ],
  DOCTOR: [
    { id: 'appointments', label: 'OPD Queue' },
    { id: 'admissions', label: 'Active Inpatients' },
  ],
  BILLING: [{ id: 'dues', label: 'Pending Dues Report' }],
};

export default function DashboardPage() {
  const { user, hasRole } = useAuth();
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<ReportTab>('appointments');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const availableTabs = useMemo(
    () => (user ? ROLE_TABS[user.role] : ROLE_TABS.RECEPTION),
    [user]
  );

  useEffect(() => {
    if (availableTabs.length > 0 && !availableTabs.some((t) => t.id === tab)) {
      setTab(availableTabs[0].id);
    }
  }, [availableTabs, tab]);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/dashboard');
      setData(res.data);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load dashboard'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const filteredAppointments = useMemo(() => {
    if (!data) return [];
    return data.recentAppointments.filter((apt) => {
      const matchesStatus = statusFilter === 'ALL' || apt.status === statusFilter;
      const q = search.toLowerCase();
      const matchesSearch =
        !q ||
        apt.patient?.fullName.toLowerCase().includes(q) ||
        apt.patient?.uhid.toLowerCase().includes(q) ||
        apt.doctor?.name.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [data, search, statusFilter]);

  const filteredAdmissions = useMemo(() => {
    if (!data) return [];
    const q = search.toLowerCase();
    return data.activeAdmissions.filter(
      (adm) =>
        !q ||
        adm.patient?.fullName.toLowerCase().includes(q) ||
        adm.patient?.uhid.toLowerCase().includes(q) ||
        adm.bed?.bedNumber.toLowerCase().includes(q)
    );
  }, [data, search]);

  const filteredBills = useMemo(() => {
    if (!data) return [];
    const q = search.toLowerCase();
    return data.pendingBills.filter(
      (b) =>
        !q ||
        b.billNumber.toLowerCase().includes(q) ||
        b.patient?.fullName.toLowerCase().includes(q) ||
        b.patient?.uhid.toLowerCase().includes(q)
    );
  }, [data, search]);

  const bedTotal = data?.metrics.beds.total || 0;
  const occPct = bedTotal ? Math.round(((data?.metrics.beds.occupied || 0) / bedTotal) * 100) : 0;
  const availPct = bedTotal ? Math.round(((data?.metrics.beds.available || 0) / bedTotal) * 100) : 0;

  return (
    <AppShell
      title={`${user?.role ? user.role.charAt(0) + user.role.slice(1).toLowerCase() : ''} Dashboard`}
      subtitle={`Welcome back, ${user?.name || 'Staff'} — live hospital census & operational overview`}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={fetchDashboard}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCcw className="h-3.5 w-3.5" />
            Refresh
          </button>
          {hasRole('ADMIN', 'RECEPTION') && (
            <Link
              href="/patients?new=1"
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <UserPlus className="h-3.5 w-3.5 text-[#2bd4bd]" />
              Register Patient
            </Link>
          )}
          {hasRole('ADMIN', 'RECEPTION', 'DOCTOR') && (
            <Link
              href="/appointments?new=1"
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Book Appointment
            </Link>
          )}
          {hasRole('ADMIN') && (
            <Link
              href="/admin/users"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-slate-700" />
              Audit Logs
            </Link>
          )}
        </div>
      }
    >
      {loading || !data ? (
        <LoadingState />
      ) : (
        <div className="space-y-6">
          {/* KPI Summary Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Card className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Total Patients
                </span>
                <div className="rounded-lg bg-teal-50 p-1.5 text-teal-600">
                  <Users className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">{data.metrics.totalPatients}</p>
              <Link
                href="/patients"
                className="mt-1 inline-block text-xs font-medium text-teal-700 hover:underline"
              >
                View directory →
              </Link>
            </Card>

            {hasRole('ADMIN', 'RECEPTION', 'DOCTOR') && (
              <Card className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Today&apos;s OPD
                  </span>
                  <div className="rounded-lg bg-indigo-50 p-1.5 text-indigo-600">
                    <CalendarClock className="h-4 w-4" />
                  </div>
                </div>
                <p className="mt-2 text-2xl font-bold text-slate-900">
                  {data.metrics.todayAppointments}
                </p>
                <Link
                  href="/appointments"
                  className="mt-1 inline-block text-xs font-medium text-indigo-700 hover:underline"
                >
                  Manage queue →
                </Link>
              </Card>
            )}

            <Card className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Bed Occupancy
                </span>
                <div className="rounded-lg bg-rose-50 p-1.5 text-rose-600">
                  <BedDouble className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                {data.metrics.beds.occupied} / {data.metrics.beds.total}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                <span className="font-semibold text-emerald-700">
                  {data.metrics.beds.available} Available
                </span>{' '}
                • {data.metrics.beds.cleaning} Cleaning
              </p>
            </Card>

            <Card className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Active Inpatients
                </span>
                <div className="rounded-lg bg-sky-50 p-1.5 text-sky-600">
                  <BedDouble className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                {data.metrics.activeAdmissions}
              </p>
              {hasRole('ADMIN', 'RECEPTION', 'DOCTOR') ? (
                <Link
                  href="/ipd"
                  className="mt-1 inline-block text-xs font-medium text-sky-700 hover:underline"
                >
                  IPD &amp; bed board →
                </Link>
              ) : (
                <p className="mt-1 text-xs text-slate-500">Currently admitted</p>
              )}
            </Card>

            {hasRole('ADMIN', 'RECEPTION', 'BILLING') && (
              <Card className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Pending Dues
                  </span>
                  <div className="rounded-lg bg-amber-50 p-1.5 text-amber-600">
                    <CreditCard className="h-4 w-4" />
                  </div>
                </div>
                <p className="mt-2 text-2xl font-bold text-slate-900">
                  {formatCurrency(data.metrics.pendingDues)}
                </p>
                <Link
                  href="/billing"
                  className="mt-1 inline-block text-xs font-medium text-amber-700 hover:underline"
                >
                  {data.metrics.unpaidBillsCount} open bill(s) →
                </Link>
              </Card>
            )}
          </div>

          {/* Visual Bed Utilization Strip */}
          <Card className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-800">Hospital Bed Capacity Breakdown</span>
              <div className="flex flex-wrap items-center gap-4 text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                  Occupied ({data.metrics.beds.occupied})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                  Available ({data.metrics.beds.available})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                  Cleaning ({data.metrics.beds.cleaning})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-400" />
                  Maintenance ({data.metrics.beds.maintenance})
                </span>
              </div>
            </div>
            <div className="mt-2.5 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div className="bg-rose-500 transition-all" style={{ width: `${occPct}%` }} />
              <div className="bg-emerald-500 transition-all" style={{ width: `${availPct}%` }} />
            </div>
          </Card>

          {/* Role-Filtered Operational Report */}
          <Card className="overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-1.5">
                {availableTabs.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      tab === t.id
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {tab === 'appointments' && (
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="BOOKED">Booked</option>
                    <option value="CONFIRMED">Confirmed</option>
                    <option value="CHECKED_IN">Checked In</option>
                    <option value="COMPLETED">Completed</option>
                    <option value="CANCELLED">Cancelled</option>
                  </select>
                )}
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter by patient, UHID, bed..."
                    className="w-56 rounded-lg border border-slate-200 pl-8 pr-3 py-1.5 text-xs focus:border-teal-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {tab === 'appointments' && (
              <div className="overflow-x-auto">
                {filteredAppointments.length === 0 ? (
                  <div className="p-6">
                    <EmptyState
                      title="No matching appointments"
                      description="Try clearing your search or status filter, or book a new OPD appointment."
                    />
                  </div>
                ) : (
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Patient</th>
                        <th className="px-4 py-3">Doctor</th>
                        <th className="px-4 py-3">Date &amp; Slot</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredAppointments.map((apt) => (
                        <tr key={apt.id} className="hover:bg-slate-50/60">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900">{apt.patient?.fullName}</p>
                            <p className="text-xs font-mono text-slate-500">{apt.patient?.uhid}</p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-slate-800">{apt.doctor?.name}</p>
                            <p className="text-xs text-slate-500">{apt.department}</p>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">
                            {apt.appointmentDate} •{' '}
                            <span className="font-semibold">{apt.timeSlot}</span>
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={apt.status} />
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Link
                              href={`/consultations/${apt.id}`}
                              className="text-xs font-semibold text-teal-700 hover:underline"
                            >
                              {apt.status === 'COMPLETED' ? 'View Notes' : 'Consultation →'}
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {tab === 'admissions' && (
              <div className="overflow-x-auto">
                {filteredAdmissions.length === 0 ? (
                  <div className="p-6">
                    <EmptyState
                      title="No active inpatients"
                      description="Admitted patients with allocated beds will appear here."
                    />
                  </div>
                ) : (
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Patient</th>
                        <th className="px-4 py-3">Ward / Bed</th>
                        <th className="px-4 py-3">Attending Doctor</th>
                        <th className="px-4 py-3">Admitted At</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredAdmissions.map((adm) => (
                        <tr key={adm.id} className="hover:bg-slate-50/60">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900">{adm.patient?.fullName}</p>
                            <p className="text-xs font-mono text-slate-500">{adm.patient?.uhid}</p>
                          </td>
                          <td className="px-4 py-3">
                            <span className="font-semibold text-slate-800">{adm.bed?.bedNumber}</span>
                            <span className="block text-xs text-slate-500">{adm.bed?.wardName}</span>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-700">
                            {adm.doctor?.name} ({adm.department})
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-500">
                            {formatDateTime(adm.admittedAt)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Link
                              href="/ipd"
                              className="text-xs font-semibold text-teal-700 hover:underline"
                            >
                              Manage IPD →
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {tab === 'dues' && (
              <div className="overflow-x-auto">
                {filteredBills.length === 0 ? (
                  <div className="p-6">
                    <EmptyState
                      title="No pending dues"
                      description="All hospital bills are currently settled."
                    />
                  </div>
                ) : (
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Bill #</th>
                        <th className="px-4 py-3">Patient</th>
                        <th className="px-4 py-3">Total</th>
                        <th className="px-4 py-3">Balance Due</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredBills.map((bill) => (
                        <tr key={bill.id} className="hover:bg-slate-50/60">
                          <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800">
                            {bill.billNumber}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900">{bill.patient?.fullName}</p>
                            <p className="text-xs font-mono text-slate-500">{bill.patient?.uhid}</p>
                          </td>
                          <td className="px-4 py-3 text-xs">{formatCurrency(bill.grandTotal)}</td>
                          <td className="px-4 py-3 text-xs font-bold text-rose-700">
                            {formatCurrency(bill.balance)}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={bill.paymentStatus} />
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Link
                              href={`/billing/${bill.id}`}
                              className="text-xs font-semibold text-teal-700 hover:underline"
                            >
                              Settle / View →
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </Card>
        </div>
      )}
    </AppShell>
  );
}
