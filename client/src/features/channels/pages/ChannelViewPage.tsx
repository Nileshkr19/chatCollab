import { useCallback, useEffect, useRef, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Edit3,
  Hash,
  Info,
  Lock,
  LogOut,
  Pin,
  Trash2,
  Users,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { StatusState } from "@/components/common/StatusState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { StagedAttachmentItem } from "@/features/attachments/components/StagedAttachmentBar";
import {
  useDeleteAttachmentMutation,
  useUploadAttachmentMutation,
} from "@/features/attachments/hooks/useAttachments";
import { ChannelFormDialog } from "@/features/channels/components/ChannelFormDialog";
import {
  useArchiveChannelMutation,
  useDeleteChannelMutation,
  useLeaveChannelMutation,
} from "@/features/channels/hooks/useChannels";
import { MessageComposer } from "@/features/chat/components/MessageComposer";
import { MessageTimeline } from "@/features/chat/components/MessageTimeline";
import {
  useChannelMessagesQuery,
  useDeleteMessageMutation,
  useDismissFailedMessage,
  useEditMessageMutation,
  usePinMessageMutation,
  usePinnedMessagesQuery,
  useSendMessageMutation,
  useToggleReactionMutation,
} from "@/features/chat/hooks/useMessages";
import { messageService } from "@/features/chat/services/message.service";
import {
  useChannelQuery,
  useWorkspaceMembersQuery,
  useWorkspaceQuery,
} from "@/features/shell/hooks/useShellData";
import { useChannelRealtimeRoom } from "@/hooks/useRealtimeSync";
import { getChannelCapabilities, getWorkspaceCapabilities } from "@/lib/capabilities";
import { normalizeApiError } from "@/services/api/errors";
import { socketRealtimeAdapter } from "@/services/socket/socket-realtime";
import { useRealtimeStore } from "@/stores/realtime.store";
import { useUiStore } from "@/stores/ui.store";
import {
  inferMessageTypeForFiles,
} from "@/constants/attachments";

const EMPTY_TYPING: string[] = [];

export function ChannelViewPage() {
  const { workspaceId = "", channelId = "" } = useParams();
  const navigate = useNavigate();

  useChannelRealtimeRoom(channelId);
  const typingUserIds = useRealtimeStore(
    (s) => s.typingUsersByChannel[channelId] ?? EMPTY_TYPING,
  );

  const workspaceQuery = useWorkspaceQuery(workspaceId);
  const membersQuery = useWorkspaceMembersQuery(workspaceId);
  const channelQuery = useChannelQuery(workspaceId, channelId);
  const messagesQuery = useChannelMessagesQuery(workspaceId, channelId);
  const pinnedQuery = usePinnedMessagesQuery(workspaceId, channelId);

  const toggleRightPanel = useUiStore((s) => s.toggleRightPanel);
  const openThreadPanel = useUiStore((s) => s.openThreadPanel);

  const archiveMutation = useArchiveChannelMutation(workspaceId, channelId);
  const deleteChannelMutation = useDeleteChannelMutation(workspaceId, channelId);
  const leaveChannelMutation = useLeaveChannelMutation(workspaceId, channelId);

  const sendMessageMutation = useSendMessageMutation(workspaceId, channelId);
  const dismissFailedMessage = useDismissFailedMessage(workspaceId, channelId);
  const editMessageMutation = useEditMessageMutation(workspaceId, channelId);
  const deleteMessageMutation = useDeleteMessageMutation(workspaceId, channelId);
  const toggleReactionMutation = useToggleReactionMutation(workspaceId, channelId);
  const pinMessageMutation = usePinMessageMutation(workspaceId, channelId);
  const uploadAttachmentMutation = useUploadAttachmentMutation(
    workspaceId,
    channelId,
  );
  const deleteAttachmentMutation = useDeleteAttachmentMutation(
    workspaceId,
    channelId,
  );

  const [editOpen, setEditOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const [stagedAttachments, setStagedAttachments] = useState<
    StagedAttachmentItem[]
  >([]);
  const stagedRef = useRef<StagedAttachmentItem[]>([]);

  useEffect(() => {
    stagedRef.current = stagedAttachments;
  }, [stagedAttachments]);

  useEffect(() => {
    return () => {
      for (const item of stagedRef.current) {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  const handleStageFiles = useCallback((files: File[]) => {
    const nextItems: StagedAttachmentItem[] = files.map((file) => ({
      localId: crypto.randomUUID(),
      file,
      previewUrl: file.type.startsWith("image/")
        ? URL.createObjectURL(file)
        : undefined,
      status: "staged",
      progress: 0,
    }));
    setStagedAttachments((prev) => [...prev, ...nextItems]);
  }, []);

  const handleRemoveStaged = useCallback((localId: string) => {
    setStagedAttachments((prev) => {
      const target = prev.find((i) => i.localId === localId);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((i) => i.localId !== localId);
    });
  }, []);

  const uploadSingleStaged = useCallback(
    async (item: StagedAttachmentItem, targetMessageId: string) => {
      setStagedAttachments((prev) =>
        prev.map((curr) =>
          curr.localId === item.localId
            ? {
                ...curr,
                status: "uploading",
                progress: 15,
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
            setStagedAttachments((prev) =>
              prev.map((curr) =>
                curr.localId === item.localId
                  ? { ...curr, progress: percent }
                  : curr,
              ),
            );
          },
        });
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
        setStagedAttachments((prev) =>
          prev.filter((curr) => curr.localId !== item.localId),
        );
      } catch (err) {
        const msg = normalizeApiError(err).message;
        setStagedAttachments((prev) =>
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
    [uploadAttachmentMutation],
  );

  const handleSendWithAttachments = useCallback(
    async (content: string) => {
      const readyItems = stagedRef.current.filter(
        (item) => item.status === "staged",
      );

      if (readyItems.length === 0) {
        sendMessageMutation.mutate({ content });
        return;
      }

      const type = content ? "TEXT" : inferMessageTypeForFiles(readyItems.map((i) => i.file));
      const savedMessage = await messageService.sendMessage(
        workspaceId,
        channelId,
        { content, type },
      );

      await Promise.all(
        readyItems.map((item) => uploadSingleStaged(item, savedMessage._id)),
      );
      void messagesQuery.refetch();
    },
    [
      channelId,
      messagesQuery,
      sendMessageMutation,
      uploadSingleStaged,
      workspaceId,
    ],
  );

  const handleTypingChange = useCallback(
    (isTyping: boolean) => {
      if (!channelId) return;
      if (isTyping) {
        socketRealtimeAdapter.emitTypingStart(channelId);
      } else {
        socketRealtimeAdapter.emitTypingStop(channelId);
      }
    },
    [channelId],
  );

  if (channelQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (channelQuery.isError || !channelQuery.data) {
    const err = channelQuery.error ? normalizeApiError(channelQuery.error) : null;
    return (
      <div className="mx-auto max-w-md py-10">
        <StatusState
          variant={err?.isForbidden ? "forbidden" : "error"}
          title={
            err?.isForbidden ? "Private channel access denied" : "Channel not found"
          }
          description={
            err?.message ||
            "This channel could not be loaded or you do not have access."
          }
          action={
            <div className="flex gap-2">
              <Button asChild size="sm" variant="secondary">
                <Link to={workspaceId ? `/app/${workspaceId}` : "/app"}>
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Back to workspace
                </Link>
              </Button>
              {err?.isForbidden ? (
                <Button asChild size="sm">
                  <Link to={`/app/${workspaceId}/invitations`}>
                    Check invitations
                  </Link>
                </Button>
              ) : null}
            </div>
          }
        />
      </div>
    );
  }

  const channel = channelQuery.data;
  const workspaceRole = workspaceQuery.data?.role;
  const members = membersQuery.data ?? [];
  const wsCaps = getWorkspaceCapabilities(workspaceRole);
  const chCaps = getChannelCapabilities({
    workspaceRole,
    channelRole: channel.currentRole,
    isArchived: channel.isArchived,
    isChannelMember: Boolean(channel.isMember),
  });

  const isChannelManager =
    channel.currentRole === "ADMIN" || channel.currentRole === "MANAGER";
  const canEditChannel =
    !channel.isArchived && (wsCaps.canEditChannel || isChannelManager);
  const canArchiveChannel = wsCaps.canArchiveChannel || isChannelManager;
  const canDeleteChannel =
    wsCaps.canDeleteChannel || workspaceRole === "MANAGER";

  const messages =
    messagesQuery.data?.pages.flatMap((page) => page.messages) ?? [];
  const pinnedIds = new Set((pinnedQuery.data ?? []).map((m) => m._id));

  const typingNames = typingUserIds
    .map((id) => {
      const m = members.find((item) => item.user_id === id);
      return m ? `${m.user.firstName} ${m.user.lastName}` : "Someone";
    })
    .filter(Boolean);

  return (
    <div className="mx-auto flex h-[calc(100vh-8.5rem)] min-h-[26rem] max-w-5xl flex-col overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      {/* Channel sub-header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            {channel.isPrivate ? (
              <Lock className="h-4 w-4 text-amber-400" aria-hidden="true" />
            ) : (
              <Hash className="h-4 w-4 text-indigo-400" aria-hidden="true" />
            )}
            <span className="text-sm font-semibold text-[var(--text-primary)]">
              {channel.name}
            </span>
            <Badge variant={channel.isPrivate ? "warning" : "secondary"}>
              {channel.isPrivate ? "Private" : "Public"}
            </Badge>
            {channel.isArchived ? <Badge variant="danger">Archived</Badge> : null}
          </div>
          <p className="truncate text-xs text-[var(--text-secondary)]">
            {channel.topic || channel.description || "No topic set."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => toggleRightPanel("pinned")}
          >
            <Pin className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Pinned</span> ({pinnedIds.size})
          </Button>

          <Button
            size="sm"
            variant="secondary"
            onClick={() => toggleRightPanel("members")}
          >
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            Members ({channel.memberCount})
          </Button>

          <Button
            size="sm"
            variant="ghost"
            onClick={() => toggleRightPanel("details")}
          >
            <Info className="h-3.5 w-3.5" aria-hidden="true" />
            Details
          </Button>

          {canEditChannel ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setEditOpen(true)}
            >
              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
              Edit
            </Button>
          ) : null}

          {canArchiveChannel ? (
            <Button
              size="sm"
              variant="outline"
              disabled={archiveMutation.isPending}
              onClick={() => archiveMutation.mutate(!channel.isArchived)}
            >
              {channel.isArchived ? (
                <>
                  <ArchiveRestore className="h-3.5 w-3.5" aria-hidden="true" />
                  Unarchive
                </>
              ) : (
                <>
                  <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                  Archive
                </>
              )}
            </Button>
          ) : null}

          {canDeleteChannel ? (
            <Button
              size="sm"
              variant="ghost"
              className="text-red-300 hover:bg-red-500/10 hover:text-red-200"
              aria-label="Delete channel"
              onClick={() => setDeleteConfirmOpen(true)}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          ) : null}

          {channel.isMember && channel.currentRole !== "ADMIN" ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setLeaveConfirmOpen(true)}
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Leave
            </Button>
          ) : null}
        </div>
      </div>

      {channel.isArchived ? (
        <div
          role="status"
          className="border-b border-amber-500/25 bg-amber-500/10 px-4 py-2 text-xs text-amber-200"
        >
          This channel is archived. Messages and channel edits are locked until an administrator unarchives it.
        </div>
      ) : null}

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
        pinnedIds={pinnedIds}
        capabilities={chCaps}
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
        onTogglePin={(messageId, currentlyPinned) =>
          pinMessageMutation.mutate({
            messageId,
            pin: !currentlyPinned,
          })
        }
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
        placeholder={`Message #${channel.name}`}
        disabled={!chCaps.canSendMessages}
        disabledReason={
          channel.isArchived
            ? "Channel is archived — messaging is disabled."
            : !chCaps.canSendMessages
              ? "You do not have permission to send messages in this channel."
              : undefined
        }
        allowAttachments={chCaps.canSendMessages}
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

      <ChannelFormDialog
        workspaceId={workspaceId}
        open={editOpen}
        onOpenChange={setEditOpen}
        channel={channel}
      />

      <ConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        title={`Delete #${channel.name}?`}
        description="This soft-deletes the channel and hides its messages from workspace members."
        confirmLabel="Delete channel"
        isPending={deleteChannelMutation.isPending}
        onConfirm={async () => {
          await deleteChannelMutation.mutateAsync();
          setDeleteConfirmOpen(false);
          navigate(`/app/${workspaceId}`, { replace: true });
        }}
      />

      <ConfirmDialog
        open={leaveConfirmOpen}
        onOpenChange={setLeaveConfirmOpen}
        title={`Leave #${channel.name}?`}
        description="You will need an invitation to rejoin if this is a private channel."
        confirmLabel="Leave channel"
        isPending={leaveChannelMutation.isPending}
        onConfirm={async () => {
          await leaveChannelMutation.mutateAsync();
          setLeaveConfirmOpen(false);
          navigate(`/app/${workspaceId}`, { replace: true });
        }}
      />
    </div>
  );
}
