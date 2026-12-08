import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, Crown, LogOut, Settings, Shield } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate, useParams } from "react-router";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { StatusState } from "@/components/common/StatusState";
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
import type { WorkspacePermissionMatrix } from "@/constants/permissions";
import {
  workspaceSettingsSchema,
  type WorkspaceSettingsValues,
} from "@/features/settings/schemas/settings.schemas";
import {
  useWorkspaceMembersQuery,
  useWorkspaceQuery,
} from "@/features/shell/hooks/useShellData";
import {
  useDeleteWorkspaceMutation,
  useLeaveWorkspaceMutation,
  useTransferOwnershipMutation,
  useUpdateWorkspaceMutation,
  useUpdateWorkspacePermissionsMutation,
  useWorkspacePermissionsQuery,
} from "@/features/workspaces/hooks/useWorkspaces";
import { getWorkspaceCapabilities } from "@/lib/capabilities";
import { normalizeApiError } from "@/services/api/errors";
import { useAuthStore } from "@/stores/auth.store";
import type { Workspace, WorkspaceRole } from "@/types/domain";

const PERMISSION_ROLES: Array<Exclude<WorkspaceRole, "OWNER">> = [
  "MANAGER",
  "MEMBER",
  "GUEST",
];

export function WorkspaceSettingsPage() {
  const { workspaceId = "" } = useParams();
  const navigate = useNavigate();
  const currentUserId = useAuthStore((s) => s.user?.id);

  const workspaceQuery = useWorkspaceQuery(workspaceId);
  const membersQuery = useWorkspaceMembersQuery(workspaceId);
  const workspace = workspaceQuery.data;
  const isOwner = workspace?.role === "OWNER";

  const permissionsQuery = useWorkspacePermissionsQuery(workspaceId, isOwner);
  const updatePermissionsMutation =
    useUpdateWorkspacePermissionsMutation(workspaceId);
  const transferOwnershipMutation = useTransferOwnershipMutation(workspaceId);
  const deleteWorkspaceMutation = useDeleteWorkspaceMutation(workspaceId);
  const leaveWorkspaceMutation = useLeaveWorkspaceMutation(workspaceId);

  const [selectedNewOwnerId, setSelectedNewOwnerId] = useState("");
  const [transferOpen, setTransferOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);

  if (workspaceQuery.isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 p-6">
        <Skeleton className="h-10 w-60" />
        <Skeleton className="h-48 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  if (workspaceQuery.isError || !workspace) {
    return (
      <div className="mx-auto max-w-4xl p-6">
        <StatusState
          variant="error"
          title="Workspace settings unavailable"
          description={
            workspaceQuery.error
              ? normalizeApiError(workspaceQuery.error).message
              : "Workspace could not be loaded."
          }
          action={
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => void workspaceQuery.refetch()}
            >
              Retry
            </Button>
          }
        />
      </div>
    );
  }

  const caps = getWorkspaceCapabilities(workspace.role);
  const activeMembers = (membersQuery.data ?? []).filter(
    (m) => m.is_active && m.user_id !== currentUserId,
  );
  const selectedNewOwner = activeMembers.find(
    (m) => m.user_id === selectedNewOwnerId,
  );

  const togglePermission = (
    role: Exclude<WorkspaceRole, "OWNER">,
    group: keyof WorkspacePermissionMatrix,
    key: string,
    nextValue: boolean,
  ) => {
    const matrix = permissionsQuery.data?.[role];
    if (!matrix) return;
    updatePermissionsMutation.mutate({
      role,
      permissions: {
        [group]: {
          ...matrix[group],
          [key]: nextValue,
        },
      },
    });
  };

  return (
    <div className="h-full overflow-y-auto px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-5">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-semibold text-[var(--text-primary)]">
              <Settings
                className="h-5 w-5 text-slate-300"
                aria-hidden="true"
              />
              Workspace Settings
            </h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Configure workspace metadata, role permissions, and ownership for{" "}
              <strong className="text-[var(--text-primary)]">
                {workspace.name}
              </strong>
              .
            </p>
          </div>
          <Badge variant="default">Your role: {workspace.role}</Badge>
        </div>

        <WorkspaceIdentityCard
          key={`${workspace.id}-${workspace.name}-${workspace.logo_url ?? ""}`}
          workspace={workspace}
          canEdit={caps.canUpdateWorkspace}
        />

        {isOwner ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield
                  className="h-4 w-4 text-indigo-400"
                  aria-hidden="true"
                />
                Role Permission Matrix
              </CardTitle>
              <CardDescription>
                Customize default workspace capabilities for Manager, Member, and Guest roles.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {permissionsQuery.isLoading ? (
                <Skeleton className="h-40 rounded-lg" />
              ) : permissionsQuery.isError || !permissionsQuery.data ? (
                <StatusState
                  variant="error"
                  title="Couldn't load role permissions"
                  description={
                    permissionsQuery.error
                      ? normalizeApiError(permissionsQuery.error).message
                      : "Permission matrix unavailable."
                  }
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                        <th className="py-2 pr-4 font-semibold">Capability</th>
                        {PERMISSION_ROLES.map((role) => (
                          <th
                            key={role}
                            className="px-3 py-2 text-center font-semibold"
                          >
                            {role}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {(
                        [
                          {
                            group: "channels",
                            key: "create",
                            label: "Create channels",
                          },
                          {
                            group: "channels",
                            key: "edit",
                            label: "Edit channels",
                          },
                          {
                            group: "channels",
                            key: "archive",
                            label: "Archive channels",
                          },
                          {
                            group: "channels",
                            key: "delete",
                            label: "Delete channels",
                          },
                          {
                            group: "channelMembers",
                            key: "invite",
                            label: "Invite workspace & channel members",
                          },
                          {
                            group: "channelMembers",
                            key: "canRemove",
                            label: "Remove members",
                          },
                          {
                            group: "channelMembers",
                            key: "manageRoles",
                            label: "Manage member roles",
                          },
                        ] as const
                      ).map((row) => (
                        <tr key={`${row.group}.${row.key}`}>
                          <td className="py-2.5 pr-4 text-[var(--text-primary)]">
                            {row.label}
                          </td>
                          {PERMISSION_ROLES.map((role) => {
                            const groupObj = permissionsQuery.data?.[role]?.[
                              row.group
                            ] as Record<string, boolean> | undefined;
                            const checked = Boolean(groupObj?.[row.key]);
                            return (
                              <td key={role} className="px-3 py-2.5 text-center">
                                <input
                                  type="checkbox"
                                  aria-label={`${role} ${row.label}`}
                                  checked={checked}
                                  disabled={updatePermissionsMutation.isPending}
                                  onChange={(e) =>
                                    togglePermission(
                                      role,
                                      row.group,
                                      row.key,
                                      e.target.checked,
                                    )
                                  }
                                  className="h-4 w-4 rounded accent-indigo-500"
                                />
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield
                  className="h-4 w-4 text-indigo-400"
                  aria-hidden="true"
                />
                Role Permissions
              </CardTitle>
              <CardDescription>
                Only workspace owners can modify workspace metadata or role permissions.
              </CardDescription>
            </CardHeader>
          </Card>
        )}

        <Card className="border-rose-500/25">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-rose-300">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              Ownership & Danger Zone
            </CardTitle>
            <CardDescription>
              Sensitive workspace lifecycle actions require explicit confirmation.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {isOwner ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-active)] p-4">
                  <div className="space-y-0.5">
                    <p className="flex items-center gap-1.5 text-sm font-medium text-[var(--text-primary)]">
                      <Crown
                        className="h-4 w-4 text-amber-400"
                        aria-hidden="true"
                      />
                      Transfer workspace ownership
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      Promote an active member to Owner and demote yourself to Manager.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Select new workspace owner"
                      value={selectedNewOwnerId}
                      onChange={(e) => setSelectedNewOwnerId(e.target.value)}
                      className="h-8 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)]"
                    >
                      <option value="">Choose a member…</option>
                      {activeMembers.map((m) => (
                        <option key={m.user_id} value={m.user_id}>
                          {`${m.user?.firstName ?? ""} ${m.user?.lastName ?? ""}`.trim() ||
                            m.user?.username ||
                            m.user_id}{" "}
                          ({m.role})
                        </option>
                      ))}
                    </select>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={!selectedNewOwnerId}
                      onClick={() => setTransferOpen(true)}
                    >
                      Transfer
                    </Button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-500/30 bg-rose-500/5 p-4">
                  <div className="space-y-0.5">
                    <p className="text-sm font-medium text-rose-200">
                      Delete workspace
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      Permanently deletes {workspace.name} and removes all workspace memberships.
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    onClick={() => setDeleteOpen(true)}
                  >
                    Delete workspace
                  </Button>
                </div>
              </>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-500/30 bg-rose-500/5 p-4">
                <div className="space-y-0.5">
                  <p className="text-sm font-medium text-rose-200">
                    Leave workspace
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    Remove yourself from {workspace.name}. You will need a new invite to rejoin.
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={() => setLeaveOpen(true)}
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Leave workspace
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={transferOpen}
        onOpenChange={setTransferOpen}
        title="Transfer workspace ownership?"
        description={
          selectedNewOwner
            ? `${`${selectedNewOwner.user?.firstName ?? ""} ${selectedNewOwner.user?.lastName ?? ""}`.trim() || selectedNewOwner.user_id} will become the Owner of ${workspace.name}, and your role will change to Manager.`
            : "Confirm ownership transfer."
        }
        confirmLabel="Transfer ownership"
        isPending={transferOwnershipMutation.isPending}
        onConfirm={async () => {
          if (!selectedNewOwnerId) return;
          await transferOwnershipMutation.mutateAsync(selectedNewOwnerId);
          setTransferOpen(false);
          setSelectedNewOwnerId("");
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={`Delete "${workspace.name}"?`}
        description="This action permanently deletes the workspace and cannot be undone."
        confirmLabel="Delete workspace"
        isPending={deleteWorkspaceMutation.isPending}
        onConfirm={async () => {
          await deleteWorkspaceMutation.mutateAsync();
          setDeleteOpen(false);
          navigate("/app", { replace: true });
        }}
      />

      <ConfirmDialog
        open={leaveOpen}
        onOpenChange={setLeaveOpen}
        title={`Leave "${workspace.name}"?`}
        description="You will lose access to channels and messages in this workspace."
        confirmLabel="Leave workspace"
        isPending={leaveWorkspaceMutation.isPending}
        onConfirm={async () => {
          await leaveWorkspaceMutation.mutateAsync();
          setLeaveOpen(false);
          navigate("/app", { replace: true });
        }}
      />
    </div>
  );
}

function WorkspaceIdentityCard({
  workspace,
  canEdit,
}: {
  workspace: Workspace;
  canEdit: boolean;
}) {
  const updateWorkspaceMutation = useUpdateWorkspaceMutation(workspace.id);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<WorkspaceSettingsValues>({
    resolver: zodResolver(workspaceSettingsSchema),
    defaultValues: {
      name: workspace.name,
      logo_url: workspace.logo_url ?? "",
    },
  });

  const onSubmit = async (values: WorkspaceSettingsValues) => {
    await updateWorkspaceMutation.mutateAsync({
      name: values.name,
      logo_url: values.logo_url?.trim() || null,
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Workspace Identity</CardTitle>
        <CardDescription>
          Update the workspace display name and optional logo URL.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="ws-name"
              className="text-xs font-medium text-[var(--text-secondary)]"
            >
              Workspace name
            </label>
            <Input id="ws-name" disabled={!canEdit} {...register("name")} />
            {errors.name ? (
              <p className="text-xs text-rose-400">{errors.name.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="ws-logo"
              className="text-xs font-medium text-[var(--text-secondary)]"
            >
              Logo URL (optional)
            </label>
            <Input
              id="ws-logo"
              disabled={!canEdit}
              placeholder="https://example.com/logo.png"
              {...register("logo_url")}
            />
            {errors.logo_url ? (
              <p className="text-xs text-rose-400">{errors.logo_url.message}</p>
            ) : null}
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={!canEdit || updateWorkspaceMutation.isPending}
            >
              {updateWorkspaceMutation.isPending
                ? "Saving…"
                : "Save workspace"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
