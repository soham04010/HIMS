'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Download } from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '@/components/layout/AppShell';
import { Card, EmptyState, LoadingState, StatusBadge } from '@/components/ui/primitives';
import api, { getErrorMessage } from '@/lib/api';
import { downloadDischargePdf } from '@/lib/pdf';
import { Discharge } from '@/lib/types';
import { formatDateTime } from '@/lib/utils';

export default function DischargesPage() {
  const [discharges, setDischarges] = useState<Discharge[]>([]);
  const [loading, setLoading] = useState(true);

  const loadDischarges = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/discharges');
      setDischarges(res.data.discharges);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load discharge history'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDischarges();
  }, [loadDischarges]);

  return (
    <AppShell
      title="Discharge Records"
      subtitle="Completed IPD discharges, released beds, and downloadable clinical summaries"
      actions={
        <Link
          href="/ipd"
          className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
        >
          Go to Active Inpatients →
        </Link>
      }
    >
      <Card className="overflow-hidden">
        {loading ? (
          <LoadingState />
        ) : discharges.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No discharges completed yet"
              description="Discharge an admitted inpatient from the IPD & Beds page once billing is cleared."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Patient</th>
                  <th className="px-4 py-3">Ward / Bed Released</th>
                  <th className="px-4 py-3">Final Diagnosis</th>
                  <th className="px-4 py-3">Discharged At</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Summary PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {discharges.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">
                        {d.admission?.patient?.fullName}
                      </p>
                      <p className="text-xs font-mono text-slate-500">
                        {d.admission?.patient?.uhid}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span className="font-semibold text-slate-800">
                        {d.admission?.bed?.bedNumber}
                      </span>
                      <span className="block text-slate-500">{d.admission?.bed?.wardName}</span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 max-w-xs truncate">
                      {d.finalDiagnosis}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {formatDateTime(d.dischargeAt)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={d.finalStatus} />
                      {d.adminOverride && (
                        <p className="mt-1 text-[11px] text-amber-700">
                          Override: {d.overrideReason}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => downloadDischargePdf(d)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <Download className="h-3.5 w-3.5" />
                        PDF
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </AppShell>
  );
}
