import { format } from "date-fns";
import { ArrowLeft, Loader2 } from "lucide-react";
import { UserAvatar } from "@/components/layout/UserAvatar";
import { Button } from "@/components/ui/button";
import { MessageComposer } from "@/features/chat/components/MessageComposer";
import {
  useSendThreadReplyMutation,
  useThreadRepliesQuery,
} from "@/features/chat/hooks/useMessages";
import type { Message } from "@/types/domain";

interface ChannelThreadPanelProps {
  workspaceId: string;
  channelId: string;
  parentMessage?: Message;
  canReply: boolean;
  onBack: () => void;
}

export function ChannelThreadPanel({
  workspaceId,
  channelId,
  parentMessage,
  canReply,
  onBack,
}: ChannelThreadPanelProps) {
  const repliesQuery = useThreadRepliesQuery(
    workspaceId,
    channelId,
    parentMessage?._id,
  );
  const sendReplyMutation = useSendThreadReplyMutation(
    workspaceId,
    channelId,
    parentMessage?._id ?? "",
  );

  if (!parentMessage) {
    return (
      <div className="space-y-3">
        <p className="text-[var(--text-muted)]">
          Select &ldquo;Reply in thread&rdquo; on any message to view replies.
        </p>
      </div>
    );
  }

  const replies = repliesQuery.data?.messages ?? [];

  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex items-center justify-between">
        <Button size="sm" variant="ghost" onClick={onBack} className="px-1.5">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to details
        </Button>
        <span className="text-[11px] text-[var(--text-muted)]">
          {replies.length} {replies.length === 1 ? "reply" : "replies"}
        </span>
      </div>

      <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
        <div className="flex items-center gap-2">
          <UserAvatar
            size="sm"
            firstName={parentMessage.sender?.firstName}
            lastName={parentMessage.sender?.lastName}
            username={parentMessage.sender?.username}
          />
          <div className="min-w-0">
            <p className="truncate font-semibold text-[var(--text-primary)]">
              {parentMessage.sender
                ? `${parentMessage.sender.firstName} ${parentMessage.sender.lastName}`
                : "Teammate"}
            </p>
            <p className="text-[11px] text-[var(--text-muted)]">
              {format(new Date(parentMessage.createdAt), "p")}
            </p>
          </div>
        </div>
        <p className="mt-2 whitespace-pre-wrap text-xs text-[var(--text-primary)]">
          {parentMessage.content}
        </p>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto">
        {repliesQuery.isLoading ? (
          <div className="flex items-center gap-2 py-4 text-[var(--text-muted)]">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Loading replies…</span>
          </div>
        ) : replies.length === 0 ? (
          <p className="py-4 text-center text-[var(--text-muted)]">
            No replies yet. Start the thread below.
          </p>
        ) : (
          replies.map((reply) => (
            <div
              key={reply._id}
              className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-[var(--text-primary)]">
                  {reply.sender
                    ? `${reply.sender.firstName} ${reply.sender.lastName}`
                    : "Teammate"}
                </span>
                <span className="text-[10px] text-[var(--text-muted)]">
                  {format(new Date(reply.createdAt), "p")}
                </span>
              </div>
              <p className="mt-1 whitespace-pre-wrap text-xs text-[var(--text-secondary)]">
                {reply.content}
              </p>
            </div>
          ))
        )}
      </div>

      <div className="-mx-4 -mb-4">
        <MessageComposer
          placeholder="Reply in thread…"
          disabled={!canReply}
          disabledReason={
            !canReply ? "Replies are disabled in this channel." : undefined
          }
          isSending={sendReplyMutation.isPending}
          onSend={(content) => sendReplyMutation.mutateAsync(content)}
        />
      </div>
    </div>
  );
}
