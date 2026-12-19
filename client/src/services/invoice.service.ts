import { api } from '@/src/services/api';
import type {
  GenerateInvoicesPayload,
  Invoice,
  InvoiceStatus,
  PaymentRecord,
  RecordPaymentPayload,
} from '@/src/types';

export interface InvoiceFilterParams {
  billing_month?: string;
  status?: InvoiceStatus | '';
  building_id?: string;
  search?: string;
}

export const invoiceService = {
  async getInvoices(params?: InvoiceFilterParams): Promise<Invoice[]> {
    return api.get<Invoice[]>('/invoices', {
      billing_month: params?.billing_month,
      status: params?.status || undefined,
      building_id: params?.building_id,
      search: params?.search?.trim() || undefined,
    });
  },

  async getMyInvoices(): Promise<Invoice[]> {
    return api.get<Invoice[]>('/invoices/my');
  },

  async generateMonthlyInvoices(payload: GenerateInvoicesPayload): Promise<{
    created_count: number;
    invoices?: Invoice[];
  }> {
    return api.post<{ created_count: number; invoices?: Invoice[] }>(
      '/invoices/generate',
      payload
    );
  },

  async recordPayment(
    invoiceId: string,
    payload: RecordPaymentPayload
  ): Promise<{ payment: PaymentRecord; invoice: Invoice }> {
    return api.post<{ payment: PaymentRecord; invoice: Invoice }>(
      `/invoices/${invoiceId}/payments`,
      payload
    );
  },
};
