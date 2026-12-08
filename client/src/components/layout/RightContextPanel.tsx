import { format } from "date-fns";
import { Info, MessageSquareText, Pin, PinOff, Users, X } from "lucide-react";
import { UserAvatar } from "@/components/layout/UserAvatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChannelMembersManager } from "@/features/channels/components/ChannelMembersManager";
import { ChannelThreadPanel } from "@/features/chat/components/ChannelThreadPanel";
import {
  useChannelMessagesQuery,
  usePinMessageMutation,
  usePinnedMessagesQuery,
} from "@/features/chat/hooks/useMessages";
import { getChannelCapabilities } from "@/lib/capabilities";
import { cn } from "@/lib/cn";
import { useUiStore, type RightPanelTab } from "@/stores/ui.store";
import { useRealtimeStore } from "@/stores/realtime.store";
import type { Channel, Workspace, WorkspaceMember } from "@/types/domain";

interface RightContextPanelProps {
  workspace?: Workspace;
  activeChannel?: Channel;
  members: WorkspaceMember[];
  onClose: () => void;
}

const TABS: Array<{ id: Exclude<RightPanelTab, null>; label: string; icon: typeof Info }> = [
  { id: "details", label: "Details", icon: Info },
  { id: "members", label: "Members", icon: Users },
  { id: "pinned", label: "Pinned", icon: Pin },
  { id: "thread", label: "Thread", icon: MessageSquareText },
];

