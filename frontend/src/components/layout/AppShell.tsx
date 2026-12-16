'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  BedDouble,
  CalendarClock,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Card, LoadingState, StatusBadge } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';
import { UserRole } from '@/lib/types';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  {
    label: 'Dashboard',
    href: '/dashboard',
    icon: LayoutDashboard,
    roles: ['ADMIN', 'RECEPTION', 'DOCTOR', 'BILLING'],
  },
  {
    label: 'Patients',
    href: '/patients',
    icon: Users,
    roles: ['ADMIN', 'RECEPTION', 'DOCTOR', 'BILLING'],
  },
  {
    label: 'Appointments (OPD)',
    href: '/appointments',
    icon: CalendarClock,
    roles: ['ADMIN', 'RECEPTION', 'DOCTOR'],
  },
  {
    label: 'Doctors',
    href: '/doctors',
    icon: Stethoscope,
    roles: ['ADMIN', 'RECEPTION'],
  },
  {
    label: 'IPD & Beds',
    href: '/ipd',
    icon: BedDouble,
    roles: ['ADMIN', 'RECEPTION', 'DOCTOR'],
  },
  {
    label: 'Billing & Payments',
    href: '/billing',
    icon: CreditCard,
    roles: ['ADMIN', 'RECEPTION', 'BILLING'],
  },
  {
    label: 'Discharges',
    href: '/discharges',
    icon: UserCheck,
    roles: ['ADMIN', 'RECEPTION', 'DOCTOR', 'BILLING'],
  },
  {
    label: 'Staff & Audit Logs',
    href: '/admin/users',
    icon: ShieldCheck,
    roles: ['ADMIN'],
  },
];

const ROUTE_ACCESS: Array<{ prefix: string; roles: UserRole[] }> = [
  { prefix: '/admin', roles: ['ADMIN'] },
  { prefix: '/appointments', roles: ['ADMIN', 'RECEPTION', 'DOCTOR'] },
  { prefix: '/consultations', roles: ['ADMIN', 'RECEPTION', 'DOCTOR'] },
  { prefix: '/doctors', roles: ['ADMIN', 'RECEPTION'] },
  { prefix: '/ipd', roles: ['ADMIN', 'RECEPTION', 'DOCTOR'] },
  { prefix: '/billing', roles: ['ADMIN', 'RECEPTION', 'BILLING'] },
];

export function AppShell({
  title,
  subtitle,
  actions,
  allowedRoles,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  allowedRoles?: UserRole[];
  children: React.ReactNode;
}) {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <LoadingState label="Verifying hospital session..." />
      </div>
    );
  }

  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(user.role));
  const matchedRule = ROUTE_ACCESS.find((r) => pathname.startsWith(r.prefix));
  const effectiveRoles = allowedRoles || matchedRule?.roles;
  const isAuthorized = !effectiveRoles || effectiveRoles.includes(user.role);

  const navList = (
    <nav className="space-y-1 px-3 py-4">
      <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">
        {user.role} Workspace
      </p>
      {visibleNav.map((item) => {
        const Icon = item.icon;
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setMobileOpen(false)}
            className={cn(
              'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
              active
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            )}
          >
            <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-[#2bd4bd]' : 'text-slate-400')} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-slate-50 md:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:shrink-0 md:flex-col md:border-r md:border-slate-200 md:bg-white md:sticky md:top-0 md:h-screen">
        <div className="flex h-16 items-center gap-3 border-b border-slate-100 px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900">
            <Activity className="h-5 w-5 text-[#2bd4bd]" />
          </div>
          <div>
            <p className="text-base font-bold tracking-tight text-slate-900 leading-none">
              ArogyaCare
            </p>
            <p className="mt-1 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
              HIMS Platform
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">{navList}</div>

        <div className="border-t border-slate-100 p-4">
          <div className="rounded-lg bg-slate-50 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-sm font-semibold text-slate-900">{user.name}</p>
              <StatusBadge status={user.role} />
            </div>
            <p className="mt-0.5 truncate text-xs text-slate-500">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative flex w-72 max-w-[85vw] flex-col bg-white shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-slate-100 px-5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900">
                  <Activity className="h-4 w-4 text-[#2bd4bd]" />
                </div>
                <span className="font-bold text-slate-900">ArogyaCare HIMS</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{navList}</div>
            <div className="border-t border-slate-100 p-4">
              <button
                type="button"
                onClick={logout}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out ({user.role})
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation"
                className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 md:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900">
                  {title}
                </h1>
                {subtitle && <p className="text-xs sm:text-sm text-slate-500">{subtitle}</p>}
              </div>
            </div>
            {actions && isAuthorized && (
              <div className="flex flex-wrap items-center gap-2">{actions}</div>
            )}
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          {!isAuthorized ? (
            <Card className="mx-auto max-w-lg p-8 text-center">
              <ShieldAlert className="mx-auto h-10 w-10 text-rose-500" />
              <h2 className="mt-3 text-base font-bold text-slate-900">
                Module Not Available for {user.role} Role
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Your current role does not have permission to access this screen. Use the sidebar to
                navigate to your authorized modules.
              </p>
              <Link
                href="/dashboard"
                className="mt-5 inline-flex items-center rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Return to Dashboard
              </Link>
            </Card>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}
