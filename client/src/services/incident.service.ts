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
  room_id?: number;
}

export const incidentService = {
  async getIncidents(params?: IncidentFilterParams): Promise<Incident[]> {
    let incidents = await api.get<Incident[]>('/incidents', {
      status: params?.status || undefined,
      room_id: params?.room_id,
    });
    if (params?.priority) {
      incidents = incidents.filter((item) => item.priority === params.priority);
    }
    if (params?.building_id) {
      incidents = incidents.filter(
        (item) => String(item.building_id ?? '') === String(params.building_id)
      );
    }
    const keyword = params?.search?.trim().toLowerCase();
    if (keyword) {
      incidents = incidents.filter((item) =>
        [item.title, item.description, item.room_code, item.tenant_name, item.building_name]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(keyword))
      );
    }
    return incidents;
  },

  async createIncident(payload: CreateIncidentPayload): Promise<Incident> {
    return api.post<Incident>('/incidents', payload);
  },

  async updateIncidentStatus(id: number, status: IncidentStatus): Promise<Incident> {
    return api.patch<Incident>(`/incidents/${id}/status`, { status });
  },
};
