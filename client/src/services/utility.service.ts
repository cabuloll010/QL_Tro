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
  async getServices(buildingId?: string): Promise<ServiceConfig[]> {
    return api.get<ServiceConfig[]>('/services', {
      building_id: buildingId || undefined,
    });
  },

  async createService(payload: ServiceConfigPayload): Promise<ServiceConfig> {
    return api.post<ServiceConfig>('/services', payload);
  },

  async updateService(
    id: number,
    payload: Partial<ServiceConfigPayload>
  ): Promise<ServiceConfig> {
    return api.put<ServiceConfig>(`/services/${id}`, payload);
  },

  async deleteService(id: number): Promise<void> {
    return api.delete<void>(`/services/${id}`);
  },

  async getReadings(params?: UtilityReadingFilterParams): Promise<UtilityReading[]> {
    let readings = await api.get<UtilityReading[]>('/utilities', {
      month: params?.billing_month || undefined,
      building_id: params?.building_id || undefined,
    });
    if (params?.room_id) {
      readings = readings.filter((item) => String(item.room_id) === String(params.room_id));
    }
    if (params?.anomaly_only) {
      readings = readings.filter((item) => item.is_anomaly);
    }
    return readings;
  },

  async recordReading(payload: CreateUtilityReadingPayload): Promise<UtilityReading> {
    return api.post<UtilityReading>('/utilities', payload);
  },
};
