import { createRequest, sql } from '../config/db.js';

export type PaymentMethod = 'CASH' | 'BANK_TRANSFER';

export interface PaymentRecord {
  id: number;
  invoice_id: number;
  amount: number;
  method: PaymentMethod;
  note: string | null;
  paid_at: Date;
  confirmed_by: number | null;
  confirmed_by_name: string | null;
}

export interface PaymentInput {
  invoice_id: number;
  amount: number;
  method: PaymentMethod;
  note: string | null;
  confirmed_by: number;
}

const paymentSelect = `
  SELECT p.id, p.invoice_id, p.amount, p.method, p.note, p.paid_at,
         p.confirmed_by, u.full_name AS confirmed_by_name
  FROM dbo.Payments p
  LEFT JOIN dbo.Users u ON u.id = p.confirmed_by
`;

export async function findPaymentById(
  id: number,
  transaction?: sql.Transaction,
): Promise<PaymentRecord | null> {
  const request = await createRequest(transaction);
  request.input('id', sql.Int, id);
  const result = await request.query(`${paymentSelect} WHERE p.id = @id`);
  return result.recordset[0] ?? null;
}

export async function createPayment(
  input: PaymentInput,
  transaction: sql.Transaction,
): Promise<number> {
  const request = await createRequest(transaction);
  request.input('invoice_id', sql.Int, input.invoice_id);
  request.input('amount', sql.Decimal(12, 2), input.amount);
  request.input('method', sql.NVarChar(20), input.method);
  request.input('note', sql.NVarChar(300), input.note);
  request.input('confirmed_by', sql.Int, input.confirmed_by);
  const result = await request.query(`
    INSERT INTO dbo.Payments (invoice_id, amount, method, note, confirmed_by)
    OUTPUT INSERTED.id
    VALUES (@invoice_id, @amount, @method, @note, @confirmed_by)
  `);
  return result.recordset[0].id;
}
