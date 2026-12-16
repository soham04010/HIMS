'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  ArrowRight,
  Check,
  CreditCard,
  Loader2,
  ShieldAlert,
  Stethoscope,
  UserCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { getErrorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';

type SignupRole = 'RECEPTION' | 'DOCTOR' | 'BILLING';

const SIGNUP_ROLES: Array<{
  role: SignupRole;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { role: 'RECEPTION', label: 'Reception', desc: 'Registration, OPD & IPD Desk', icon: UserCheck },
  { role: 'DOCTOR', label: 'Doctor', desc: 'Consultations & Prescriptions', icon: Stethoscope },
  { role: 'BILLING', label: 'Billing', desc: 'Invoices & Payment Desk', icon: CreditCard },
];

export default function RegisterPage() {
  const { user, register } = useAuth();
  const router = useRouter();

  const [role, setRole] = useState<SignupRole>('RECEPTION');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [department, setDepartment] = useState('General Medicine');
  const [speciality, setSpeciality] = useState('General Physician');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      router.replace('/dashboard');
    }
  }, [user, router]);

  const rules = {
    length: password.length >= 8,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    number: /\d/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
  };
  const allValid = Object.values(rules).every(Boolean);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allValid) {
      toast.error('Please satisfy all password security requirements');
      return;
    }
    setSubmitting(true);
    try {
      await register({
        name,
        email,
        password,
        role,
        ...(role === 'DOCTOR' ? { department, speciality } : {}),
      });
      toast.success(`Account created for ${role} portal`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Registration failed'));
    } finally {
      setSubmitting(false);
    }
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
            <p className="text-xs text-slate-400">Staff Onboarding</p>
          </div>
        </div>

        <div className="my-10 space-y-5 max-w-lg">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
            Role-Scoped Access From Day One.
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            Register as Reception, Doctor, or Billing staff to access only the modules tailored to
            your department.
          </p>
          <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-4 text-xs text-amber-100 flex items-start gap-2.5">
            <ShieldAlert className="h-4 w-4 shrink-0 text-amber-300 mt-0.5" />
            <span>
              <strong>Security Policy:</strong> Administrator accounts cannot be created via public
              sign-up and must be provisioned internally by an existing Admin.
            </span>
          </div>
        </div>

        <p className="text-xs text-slate-400">
          Already registered?{' '}
          <Link href="/login" className="text-[#2bd4bd] font-semibold hover:underline">
            Sign in to your portal
          </Link>
        </p>
      </div>

      {/* Right Sign Up Card */}
      <div className="lg:w-1/2 flex items-center justify-center p-6 sm:p-12 bg-slate-50">
        <div className="w-full max-w-md">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
            <h2 className="text-xl font-bold text-slate-900">Create Staff Account</h2>
            <p className="mt-1 text-sm text-slate-500">
              Choose your department role to configure your navigation workspace.
            </p>

            {/* Role Selector */}
            <div className="mt-5 grid grid-cols-3 gap-2">
              {SIGNUP_ROLES.map((item) => {
                const Icon = item.icon;
                const active = role === item.role;
                return (
                  <button
                    key={item.role}
                    type="button"
                    onClick={() => setRole(item.role)}
                    className={cn(
                      'flex flex-col items-center rounded-xl border p-2.5 text-center transition-all',
                      active
                        ? 'border-slate-900 bg-slate-900 text-white'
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

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Full Name *
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={role === 'DOCTOR' ? 'Dr. Sneha Kulkarni' : 'Aarti Mehta'}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Work Email *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@hospital.org"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>

              {role === 'DOCTOR' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                      Department
                    </label>
                    <input
                      required
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                      Speciality
                    </label>
                    <input
                      required
                      value={speciality}
                      onChange={(e) => setSpeciality(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Password *
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a strong password"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                />
                <div className="mt-2 grid grid-cols-2 gap-1.5 text-[11px]">
                  {[
                    { ok: rules.length, text: '8+ characters' },
                    { ok: rules.upper, text: '1 uppercase letter' },
                    { ok: rules.lower, text: '1 lowercase letter' },
                    { ok: rules.number, text: '1 number' },
                    { ok: rules.special, text: '1 special character' },
                  ].map((r) => (
                    <div
                      key={r.text}
                      className={cn(
                        'flex items-center gap-1.5 font-medium',
                        r.ok ? 'text-emerald-700' : 'text-slate-400'
                      )}
                    >
                      {r.ok ? (
                        <Check className="h-3 w-3" />
                      ) : (
                        <span className="h-1.5 w-1.5 rounded-full bg-slate-300" />
                      )}
                      {r.text}
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    Register as {role}
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-5 border-t border-slate-100 pt-4 text-center text-xs text-slate-600">
              Already have an account?{' '}
              <Link href="/login" className="font-semibold text-teal-700 hover:underline">
                Sign In →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
