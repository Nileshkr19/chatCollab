import {
  type InfiniteData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { messageService } from "@/features/chat/services/message.service";
import { normalizeApiError } from "@/services/api/errors";
import { useAuthStore } from "@/stores/auth.store";
import type { Message, MessageCursor, MessagePage } from "@/types/domain";

export const chatQueryKeys = {
  messages: (workspaceId: string, channelId: string) =>
    ["workspace", workspaceId, "channels", channelId, "messages"] as const,
  pinned: (workspaceId: string, channelId: string) =>
    ["workspace", workspaceId, "channels", channelId, "pinned"] as const,
  thread: (workspaceId: string, channelId: string, parentId: string) =>
    [
      "workspace",
      workspaceId,
      "channels",
      channelId,
      "thread",
      parentId,
    ] as const,
};

type MessagesInfiniteData = InfiniteData<MessagePage, MessageCursor | undefined>;

export function useChannelMessagesQuery(
  workspaceId: string | undefined,
  channelId: string | undefined,
) {
  return useInfiniteQuery<
    MessagePage,
    Error,
    MessagesInfiniteData,
    ReturnType<typeof chatQueryKeys.messages>,
    MessageCursor | undefined
  >({
    queryKey: chatQueryKeys.messages(workspaceId ?? "", channelId ?? ""),
    queryFn: ({ pageParam }) =>
      messageService.getMessages(workspaceId!, channelId!, pageParam ?? null, 20),
    initialPageParam: undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: Boolean(workspaceId && channelId),
  });
}

export function usePinnedMessagesQuery(
  workspaceId: string | undefined,
  channelId: string | undefined,
) {
  return useQuery({
    queryKey: chatQueryKeys.pinned(workspaceId ?? "", channelId ?? ""),
    queryFn: () => messageService.getPinnedMessages(workspaceId!, channelId!),
    enabled: Boolean(workspaceId && channelId),
  });
}

export function useThreadRepliesQuery(
  workspaceId: string | undefined,
  channelId: string | undefined,
  parentMessageId: string | null | undefined,
) {
  return useQuery({
    queryKey: chatQueryKeys.thread(
      workspaceId ?? "",
      channelId ?? "",
      parentMessageId ?? "",
    ),
    queryFn: () =>
      messageService.getThreadReplies(workspaceId!, channelId!, parentMessageId!),
    enabled: Boolean(workspaceId && channelId && parentMessageId),
  });
}

export function useSendMessageMutation(workspaceId: string, channelId: string) {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const queryKey = chatQueryKeys.messages(workspaceId, channelId);

  return useMutation({
    mutationFn: ({
      content,
      retryTempId: _retryTempId,
    }: {
      content: string;
      retryTempId?: string;
    }) => messageService.sendMessage(workspaceId, channelId, { content, type: "TEXT" }),
    onMutate: async ({ content, retryTempId }) => {
      await queryClient.cancelQueries({ queryKey });
      const tempId = retryTempId ?? `temp-${crypto.randomUUID()}`;
      const now = new Date().toISOString();

      const optimisticMessage: Message = {
        _id: tempId,
        clientTempId: tempId,
        channelId,
        senderId: user?.id ?? "unknown",
        sender: user ?? undefined,
        content,
        type: "TEXT",
        hasAttachments: false,
        attachmentCount: 0,
        reactionsCount: 0,
        reactions: [],
        parentId: null,
        replyCount: 0,
        isEdited: false,
        isDeleted: false,
        createdAt: now,
        updatedAt: now,
        clientStatus: "sending",
      };

      queryClient.setQueryData<MessagesInfiniteData>(queryKey, (old) => {
        if (!old || old.pages.length === 0) {
          return {
            pages: [{ messages: [optimisticMessage], nextCursor: null }],
            pageParams: [undefined],
          };
        }

        const firstPage = old.pages[0]!;
        const filtered = firstPage.messages.filter(
          (m) => m._id !== tempId && m.clientTempId !== tempId,
        );
        return {
          ...old,
          pages: [
            { ...firstPage, messages: [optimisticMessage, ...filtered] },
            ...old.pages.slice(1),
          ],
        };
      });

      return { tempId };
    },
    onSuccess: (savedMessage, _vars, context) => {
      queryClient.setQueryData<MessagesInfiniteData>(queryKey, (old) => {
        if (!old) return old;
        return {
          ...old,
          pages: old.pages.map((page) => ({
            ...page,
            messages: page.messages.map((m) =>
              m._id === context?.tempId || m.clientTempId === context?.tempId
                ? { ...savedMessage, clientStatus: "sent" }
                : m,
            ),
          })),
        };
      });
    },
    onError: (err, _vars, context) => {
      queryClient.setQueryData<MessagesInfiniteData>(queryKey, (old) => {
        if (!old) return old;
        return {
          ...old,
          pages: old.pages.map((page) => ({
            ...page,
            messages: page.messages.map((m) =>
              m._id === context?.tempId || m.clientTempId === context?.tempId
                ? { ...m, clientStatus: "failed" }
                : m,
            ),
          })),
        };
      });
      toast.error(normalizeApiError(err).message);
    },
  });
}

export function useDismissFailedMessage(workspaceId: string, channelId: string) {
  const queryClient = useQueryClient();
  const queryKey = chatQueryKeys.messages(workspaceId, channelId);

  return (tempId: string) => {
    queryClient.setQueryData<MessagesInfiniteData>(queryKey, (old) => {
      if (!old) return old;
      return {
        ...old,
        pages: old.pages.map((page) => ({
          ...page,
          messages: page.messages.filter(
            (m) => m._id !== tempId && m.clientTempId !== tempId,
          ),
        })),
      };
    });
  };
}

export function useEditMessageMutation(workspaceId: string, channelId: string) {
  const queryClient = useQueryClient();
  const queryKey = chatQueryKeys.messages(workspaceId, channelId);

  return useMutation({
    mutationFn: ({ messageId, content }: { messageId: string; content: string }) =>
      messageService.editMessage(workspaceId, channelId, messageId, content),
    onMutate: async ({ messageId, content }) => {
      await queryClient.cancelQueries({ queryKey });
      const snapshot = queryClient.getQueryData<MessagesInfiniteData>(queryKey);

      queryClient.setQueryData<MessagesInfiniteData>(queryKey, (old) => {
        if (!old) return old;
        return {
          ...old,
          pages: old.pages.map((page) => ({
            ...page,
            messages: page.messages.map((m) =>
              m._id === messageId
                ? {
                    ...m,
                    content,
                    isEdited: true,
                    updatedAt: new Date().toISOString(),
                  }
                : m,
            ),
          })),
        };
      });

      return { snapshot };
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<MessagesInfiniteData>(queryKey, (old) => {
        if (!old) return old;
        return {
          ...old,
          pages: old.pages.map((page) => ({
            ...page,
            messages: page.messages.map((m) =>
              m._id === updated._id ? updated : m,
            ),
          })),
        };
      });
      toast.success("Message updated.");
    },
    onError: (err, _vars, context) => {
      if (context?.snapshot) {
        queryClient.setQueryData(queryKey, context.snapshot);
      }
      toast.error(normalizeApiError(err).message);
    },
  });
}

export function useDeleteMessageMutation(workspaceId: string, channelId: string) {
  const queryClient = useQueryClient();
  const queryKey = chatQueryKeys.messages(workspaceId, channelId);

  return useMutation({
    mutationFn: (messageId: string) =>
      messageService.deleteMessage(workspaceId, channelId, messageId),
    onMutate: async (messageId) => {
      await queryClient.cancelQueries({ queryKey });
      const snapshot = queryClient.getQueryData<MessagesInfiniteData>(queryKey);

      queryClient.setQueryData<MessagesInfiniteData>(queryKey, (old) => {
        if (!old) return old;
        return {
          ...old,
          pages: old.pages.map((page) => ({
            ...page,
            messages: page.messages.filter((m) => m._id !== messageId),
          })),
        };
      });

      return { snapshot };
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: chatQueryKeys.pinned(workspaceId, channelId),
      });
      toast.success("Message deleted.");
    },
    onError: (err, _vars, context) => {
      if (context?.snapshot) {
        queryClient.setQueryData(queryKey, context.snapshot);
      }
      toast.error(normalizeApiError(err).message);
    },
  });
}

