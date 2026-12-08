import { type InfiniteData, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { toast } from "sonner";
import { chatQueryKeys } from "@/features/chat/hooks/useMessages";
import { notificationQueryKeys } from "@/features/notifications/hooks/useNotifications";
import { shellQueryKeys } from "@/features/shell/hooks/useShellData";
import { socketRealtimeAdapter } from "@/services/socket/socket-realtime";
import { useAuthStore } from "@/stores/auth.store";
import { useRealtimeStore } from "@/stores/realtime.store";
import type { Message, MessageCursor, MessagePage } from "@/types/domain";

type MessagesInfiniteData = InfiniteData<MessagePage, MessageCursor | undefined>;

/**
 * Centralized realtime subscription manager mounted once in AppLayout.
 * Cleans up all listeners, timers, and presence state on unmount or sign-out.
 */
export function useRealtimeSync(workspaceId: string | undefined): void {
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((s) => s.accessToken);
  const userId = useAuthStore((s) => s.user?.id ?? null);

  useEffect(() => {
    if (!accessToken || !userId) {
      return;
    }

    const adapter = socketRealtimeAdapter;
    adapter.connect(accessToken);
    useRealtimeStore.getState().setUserPresence(userId, "online");

    const unsubscribers = [
      adapter.onConnectionChange((connected) => {
        useRealtimeStore.getState().setConnected(connected);
      }),
      adapter.subscribe("message:created", ({ channelId, message }) => {
        if (!workspaceId) return;
        const queryKey = chatQueryKeys.messages(workspaceId, channelId);
        queryClient.setQueryData<MessagesInfiniteData>(queryKey, (old) => {
          if (!old || old.pages.length === 0) return old;
          const alreadyExists = old.pages.some((p) =>
            p.messages.some((m) => m._id === message._id),
          );
          if (alreadyExists) return old;

          const firstPage = old.pages[0]!;
          const normalized: Message = { ...message, clientStatus: "sent" };
          return {
            ...old,
            pages: [
              { ...firstPage, messages: [normalized, ...firstPage.messages] },
              ...old.pages.slice(1),
            ],
          };
        });
      }),

      adapter.subscribe("message:updated", ({ channelId, message }) => {
        if (!workspaceId) return;
        const queryKey = chatQueryKeys.messages(workspaceId, channelId);
        queryClient.setQueryData<MessagesInfiniteData>(queryKey, (old) => {
          if (!old) return old;
          return {
            ...old,
            pages: old.pages.map((p) => ({
              ...p,
              messages: p.messages.map((m) =>
                m._id === message._id ? { ...message, clientStatus: "sent" } : m,
              ),
            })),
          };
        });
      }),

      adapter.subscribe("message:deleted", ({ channelId, messageId }) => {
        if (!workspaceId) return;
        const queryKey = chatQueryKeys.messages(workspaceId, channelId);
        queryClient.setQueryData<MessagesInfiniteData>(queryKey, (old) => {
          if (!old) return old;
          return {
            ...old,
            pages: old.pages.map((p) => ({
              ...p,
              messages: p.messages.filter((m) => m._id !== messageId),
            })),
          };
        });
      }),

      adapter.subscribe("reaction:added", ({ channelId, messageId, reaction }) => {
        if (!workspaceId) return;
        const queryKey = chatQueryKeys.messages(workspaceId, channelId);
        queryClient.setQueryData<MessagesInfiniteData>(queryKey, (old) => {
          if (!old) return old;
          return {
            ...old,
            pages: old.pages.map((p) => ({
              ...p,
              messages: p.messages.map((m) => {
                if (m._id !== messageId) return m;
                const prev = m.reactions ?? [];
                const nextSummary = {
                  ...reaction,
                  reactedByMe: reaction.userIds.includes(userId),
                };
                const exists = prev.some((r) => r.emoji === reaction.emoji);
                const nextReactions = exists
                  ? prev.map((r) =>
                      r.emoji === reaction.emoji ? nextSummary : r,
                    )
                  : [...prev, nextSummary];
                return {
                  ...m,
                  reactions: nextReactions,
                  reactionsCount: nextReactions.reduce((s, r) => s + r.count, 0),
                };
              }),
            })),
          };
        });
      }),

      adapter.subscribe("reaction:removed", ({ channelId, messageId, reaction }) => {
        if (!workspaceId) return;
        const queryKey = chatQueryKeys.messages(workspaceId, channelId);
        queryClient.setQueryData<MessagesInfiniteData>(queryKey, (old) => {
          if (!old) return old;
          return {
            ...old,
            pages: old.pages.map((p) => ({
              ...p,
              messages: p.messages.map((m) => {
                if (m._id !== messageId) return m;
                const prev = m.reactions ?? [];
                const nextReactions =
                  reaction.count <= 0
                    ? prev.filter((r) => r.emoji !== reaction.emoji)
                    : prev.map((r) =>
                        r.emoji === reaction.emoji
                          ? {
                              ...reaction,
                              reactedByMe: reaction.userIds.includes(userId),
                            }
                          : r,
                      );
                return {
                  ...m,
                  reactions: nextReactions,
                  reactionsCount: nextReactions.reduce((s, r) => s + r.count, 0),
                };
              }),
            })),
          };
        });
      }),

      adapter.subscribe("typing:started", ({ channelId, userId: typingUserId }) => {
        if (typingUserId === userId) return;
        useRealtimeStore.getState().addTypingUser(channelId, typingUserId);
      }),

      adapter.subscribe("typing:stopped", ({ channelId, userId: typingUserId }) => {
        useRealtimeStore.getState().removeTypingUser(channelId, typingUserId);
      }),

      adapter.subscribe("presence:updated", ({ userId: targetId, status }) => {
        useRealtimeStore.getState().setUserPresence(targetId, status);
      }),

      adapter.subscribe("notification:created", ({ notification }) => {
        void queryClient.invalidateQueries({
          queryKey: shellQueryKeys.notificationsUnread(workspaceId),
        });
        void queryClient.invalidateQueries({
          queryKey: notificationQueryKeys.all,
        });
        toast.info(notification.title);
      }),
    ];

    return () => {
      for (const unsub of unsubscribers) {
        unsub();
      }
      adapter.disconnect();
      useRealtimeStore.getState().resetRealtime();
    };
  }, [accessToken, queryClient, userId, workspaceId]);
}

export function useChannelRealtimeRoom(channelId: string | undefined): void {
  useEffect(() => {
    if (!channelId) return;

    void socketRealtimeAdapter.joinChannel(channelId);
    return () => {
      void socketRealtimeAdapter.leaveChannel(channelId);
      useRealtimeStore.getState().clearChannelTyping(channelId);
    };
  }, [channelId]);
}
