import { api } from '@/src/services/api';
import type {
  CreateIncidentPayload,
  Incident,
  IncidentPriority,
  IncidentStatus,
} from '@/src/types';

export interface IncidentFilterParams {
  status?: IncidentStatus | '';
  priority?: IncidentPriority | '';
  building_id?: string;
  search?: string;
}

export const incidentService = {
  async getIncidents(params?: IncidentFilterParams): Promise<Incident[]> {
    return api.get<Incident[]>('/incidents', {
      status: params?.status || undefined,
      priority: params?.priority || undefined,
      building_id: params?.building_id,
      search: params?.search?.trim() || undefined,
    });
  },

  async createIncident(payload: CreateIncidentPayload): Promise<Incident> {
    return api.post<Incident>('/incidents', payload);
  },

  async updateIncidentStatus(id: string, status: IncidentStatus): Promise<Incident> {
    return api.patch<Incident>(`/incidents/${id}/status`, { status });
  },
};
