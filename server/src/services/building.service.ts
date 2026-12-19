import { findUserById } from '../repositories/user.repository.js';
import type { AuthUser } from '../types/auth.js';
import { HttpError } from '../utils/httpError.js';
import { assertCanAccessOwner } from '../utils/ownership.js';
import {
  createBuilding,
  deleteBuilding,
  findBuildingById,
  findBuildingsForUser,
  updateBuilding,
  type BuildingInput,
  type BuildingRecord,
} from '../repositories/building.repository.js';

export interface BuildingCreateInput {
  name: string;
  address: string;
  total_floors?: number;
  owner_id?: number;
}

export interface BuildingUpdateInput {
  name?: string;
  address?: string;
  total_floors?: number;
  owner_id?: number;
}

async function resolveOwnerId(currentOwnerId: number, requestedOwnerId: number | undefined, user: AuthUser): Promise<number> {
  if (user.role === 'LANDLORD') {
    if (requestedOwnerId !== undefined && requestedOwnerId !== user.id) {
      throw new HttpError(403, 'Landlords can only assign buildings they own');
    }
    return user.id;
  }

  const ownerId = requestedOwnerId ?? currentOwnerId;
  const owner = await findUserById(ownerId);
  if (!owner || (owner.role !== 'ADMIN' && owner.role !== 'LANDLORD')) {
    throw new HttpError(400, 'Owner must be an existing ADMIN or LANDLORD account');
  }
  return ownerId;
}

export async function listBuildings(user: AuthUser): Promise<BuildingRecord[]> {
  return findBuildingsForUser(user.id, user.role);
}

export async function getBuildingById(id: number): Promise<BuildingRecord> {
  const building = await findBuildingById(id);
  if (!building) {
    throw new HttpError(404, 'Building not found');
  }
  return building;
}

export async function createBuildingForUser(
  user: AuthUser,
  input: BuildingCreateInput,
): Promise<BuildingRecord> {
  const ownerId = await resolveOwnerId(user.id, input.owner_id, user);
  return createBuilding({
    name: input.name,
    address: input.address,
    owner_id: ownerId,
    total_floors: input.total_floors ?? 1,
  });
}

export async function updateBuildingForUser(
  user: AuthUser,
  id: number,
  input: BuildingUpdateInput,
): Promise<BuildingRecord> {
  const existing = await findBuildingById(id);
  if (!existing) {
    throw new HttpError(404, 'Building not found');
  }
  assertCanAccessOwner(user, existing.owner_id);

  const ownerId = await resolveOwnerId(existing.owner_id, input.owner_id, user);
  const merged: BuildingInput = {
    name: input.name ?? existing.name,
    address: input.address ?? existing.address,
    owner_id: ownerId,
    total_floors: input.total_floors ?? existing.total_floors,
  };
  const updated = await updateBuilding(id, merged);
  if (!updated) {
    throw new HttpError(404, 'Building not found');
  }
  return updated;
}

export async function deleteBuildingForUser(user: AuthUser, id: number): Promise<void> {
  const existing = await findBuildingById(id);
  if (!existing) {
    throw new HttpError(404, 'Building not found');
  }
  assertCanAccessOwner(user, existing.owner_id);
  const deleted = await deleteBuilding(id);
  if (!deleted) {
    throw new HttpError(404, 'Building not found');
  }
}
