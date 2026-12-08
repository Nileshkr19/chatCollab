import { useState } from "react";
import { Trash2, UserPlus } from "lucide-react";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { UserAvatar } from "@/components/layout/UserAvatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useAddChannelMemberMutation,
  useChannelMembersQuery,
  useRemoveChannelMemberMutation,
  useUpdateChannelMemberRoleMutation,
} from "@/features/channels/hooks/useChannels";
import { getChannelCapabilities } from "@/lib/capabilities";
import { useAuthStore } from "@/stores/auth.store";
import type {
  Channel,
  ChannelMember,
  ChannelRole,
  WorkspaceMember,
  WorkspaceRole,
} from "@/types/domain";

interface ChannelMembersManagerProps {
  workspaceId: string;
  workspaceRole?: WorkspaceRole;
  channel: Channel;
  workspaceMembers: WorkspaceMember[];
}

export function ChannelMembersManager({
  workspaceId,
  workspaceRole,
  channel,
  workspaceMembers,
}: ChannelMembersManagerProps) {
  const currentUser = useAuthStore((s) => s.user);
  const membersQuery = useChannelMembersQuery(workspaceId, channel._id);
  const addMutation = useAddChannelMemberMutation(workspaceId, channel._id);
  const updateRoleMutation = useUpdateChannelMemberRoleMutation(
    workspaceId,
    channel._id,
  );
  const removeMutation = useRemoveChannelMemberMutation(workspaceId, channel._id);

  const [selectedUserId, setSelectedUserId] = useState("");
  const [memberToRemove, setMemberToRemove] = useState<ChannelMember | null>(null);

  const channelMembers = membersQuery.data ?? [];
  const caps = getChannelCapabilities({
    workspaceRole,
    channelRole: channel.currentRole,
    isArchived: channel.isArchived,
    isChannelMember: Boolean(channel.isMember),
  });

  const existingIds = new Set(channelMembers.map((cm) => cm.userId));
  const addableWorkspaceMembers = workspaceMembers.filter(
    (wm) => !existingIds.has(wm.user_id),
  );

  if (membersQuery.isLoading) {
    return (
      <div className="space-y-2">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
        Channel members ({channelMembers.length})
      </p>

      {caps.canInviteChannelMembers && addableWorkspaceMembers.length > 0 ? (
        <div className="flex gap-1.5">
          <select
            aria-label="Select workspace member to add"
            value={selectedUserId}
            onChange={(e) => setSelectedUserId(e.target.value)}
            className="h-8 min-w-0 flex-1 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 text-xs text-[var(--text-primary)]"
          >
            <option value="">Add member…</option>
            {addableWorkspaceMembers.map((wm) => (
              <option key={wm.user_id} value={wm.user_id}>
                {wm.user.firstName} {wm.user.lastName}
              </option>
            ))}
          </select>
          <Button
            size="icon"
            className="h-8 w-8 shrink-0"
            aria-label="Add member to channel"
            disabled={!selectedUserId || addMutation.isPending}
            onClick={async () => {
              if (!selectedUserId) return;
              await addMutation.mutateAsync(selectedUserId);
              setSelectedUserId("");
            }}
          >
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>
      ) : null}

      <div className="space-y-2">
        {channelMembers.length === 0 ? (
          <p className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-[11px] text-[var(--text-muted)]">
            Channel member list is unavailable from the server API; you can still add members above.
          </p>
        ) : null}
        {channelMembers.map((cm) => {
          const isSelf = cm.userId === currentUser?.id;
          return (
            <div
              key={cm._id}
              className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2"
            >
              <div className="flex min-w-0 items-center gap-2">
                <UserAvatar
                  size="sm"
                  firstName={cm.user?.firstName}
                  lastName={cm.user?.lastName}
                  username={cm.user?.username}
                  avatarUrl={cm.user?.avatar_url}
                />
                <div className="min-w-0">
                  <p className="truncate font-medium text-[var(--text-primary)]">
                    {cm.user
                      ? `${cm.user.firstName} ${cm.user.lastName}`
                      : cm.userId}
                  </p>
                  {cm.user ? (
                    <p className="truncate text-[11px] text-[var(--text-muted)]">
                      @{cm.user.username}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="flex items-center gap-1">
                {caps.canManageChannelRoles && !isSelf ? (
                  <select
                    aria-label={`Channel role for ${cm.user?.username ?? cm.userId}`}
                    value={cm.role}
                    disabled={updateRoleMutation.isPending}
                    onChange={(e) =>
                      updateRoleMutation.mutate({
                        targetUserId: cm.userId,
                        newRole: e.target.value as ChannelRole,
                      })
                    }
                    className="h-7 rounded border border-[var(--border-subtle)] bg-[var(--bg-input)] px-1.5 text-[11px] text-[var(--text-primary)]"
                  >
                    <option value="ADMIN">ADMIN</option>
                    <option value="MANAGER">MANAGER</option>
                    <option value="MEMBER">MEMBER</option>
                  </select>
                ) : (
                  <Badge variant="secondary" className="text-[10px]">
                    {cm.role}
                  </Badge>
                )}

                {caps.canRemoveChannelMembers && !isSelf ? (
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7 text-[var(--text-muted)] hover:text-red-400"
                    aria-label={`Remove ${cm.user?.firstName ?? "member"} from channel`}
                    onClick={() => setMemberToRemove(cm)}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      <ConfirmDialog
        open={Boolean(memberToRemove)}
        onOpenChange={(open) => {
          if (!open) setMemberToRemove(null);
        }}
        title="Remove channel member?"
        description={`Remove ${memberToRemove?.user?.firstName ?? "this user"} from #${channel.name}?`}
        confirmLabel="Remove"
        isPending={removeMutation.isPending}
        onConfirm={async () => {
          if (!memberToRemove) return;
          await removeMutation.mutateAsync(memberToRemove.userId);
          setMemberToRemove(null);
        }}
      />
    </div>
  );
}
