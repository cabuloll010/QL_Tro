import { findBuildingById } from '../repositories/building.repository.js';
import {
  hasActiveContractInBuilding,
  hasTenantContractInOwnerBuildings,
} from '../repositories/contract.repository.js';
import {
  createNotification,
  findNotificationById,
  findNotificationsForUser,
  markNotificationRead,
  type NotificationRecord,
} from '../repositories/notification.repository.js';
import { findUserById } from '../repositories/user.repository.js';
import type { AuthUser } from '../types/auth.js';
import { HttpError } from '../utils/httpError.js';
import { assertCanAccessOwner } from '../utils/ownership.js';

export interface CreateNotificationRequest {
  title: string;
  content?: string | null;
  user_id?: number | null;
  building_id?: number | null;
}

async function canUserAccessNotification(
  user: AuthUser,
  notification: NotificationRecord,
): Promise<boolean> {
  if (user.role === 'ADMIN') {
    return true;
  }
  if (notification.user_id === user.id) {
    return true;
  }
  if (notification.user_id === null && notification.building_id === null) {
    return true;
  }
  if (notification.user_id === null && notification.building_id !== null) {
    if (user.role === 'LANDLORD') {
      const building = await findBuildingById(notification.building_id);
      return Boolean(building && building.owner_id === user.id);
    }
    return hasActiveContractInBuilding(user.id, notification.building_id);
  }
  return false;
}

export async function listNotifications(user: AuthUser): Promise<NotificationRecord[]> {
  return findNotificationsForUser(user.id, user.role);
}

export async function createNotificationForUser(
  user: AuthUser,
  input: CreateNotificationRequest,
): Promise<NotificationRecord> {
  const targetUserId = input.user_id ?? null;
  const targetBuildingId = input.building_id ?? null;

  if (user.role === 'LANDLORD' && targetUserId === null && targetBuildingId === null) {
    throw new HttpError(403, 'Landlords must target a building or user');
  }

  if (targetBuildingId !== null) {
    const building = await findBuildingById(targetBuildingId);
    if (!building) {
      throw new HttpError(404, 'Building not found');
    }
    assertCanAccessOwner(user, building.owner_id);
  }

  if (targetUserId !== null) {
    const target = await findUserById(targetUserId);
    if (!target) {
      throw new HttpError(404, 'Target user not found');
    }
    if (user.role === 'LANDLORD' && targetUserId !== user.id) {
      const linked = await hasTenantContractInOwnerBuildings(targetUserId, user.id);
      if (!linked) {
        throw new HttpError(403, 'You can only notify users in your buildings');
      }
    }
  }

  const id = await createNotification({
    user_id: targetUserId,
    building_id: targetBuildingId,
    title: input.title,
    content: input.content ?? null,
  });

  const created = await findNotificationById(id);
  if (!created) {
    throw new Error('Created notification could not be loaded');
  }
  return created;
}

export async function markNotificationReadForUser(
  user: AuthUser,
  id: number,
): Promise<NotificationRecord> {
  const notification = await findNotificationById(id);
  if (!notification) {
    throw new HttpError(404, 'Notification not found');
  }
  const canAccess = await canUserAccessNotification(user, notification);
  if (!canAccess) {
    throw new HttpError(403, 'You do not have permission to access this notification');
  }
  await markNotificationRead(id);
  const updated = await findNotificationById(id);
  if (!updated) {
    throw new HttpError(404, 'Notification not found');
  }
  return updated;
}
