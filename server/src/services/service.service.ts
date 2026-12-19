import { findBuildingById } from '../repositories/building.repository.js';
import {
  createService,
  deleteService,
  findServiceById,
  findServicesForUser,
  updateService,
  type ServiceInput,
  type ServiceRecord,
} from '../repositories/service.repository.js';
import type { AuthUser } from '../types/auth.js';
import { HttpError } from '../utils/httpError.js';
import { assertCanAccessOwner } from '../utils/ownership.js';

export interface ServiceCreateInput {
  building_id: number;
  name: string;
  unit: string;
  unit_price: number;
  is_mandatory?: boolean;
}

export interface ServiceUpdateInput {
  building_id?: number;
  name?: string;
  unit?: string;
  unit_price?: number;
  is_mandatory?: boolean;
}

async function assertBuildingAccessible(user: AuthUser, buildingId: number): Promise<void> {
  const building = await findBuildingById(buildingId);
  if (!building) {
    throw new HttpError(404, 'Building not found');
  }
  assertCanAccessOwner(user, building.owner_id);
}

export async function listServices(user: AuthUser, buildingId?: number): Promise<ServiceRecord[]> {
  return findServicesForUser(user.id, user.role, buildingId);
}

export async function createServiceForUser(
  user: AuthUser,
  input: ServiceCreateInput,
): Promise<ServiceRecord> {
  await assertBuildingAccessible(user, input.building_id);
  return createService({
    building_id: input.building_id,
    name: input.name,
    unit: input.unit,
    unit_price: input.unit_price,
    is_mandatory: input.is_mandatory ?? false,
  });
}

export async function updateServiceForUser(
  user: AuthUser,
  id: number,
  input: ServiceUpdateInput,
): Promise<ServiceRecord> {
  const existing = await findServiceById(id);
  if (!existing) {
    throw new HttpError(404, 'Service not found');
  }
  assertCanAccessOwner(user, existing.owner_id);

  const targetBuildingId = input.building_id ?? existing.building_id;
  if (targetBuildingId !== existing.building_id) {
    await assertBuildingAccessible(user, targetBuildingId);
  }

  const merged: ServiceInput = {
    building_id: targetBuildingId,
    name: input.name ?? existing.name,
    unit: input.unit ?? existing.unit,
    unit_price: input.unit_price ?? existing.unit_price,
    is_mandatory: input.is_mandatory ?? existing.is_mandatory,
  };
  const updated = await updateService(id, merged);
  if (!updated) {
    throw new HttpError(404, 'Service not found');
  }
  return updated;
}

export async function deleteServiceForUser(user: AuthUser, id: number): Promise<void> {
  const existing = await findServiceById(id);
  if (!existing) {
    throw new HttpError(404, 'Service not found');
  }
  assertCanAccessOwner(user, existing.owner_id);
  const deleted = await deleteService(id);
  if (!deleted) {
    throw new HttpError(404, 'Service not found');
  }
}
