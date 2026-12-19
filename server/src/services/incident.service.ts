import { findActiveContractForRoom } from '../repositories/contract.repository.js';
import {
  createIncident,
  findIncidentById,
  findIncidentOwnership,
  findIncidentsForUser,
  updateIncidentStatus,
  type IncidentFilters,
  type IncidentPriority,
  type IncidentRecord,
  type IncidentStatus,
} from '../repositories/incident.repository.js';
import { findRoomWithOwner } from '../repositories/room.repository.js';
import { findUserById } from '../repositories/user.repository.js';
import type { AuthUser } from '../types/auth.js';
import { HttpError } from '../utils/httpError.js';
import { assertCanAccessOwner } from '../utils/ownership.js';

export interface CreateIncidentRequest {
  room_id: number;
  title: string;
  description?: string | null;
  priority?: IncidentPriority;
  tenant_id?: number;
}

const nextStatuses: Record<IncidentStatus, IncidentStatus[]> = {
  OPEN: ['IN_PROGRESS'],
  IN_PROGRESS: ['RESOLVED'],
  RESOLVED: [],
};

export async function listIncidents(user: AuthUser, filters: IncidentFilters): Promise<IncidentRecord[]> {
  return findIncidentsForUser(user.id, user.role, filters);
}

export async function createIncidentForUser(
  user: AuthUser,
  input: CreateIncidentRequest,
): Promise<IncidentRecord> {
  const room = await findRoomWithOwner(input.room_id);
  if (!room) {
    throw new HttpError(404, 'Room not found');
  }

  let tenantId: number;

  if (user.role === 'TENANT') {
    if (input.tenant_id !== undefined && input.tenant_id !== user.id) {
      throw new HttpError(403, 'Tenants can only create incidents for themselves');
    }
    const activeContract = await findActiveContractForRoom(input.room_id, user.id);
    if (!activeContract) {
      throw new HttpError(403, 'You can only report incidents for your rented room');
    }
    tenantId = user.id;
  } else {
    assertCanAccessOwner(user, room.owner_id);
    if (input.tenant_id !== undefined) {
      const target = await findUserById(input.tenant_id);
      if (!target || target.role !== 'TENANT') {
        throw new HttpError(400, 'tenant_id must be an existing TENANT account');
      }
      tenantId = input.tenant_id;
    } else {
      const activeContract = await findActiveContractForRoom(input.room_id);
      tenantId = activeContract ? activeContract.tenant_id : user.id;
    }
  }

  const id = await createIncident({
    room_id: input.room_id,
    tenant_id: tenantId,
    title: input.title,
    description: input.description ?? null,
    priority: input.priority ?? 'MEDIUM',
  });

  const created = await findIncidentById(id);
  if (!created) {
    throw new Error('Created incident could not be loaded');
  }
  return created;
}

export async function updateIncidentStatusForUser(
  user: AuthUser,
  id: number,
  status: IncidentStatus,
): Promise<IncidentRecord> {
  const incident = await findIncidentOwnership(id);
  if (!incident) {
    throw new HttpError(404, 'Incident not found');
  }
  assertCanAccessOwner(user, incident.owner_id);

  if (!nextStatuses[incident.status].includes(status)) {
    throw new HttpError(400, `Invalid status transition from ${incident.status} to ${status}`);
  }

  const updated = await updateIncidentStatus(id, status);
  if (!updated) {
    throw new HttpError(404, 'Incident not found');
  }
  const result = await findIncidentById(id);
  if (!result) {
    throw new HttpError(404, 'Incident not found');
  }
  return result;
}
