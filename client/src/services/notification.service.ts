import { api } from '@/src/services/api';
import type {
  CreateNotificationPayload,
  NotificationItem,
  NotificationScope,
} from '@/src/types';

export interface NotificationFilterParams {
  scope?: NotificationScope | '';
  building_id?: string;
}

export const notificationService = {
  async getNotifications(params?: NotificationFilterParams): Promise<NotificationItem[]> {
    return api.get<NotificationItem[]>('/notifications', {
      scope: params?.scope || undefined,
      building_id: params?.building_id,
    });
  },

  async createNotification(
    payload: CreateNotificationPayload
  ): Promise<NotificationItem> {
    return api.post<NotificationItem>('/notifications', payload);
  },

  async markAsRead(id: string): Promise<NotificationItem> {
    return api.patch<NotificationItem>(`/notifications/${id}/read`);
  },
};
