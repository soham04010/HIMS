'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Activity, ArrowRight, KeyRound, Loader2, Shield } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { getErrorMessage } from '@/lib/api';

const DEMO_ACCOUNTS = [
  { role: 'Admin', email: 'admin@hims.demo', desc: 'Full system access & due override' },
  { role: 'Reception', email: 'reception@hims.demo', desc: 'Patients, OPD booking & IPD beds' },
  { role: 'Doctor', email: 'doctor@hims.demo', desc: 'OPD consultations & prescriptions' },
  { role: 'Billing', email: 'billing@hims.demo', desc: 'Invoices, charges & payments' },
];

export default function LoginPage() {
  const { user, login } = useAuth();
  const router = useRouter();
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
      await login(email, password);
      toast.success('Signed in successfully');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Invalid login credentials'));
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword('Demo@123');
  };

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
            Role-Aware Clinical & Billing Operations
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
            Connected Care from Registration to Discharge.
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            Manage patient UHIDs, OPD appointments with slot conflict protection, doctor
            consultations, IPD bed allocations, itemised billing, and audited discharges in one
            unified workspace.
          </p>
        </div>

        <p className="text-xs text-slate-400">
          Demo environment only — contains synthetic sample hospital data.
        </p>
      </div>

      {/* Right Login Card */}
      <div className="lg:w-1/2 flex items-center justify-center p-6 sm:p-12 bg-slate-50">
        <div className="w-full max-w-md space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
            <h2 className="text-xl font-bold text-slate-900">Staff Sign In</h2>
            <p className="mt-1 text-sm text-slate-500">
              Sign in with your hospital staff credentials or select a demo role below.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@hims.demo"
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
                    Sign In
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Quick-fill Reviewer Demo Accounts */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <KeyRound className="h-3.5 w-3.5 text-teal-600" />
              Reviewer Quick-Fill Credentials (Password: Demo@123)
            </div>
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => fillDemo(acc.email)}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 text-left hover:border-teal-500 hover:bg-teal-50/40 transition-colors"
                >
                  <p className="text-xs font-bold text-slate-900">{acc.role}</p>
                  <p className="text-[11px] font-mono text-slate-600 truncate">{acc.email}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">{acc.desc}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
