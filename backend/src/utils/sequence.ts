import { Prisma } from '@prisma/client';

type TxClient = Prisma.TransactionClient;

export async function nextSequence(tx: TxClient, key: string): Promise<number> {
  const counter = await tx.sequenceCounter.upsert({
    where: { key },
    create: { key, value: 1 },
    update: { value: { increment: 1 } },
  });
  return counter.value;
}

export async function generateUhid(tx: TxClient): Promise<string> {
  const year = new Date().getFullYear();
  const seq = await nextSequence(tx, `UHID-${year}`);
  return `UHID-${year}-${String(seq).padStart(4, '0')}`;
}

export async function generateBillNumber(tx: TxClient): Promise<string> {
  const year = new Date().getFullYear();
  const seq = await nextSequence(tx, `BILL-${year}`);
  return `BILL-${year}-${String(seq).padStart(4, '0')}`;
}