export function useToggleReactionMutation(workspaceId: string, channelId: string) {
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id) ?? "";
  const queryKey = chatQueryKeys.messages(workspaceId, channelId);

  return useMutation({
    mutationFn: async ({
      messageId,
      emoji,
      currentlyReacted,
    }: {
      messageId: string;
      emoji: string;
      currentlyReacted: boolean;
    }) => {
      if (currentlyReacted) {
        await messageService.removeOwnReaction(
          workspaceId,
          channelId,
          messageId,
          emoji,
        );
      } else {
        await messageService.addReaction(workspaceId, channelId, messageId, emoji);
      }
    },
    onMutate: async ({ messageId, emoji, currentlyReacted }) => {
      await queryClient.cancelQueries({ queryKey });
      const snapshot = queryClient.getQueryData<MessagesInfiniteData>(queryKey);

      queryClient.setQueryData<MessagesInfiniteData>(queryKey, (old) => {
        if (!old) return old;
        return {
          ...old,
          pages: old.pages.map((page) => ({
            ...page,
            messages: page.messages.map((m) => {
              if (m._id !== messageId) return m;
              const currentReactions = m.reactions ?? [];
              const existing = currentReactions.find((r) => r.emoji === emoji);

              let nextReactions = currentReactions;
              if (currentlyReacted && existing) {
                const nextUsers = existing.userIds.filter((id) => id !== userId);
                nextReactions =
                  nextUsers.length === 0
                    ? currentReactions.filter((r) => r.emoji !== emoji)
                    : currentReactions.map((r) =>
                        r.emoji === emoji
                          ? {
                              ...r,
                              count: nextUsers.length,
                              userIds: nextUsers,
                              reactedByMe: false,
                            }
                          : r,
                      );
              } else if (!currentlyReacted) {
                if (existing) {
                  const nextUsers = existing.userIds.includes(userId)
                    ? existing.userIds
                    : [...existing.userIds, userId];
                  nextReactions = currentReactions.map((r) =>
                    r.emoji === emoji
                      ? {
                          ...r,
                          count: nextUsers.length,
                          userIds: nextUsers,
                          reactedByMe: true,
                        }
                      : r,
                  );
                } else {
                  nextReactions = [
                    ...currentReactions,
                    {
                      emoji,
                      count: 1,
                      userIds: [userId],
                      reactedByMe: true,
                    },
                  ];
                }
              }

              return {
                ...m,
                reactions: nextReactions,
                reactionsCount: nextReactions.reduce((acc, r) => acc + r.count, 0),
              };
            }),
          })),
        };
      });

      return { snapshot };
    },
    onError: (err, _vars, context) => {
      if (context?.snapshot) {
        queryClient.setQueryData(queryKey, context.snapshot);
      }
      toast.error(normalizeApiError(err).message);
    },
  });
}

export function usePinMessageMutation(workspaceId: string, channelId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ messageId, pin }: { messageId: string; pin: boolean }) =>
      pin
        ? messageService.pinMessage(workspaceId, channelId, messageId)
        : messageService.unpinMessage(workspaceId, channelId, messageId),
    onSuccess: (_res, vars) => {
      void queryClient.invalidateQueries({
        queryKey: chatQueryKeys.pinned(workspaceId, channelId),
      });
      toast.success(vars.pin ? "Message pinned." : "Message unpinned.");
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}

export function useSendThreadReplyMutation(
  workspaceId: string,
  channelId: string,
  parentMessageId: string,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (content: string) =>
      messageService.sendMessage(workspaceId, channelId, {
        content,
        type: "TEXT",
        parentId: parentMessageId,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: chatQueryKeys.thread(workspaceId, channelId, parentMessageId),
      });
      void queryClient.invalidateQueries({
        queryKey: chatQueryKeys.messages(workspaceId, channelId),
      });
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}
