import { findActiveContractForRoom } from '../repositories/contract.repository.js';
import {
  createAsset,
  deleteAsset,
  findAssetById,
  findAssetsByRoom,
  updateAsset,
  type AssetCategory,
  type AssetCondition,
  type RoomAssetRecord,
} from '../repositories/asset.repository.js';
import { findRoomWithOwner } from '../repositories/room.repository.js';
import type { AuthUser } from '../types/auth.js';
import { HttpError } from '../utils/httpError.js';
import { assertCanAccessOwner } from '../utils/ownership.js';

export interface AssetCreateInput {
  name: string;
  category: AssetCategory;
  quantity: number;
  condition: AssetCondition;
  note?: string | null;
}

export interface AssetUpdateInput {
  name?: string;
  category?: AssetCategory;
  quantity?: number;
  condition?: AssetCondition;
  note?: string | null;
}

async function assertRoomAccessible(user: AuthUser, roomId: number, managing: boolean): Promise<void> {
  const room = await findRoomWithOwner(roomId);
  if (!room) {
    throw new HttpError(404, 'Room not found');
  }
  if (user.role === 'TENANT') {
    if (managing) {
      throw new HttpError(403, 'Bạn không có quyền thay đổi tài sản phòng.');
    }
    const contract = await findActiveContractForRoom(roomId, user.id);
    if (!contract) {
      throw new HttpError(403, 'Bạn chỉ có thể xem tài sản của phòng đang thuê.');
    }
    return;
  }
  assertCanAccessOwner(user, room.owner_id);
}

export async function listAssetsForUser(user: AuthUser, roomId: number): Promise<RoomAssetRecord[]> {
  await assertRoomAccessible(user, roomId, false);
  return findAssetsByRoom(roomId);
}

export async function createAssetForUser(
  user: AuthUser,
  roomId: number,
  input: AssetCreateInput,
): Promise<RoomAssetRecord> {
  await assertRoomAccessible(user, roomId, true);
  const id = await createAsset({
    room_id: roomId,
    name: input.name,
    category: input.category,
    quantity: input.quantity,
    condition: input.condition,
    note: input.note ?? null,
  });
  const created = await findAssetById(id);
  if (!created) {
    throw new Error('Created asset could not be loaded');
  }
  return created;
}

export async function updateAssetForUser(
  user: AuthUser,
  roomId: number,
  assetId: number,
  input: AssetUpdateInput,
): Promise<RoomAssetRecord> {
  await assertRoomAccessible(user, roomId, true);
  const existing = await findAssetById(assetId);
  if (!existing || existing.room_id !== roomId) {
    throw new HttpError(404, 'Asset not found');
  }
  const updated = await updateAsset(assetId, {
    room_id: roomId,
    name: input.name ?? existing.name,
    category: input.category ?? existing.category,
    quantity: input.quantity ?? existing.quantity,
    condition: input.condition ?? existing.condition,
    note: input.note !== undefined ? input.note : existing.note,
  });
  if (!updated) {
    throw new HttpError(404, 'Asset not found');
  }
  return updated;
}

export async function deleteAssetForUser(user: AuthUser, roomId: number, assetId: number): Promise<void> {
  await assertRoomAccessible(user, roomId, true);
  const existing = await findAssetById(assetId);
  if (!existing || existing.room_id !== roomId) {
    throw new HttpError(404, 'Asset not found');
  }
  const deleted = await deleteAsset(assetId);
  if (!deleted) {
    throw new HttpError(404, 'Asset not found');
  }
}
