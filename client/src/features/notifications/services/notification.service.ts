import { apiClient } from "@/services/api/client";
import type { NotificationService } from "@/services/contracts";
import type { ApiResponse } from "@/types/api";
import type { NotificationItem, NotificationPreference } from "@/types/domain";

class HttpNotificationService implements NotificationService {
  async getNotifications(params?: {
    workspaceId?: string;
    unread?: boolean;
    type?: string;
    limit?: number;
  }): Promise<{ notifications: NotificationItem[]; unreadCount: number }> {
    const res = await apiClient.get<
      ApiResponse<{ notifications: NotificationItem[]; unreadCount?: number }>
    >("/notifications", {
      params: {
        ...(params?.workspaceId ? { workspaceId: params.workspaceId } : {}),
        ...(params?.unread !== undefined ? { unread: String(params.unread) } : {}),
        ...(params?.type ? { type: params.type } : {}),
        ...(params?.limit ? { limit: params.limit } : {}),
      },
    });
    const notifications = res.data.data.notifications ?? [];
    const unreadCount =
      res.data.data.unreadCount ??
      notifications.filter((n) => !n.isRead).length;
    return { notifications, unreadCount };
  }

  async getUnreadCount(workspaceId?: string): Promise<number> {
    const res = await apiClient.get<ApiResponse<{ unreadCount: number }>>(
      "/notifications/unread-count",
      { params: workspaceId ? { workspaceId } : undefined },
    );
    return res.data.data.unreadCount;
  }

  async markAsRead(
    notificationId: string,
    isRead = true,
  ): Promise<NotificationItem> {
    const res = await apiClient.patch<
      ApiResponse<{ notification: NotificationItem; unreadCount: number }>
    >(`/notifications/${notificationId}`, { isRead });
    return res.data.data.notification;
  }

  async markAllAsRead(workspaceId?: string): Promise<void> {
    await apiClient.post("/notifications/mark-all-read", {
      ...(workspaceId ? { workspaceId } : {}),
    });
  }

  async deleteNotification(notificationId: string): Promise<void> {
    await apiClient.delete(`/notifications/${notificationId}`);
  }

  async getNotificationPreferences(): Promise<NotificationPreference> {
    const res = await apiClient.get<ApiResponse<NotificationPreference>>(
      "/notifications/preferences",
    );
    return res.data.data;
  }

  async updateNotificationPreferences(
    input: Partial<NotificationPreference>,
  ): Promise<NotificationPreference> {
    const res = await apiClient.patch<ApiResponse<NotificationPreference>>(
      "/notifications/preferences",
      input,
    );
    return res.data.data;
  }
}

export const notificationService = new HttpNotificationService();
