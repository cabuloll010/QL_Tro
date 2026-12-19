import { findBuildingById } from '../repositories/building.repository.js';
import {
  createRoom,
  deleteRoom,
  findAvailableRoomsWithOwner,
  findRoomByCode,
  findRoomById,
  findRoomWithOwner,
  findRoomsForUser,
  updateRoom,
  type AvailableRoomRecord,
  type RoomFilters,
  type RoomInput,
  type RoomRecord,
  type RoomStatus,
} from '../repositories/room.repository.js';
import type { AuthUser } from '../types/auth.js';
import { HttpError } from '../utils/httpError.js';
import { assertCanAccessOwner } from '../utils/ownership.js';

export interface RoomCreateInput {
  building_id: number;
  floor: number;
  room_code: string;
  price: number;
  area?: number | null;
  max_occupants?: number;
  status?: RoomStatus;
  description?: string | null;
}

export interface RoomUpdateInput {
  building_id?: number;
  floor?: number;
  room_code?: string;
  price?: number;
  area?: number | null;
  max_occupants?: number;
  status?: RoomStatus;
  description?: string | null;
}

async function assertBuildingAccessible(user: AuthUser, buildingId: number): Promise<void> {
  const building = await findBuildingById(buildingId);
  if (!building) {
    throw new HttpError(404, 'Building not found');
  }
  assertCanAccessOwner(user, building.owner_id);
}

async function assertRoomCodeAvailable(
  buildingId: number,
  roomCode: string,
  currentRoomId?: number,
): Promise<void> {
  const duplicate = await findRoomByCode(buildingId, roomCode);
  if (duplicate && duplicate.id !== currentRoomId) {
    throw new HttpError(409, 'Room code already exists in this building');
  }
}

export async function listRooms(user: AuthUser, filters: RoomFilters): Promise<RoomRecord[]> {
  return findRoomsForUser(user.id, user.role, filters);
}

export async function listAvailableRooms(): Promise<AvailableRoomRecord[]> {
  return findAvailableRoomsWithOwner();
}

export async function getRoom(id: number): Promise<RoomRecord> {
  const room = await findRoomById(id);
  if (!room) {
    throw new HttpError(404, 'Room not found');
  }
  return room;
}

export async function createRoomForUser(user: AuthUser, input: RoomCreateInput): Promise<RoomRecord> {
  await assertBuildingAccessible(user, input.building_id);
  await assertRoomCodeAvailable(input.building_id, input.room_code);

  return createRoom({
    building_id: input.building_id,
    floor: input.floor,
    room_code: input.room_code,
    price: input.price,
    area: input.area ?? null,
    max_occupants: input.max_occupants ?? 1,
    status: input.status ?? 'AVAILABLE',
    description: input.description ?? null,
  });
}

export async function updateRoomForUser(
  user: AuthUser,
  id: number,
  input: RoomUpdateInput,
): Promise<RoomRecord> {
  const existing = await findRoomWithOwner(id);
  if (!existing) {
    throw new HttpError(404, 'Room not found');
  }
  assertCanAccessOwner(user, existing.owner_id);

  const targetBuildingId = input.building_id ?? existing.building_id;
  if (targetBuildingId !== existing.building_id) {
    await assertBuildingAccessible(user, targetBuildingId);
  }

  const current = await findRoomById(id);
  if (!current) {
    throw new HttpError(404, 'Room not found');
  }

  const finalInput: RoomInput = {
    building_id: targetBuildingId,
    floor: input.floor ?? current.floor,
    room_code: input.room_code ?? current.room_code,
    price: input.price ?? current.price,
    area: input.area !== undefined ? input.area : current.area,
    max_occupants: input.max_occupants ?? current.max_occupants,
    status: input.status ?? current.status,
    description: input.description !== undefined ? input.description : current.description,
  };

  if (finalInput.building_id !== current.building_id || finalInput.room_code !== current.room_code) {
    await assertRoomCodeAvailable(finalInput.building_id, finalInput.room_code, id);
  }

  const updated = await updateRoom(id, finalInput);
  if (!updated) {
    throw new HttpError(404, 'Room not found');
  }
  return updated;
}

export async function deleteRoomForUser(user: AuthUser, id: number): Promise<void> {
  const existing = await findRoomWithOwner(id);
  if (!existing) {
    throw new HttpError(404, 'Room not found');
  }
  assertCanAccessOwner(user, existing.owner_id);
  const deleted = await deleteRoom(id);
  if (!deleted) {
    throw new HttpError(404, 'Room not found');
  }
}
