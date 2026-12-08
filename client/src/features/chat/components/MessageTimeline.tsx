import { format, isToday, isYesterday } from "date-fns";
import {
  AlertCircle,
  Check,
  Edit3,
  Loader2,
  MessageSquareText,
  Pin,
  PinOff,
  RotateCw,
  SmilePlus,
  Trash2,
  X,
} from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { StatusState } from "@/components/common/StatusState";
import { UserAvatar } from "@/components/layout/UserAvatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { AttachmentPreviewList } from "@/features/attachments/components/AttachmentPreviewList";
import { EmojiPickerPopover } from "@/features/chat/components/EmojiPickerPopover";
import type { ChannelCapabilities } from "@/lib/capabilities";
import { cn } from "@/lib/cn";
import { useAuthStore } from "@/stores/auth.store";
import { useUiStore } from "@/stores/ui.store";
import type { Message, WorkspaceMember } from "@/types/domain";

interface MessageTimelineProps {
  messages: Message[];
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  hasOlderMessages: boolean;
  isFetchingOlder: boolean;
  pinnedIds: Set<string>;
  capabilities: ChannelCapabilities;
  workspaceMembers: WorkspaceMember[];
  onLoadOlder: () => Promise<unknown>;
  onRetryMessage: (message: Message) => void;
  onDismissFailed: (tempId: string) => void;
  onEditMessage: (messageId: string, content: string) => Promise<unknown>;
  onDeleteMessage: (messageId: string) => Promise<unknown>;
  onToggleReaction: (
    messageId: string,
    emoji: string,
    currentlyReacted: boolean,
  ) => void;
  onTogglePin: (messageId: string, currentlyPinned: boolean) => void;
  onOpenThread: (messageId: string) => void;
  onDeleteAttachment: (attachmentId: string) => Promise<unknown>;
  onRetryLoad: () => void;
}

function formatDayLabel(iso: string): string {
  const date = new Date(iso);
  if (isToday(date)) return "Today";
  if (isYesterday(date)) return "Yesterday";
  return format(date, "MMMM d, yyyy");
}

