import { useQuery } from "@tanstack/react-query";
import {
  channelReadService,
  dmReadService,
  notificationReadService,
  workspaceReadService,
} from "@/features/shell/services/shell.service";

export const shellQueryKeys = {
  workspaces: ["workspaces"] as const,
  workspace: (workspaceId: string) => ["workspace", workspaceId] as const,
  workspaceMembers: (workspaceId: string) =>
    ["workspace", workspaceId, "members"] as const,
  channels: (workspaceId: string) =>
    ["workspace", workspaceId, "channels"] as const,
  channel: (workspaceId: string, channelId: string) =>
    ["workspace", workspaceId, "channels", channelId] as const,
  dms: (workspaceId: string) => ["workspace", workspaceId, "dms"] as const,
  notificationsUnread: (workspaceId?: string) =>
    ["notifications", "unread-count", workspaceId ?? "all"] as const,
};

export function useWorkspacesQuery() {
  return useQuery({
    queryKey: shellQueryKeys.workspaces,
    queryFn: () => workspaceReadService.getUserWorkspaces(),
  });
}

export function useWorkspaceQuery(workspaceId: string | undefined) {
  return useQuery({
    queryKey: shellQueryKeys.workspace(workspaceId ?? ""),
    queryFn: () => workspaceReadService.getWorkspace(workspaceId!),
    enabled: Boolean(workspaceId),
  });
}

export function useWorkspaceMembersQuery(workspaceId: string | undefined) {
  return useQuery({
    queryKey: shellQueryKeys.workspaceMembers(workspaceId ?? ""),
    queryFn: () => workspaceReadService.getWorkspaceMembers(workspaceId!),
    enabled: Boolean(workspaceId),
  });
}

export function useWorkspaceChannelsQuery(workspaceId: string | undefined) {
  return useQuery({
    queryKey: shellQueryKeys.channels(workspaceId ?? ""),
    queryFn: () => channelReadService.getWorkspaceChannels(workspaceId!),
    enabled: Boolean(workspaceId),
  });
}

export function useChannelQuery(
  workspaceId: string | undefined,
  channelId: string | undefined,
) {
  return useQuery({
    queryKey: shellQueryKeys.channel(workspaceId ?? "", channelId ?? ""),
    queryFn: () => channelReadService.getChannel(workspaceId!, channelId!),
    enabled: Boolean(workspaceId && channelId),
  });
}

export function useDirectMessagesQuery(workspaceId: string | undefined) {
  return useQuery({
    queryKey: shellQueryKeys.dms(workspaceId ?? ""),
    queryFn: () => dmReadService.getConversations(workspaceId!),
    enabled: Boolean(workspaceId),
  });
}

export function useUnreadNotificationsCountQuery(workspaceId?: string) {
  return useQuery({
    queryKey: shellQueryKeys.notificationsUnread(workspaceId),
    queryFn: () => notificationReadService.getUnreadCount(workspaceId),
  });
}
