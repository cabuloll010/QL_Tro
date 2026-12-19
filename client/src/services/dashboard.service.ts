import { api } from '@/src/services/api';
import type {
  AssistantQueryPayload,
  AssistantQueryResponse,
  DashboardSummary,
} from '@/src/types';

export const dashboardService = {
  async getSummary(): Promise<DashboardSummary> {
    return api.get<DashboardSummary>('/dashboard/summary');
  },

  async askAssistant(payload: AssistantQueryPayload): Promise<AssistantQueryResponse> {
    return api.post<AssistantQueryResponse>('/dashboard/assistant', payload);
  },
};
