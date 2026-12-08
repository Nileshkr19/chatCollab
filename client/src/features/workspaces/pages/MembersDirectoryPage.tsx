import { useState } from "react";
import { LogOut, Search, Shield, Trash2, UserPlus, Users } from "lucide-react";
import { useNavigate, useParams } from "react-router";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { StatusState } from "@/components/common/StatusState";
import { UserAvatar } from "@/components/layout/UserAvatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useWorkspaceMembersQuery,
  useWorkspaceQuery,
} from "@/features/shell/hooks/useShellData";
import { InviteWorkspaceMemberDialog } from "@/features/workspaces/components/InviteWorkspaceMemberDialog";
import {
  useLeaveWorkspaceMutation,
  useRemoveMemberMutation,
  useUpdateMemberRoleMutation,
} from "@/features/workspaces/hooks/useWorkspaces";
import { getWorkspaceCapabilities } from "@/lib/capabilities";
import { normalizeApiError } from "@/services/api/errors";
import { useAuthStore } from "@/stores/auth.store";
import type { WorkspaceMember } from "@/types/domain";

export function MembersDirectoryPage() {
  const { workspaceId = "" } = useParams();
  const navigate = useNavigate();
  const currentUser = useAuthStore((s) => s.user);

  const workspaceQuery = useWorkspaceQuery(workspaceId);
  const membersQuery = useWorkspaceMembersQuery(workspaceId);

  const updateRoleMutation = useUpdateMemberRoleMutation(workspaceId);
  const removeMemberMutation = useRemoveMemberMutation(workspaceId);
  const leaveWorkspaceMutation = useLeaveWorkspaceMutation(workspaceId);

  const [search, setSearch] = useState("");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [memberToRemove, setMemberToRemove] = useState<WorkspaceMember | null>(null);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);

  const workspace = workspaceQuery.data;
  const members = membersQuery.data ?? [];
  const caps = getWorkspaceCapabilities(workspace?.role);

  const filteredMembers = members.filter((m) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    const text = `${m.user?.firstName ?? ""} ${m.user?.lastName ?? ""} ${m.user?.username ?? ""} ${m.user?.email ?? ""} ${m.role}`.toLowerCase();
    return text.includes(q);
  });

  if (membersQuery.isLoading || workspaceQuery.isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-3">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  if (membersQuery.isError) {
    const err = normalizeApiError(membersQuery.error);
    return (
      <div className="mx-auto max-w-md py-10">
        <StatusState
          variant={err.isForbidden ? "forbidden" : "error"}
          title={err.isForbidden ? "Access restricted" : "Failed to load members"}
          description={err.message}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Users className="h-5 w-5 text-emerald-400" aria-hidden="true" />
              Member Directory
            </CardTitle>
            <CardDescription>
              {members.length} active member{members.length === 1 ? "" : "s"} in{" "}
              {workspace?.name ?? "workspace"}.
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {workspace && workspace.role !== "OWNER" ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setLeaveConfirmOpen(true)}
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Leave workspace
              </Button>
            ) : null}

            <Button
              size="sm"
              disabled={!caps.canInviteMembers}
              title={
                caps.canInviteMembers
                  ? "Invite a new member"
                  : "Requires Owner or Manager permission"
              }
              onClick={() => setInviteOpen(true)}
            >
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              Invite member
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by name, username, email, or role…"
              aria-label="Filter workspace members"
              className="pl-9"
            />
          </div>

          {!caps.canInviteMembers ? (
            <div
              role="note"
              className="flex items-center gap-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-secondary)]"
            >
              <Shield className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
              <span>
                You have read-only directory access ({workspace?.role}). Role changes and invites require Owner or Manager permissions.
              </span>
            </div>
          ) : null}

          {filteredMembers.length === 0 ? (
            <StatusState
              variant="empty"
              title="No matching members"
              description="Try clearing your filter query."
            />
          ) : (
            <div className="divide-y divide-[var(--border-subtle)] rounded-[var(--radius-lg)] border border-[var(--border-subtle)]">
              {filteredMembers.map((member) => {
                const isSelf = member.user_id === currentUser?.id;
                const isOwnerRow = member.role === "OWNER";

                return (
                  <div
                    key={member.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-3.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <UserAvatar
                        firstName={member.user?.firstName}
                        lastName={member.user?.lastName}
                        username={member.user?.username}
                        avatarUrl={member.user?.avatar_url}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                            {`${member.user?.firstName ?? ""} ${member.user?.lastName ?? ""}`.trim() ||
                              member.user?.username ||
                              member.user_id}
                          </p>
                          {isSelf ? (
                            <Badge variant="default" className="text-[10px]">
                              You
                            </Badge>
                          ) : null}
                        </div>
                        <p className="truncate text-xs text-[var(--text-muted)]">
                          @{member.user?.username ?? "member"}
                          {member.user?.title ? ` · ${member.user.title}` : ""}
                          {member.user?.email ? ` · ${member.user.email}` : ""}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {caps.canManageMemberRoles && !isOwnerRow && !isSelf ? (
                        <select
                          aria-label={`Role for ${member.user?.firstName ?? ""} ${member.user?.lastName ?? ""}`}
                          value={member.role}
                          disabled={updateRoleMutation.isPending}
                          onChange={(e) =>
                            updateRoleMutation.mutate({
                              userId: member.user_id,
                              role: e.target.value as "MANAGER" | "MEMBER",
                            })
                          }
                          className="h-8 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 text-xs text-[var(--text-primary)]"
                        >
                          <option value="MEMBER">MEMBER</option>
                          <option value="MANAGER">MANAGER</option>
                        </select>
                      ) : (
                        <Badge
                          variant={isOwnerRow ? "default" : "secondary"}
                          className="text-[11px]"
                        >
                          {member.role}
                        </Badge>
                      )}

                      {caps.canRemoveMembers && !isOwnerRow && !isSelf ? (
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-[var(--text-muted)] hover:text-red-400"
                          aria-label={`Remove ${member.user?.firstName ?? ""} ${member.user?.lastName ?? ""}`}
                          onClick={() => setMemberToRemove(member)}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <InviteWorkspaceMemberDialog
        workspaceId={workspaceId}
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        canInviteManagers={caps.canInviteManagers}
      />

      <ConfirmDialog
        open={Boolean(memberToRemove)}
        onOpenChange={(open) => {
          if (!open) setMemberToRemove(null);
        }}
        title="Remove workspace member?"
        description={
          memberToRemove
            ? `Remove ${memberToRemove.user?.firstName ?? ""} ${memberToRemove.user?.lastName ?? ""} from ${workspace?.name ?? "this workspace"}? They will lose access to all channels.`
            : ""
        }
        confirmLabel="Remove member"
        isPending={removeMemberMutation.isPending}
        onConfirm={async () => {
          if (!memberToRemove) return;
          await removeMemberMutation.mutateAsync(memberToRemove.user_id);
          setMemberToRemove(null);
        }}
      />

      <ConfirmDialog
        open={leaveConfirmOpen}
        onOpenChange={setLeaveConfirmOpen}
        title="Leave workspace?"
        description={`You will lose access to ${workspace?.name ?? "this workspace"} until re-invited.`}
        confirmLabel="Leave workspace"
        isPending={leaveWorkspaceMutation.isPending}
        onConfirm={async () => {
          await leaveWorkspaceMutation.mutateAsync();
          setLeaveConfirmOpen(false);
          navigate("/app", { replace: true });
        }}
      />
    </div>
  );
}
