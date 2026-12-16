'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, CreditCard, Download, Loader2, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '@/components/layout/AppShell';
import { Card, ConfirmModal, LoadingState, Modal, StatusBadge } from '@/components/ui/primitives';
import { useAuth } from '@/context/AuthContext';
import api, { getErrorMessage } from '@/lib/api';
import { downloadBillPdf } from '@/lib/pdf';
import { Bill, BillItem, BillItemCategory, PaymentMode } from '@/lib/types';
import { formatCurrency, formatDateTime } from '@/lib/utils';

const CATEGORIES: BillItemCategory[] = [
  'ROOM_BED',
  'CONSULTATION',
  'PROCEDURE',
  'LAB',
  'PHARMACY',
  'OTHER',
];

export default function BillDetailPage() {
  const params = useParams<{ id: string }>();
  const { hasRole } = useAuth();
  const canEdit = hasRole('ADMIN', 'BILLING', 'RECEPTION');
  const canModifyDiscount = hasRole('ADMIN', 'BILLING');

  const [bill, setBill] = useState<Bill | null>(null);
  const [loading, setLoading] = useState(true);

  const [itemForm, setItemForm] = useState({
    category: 'ROOM_BED' as BillItemCategory,
    description: '',
    quantity: '1',
    unitPrice: '',
  });
  const [addingItem, setAddingItem] = useState(false);

  const [payOpen, setPayOpen] = useState(false);
  const [paying, setPaying] = useState(false);
  const [payForm, setPayForm] = useState({
    amount: '',
    mode: 'UPI' as PaymentMode,
    reference: '',
    notes: '',
  });

  const [discountInput, setDiscountInput] = useState('0');
  const [taxInput, setTaxInput] = useState('0');
  const [updatingMeta, setUpdatingMeta] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<BillItem | null>(null);
  const [deletingItem, setDeletingItem] = useState(false);

  const loadBill = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/bills/${params.id}`);
      const loaded: Bill = res.data.bill;
      setBill(loaded);
      setDiscountInput(String(loaded.discount));
      setTaxInput(String(loaded.taxPercent));
      setPayForm((prev) => ({
        ...prev,
        amount: loaded.balance > 0 ? String(loaded.balance) : '',
      }));
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load bill'));
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    loadBill();
  }, [loadBill]);

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddingItem(true);
    try {
      const res = await api.post(`/bills/${params.id}/items`, {
        category: itemForm.category,
        description: itemForm.description,
        quantity: Number(itemForm.quantity),
        unitPrice: Number(itemForm.unitPrice),
      });
      setBill(res.data.bill);
      setItemForm({ ...itemForm, description: '', quantity: '1', unitPrice: '' });
      toast.success('Charge item added');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to add charge'));
    } finally {
      setAddingItem(false);
    }
  };

  const prefillBedCharge = () => {
    const bed = bill?.admission?.bed;
    if (!bed) return;
    setItemForm({
      category: 'ROOM_BED',
      description: `Room/Bed Charge - ${bed.wardName} (${bed.bedNumber})`,
      quantity: '1',
      unitPrice: String(bed.dailyRate),
    });
  };

  const handleRemoveItem = async (itemId: string) => {
    try {
      const res = await api.delete(`/bills/${params.id}/items/${itemId}`);
      setBill(res.data.bill);
      toast.success('Charge item removed');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not remove item'));
    }
  };

  const handleUpdateMeta = async () => {
    setUpdatingMeta(true);
    try {
      const res = await api.patch(`/bills/${params.id}`, {
        discount: Number(discountInput || 0),
        taxPercent: Number(taxInput || 0),
      });
      setBill(res.data.bill);
      toast.success('Discount and tax recalculated');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update tax/discount'));
    } finally {
      setUpdatingMeta(false);
    }
  };

  const handlePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setPaying(true);
    try {
      const res = await api.post(`/bills/${params.id}/payments`, {
        amount: Number(payForm.amount),
        mode: payForm.mode,
        reference: payForm.reference || null,
        notes: payForm.notes || null,
      });
      setBill(res.data.bill);
      setPayOpen(false);
      toast.success('Payment recorded');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Payment failed'));
    } finally {
      setPaying(false);
    }
  };

  return (
    <AppShell
      title={bill ? `Invoice ${bill.billNumber}` : 'Invoice Details'}
      subtitle={
        bill?.patient ? `${bill.patient.fullName} (${bill.patient.uhid})` : 'Itemised hospital bill'
      }
      actions={
        <div className="flex flex-wrap gap-2">
          <Link
            href="/billing"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Bills
          </Link>
          {bill && (
            <button
              type="button"
              onClick={() => downloadBillPdf(bill)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Download PDF
            </button>
          )}
          {bill && canEdit && bill.balance > 0 && (
            <button
              type="button"
              onClick={() => {
                setPayForm({
                  amount: String(bill.balance),
                  mode: 'UPI',
                  reference: '',
                  notes: '',
                });
                setPayOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
            >
              <CreditCard className="h-3.5 w-3.5" />
              Record Payment ({formatCurrency(bill.balance)})
            </button>
          )}
        </div>
      }
    >
      {loading || !bill ? (
        <LoadingState />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Left 2 Columns: Line Items & Add Form */}
          <div className="space-y-6 lg:col-span-2">
            <Card className="overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Itemised Charges</h2>
                  {bill.admission?.bed && (
                    <p className="text-xs text-slate-500">
                      Linked IPD: {bill.admission.bed.wardName} / {bill.admission.bed.bedNumber}
                    </p>
                  )}
                </div>
                <StatusBadge status={bill.paymentStatus} />
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Description</th>
                      <th className="px-4 py-3">Qty</th>
                      <th className="px-4 py-3">Rate</th>
                      <th className="px-4 py-3">Total</th>
                      {canModifyDiscount && <th className="px-4 py-3 text-right">Remove</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {!bill.items?.length ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-500">
                          No charge items added yet. Use the form below to add room/bed or service
                          charges.
                        </td>
                      </tr>
                    ) : (
                      bill.items.map((item) => (
                        <tr key={item.id}>
                          <td className="px-4 py-3 text-xs font-semibold text-slate-700">
                            {item.category.replace('_', '/')}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-900">{item.description}</td>
                          <td className="px-4 py-3 text-xs">{item.quantity}</td>
                          <td className="px-4 py-3 text-xs">{formatCurrency(item.unitPrice)}</td>
                          <td className="px-4 py-3 text-xs font-bold text-slate-900">
                            {formatCurrency(item.total)}
                          </td>
                          {canModifyDiscount && (
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => setItemToDelete(item)}
                                className="rounded p-1 text-rose-600 hover:bg-rose-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>

            {canEdit && (
              <Card className="p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h3 className="text-sm font-bold text-slate-900">Add Charge Item</h3>
                  {bill.admission?.bed && (
                    <button
                      type="button"
                      onClick={prefillBedCharge}
                      className="rounded-md border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800 hover:bg-teal-100"
                    >
                      + Prefill Bed Rate ({formatCurrency(bill.admission.bed.dailyRate)}/day)
                    </button>
                  )}
                </div>
                <form onSubmit={handleAddItem} className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                  <select
                    value={itemForm.category}
                    onChange={(e) =>
                      setItemForm({ ...itemForm, category: e.target.value as BillItemCategory })
                    }
                    className="sm:col-span-3 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c.replace('_', ' / ')}
                      </option>
                    ))}
                  </select>
                  <input
                    required
                    placeholder="Charge description (e.g. Room Charge, CBC Test)..."
                    value={itemForm.description}
                    onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })}
                    className="sm:col-span-5 rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                  <input
                    type="number"
                    min={1}
                    required
                    placeholder="Qty"
                    value={itemForm.quantity}
                    onChange={(e) => setItemForm({ ...itemForm, quantity: e.target.value })}
                    className="sm:col-span-1 rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                  />
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    required
                    placeholder="Rate"
                    value={itemForm.unitPrice}
                    onChange={(e) => setItemForm({ ...itemForm, unitPrice: e.target.value })}
                    className="sm:col-span-2 rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={addingItem}
                    className="sm:col-span-1 inline-flex items-center justify-center rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    {addingItem ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  </button>
                </form>
              </Card>
            )}

            {/* Payment Ledger */}
            <Card className="p-5">
              <h3 className="text-sm font-bold text-slate-900 mb-3">
                Payment History ({bill.payments?.length || 0})
              </h3>
              {!bill.payments?.length ? (
                <p className="text-xs text-slate-500">No payments recorded yet.</p>
              ) : (
                <div className="space-y-2">
                  {bill.payments.map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <span className="font-bold text-emerald-700">
                          {formatCurrency(p.amount)}
                        </span>{' '}
                        via <span className="font-semibold">{p.mode}</span>
                        {p.reference && (
                          <span className="ml-2 font-mono text-slate-500">Ref: {p.reference}</span>
                        )}
                      </div>
                      <span className="text-slate-500">{formatDateTime(p.paidAt)}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          {/* Right Column: Totals Summary */}
          <div className="space-y-6">
            <Card className="p-5 space-y-4">
              <h3 className="text-base font-bold text-slate-900">Bill Summary</h3>

              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-medium text-slate-900">{formatCurrency(bill.subtotal)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Discount</span>
                  <span className="font-medium text-slate-900">- {formatCurrency(bill.discount)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Tax ({bill.taxPercent}%)</span>
                  <span className="font-medium text-slate-900">{formatCurrency(bill.taxAmount)}</span>
                </div>
                <div className="border-t border-slate-200 pt-2 flex justify-between text-base font-bold text-slate-900">
                  <span>Grand Total</span>
                  <span>{formatCurrency(bill.grandTotal)}</span>
                </div>
                <div className="flex justify-between text-sm font-semibold text-emerald-700">
                  <span>Paid Amount</span>
                  <span>{formatCurrency(bill.paidAmount)}</span>
                </div>
                <div className="border-t border-slate-200 pt-2 flex justify-between text-base font-bold text-rose-700">
                  <span>Outstanding Balance</span>
                  <span>{formatCurrency(bill.balance)}</span>
                </div>
              </div>

              {canModifyDiscount && (
                <div className="border-t border-slate-100 pt-4 space-y-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Discount &amp; Tax Settings
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600">
                        Discount (INR)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={discountInput}
                        onChange={(e) => setDiscountInput(e.target.value)}
                        className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600">
                        Tax (%)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={50}
                        value={taxInput}
                        onChange={(e) => setTaxInput(e.target.value)}
                        className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={updatingMeta}
                    onClick={handleUpdateMeta}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                  >
                    {updatingMeta ? 'Recalculating...' : 'Apply Discount & Tax'}
                  </button>
                </div>
              )}

              {bill.admissionId && (
                <Link
                  href="/ipd"
                  className="block w-full rounded-lg bg-slate-900 py-2.5 text-center text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Go to IPD / Discharge →
                </Link>
              )}
            </Card>
          </div>
        </div>
      )}

      <Modal open={payOpen} onClose={() => setPayOpen(false)} title="Record Payment">
        <form onSubmit={handlePayment} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Amount (INR) *</label>
              <input
                type="number"
                step="0.01"
                min={0.01}
                max={bill?.balance || undefined}
                required
                value={payForm.amount}
                onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Payment Mode *</label>
              <select
                value={payForm.mode}
                onChange={(e) => setPayForm({ ...payForm, mode: e.target.value as PaymentMode })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="UPI">UPI</option>
                <option value="CASH">Cash</option>
                <option value="CARD">Card</option>
                <option value="INSURANCE">Insurance</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Transaction Reference
            </label>
            <input
              placeholder="e.g. TXN-40291"
              value={payForm.reference}
              onChange={(e) => setPayForm({ ...payForm, reference: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPayOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={paying}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
            >
              {paying && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Confirm Payment
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(itemToDelete)}
        onClose={() => setItemToDelete(null)}
        title="Remove Bill Line Item?"
        message={`Remove "${itemToDelete?.description || ''}" (${formatCurrency(itemToDelete?.total || 0)}) from this invoice? Totals will be recalculated automatically.`}
        confirmLabel="Remove Charge"
        loading={deletingItem}
        onConfirm={async () => {
          if (!itemToDelete) return;
          setDeletingItem(true);
          await handleRemoveItem(itemToDelete.id);
          setDeletingItem(false);
          setItemToDelete(null);
        }}
      />
    </AppShell>
  );
}
