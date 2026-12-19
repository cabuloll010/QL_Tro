import { api } from '@/src/services/api';
import type { RoomAsset, RoomAssetPayload } from '@/src/types';

export const assetService = {
  async getRoomAssets(roomId: number): Promise<RoomAsset[]> {
    return api.get<RoomAsset[]>(`/rooms/${roomId}/assets`);
  },

  async createRoomAsset(roomId: number, payload: RoomAssetPayload): Promise<RoomAsset> {
    return api.post<RoomAsset>(`/rooms/${roomId}/assets`, payload);
  },

  async updateRoomAsset(
    roomId: number,
    assetId: number,
    payload: Partial<RoomAssetPayload>,
  ): Promise<RoomAsset> {
    return api.put<RoomAsset>(`/rooms/${roomId}/assets/${assetId}`, payload);
  },

  async deleteRoomAsset(roomId: number, assetId: number): Promise<void> {
    return api.delete<void>(`/rooms/${roomId}/assets/${assetId}`);
  },
};