export function MessageTimeline({
  messages,
  isLoading,
  isError,
  errorMessage,
  hasOlderMessages,
  isFetchingOlder,
  pinnedIds,
  capabilities,
  workspaceMembers,
  onLoadOlder,
  onRetryMessage,
  onDismissFailed,
  onEditMessage,
  onDeleteMessage,
  onToggleReaction,
  onTogglePin,
  onOpenThread,
  onDeleteAttachment,
  onRetryLoad,
}: MessageTimelineProps) {
  const currentUserId = useAuthStore((s) => s.user?.id);
  const messageDensity = useUiStore((s) => s.messageDensity);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const scrollSnapshotRef = useRef<{
    scrollHeight: number;
    scrollTop: number;
  } | null>(null);
  const prevCountRef = useRef(0);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState("");
  const [messageToDelete, setMessageToDelete] = useState<Message | null>(null);
  const [emojiMenuForId, setEmojiMenuForId] = useState<string | null>(null);

  const memberNameById = new Map(
    workspaceMembers
      .filter((m) => Boolean(m?.user))
      .map((m) => [
        m.user_id,
        `${m.user.firstName ?? ""} ${m.user.lastName ?? ""}`.trim() ||
          m.user.username ||
          "Teammate",
      ]),
  );

  // Messages arrive newest-first from cursor API; render oldest -> newest.
  const orderedMessages = [...messages].reverse();

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    if (scrollSnapshotRef.current) {
      const { scrollHeight: prevHeight, scrollTop: prevTop } =
        scrollSnapshotRef.current;
      el.scrollTop = el.scrollHeight - prevHeight + prevTop;
      scrollSnapshotRef.current = null;
    } else if (orderedMessages.length > prevCountRef.current) {
      el.scrollTop = el.scrollHeight;
    }

    prevCountRef.current = orderedMessages.length;
  }, [orderedMessages.length]);

  const handleLoadOlder = async () => {
    const el = containerRef.current;
    if (el) {
      scrollSnapshotRef.current = {
        scrollHeight: el.scrollHeight,
        scrollTop: el.scrollTop,
      };
    }
    await onLoadOlder();
  };

  if (isLoading) {
    return (
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        <Skeleton className="h-14 w-3/4" />
        <Skeleton className="h-14 w-2/3" />
        <Skeleton className="h-14 w-4/5" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-1 items-center justify-center p-6">
        <StatusState
          variant="error"
          title="Unable to load messages"
          description={errorMessage || "Failed to fetch channel timeline."}
          action={
            <Button size="sm" onClick={onRetryLoad}>
              Retry
            </Button>
          }
        />
      </div>
    );
  }

  if (orderedMessages.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center p-6">
        <StatusState
          variant="empty"
          title="No messages yet"
          description="Start the conversation below—messages and reactions will appear here."
        />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      aria-label="Channel message timeline"
      className="flex-1 space-y-1 overflow-y-auto px-4 py-4"
    >
      {hasOlderMessages ? (
        <div className="flex justify-center pb-3">
          <Button
            size="sm"
            variant="secondary"
            disabled={isFetchingOlder}
            onClick={() => void handleLoadOlder()}
          >
            {isFetchingOlder ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                Loading older messages…
              </>
            ) : (
              "Load older messages"
            )}
          </Button>
        </div>
      ) : null}

      {orderedMessages.map((msg, index) => {
        const dayKey = formatDayLabel(msg.createdAt);
        const prevMsg = index > 0 ? orderedMessages[index - 1] : undefined;
        const showDivider = !prevMsg || formatDayLabel(prevMsg.createdAt) !== dayKey;

        const isAuthor = msg.senderId === currentUserId;
        const canEdit =
          msg.clientStatus !== "sending" &&
          msg.clientStatus !== "failed" &&
          capabilities.canEditMessage(isAuthor);
        const canDelete =
          msg.clientStatus !== "sending" &&
          msg.clientStatus !== "failed" &&
          capabilities.canDeleteMessage(isAuthor);
        const isPinned = pinnedIds.has(msg._id);
        const isEditing = editingId === msg._id;

        const senderName = msg.sender
          ? `${msg.sender.firstName} ${msg.sender.lastName}`
          : memberNameById.get(msg.senderId) || "Teammate";

        return (
          <div key={msg.clientTempId ?? msg._id}>
            {showDivider ? (
              <div className="my-3 flex items-center gap-3">
                <span className="h-px flex-1 bg-[var(--border-subtle)]" />
                <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-muted)]">
                  {dayKey}
                </span>
                <span className="h-px flex-1 bg-[var(--border-subtle)]" />
              </div>
            ) : null}

            <article
              aria-label={`Message from ${senderName}`}
              className={cn(
                "group relative flex items-start gap-3 rounded-[var(--radius-md)] px-2.5 transition-colors hover:bg-[var(--bg-surface)]",
                messageDensity === "COMPACT" ? "py-1" : "py-2",
                msg.clientStatus === "failed" &&
                  "border border-red-500/30 bg-red-500/5",
                msg.clientStatus === "sending" && "opacity-75",
              )}
            >
              <UserAvatar
                firstName={msg.sender?.firstName}
                lastName={msg.sender?.lastName}
                username={msg.sender?.username}
                avatarUrl={msg.sender?.avatar_url}
              />

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    {senderName}
                  </span>
                  <time
                    dateTime={msg.createdAt}
                    className="text-[11px] text-[var(--text-muted)]"
                  >
                    {format(new Date(msg.createdAt), "p")}
                  </time>
                  {msg.isEdited ? (
                    <span className="text-[11px] text-[var(--text-muted)]">
                      (edited)
                    </span>
                  ) : null}
                  {isPinned ? (
                    <Badge variant="default" className="px-1.5 py-0 text-[10px]">
                      Pinned
                    </Badge>
                  ) : null}
                  {msg.clientStatus === "sending" ? (
                    <span className="text-[11px] text-[var(--text-muted)]">
                      Sending…
                    </span>
                  ) : null}
                </div>

                {isEditing ? (
                  <div className="space-y-2 pt-1">
                    <Textarea
                      aria-label="Edit message content"
                      value={editingDraft}
                      onChange={(e) => setEditingDraft(e.target.value)}
                      className="min-h-16 text-sm"
                    />
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        disabled={!editingDraft.trim()}
                        onClick={async () => {
                          const trimmed = editingDraft.trim();
                          if (!trimmed) return;
                          setEditingId(null);
                          try {
                            await onEditMessage(msg._id, trimmed);
                          } catch {
                            // Handled by mutation onError rollback + toast
                          }
                        }}
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Save
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setEditingId(null)}
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    {msg.content ? (
                      <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-[var(--text-primary)]">
                        {msg.content}
                      </p>
                    ) : null}

                    {(msg.attachments?.length ?? 0) > 0 ? (
                      <AttachmentPreviewList
                        attachments={msg.attachments ?? []}
                        canDeleteAttachment={capabilities.canDeleteAttachment}
                        onDeleteAttachment={onDeleteAttachment}
                      />
                    ) : null}
                  </>
                )}

                {msg.clientStatus === "failed" ? (
                  <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-red-300">
                    <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Failed to send</span>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-6 px-2 text-xs"
                      onClick={() => onRetryMessage(msg)}
                    >
                      <RotateCw className="h-3 w-3" aria-hidden="true" />
                      Retry
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-6 px-2 text-xs"
                      onClick={() => onDismissFailed(msg.clientTempId ?? msg._id)}
                    >
                      Dismiss
                    </Button>
                  </div>
                ) : null}

                {(msg.reactions?.length ?? 0) > 0 ? (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {msg.reactions?.map((reaction) => {
                      const names = reaction.userIds
                        .map((id) => memberNameById.get(id) ?? "Member")
                        .join(", ");
                      return (
                        <button
                          key={reaction.emoji}
                          type="button"
                          title={names || undefined}
                          aria-label={`${reaction.emoji} ${reaction.count} reaction${reaction.count === 1 ? "" : "s"}`}
                          aria-pressed={reaction.reactedByMe}
                          disabled={
                            reaction.reactedByMe
                              ? !capabilities.canRemoveReaction(true)
                              : !capabilities.canAddReaction
                          }
                          onClick={() =>
                            onToggleReaction(
                              msg._id,
                              reaction.emoji,
                              reaction.reactedByMe,
                            )
                          }
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs transition-colors cursor-pointer",
                            reaction.reactedByMe
                              ? "border-indigo-400/50 bg-indigo-500/20 text-indigo-200"
                              : "border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]",
                          )}
                        >
                          <span>{reaction.emoji}</span>
                          <span className="font-medium">{reaction.count}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}

                {msg.replyCount > 0 ? (
                  <button
                    type="button"
                    onClick={() => onOpenThread(msg._id)}
                    className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-indigo-400 hover:text-indigo-300 cursor-pointer"
                  >
                    <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />
                    {msg.replyCount} {msg.replyCount === 1 ? "reply" : "replies"}
                  </button>
                ) : null}
              </div>

              {msg.clientStatus === "sent" && !isEditing ? (
                <div className="flex shrink-0 items-center gap-0.5 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-0.5 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                  {capabilities.canAddReaction ? (
                    <div className="relative">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7"
                        aria-label="Add reaction"
                        onClick={() =>
                          setEmojiMenuForId((curr) =>
                            curr === msg._id ? null : msg._id,
                          )
                        }
                      >
                        <SmilePlus className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                      {emojiMenuForId === msg._id ? (
                        <EmojiPickerPopover
                          align="right"
                          position="bottom"
                          ariaLabel="Quick reactions"
                          onClose={() => setEmojiMenuForId(null)}
                          onSelect={(emoji) => {
                            const existing = msg.reactions?.find(
                              (r) => r.emoji === emoji,
                            );
                            onToggleReaction(
                              msg._id,
                              emoji,
                              Boolean(existing?.reactedByMe),
                            );
                            setEmojiMenuForId(null);
                          }}
                        />
                      ) : null}
                    </div>
                  ) : null}

                  {capabilities.canReplyInThread ? (
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7"
                      aria-label="Reply in thread"
                      onClick={() => onOpenThread(msg._id)}
                    >
                      <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  ) : null}

                  {capabilities.canPinMessages ? (
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7"
                      aria-label={isPinned ? "Unpin message" : "Pin message"}
                      onClick={() => onTogglePin(msg._id, isPinned)}
                    >
                      {isPinned ? (
                        <PinOff className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Pin className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </Button>
                  ) : null}

                  {canEdit ? (
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7"
                      aria-label="Edit message"
                      onClick={() => {
                        setEditingId(msg._id);
                        setEditingDraft(msg.content);
                      }}
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  ) : null}

                  {canDelete ? (
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 text-[var(--text-muted)] hover:text-red-400"
                      aria-label="Delete message"
                      onClick={() => setMessageToDelete(msg)}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </article>
          </div>
        );
      })}

      <ConfirmDialog
        open={Boolean(messageToDelete)}
        onOpenChange={(open) => {
          if (!open) setMessageToDelete(null);
        }}
        title="Delete message?"
        description="This message will be permanently removed from the channel timeline."
        confirmLabel="Delete"
        onConfirm={async () => {
          if (!messageToDelete) return;
          const targetId = messageToDelete._id;
          setMessageToDelete(null);
          try {
            await onDeleteMessage(targetId);
          } catch {
            // Handled by mutation onError rollback + toast
          }
        }}
      />
    </div>
  );
}
