import {
  createUtility,
  findUtilityById,
  findUtilityByRoomAndMonth,
  findUtilitiesForUser,
  type UtilityFilters,
  type UtilityRecord,
} from '../repositories/utility.repository.js';
import { findRoomWithOwner } from '../repositories/room.repository.js';
import type { AuthUser } from '../types/auth.js';
import { HttpError } from '../utils/httpError.js';
import { assertCanAccessOwner } from '../utils/ownership.js';
import { previousBillingMonth } from '../utils/validation.js';

export interface UtilityCreateInput {
  room_id: number;
  billing_month: string;
  electric_old: number;
  electric_new: number;
  water_old: number;
  water_new: number;
}

function exceedsThirtyPercent(current: number, previous: number): boolean {
  if (current <= previous) {
    return false;
  }
  if (previous <= 0) {
    return current > 0;
  }
  return current > previous * 1.3;
}

export async function listUtilities(user: AuthUser, filters: UtilityFilters): Promise<UtilityRecord[]> {
  return findUtilitiesForUser(user.id, user.role, filters);
}

export async function createUtilityForUser(
  user: AuthUser,
  input: UtilityCreateInput,
): Promise<UtilityRecord> {
  if (input.electric_new < input.electric_old) {
    throw new HttpError(400, 'electric_new must be greater than or equal to electric_old');
  }
  if (input.water_new < input.water_old) {
    throw new HttpError(400, 'water_new must be greater than or equal to water_old');
  }

  const room = await findRoomWithOwner(input.room_id);
  if (!room) {
    throw new HttpError(404, 'Room not found');
  }
  assertCanAccessOwner(user, room.owner_id);

  const duplicate = await findUtilityByRoomAndMonth(input.room_id, input.billing_month);
  if (duplicate) {
    throw new HttpError(409, 'Utility reading already exists for this room and month');
  }

  const previous = await findUtilityByRoomAndMonth(
    input.room_id,
    previousBillingMonth(input.billing_month),
  );

  let isAnomaly = false;
  if (previous) {
    const electricConsumption = input.electric_new - input.electric_old;
    const waterConsumption = input.water_new - input.water_old;
    isAnomaly =
      exceedsThirtyPercent(electricConsumption, Number(previous.electric_consumption)) ||
      exceedsThirtyPercent(waterConsumption, Number(previous.water_consumption));
  }

  const id = await createUtility({
    room_id: input.room_id,
    billing_month: input.billing_month,
    electric_old: input.electric_old,
    electric_new: input.electric_new,
    water_old: input.water_old,
    water_new: input.water_new,
    is_anomaly: isAnomaly,
  });

  const created = await findUtilityById(id);
  if (!created) {
    throw new Error('Created utility reading could not be loaded');
  }
  return created;
}
