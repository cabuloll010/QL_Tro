import { api } from '@/src/services/api';
import type {
  CreateUtilityReadingPayload,
  ServiceConfig,
  ServiceConfigPayload,
  UtilityReading,
} from '@/src/types';

export interface UtilityReadingFilterParams {
  billing_month?: string;
  building_id?: string;
  room_id?: string;
  anomaly_only?: boolean;
}

export const utilityService = {
  async getServices(): Promise<ServiceConfig[]> {
    return api.get<ServiceConfig[]>('/services');
  },

  async createService(payload: ServiceConfigPayload): Promise<ServiceConfig> {
    return api.post<ServiceConfig>('/services', payload);
  },

  async updateService(
    id: string,
    payload: Partial<ServiceConfigPayload>
  ): Promise<ServiceConfig> {
    return api.put<ServiceConfig>(`/services/${id}`, payload);
  },

  async deleteService(id: string): Promise<void> {
    return api.delete<void>(`/services/${id}`);
  },

  async getReadings(params?: UtilityReadingFilterParams): Promise<UtilityReading[]> {
    return api.get<UtilityReading[]>('/utilities/readings', {
      billing_month: params?.billing_month,
      building_id: params?.building_id,
      room_id: params?.room_id,
      anomaly_only: params?.anomaly_only ? true : undefined,
    });
  },

  async recordReading(payload: CreateUtilityReadingPayload): Promise<UtilityReading> {
    return api.post<UtilityReading>('/utilities/readings', payload);
  },
};
