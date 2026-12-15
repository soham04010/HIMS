import { PaymentStatus, Prisma } from '@prisma/client';

export interface BillTotalsInput {
  items: Array<{ total: number }>;
  discount: number;
  taxPercent: number;
  payments: Array<{ amount: number }>;
}

export interface BillTotalsResult {
  subtotal: number;
  discount: number;
  taxPercent: number;
  taxAmount: number;
  grandTotal: number;
  paidAmount: number;
  balance: number;
  paymentStatus: PaymentStatus;
}

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/**
 * Pure server-side calculation of bill totals, balance, and payment status.
 */
export function computeBillTotals(input: BillTotalsInput): BillTotalsResult {
  const subtotal = round2(input.items.reduce((sum, item) => sum + item.total, 0));
  const discount = round2(Math.min(Math.max(input.discount, 0), subtotal));
  const taxableAmount = round2(Math.max(subtotal - discount, 0));
  const taxPercent = round2(Math.max(input.taxPercent, 0));
  const taxAmount = round2((taxableAmount * taxPercent) / 100);
  const grandTotal = round2(taxableAmount + taxAmount);
  const paidAmount = round2(input.payments.reduce((sum, p) => sum + p.amount, 0));
  const balance = round2(Math.max(grandTotal - paidAmount, 0));

  let paymentStatus: PaymentStatus = PaymentStatus.UNPAID;
  if (grandTotal === 0 && paidAmount === 0) {
    paymentStatus = itemsExist(input.items) ? PaymentStatus.PAID : PaymentStatus.UNPAID;
  } else if (paidAmount >= grandTotal && grandTotal > 0) {
    paymentStatus = PaymentStatus.PAID;
  } else if (paidAmount > 0) {
    paymentStatus = PaymentStatus.PARTIALLY_PAID;
  }

  return {
    subtotal,
    discount,
    taxPercent,
    taxAmount,
    grandTotal,
    paidAmount,
    balance,
    paymentStatus,
  };
}

function itemsExist(items: Array<{ total: number }>): boolean {
  return items.length > 0;
}

export async function recalculateBillTx(tx: Prisma.TransactionClient, billId: string) {
  const bill = await tx.bill.findUniqueOrThrow({
    where: { id: billId },
    include: { items: true, payments: true },
  });

  const totals = computeBillTotals({
    items: bill.items,
    discount: bill.discount,
    taxPercent: bill.taxPercent,
    payments: bill.payments,
  });

  return tx.bill.update({
    where: { id: billId },
    data: totals,
    include: {
      patient: true,
      admission: { include: { bed: true, doctor: true } },
      appointment: { include: { doctor: true } },
      items: { orderBy: { createdAt: 'asc' } },
      payments: { orderBy: { paidAt: 'desc' } },
    },
  });
}
