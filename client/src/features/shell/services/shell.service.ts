import { channelService } from "@/features/channels/services/channel.service";
import { dmService } from "@/features/direct-messages/services/dm.service";
import { notificationService } from "@/features/notifications/services/notification.service";
import { workspaceService } from "@/features/workspaces/services/workspace.service";
import type {
  Channel,
  DirectMessageConversation,
  NotificationItem,
  Workspace,
  WorkspaceMember,
} from "@/types/domain";

export const workspaceReadService = {
  getUserWorkspaces(): Promise<Workspace[]> {
    return workspaceService.getUserWorkspaces();
  },
  getWorkspace(workspaceId: string): Promise<Workspace> {
    return workspaceService.getWorkspace(workspaceId);
  },
  getWorkspaceMembers(workspaceId: string): Promise<WorkspaceMember[]> {
    return workspaceService.getWorkspaceMembers(workspaceId);
  },
};

export const channelReadService = {
  getWorkspaceChannels(workspaceId: string): Promise<Channel[]> {
    return channelService.getWorkspaceChannels(workspaceId);
  },
  getChannel(workspaceId: string, channelId: string): Promise<Channel> {
    return channelService.getChannel(workspaceId, channelId);
  },
};

export const dmReadService = {
  getConversations(
    workspaceId: string,
    search?: string,
  ): Promise<DirectMessageConversation[]> {
    return dmService.getConversations(workspaceId, search);
  },
};

export const notificationReadService = {
  getUnreadCount(workspaceId?: string): Promise<number> {
    return notificationService.getUnreadCount(workspaceId);
  },
  async getNotifications(workspaceId?: string): Promise<NotificationItem[]> {
    const res = await notificationService.getNotifications({ workspaceId });
    return res.notifications;
  },
};
