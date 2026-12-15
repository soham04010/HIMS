import { PaymentStatus } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { computeBillTotals } from '../src/utils/billing';

describe('computeBillTotals', () => {
  it('computes subtotal, discount, tax, grand total, and unpaid balance accurately', () => {
    const result = computeBillTotals({
      items: [{ total: 3000 }, { total: 1500 }, { total: 500 }],
      discount: 500,
      taxPercent: 10,
      payments: [],
    });

    expect(result.subtotal).toBe(5000);
    expect(result.discount).toBe(500);
    expect(result.taxAmount).toBe(450);
    expect(result.grandTotal).toBe(4950);
    expect(result.paidAmount).toBe(0);
    expect(result.balance).toBe(4950);
    expect(result.paymentStatus).toBe(PaymentStatus.UNPAID);
  });

  it('marks partially paid when payment is positive and less than grand total', () => {
    const result = computeBillTotals({
      items: [{ total: 2000 }],
      discount: 0,
      taxPercent: 0,
      payments: [{ amount: 750 }],
    });

    expect(result.paidAmount).toBe(750);
    expect(result.balance).toBe(1250);
    expect(result.paymentStatus).toBe(PaymentStatus.PARTIALLY_PAID);
  });

  it('marks paid when payments cover grand total', () => {
    const result = computeBillTotals({
      items: [{ total: 1200 }, { total: 800 }],
      discount: 200,
      taxPercent: 5,
      payments: [{ amount: 1000 }, { amount: 890 }],
    });

    // (2000 - 200) * 1.05 = 1890
    expect(result.grandTotal).toBe(1890);
    expect(result.paidAmount).toBe(1890);
    expect(result.balance).toBe(0);
    expect(result.paymentStatus).toBe(PaymentStatus.PAID);
  });

  it('clamps discount to subtotal so grand total never becomes negative', () => {
    const result = computeBillTotals({
      items: [{ total: 500 }],
      discount: 999,
      taxPercent: 5,
      payments: [],
    });

    expect(result.discount).toBe(500);
    expect(result.grandTotal).toBe(0);
    expect(result.balance).toBe(0);
  });
});
