import { api } from '@/src/services/api';
import type {
  GenerateInvoicesPayload,
  GenerateInvoicesResponse,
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
    let invoices = await api.get<Invoice[]>('/invoices', {
      month: params?.billing_month || undefined,
      status: params?.status || undefined,
    });
    if (params?.building_id) {
      invoices = invoices.filter(
        (item) => String(item.building_id ?? '') === String(params.building_id)
      );
    }
    const keyword = params?.search?.trim().toLowerCase();
    if (keyword) {
      invoices = invoices.filter((item) =>
        [item.room_code, item.tenant_name, item.tenant_username, item.building_name, item.billing_month]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(keyword))
      );
    }
    return invoices;
  },

  async getMyInvoices(): Promise<Invoice[]> {
    return api.get<Invoice[]>('/invoices');
  },

  async generateMonthlyInvoices(payload: GenerateInvoicesPayload): Promise<GenerateInvoicesResponse> {
    return api.post<GenerateInvoicesResponse>('/invoices/generate', payload);
  },

  async recordPayment(
    invoiceId: number,
    payload: RecordPaymentPayload
  ): Promise<{ payment: PaymentRecord; invoice: Invoice }> {
    return api.post<{ payment: PaymentRecord; invoice: Invoice }>(
      `/invoices/${invoiceId}/payments`,
      payload
    );
  },
};
