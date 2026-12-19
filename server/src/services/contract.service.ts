import { runInTransaction } from '../config/db.js';
import {
  createContract,
  endContract,
  findContractById,
  findContractWithOwner,
  findContractsForUser,
  updateContractEndDate,
  type ContractFilters,
  type ContractRecord,
} from '../repositories/contract.repository.js';
import { findRoomWithOwner, updateRoomStatus } from '../repositories/room.repository.js';
import { findUserById } from '../repositories/user.repository.js';
import type { AuthUser } from '../types/auth.js';
import { HttpError } from '../utils/httpError.js';
import { assertCanAccessOwner } from '../utils/ownership.js';

export interface CreateContractInput {
  room_id: number;
  tenant_id: number;
  start_date: Date;
  end_date: Date;
  deposit?: number;
  monthly_rent: number;
}

export async function listContracts(user: AuthUser, filters: ContractFilters): Promise<ContractRecord[]> {
  return findContractsForUser(user.id, user.role, filters);
}

export async function createContractForUser(
  user: AuthUser,
  input: CreateContractInput,
): Promise<ContractRecord> {
  const endDate = input.end_date.toISOString().slice(0, 10);
  const startDate = input.start_date.toISOString().slice(0, 10);
  if (endDate <= startDate) {
    throw new HttpError(400, 'end_date must be after start_date');
  }

  const tenant = await findUserById(input.tenant_id);
  if (!tenant || tenant.role !== 'TENANT') {
    throw new HttpError(400, 'Tenant must be an existing TENANT account');
  }
  if (!tenant.is_active) {
    throw new HttpError(400, 'Tenant account is inactive');
  }

  return runInTransaction(async (transaction) => {
    const room = await findRoomWithOwner(input.room_id, transaction);
    if (!room) {
      throw new HttpError(404, 'Room not found');
    }
    assertCanAccessOwner(user, room.owner_id);
    if (room.status !== 'AVAILABLE') {
      throw new HttpError(409, 'Room is not available');
    }

    const contractId = await createContract(
      {
        room_id: input.room_id,
        tenant_id: input.tenant_id,
        start_date: input.start_date,
        end_date: input.end_date,
        deposit: input.deposit ?? 0,
        monthly_rent: input.monthly_rent,
      },
      transaction,
    );
    await updateRoomStatus(input.room_id, 'OCCUPIED', transaction);

    const created = await findContractById(contractId, transaction);
    if (!created) {
      throw new Error('Created contract could not be loaded');
    }
    return created;
  });
}

export async function renewContractForUser(
  user: AuthUser,
  id: number,
  newEndDate: Date,
): Promise<ContractRecord> {
  return runInTransaction(async (transaction) => {
    const contract = await findContractWithOwner(id, transaction);
    if (!contract) {
      throw new HttpError(404, 'Contract not found');
    }
    assertCanAccessOwner(user, contract.owner_id);
    if (contract.status === 'ENDED') {
      throw new HttpError(409, 'Cannot renew an ended contract');
    }

    const newEnd = newEndDate.toISOString().slice(0, 10);
    const currentEnd = contract.end_date.toISOString().slice(0, 10);
    const startDate = contract.start_date.toISOString().slice(0, 10);
    if (newEnd <= currentEnd) {
      throw new HttpError(400, 'New end_date must be after current end_date');
    }
    if (newEnd <= startDate) {
      throw new HttpError(400, 'New end_date must be after start_date');
    }

    const nextStatus = contract.status === 'EXPIRING' ? 'ACTIVE' : contract.status;
    await updateContractEndDate(id, newEndDate, nextStatus, transaction);

    const updated = await findContractById(id, transaction);
    if (!updated) {
      throw new HttpError(404, 'Contract not found');
    }
    return updated;
  });
}

export async function endContractForUser(user: AuthUser, id: number): Promise<ContractRecord> {
  return runInTransaction(async (transaction) => {
    const contract = await findContractWithOwner(id, transaction);
    if (!contract) {
      throw new HttpError(404, 'Contract not found');
    }
    assertCanAccessOwner(user, contract.owner_id);
    if (contract.status === 'ENDED') {
      throw new HttpError(409, 'Contract is already ended');
    }

    await endContract(id, transaction);
    await updateRoomStatus(contract.room_id, 'AVAILABLE', transaction);

    const updated = await findContractById(id, transaction);
    if (!updated) {
      throw new HttpError(404, 'Contract not found');
    }
    return updated;
  });
}
