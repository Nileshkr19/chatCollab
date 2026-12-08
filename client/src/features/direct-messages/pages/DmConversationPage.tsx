import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { StatusState } from "@/components/common/StatusState";
import { UserAvatar } from "@/components/layout/UserAvatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { inferMessageTypeForFiles } from "@/constants/attachments";
import type { StagedAttachmentItem } from "@/features/attachments/components/StagedAttachmentBar";
import {
  useDeleteAttachmentMutation,
  useUploadAttachmentMutation,
} from "@/features/attachments/hooks/useAttachments";
import { ChannelThreadPanel } from "@/features/chat/components/ChannelThreadPanel";
import { MessageComposer } from "@/features/chat/components/MessageComposer";
import { MessageTimeline } from "@/features/chat/components/MessageTimeline";
import {
  useChannelMessagesQuery,
  useDeleteMessageMutation,
  useDismissFailedMessage,
  useEditMessageMutation,
  useSendMessageMutation,
  useToggleReactionMutation,
} from "@/features/chat/hooks/useMessages";
import { messageService } from "@/features/chat/services/message.service";
import {
  dmQueryKeys,
  useDmConversationQuery,
} from "@/features/direct-messages/hooks/useDirectMessages";
import {
  shellQueryKeys,
  useWorkspaceMembersQuery,
} from "@/features/shell/hooks/useShellData";
import { useChannelRealtimeRoom } from "@/hooks/useRealtimeSync";
import { getChannelCapabilities } from "@/lib/capabilities";
import { normalizeApiError } from "@/services/api/errors";
import { socketRealtimeAdapter } from "@/services/socket/socket-realtime";
import { useAuthStore } from "@/stores/auth.store";
import { useRealtimeStore } from "@/stores/realtime.store";
import { useUiStore } from "@/stores/ui.store";
import type { PresenceStatus } from "@/types/domain";

const EMPTY_PINNED_IDS = new Set<string>();
const EMPTY_TYPING_USER_IDS: string[] = [];
const EMPTY_STAGED_ITEMS: StagedAttachmentItem[] = [];

function formatPresenceLabel(status: PresenceStatus): string {
  return status === "online" ? "Online" : "Offline";
}

