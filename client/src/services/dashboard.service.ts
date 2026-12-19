import { api } from '@/src/services/api';
import type {
  AssistantQueryPayload,
  AssistantQueryResponse,
  DashboardAlert,
  DashboardSummary,
} from '@/src/types';

export const dashboardService = {
  async getSummary(billingMonth?: string): Promise<DashboardSummary> {
    return api.get<DashboardSummary>('/dashboard/summary', {
      billing_month: billingMonth,
    });
  },

  async getAlerts(): Promise<DashboardAlert[]> {
    return api.get<DashboardAlert[]>('/dashboard/alerts');
  },

  async askAssistant(payload: AssistantQueryPayload): Promise<AssistantQueryResponse> {
    return api.post<AssistantQueryResponse>('/dashboard/assistant', payload);
  },
};
