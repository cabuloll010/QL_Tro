import { runInTransaction } from '../config/db.js';
import {
  findInvoiceById,
  findInvoiceForPayment,
  updateInvoicePayment,
  type InvoiceRecord,
  type InvoiceStatus,
} from '../repositories/invoice.repository.js';
import {
  createPayment,
  findPaymentById,
  type PaymentMethod,
  type PaymentRecord,
} from '../repositories/payment.repository.js';
import type { AuthUser } from '../types/auth.js';
import { HttpError } from '../utils/httpError.js';
import { assertCanAccessOwner } from '../utils/ownership.js';

export interface CreatePaymentInput {
  amount: number;
  method: PaymentMethod;
  note?: string | null;
}

export interface PaymentResult {
  payment: PaymentRecord;
  invoice: InvoiceRecord;
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export async function createPaymentForUser(
  user: AuthUser,
  invoiceId: number,
  input: CreatePaymentInput,
): Promise<PaymentResult> {
  return runInTransaction(async (transaction) => {
    const invoice = await findInvoiceForPayment(invoiceId, transaction);
    if (!invoice) {
      throw new HttpError(404, 'Invoice not found');
    }
    assertCanAccessOwner(user, invoice.owner_id);

    const totalAmount = roundMoney(Number(invoice.total_amount));
    const paidAmount = roundMoney(Number(invoice.paid_amount));
    const remaining = roundMoney(totalAmount - paidAmount);
    const amount = roundMoney(input.amount);

    if (amount > remaining) {
      throw new HttpError(400, 'Payment amount exceeds remaining balance', { remaining });
    }

    const newPaidAmount = roundMoney(paidAmount + amount);
    let status: InvoiceStatus = 'UNPAID';
    if (newPaidAmount >= totalAmount) {
      status = 'PAID';
    } else if (newPaidAmount > 0) {
      status = 'PARTIAL';
    }

    const paymentId = await createPayment(
      {
        invoice_id: invoiceId,
        amount,
        method: input.method,
        note: input.note ?? null,
        confirmed_by: user.id,
      },
      transaction,
    );
    await updateInvoicePayment(invoiceId, newPaidAmount, status, transaction);

    const payment = await findPaymentById(paymentId, transaction);
    const updatedInvoice = await findInvoiceById(invoiceId, transaction);
    if (!payment || !updatedInvoice) {
      throw new Error('Created payment or updated invoice could not be loaded');
    }
    return { payment, invoice: updatedInvoice };
  });
}
