import { api } from '@/src/services/api';
import {
  NotificationScope,
  type CreateNotificationPayload,
  type NotificationItem,
} from '@/src/types';

export interface NotificationFilterParams {
  scope?: NotificationScope | '';
  building_id?: string;
}

function getScope(item: NotificationItem): NotificationScope {
  if (item.user_id !== null) return NotificationScope.TENANT;
  if (item.building_id !== null) return NotificationScope.BUILDING;
  return NotificationScope.ALL;
}

export const notificationService = {
  async getNotifications(params?: NotificationFilterParams): Promise<NotificationItem[]> {
    let notifications = await api.get<NotificationItem[]>('/notifications');
    if (params?.scope) {
      notifications = notifications.filter((item) => getScope(item) === params.scope);
    }
    if (params?.building_id) {
      notifications = notifications.filter(
        (item) => String(item.building_id ?? '') === String(params.building_id)
      );
    }
    return notifications;
  },

  async createNotification(payload: CreateNotificationPayload): Promise<NotificationItem> {
    return api.post<NotificationItem>('/notifications', payload);
  },

  async markAsRead(id: number): Promise<NotificationItem> {
    return api.patch<NotificationItem>(`/notifications/${id}/read`);
  },
};