export function RightContextPanel({
  workspace,
  activeChannel,
  members,
  onClose,
}: RightContextPanelProps) {
  const rightPanelTab = useUiStore((s) => s.rightPanelTab) ?? "details";
  const setRightPanelTab = useUiStore((s) => s.setRightPanelTab);
  const activeThreadMessageId = useUiStore((s) => s.activeThreadMessageId);
  const presenceByUserId = useRealtimeStore((s) => s.presenceByUserId);

  const pinnedQuery = usePinnedMessagesQuery(workspace?.id, activeChannel?._id);
  const messagesQuery = useChannelMessagesQuery(workspace?.id, activeChannel?._id);
  const pinMutation = usePinMessageMutation(
    workspace?.id ?? "",
    activeChannel?._id ?? "",
  );

  const allMessages =
    messagesQuery.data?.pages.flatMap((page) => page.messages) ?? [];
  const parentMessage = allMessages.find((m) => m._id === activeThreadMessageId);

  const chCaps = getChannelCapabilities({
    workspaceRole: workspace?.role,
    channelRole: activeChannel?.currentRole,
    isArchived: activeChannel?.isArchived,
    isChannelMember: Boolean(activeChannel?.isMember),
  });

  const visibleTabs = activeChannel ? TABS : TABS.slice(0, 2);

  return (
    <aside
      aria-label="Contextual details panel"
      className="flex h-full w-80 shrink-0 flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-sidebar)]"
    >
      <div className="flex h-13 items-center justify-between border-b border-[var(--border-subtle)] px-3">
        <div className="flex items-center gap-0.5 overflow-x-auto" role="tablist" aria-label="Panel views">
          {visibleTabs.map((tab) => {
            const Icon = tab.icon;
            const active = rightPanelTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setRightPanelTab(tab.id)}
                className={cn(
                  "flex items-center gap-1 rounded-[var(--radius-sm)] px-2 py-1 text-xs font-medium transition-colors cursor-pointer",
                  active
                    ? "bg-[var(--bg-surface-active)] text-[var(--text-primary)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
                )}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <Button
          size="icon"
          variant="ghost"
          className="h-7 w-7 shrink-0"
          aria-label="Close contextual panel"
          onClick={onClose}
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 text-xs">
        {rightPanelTab === "details" ? (
          <div className="space-y-4">
            {activeChannel ? (
              <>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Channel
                  </p>
                  <p className="mt-1 text-sm font-semibold text-[var(--text-primary)]">
                    {activeChannel.isPrivate ? "🔒 " : "#"}
                    {activeChannel.name}
                  </p>
                  <p className="mt-1 text-[var(--text-secondary)]">
                    {activeChannel.description || "No channel description set."}
                  </p>
                </div>

                {activeChannel.topic ? (
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Topic
                    </p>
                    <p className="mt-1 text-[var(--text-secondary)]">
                      {activeChannel.topic}
                    </p>
                  </div>
                ) : null}

                <div className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                  <span className="text-[var(--text-secondary)]">Visibility</span>
                  <Badge variant={activeChannel.isPrivate ? "warning" : "secondary"}>
                    {activeChannel.isPrivate ? "Private" : "Public"}
                  </Badge>
                </div>

                <div className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                  <span className="text-[var(--text-secondary)]">Status</span>
                  <Badge variant={activeChannel.isArchived ? "danger" : "success"}>
                    {activeChannel.isArchived ? "Archived" : "Active"}
                  </Badge>
                </div>
              </>
            ) : workspace ? (
              <>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Workspace
                  </p>
                  <p className="mt-1 text-sm font-semibold text-[var(--text-primary)]">
                    {workspace.name}
                  </p>
                  <p className="mt-1 text-[var(--text-muted)]">/{workspace.slug}</p>
                </div>

                <div className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                  <span className="text-[var(--text-secondary)]">Your role</span>
                  <Badge>{workspace.role}</Badge>
                </div>
              </>
            ) : (
              <p className="text-[var(--text-muted)]">
                Select a workspace or channel to inspect details.
              </p>
            )}
          </div>
        ) : null}

        {rightPanelTab === "members" ? (
          activeChannel && workspace ? (
            <ChannelMembersManager
              workspaceId={workspace.id}
              workspaceRole={workspace.role}
              channel={activeChannel}
              workspaceMembers={members}
            />
          ) : (
            <div className="space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Workspace members ({members.length})
              </p>
              {members.length === 0 ? (
                <p className="text-[var(--text-muted)]">No members loaded.</p>
              ) : (
                members.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <UserAvatar
                        size="sm"
                        firstName={m.user?.firstName}
                        lastName={m.user?.lastName}
                        username={m.user?.username}
                        avatarUrl={m.user?.avatar_url}
                        presence={presenceByUserId[m.user_id]}
                      />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[var(--text-primary)]">
                          {`${m.user?.firstName ?? ""} ${m.user?.lastName ?? ""}`.trim() ||
                            m.user?.username ||
                            m.user_id}
                        </p>
                        <p className="truncate text-[11px] text-[var(--text-muted)]">
                          @{m.user?.username ?? "member"}
                        </p>
                      </div>
                    </div>
                    <Badge variant="secondary" className="text-[10px]">
                      {m.role}
                    </Badge>
                  </div>
                ))
              )}
            </div>
          )
        ) : null}

        {rightPanelTab === "pinned" ? (
          <div className="space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Pinned messages ({pinnedQuery.data?.length ?? 0})
            </p>
            {!activeChannel ? (
              <p className="text-[var(--text-muted)]">
                Open a channel to view pinned messages.
              </p>
            ) : (pinnedQuery.data?.length ?? 0) === 0 ? (
              <p className="text-[var(--text-secondary)]">
                No pinned messages in #{activeChannel.name} yet.
              </p>
            ) : (
              pinnedQuery.data?.map((msg) => (
                <div
                  key={msg._id}
                  className="space-y-1.5 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[var(--text-primary)]">
                      {msg.sender
                        ? `${msg.sender.firstName} ${msg.sender.lastName}`
                        : "Member"}
                    </span>
                    <div className="flex items-center gap-1">
                      <span className="text-[10px] text-[var(--text-muted)]">
                        {format(new Date(msg.createdAt), "MMM d")}
                      </span>
                      {chCaps.canPinMessages ? (
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-6 w-6"
                          aria-label="Unpin message"
                          onClick={() =>
                            pinMutation.mutate({ messageId: msg._id, pin: false })
                          }
                        >
                          <PinOff className="h-3 w-3" aria-hidden="true" />
                        </Button>
                      ) : null}
                    </div>
                  </div>
                  <p className="whitespace-pre-wrap text-[var(--text-secondary)]">
                    {msg.content}
                  </p>
                </div>
              ))
            )}
          </div>
        ) : null}

        {rightPanelTab === "thread" && workspace && activeChannel ? (
          <ChannelThreadPanel
            workspaceId={workspace.id}
            channelId={activeChannel._id}
            parentMessage={parentMessage}
            canReply={chCaps.canReplyInThread}
            onBack={() => setRightPanelTab("details")}
          />
        ) : null}
      </div>
    </aside>
  );
}