export function DmConversationPage() {
  const { workspaceId = "", conversationId = "" } = useParams();
  const queryClient = useQueryClient();
  const currentUser = useAuthStore((s) => s.user);

  const openThreadPanel = useUiStore((s) => s.openThreadPanel);
  const rightPanelOpen = useUiStore((s) => s.rightPanelOpen);
  const rightPanelTab = useUiStore((s) => s.rightPanelTab);
  const activeThreadMessageId = useUiStore((s) => s.activeThreadMessageId);
  const setRightPanelOpen = useUiStore((s) => s.setRightPanelOpen);
  const presenceByUserId = useRealtimeStore((s) => s.presenceByUserId);
  const typingUsersByChannel = useRealtimeStore((s) => s.typingUsersByChannel);

  const dmQuery = useDmConversationQuery(workspaceId, conversationId);
  const messagesQuery = useChannelMessagesQuery(workspaceId, conversationId);
  const membersQuery = useWorkspaceMembersQuery(workspaceId);

  const sendMessageMutation = useSendMessageMutation(workspaceId, conversationId);
  const dismissFailedMessage = useDismissFailedMessage(workspaceId, conversationId);
  const editMessageMutation = useEditMessageMutation(workspaceId, conversationId);
  const deleteMessageMutation = useDeleteMessageMutation(workspaceId, conversationId);
  const toggleReactionMutation = useToggleReactionMutation(workspaceId, conversationId);
  const uploadAttachmentMutation = useUploadAttachmentMutation(
    workspaceId,
    conversationId,
  );
  const deleteAttachmentMutation = useDeleteAttachmentMutation(
    workspaceId,
    conversationId,
  );

  useChannelRealtimeRoom(conversationId);

  // Opening a DM clears its unread count on the server; sync the sidebar badge & DM inbox cache.
  useEffect(() => {
    if (!dmQuery.data || !workspaceId) return;
    void queryClient.invalidateQueries({
      queryKey: shellQueryKeys.dms(workspaceId),
    });
    void queryClient.invalidateQueries({
      queryKey: dmQueryKeys.list(workspaceId),
    });
  }, [dmQuery.data, queryClient, workspaceId]);

  const [stagedState, setStagedState] = useState<{
    channelId: string;
    items: StagedAttachmentItem[];
  }>({ channelId: conversationId, items: [] });

  const stagedAttachments =
    stagedState.channelId === conversationId
      ? stagedState.items
      : EMPTY_STAGED_ITEMS;

  const updateStagedForChannel = useCallback(
    (updater: (prev: StagedAttachmentItem[]) => StagedAttachmentItem[]) => {
      setStagedState((prev) => {
        const current =
          prev.channelId === conversationId ? prev.items : EMPTY_STAGED_ITEMS;
        return { channelId: conversationId, items: updater(current) };
      });
    },
    [conversationId],
  );

  useEffect(() => {
    return () => {
      for (const item of stagedAttachments) {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, [stagedAttachments]);

  const messages = useMemo(() => {
    const pages = messagesQuery.data?.pages ?? [];
    return [...pages].reverse().flatMap((page) => [...page.messages].reverse());
  }, [messagesQuery.data]);

  const members = useMemo(
    () => membersQuery.data ?? [],
    [membersQuery.data],
  );
  const capabilities = useMemo(
    () => ({
      ...getChannelCapabilities({
        workspaceRole: "MEMBER",
        channelRole: "MEMBER",
        isArchived: false,
        isChannelMember: true,
      }),
      canPinMessages: false,
    }),
    [],
  );

  const dmParticipant = dmQuery.data?.participant;
  const typingUserIds =
    typingUsersByChannel[conversationId] ?? EMPTY_TYPING_USER_IDS;
  const typingNames = useMemo(() => {
    return typingUserIds
      .filter((id) => id !== currentUser?.id)
      .map((id) => {
        if (dmParticipant?.id === id) {
          return `${dmParticipant.firstName} ${dmParticipant.lastName}`;
        }
        const match = members.find((m) => m.user_id === id);
        return match
          ? `${match.user.firstName} ${match.user.lastName}`
          : "Someone";
      });
  }, [currentUser?.id, dmParticipant, members, typingUserIds]);

  const handleStageFiles = useCallback(
    (files: File[]) => {
      updateStagedForChannel((prev) => [
        ...prev,
        ...files.map<StagedAttachmentItem>((file) => ({
          localId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          file,
          previewUrl: file.type.startsWith("image/")
            ? URL.createObjectURL(file)
            : undefined,
          status: "staged",
          progress: 0,
        })),
      ]);
    },
    [updateStagedForChannel],
  );

  const handleRemoveStaged = useCallback(
    (localId: string) => {
      updateStagedForChannel((prev) => {
        const target = prev.find((item) => item.localId === localId);
        if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
        return prev.filter((item) => item.localId !== localId);
      });
    },
    [updateStagedForChannel],
  );

  const uploadSingleStaged = useCallback(
    async (item: StagedAttachmentItem, targetMessageId: string) => {
      updateStagedForChannel((prev) =>
        prev.map((curr) =>
          curr.localId === item.localId
            ? {
                ...curr,
                status: "uploading",
                progress: 0,
                error: undefined,
                messageId: targetMessageId,
              }
            : curr,
        ),
      );
      try {
        await uploadAttachmentMutation.mutateAsync({
          messageId: targetMessageId,
          file: item.file,
          onProgress: (percent) => {
            updateStagedForChannel((prev) =>
              prev.map((curr) =>
                curr.localId === item.localId
                  ? { ...curr, progress: percent }
                  : curr,
              ),
            );
          },
        });
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
        updateStagedForChannel((prev) =>
          prev.filter((curr) => curr.localId !== item.localId),
        );
      } catch (err) {
        const msg = normalizeApiError(err).message;
        updateStagedForChannel((prev) =>
          prev.map((curr) =>
            curr.localId === item.localId
              ? {
                  ...curr,
                  status: "failed",
                  error: msg,
                  messageId: targetMessageId,
                }
              : curr,
          ),
        );
      }
    },
    [updateStagedForChannel, uploadAttachmentMutation],
  );

  const handleSendWithAttachments = useCallback(
    async (content: string) => {
      const readyItems = stagedAttachments.filter(
        (item) => item.status === "staged",
      );

      if (readyItems.length === 0) {
        sendMessageMutation.mutate({ content });
        return;
      }

      const type = content
        ? "TEXT"
        : inferMessageTypeForFiles(readyItems.map((i) => i.file));
      const savedMessage = await messageService.sendMessage(
        workspaceId,
        conversationId,
        { content, type },
      );

      await Promise.all(
        readyItems.map((item) => uploadSingleStaged(item, savedMessage._id)),
      );
      void messagesQuery.refetch();
    },
    [
      conversationId,
      messagesQuery,
      sendMessageMutation,
      stagedAttachments,
      uploadSingleStaged,
      workspaceId,
    ],
  );

  const handleTypingChange = useCallback(
    (isTyping: boolean) => {
      if (!conversationId) return;
      if (isTyping) {
        socketRealtimeAdapter.emitTypingStart(conversationId);
      } else {
        socketRealtimeAdapter.emitTypingStop(conversationId);
      }
    },
    [conversationId],
  );

  if (dmQuery.isLoading) {
    return (
      <div className="flex h-full flex-col gap-3 p-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-4 w-96" />
        <Skeleton className="mt-4 flex-1" />
      </div>
    );
  }

  if (dmQuery.isError || !dmQuery.data) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <StatusState
          variant="error"
          title="Direct conversation unavailable"
          description={
            dmQuery.error
              ? normalizeApiError(dmQuery.error).message
              : "This direct message conversation could not be found."
          }
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => void dmQuery.refetch()}
              >
                Retry
              </Button>
              <Link
                to={`/app/${workspaceId}/dm`}
                className="inline-flex h-8 items-center rounded-md border border-[var(--border-strong)] px-3 text-xs text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
              >
                Back to Direct Messages
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  const dm = dmQuery.data;
  const participant = dm.participant;
  const livePresence =
    presenceByUserId[participant.id] ?? dm.presence ?? "offline";
  const threadMessage =
    rightPanelOpen && rightPanelTab === "thread" && activeThreadMessageId
      ? messages.find((m) => m._id === activeThreadMessageId)
      : undefined;

  return (
    <div className="flex h-full overflow-hidden">
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              to={`/app/${workspaceId}/dm`}
              aria-label="Back to Direct Messages"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--text-muted)] transition hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>
            <UserAvatar
              firstName={participant.firstName}
              lastName={participant.lastName}
              username={participant.username}
              avatarUrl={participant.avatar_url}
              presence={livePresence}
              size="md"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-base font-semibold text-[var(--text-primary)]">
                  {participant.firstName} {participant.lastName}
                </h1>
                <Badge variant="default" className="text-[11px]">
                  @{participant.username}
                </Badge>
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                {formatPresenceLabel(livePresence)} · 1-to-1 direct message
              </p>
            </div>
          </div>
        </div>

        <MessageTimeline
          messages={messages}
          isLoading={messagesQuery.isLoading}
          isError={messagesQuery.isError}
          errorMessage={
            messagesQuery.error
              ? normalizeApiError(messagesQuery.error).message
              : undefined
          }
          hasOlderMessages={Boolean(messagesQuery.hasNextPage)}
          isFetchingOlder={messagesQuery.isFetchingNextPage}
          pinnedIds={EMPTY_PINNED_IDS}
          capabilities={capabilities}
          workspaceMembers={members}
          onLoadOlder={() => messagesQuery.fetchNextPage()}
          onRetryMessage={(msg) =>
            sendMessageMutation.mutate({
              content: msg.content,
              retryTempId: msg.clientTempId ?? msg._id,
            })
          }
          onDismissFailed={dismissFailedMessage}
          onEditMessage={(messageId, content) =>
            editMessageMutation.mutateAsync({ messageId, content })
          }
          onDeleteMessage={(messageId) =>
            deleteMessageMutation.mutateAsync(messageId)
          }
          onToggleReaction={(messageId, emoji, currentlyReacted) =>
            toggleReactionMutation.mutate({
              messageId,
              emoji,
              currentlyReacted,
            })
          }
          onTogglePin={() => undefined}
          onOpenThread={(messageId) => openThreadPanel(messageId)}
          onDeleteAttachment={(attachmentId) =>
            deleteAttachmentMutation.mutateAsync(attachmentId)
          }
          onRetryLoad={() => void messagesQuery.refetch()}
        />

        {typingNames.length > 0 ? (
          <div
            role="status"
            aria-live="polite"
            className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-1 text-xs text-indigo-300"
          >
            {typingNames.join(", ")} {typingNames.length === 1 ? "is" : "are"} typing…
          </div>
        ) : null}

        <MessageComposer
          placeholder={`Message ${participant.firstName} ${participant.lastName}`}
          disabled={!capabilities.canSendMessages}
          isSending={
            sendMessageMutation.isPending || uploadAttachmentMutation.isPending
          }
          allowAttachments={capabilities.canSendMessages}
          stagedAttachments={stagedAttachments}
          onStageFiles={handleStageFiles}
          onRemoveStagedAttachment={handleRemoveStaged}
          onRetryStagedAttachment={(item) => {
            if (item.messageId) {
              void uploadSingleStaged(item, item.messageId);
            }
          }}
          onTypingChange={handleTypingChange}
          onSend={handleSendWithAttachments}
        />
      </div>

      {threadMessage ? (
        <aside className="w-80 shrink-0 border-l border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <ChannelThreadPanel
            workspaceId={workspaceId}
            channelId={conversationId}
            parentMessage={threadMessage}
            canReply={capabilities.canSendMessages}
            onBack={() => setRightPanelOpen(false)}
          />
        </aside>
      ) : null}
    </div>
  );
}
