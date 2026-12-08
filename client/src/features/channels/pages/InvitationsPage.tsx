import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Loader2, Lock, Mail, Send, X } from "lucide-react";
import { useForm } from "react-hook-form";
import { useParams } from "react-router";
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
import { Skeleton } from "@/components/ui/skeleton";
import { FormField } from "@/features/auth/components/FormField";
import {
  useCreateChannelInvitationMutation,
  useRespondChannelInvitationMutation,
  useWorkspaceInvitationsQuery,
} from "@/features/channels/hooks/useChannels";
import {
  createChannelInvitationSchema,
  type CreateChannelInvitationValues,
} from "@/features/channels/schemas/channel.schemas";
import {
  useWorkspaceChannelsQuery,
  useWorkspaceMembersQuery,
  useWorkspaceQuery,
} from "@/features/shell/hooks/useShellData";
import { getWorkspaceCapabilities } from "@/lib/capabilities";
import { normalizeApiError } from "@/services/api/errors";
import { useAuthStore } from "@/stores/auth.store";

export function InvitationsPage() {
  const { workspaceId = "" } = useParams();
  const currentUser = useAuthStore((s) => s.user);

  const workspaceQuery = useWorkspaceQuery(workspaceId);
  const channelsQuery = useWorkspaceChannelsQuery(workspaceId);
  const membersQuery = useWorkspaceMembersQuery(workspaceId);
  const invitationsQuery = useWorkspaceInvitationsQuery(workspaceId);

  const createInvitationMutation = useCreateChannelInvitationMutation(workspaceId);
  const respondMutation = useRespondChannelInvitationMutation(workspaceId);

  const caps = getWorkspaceCapabilities(workspaceQuery.data?.role);
  const channels = (channelsQuery.data ?? []).filter((ch) => !ch.isArchived);
  const members = (membersQuery.data ?? []).filter(
    (m) => m.user_id !== currentUser?.id,
  );
  const invitations = invitationsQuery.data ?? [];

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateChannelInvitationValues>({
    resolver: zodResolver(createChannelInvitationSchema),
    defaultValues: {
      channelId: "",
      invitedUserId: "",
    },
  });

  const onSubmit = async (values: CreateChannelInvitationValues) => {
    try {
      await createInvitationMutation.mutateAsync(values);
      reset();
    } catch {
      // Handled via mutation toast
    }
  };

  if (invitationsQuery.isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {caps.canInviteMembers ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Send className="h-4 w-4 text-indigo-400" aria-hidden="true" />
              Invite teammate to a channel
            </CardTitle>
            <CardDescription>
              Send a channel invitation (especially useful for private channels).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleSubmit(onSubmit)}
              noValidate
              className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
            >
              <FormField
                id="inv-channel"
                label="Channel"
                error={errors.channelId?.message}
              >
                <select
                  id="inv-channel"
                  className="flex h-9 w-full rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
                  {...register("channelId")}
                >
                  <option value="">Select channel…</option>
                  {channels.map((ch) => (
                    <option key={ch._id} value={ch._id}>
                      {ch.isPrivate ? "🔒 " : "#"}
                      {ch.name}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField
                id="inv-user"
                label="Workspace member"
                error={errors.invitedUserId?.message}
              >
                <select
                  id="inv-user"
                  className="flex h-9 w-full rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 text-sm text-[var(--text-primary)]"
                  {...register("invitedUserId")}
                >
                  <option value="">Select teammate…</option>
                  {members.map((m) => (
                    <option key={m.user_id} value={m.user_id}>
                      {`${m.user?.firstName ?? ""} ${m.user?.lastName ?? ""}`.trim() ||
                        m.user?.username ||
                        m.user_id}{" "}
                      (@{m.user?.username ?? "member"})
                    </option>
                  ))}
                </select>
              </FormField>

              <Button
                type="submit"
                size="sm"
                className="h-9"
                disabled={createInvitationMutation.isPending}
              >
                {createInvitationMutation.isPending ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    Sending…
                  </>
                ) : (
                  "Send invite"
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Mail className="h-5 w-5 text-indigo-400" aria-hidden="true" />
            Channel Invitations
          </CardTitle>
          <CardDescription>
            Accept or decline invitations to join private channels, or revoke pending invites you manage.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {invitationsQuery.isError ? (
            <StatusState
              variant="error"
              title="Couldn't load channel invitations"
              description={normalizeApiError(invitationsQuery.error).message}
              action={
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => void invitationsQuery.refetch()}
                >
                  Retry
                </Button>
              }
            />
          ) : invitations.length === 0 ? (
            <StatusState
              variant="empty"
              title="No channel invitations"
              description="Pending and historical channel invitations for this workspace will appear here."
            />
          ) : (
            <div className="divide-y divide-[var(--border-subtle)] rounded-[var(--radius-lg)] border border-[var(--border-subtle)]">
              {invitations.map((inv) => {
                const isRecipient = inv.invitedUserId === currentUser?.id;
                const isPending = inv.status === "PENDING";

                return (
                  <div
                    key={inv._id}
                    className="flex flex-wrap items-center justify-between gap-3 p-4"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <Lock className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                        <span className="text-sm font-medium text-[var(--text-primary)]">
                          #{inv.channelName ?? inv.channelId}
                        </span>
                        <Badge
                          variant={
                            inv.status === "PENDING"
                              ? "warning"
                              : inv.status === "ACCEPTED"
                                ? "success"
                                : "secondary"
                          }
                        >
                          {inv.status}
                        </Badge>
                      </div>
                      <p className="text-xs text-[var(--text-muted)]">
                        Invited{" "}
                        <span className="text-[var(--text-secondary)]">
                          {inv.invitedUser
                            ? `${inv.invitedUser.firstName ?? ""} ${inv.invitedUser.lastName ?? ""}`.trim() ||
                              inv.invitedUser.username ||
                              inv.invitedUserId
                            : inv.invitedUserId}
                        </span>
                        {inv.invitedByUser
                          ? ` by ${`${inv.invitedByUser.firstName ?? ""} ${inv.invitedByUser.lastName ?? ""}`.trim() || inv.invitedByUser.username || inv.invitedBy}`
                          : ""}
                      </p>
                    </div>

                    {isPending ? (
                      <div className="flex flex-wrap items-center gap-2">
                        {isRecipient ? (
                          <>
                            <Button
                              size="sm"
                              disabled={respondMutation.isPending}
                              onClick={() =>
                                respondMutation.mutate({
                                  channelId: inv.channelId,
                                  invitationId: inv._id,
                                  action: "accept",
                                })
                              }
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              Accept
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={respondMutation.isPending}
                              onClick={() =>
                                respondMutation.mutate({
                                  channelId: inv.channelId,
                                  invitationId: inv._id,
                                  action: "reject",
                                })
                              }
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                              Decline
                            </Button>
                          </>
                        ) : null}

                        {caps.canInviteMembers && !isRecipient ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={respondMutation.isPending}
                            onClick={() =>
                              respondMutation.mutate({
                                channelId: inv.channelId,
                                invitationId: inv._id,
                                action: "revoke",
                              })
                            }
                          >
                            Revoke
                          </Button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
