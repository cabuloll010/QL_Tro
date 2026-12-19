import { api } from '@/src/services/api';
import type {
  Building,
  CreateBuildingPayload,
  Room,
  RoomPayload,
  RoomStatus,
} from '@/src/types';

export interface RoomFilterParams {
  building_id?: string;
  status?: RoomStatus | '';
  search?: string;
  floor?: number;
}

export const roomService = {
  async getBuildings(): Promise<Building[]> {
    return api.get<Building[]>('/buildings');
  },

  async createBuilding(payload: CreateBuildingPayload): Promise<Building> {
    return api.post<Building>('/buildings', payload);
  },

  async getRooms(params?: RoomFilterParams): Promise<Room[]> {
    return api.get<Room[]>('/rooms', {
      building_id: params?.building_id,
      status: params?.status || undefined,
      search: params?.search?.trim() || undefined,
      floor: params?.floor,
    });
  },

  async getRoomById(id: string): Promise<Room> {
    return api.get<Room>(`/rooms/${id}`);
  },

  async createRoom(payload: RoomPayload): Promise<Room> {
    return api.post<Room>('/rooms', payload);
  },

  async updateRoom(id: string, payload: Partial<RoomPayload>): Promise<Room> {
    return api.put<Room>(`/rooms/${id}`, payload);
  },

  async deleteRoom(id: string): Promise<void> {
    return api.delete<void>(`/rooms/${id}`);
  },
};
