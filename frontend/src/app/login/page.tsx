'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  ArrowRight,
  CreditCard,
  Loader2,
  Shield,
  ShieldCheck,
  Stethoscope,
  UserCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { getErrorMessage } from '@/lib/api';
import { UserRole } from '@/lib/types';
import { cn } from '@/lib/utils';

const PORTAL_ROLES: Array<{
  role: UserRole;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { role: 'RECEPTION', label: 'Reception', subtitle: 'OPD, Patients & IPD Desk', icon: UserCheck },
  { role: 'DOCTOR', label: 'Doctor', subtitle: 'Consultations & Inpatients', icon: Stethoscope },
  { role: 'BILLING', label: 'Billing', subtitle: 'Invoices & Payments', icon: CreditCard },
  { role: 'ADMIN', label: 'Admin', subtitle: 'Governance & Overrides', icon: ShieldCheck },
];

export default function LoginPage() {
  const { user, login } = useAuth();
  const router = useRouter();
  const [selectedRole, setSelectedRole] = useState<UserRole>('RECEPTION');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      router.replace('/dashboard');
    }
  }, [user, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await login(email, password, selectedRole);
      toast.success(`Signed in to ${selectedRole} workspace`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Invalid login credentials'));
    } finally {
      setSubmitting(false);
    }
  };

  const activeMeta = PORTAL_ROLES.find((r) => r.role === selectedRole)!;

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col lg:flex-row">
      {/* Left Brand Panel */}
      <div className="lg:w-1/2 p-8 sm:p-12 lg:p-16 flex flex-col justify-between bg-gradient-to-br from-slate-900 via-slate-900 to-teal-950 text-white">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/15 border border-teal-400/30">
            <Activity className="h-6 w-6 text-[#2bd4bd]" />
          </div>
          <div>
            <p className="text-lg font-bold tracking-tight">ArogyaCare HIMS</p>
            <p className="text-xs text-slate-400">Hospital Information Management System</p>
          </div>
        </div>

        <div className="my-10 space-y-5 max-w-lg">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-400/30 bg-teal-400/10 px-3 py-1 text-xs font-medium text-[#2bd4bd]">
            <Shield className="h-3.5 w-3.5" />
            Role-Verified Clinical &amp; Billing Portal
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
            Connected Care from Registration to Discharge.
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            Each staff role accesses a dedicated workspace—receptionists manage OPD &amp; beds,
            doctors conduct consultations, billing tracks charges &amp; settlements, and admins
            oversee audits.
          </p>
        </div>

        <p className="text-xs text-slate-400">
          Synthetic demo hospital environment — no real patient PHI.
        </p>
      </div>

      {/* Right Role-Based Login Card */}
      <div className="lg:w-1/2 flex items-center justify-center p-6 sm:p-12 bg-slate-50">
        <div className="w-full max-w-md space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
            <h2 className="text-xl font-bold text-slate-900">Staff Portal Sign In</h2>
            <p className="mt-1 text-sm text-slate-500">
              Select your staff role and enter your credentials.
            </p>

            {/* Role Selector Tabs */}
            <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-2">
              {PORTAL_ROLES.map((item) => {
                const Icon = item.icon;
                const active = selectedRole === item.role;
                return (
                  <button
                    key={item.role}
                    type="button"
                    onClick={() => setSelectedRole(item.role)}
                    className={cn(
                      'flex flex-col items-center justify-center rounded-xl border p-2.5 text-center transition-all',
                      active
                        ? 'border-slate-900 bg-slate-900 text-white shadow-xs'
                        : 'border-slate-200 bg-slate-50/70 text-slate-600 hover:bg-slate-100'
                    )}
                  >
                    <Icon
                      className={cn('h-4 w-4 mb-1', active ? 'text-[#2bd4bd]' : 'text-slate-400')}
                    />
                    <span className="text-xs font-semibold">{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600 border border-slate-100">
              Signing into <span className="font-semibold text-slate-900">{activeMeta.label}</span>{' '}
              portal — {activeMeta.subtitle}
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Staff Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@hospital.org"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 transition-colors"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    Sign In as {activeMeta.label}
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-6 border-t border-slate-100 pt-4 text-center text-xs text-slate-600">
              New hospital staff member?{' '}
              <Link href="/register" className="font-semibold text-teal-700 hover:underline">
                Create a staff account →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
