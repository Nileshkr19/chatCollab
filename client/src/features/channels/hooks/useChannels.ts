import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { channelService } from "@/features/channels/services/channel.service";
import { shellQueryKeys } from "@/features/shell/hooks/useShellData";
import { normalizeApiError } from "@/services/api/errors";
import type { ChannelInvitation, ChannelMember, ChannelRole } from "@/types/domain";

export const channelQueryKeys = {
  members: (workspaceId: string, channelId: string) =>
    ["workspace", workspaceId, "channels", channelId, "members"] as const,
  invitations: (workspaceId: string, channelId?: string) =>
    ["workspace", workspaceId, "invitations", channelId ?? "all"] as const,
};

export function useChannelMembersQuery(
  workspaceId: string | undefined,
  channelId: string | undefined,
  enabled = true,
) {
  return useQuery({
    queryKey: channelQueryKeys.members(workspaceId ?? "", channelId ?? ""),
    queryFn: () => channelService.getChannelMembers(workspaceId!, channelId!),
    enabled: Boolean(workspaceId && channelId && enabled),
  });
}

export function useWorkspaceInvitationsQuery(
  workspaceId: string | undefined,
  status?: ChannelInvitation["status"],
) {
  return useQuery({
    queryKey: [...channelQueryKeys.invitations(workspaceId ?? ""), status ?? "ALL"],
    queryFn: () => channelService.getWorkspaceInvitations(workspaceId!, status),
    enabled: Boolean(workspaceId),
  });
}

export function useCreateChannelMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      name: string;
      description?: string;
      topic?: string;
      isPrivate?: boolean;
    }) => channelService.createChannel(workspaceId, input),
    onSuccess: (channel) => {
      void queryClient.invalidateQueries({
        queryKey: shellQueryKeys.channels(workspaceId),
      });
      toast.success(`Channel #${channel.name} created.`);
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}

export function useUpdateChannelMutation(workspaceId: string, channelId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      name?: string;
      description?: string;
      topic?: string;
      isPrivate?: boolean;
    }) => channelService.updateChannel(workspaceId, channelId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: shellQueryKeys.channels(workspaceId),
      });
      void queryClient.invalidateQueries({
        queryKey: shellQueryKeys.channel(workspaceId, channelId),
      });
      toast.success("Channel updated.");
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}

export function useArchiveChannelMutation(workspaceId: string, channelId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (archive: boolean) =>
      archive
        ? channelService.archiveChannel(workspaceId, channelId)
        : channelService.unarchiveChannel(workspaceId, channelId),
    onSuccess: (_ch, archive) => {
      void queryClient.invalidateQueries({
        queryKey: shellQueryKeys.channels(workspaceId),
      });
      void queryClient.invalidateQueries({
        queryKey: shellQueryKeys.channel(workspaceId, channelId),
      });
      toast.success(archive ? "Channel archived." : "Channel unarchived.");
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}

export function useDeleteChannelMutation(workspaceId: string, channelId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => channelService.deleteChannel(workspaceId, channelId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: shellQueryKeys.channels(workspaceId),
      });
      toast.success("Channel deleted.");
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}

export function useAddChannelMemberMutation(workspaceId: string, channelId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (targetUserId: string) =>
      channelService.addChannelMember(workspaceId, channelId, targetUserId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: channelQueryKeys.members(workspaceId, channelId),
      });
      void queryClient.invalidateQueries({
        queryKey: shellQueryKeys.channel(workspaceId, channelId),
      });
      toast.success("Member added to channel.");
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}

export function useUpdateChannelMemberRoleMutation(
  workspaceId: string,
  channelId: string,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      targetUserId,
      newRole,
    }: {
      targetUserId: string;
      newRole: ChannelRole;
    }) =>
      channelService.updateChannelMemberRole(
        workspaceId,
        channelId,
        targetUserId,
        newRole,
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: channelQueryKeys.members(workspaceId, channelId),
      });
      toast.success("Channel member role updated.");
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}

export function useRemoveChannelMemberMutation(
  workspaceId: string,
  channelId: string,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (targetUserId: string) =>
      channelService.removeChannelMember(workspaceId, channelId, targetUserId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: channelQueryKeys.members(workspaceId, channelId),
      });
      void queryClient.invalidateQueries({
        queryKey: shellQueryKeys.channel(workspaceId, channelId),
      });
      toast.success("Member removed from channel.");
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}

export function useLeaveChannelMutation(workspaceId: string, channelId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => channelService.leaveChannel(workspaceId, channelId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: shellQueryKeys.channels(workspaceId),
      });
      toast.success("You left the channel.");
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}

export function useCreateChannelInvitationMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      channelId,
      invitedUserId,
    }: {
      channelId: string;
      invitedUserId: string;
    }) =>
      channelService.createChannelInvitation(workspaceId, channelId, invitedUserId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: channelQueryKeys.invitations(workspaceId),
      });
      toast.success("Channel invitation sent.");
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}

export function useRespondChannelInvitationMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      channelId,
      invitationId,
      action,
    }: {
      channelId: string;
      invitationId: string;
      action: "accept" | "reject" | "revoke";
    }): Promise<ChannelInvitation | ChannelMember> => {
      if (action === "accept") {
        return channelService.acceptChannelInvitation(
          workspaceId,
          channelId,
          invitationId,
        );
      }
      if (action === "reject") {
        return channelService.rejectChannelInvitation(
          workspaceId,
          channelId,
          invitationId,
        );
      }
      return channelService.revokeChannelInvitation(
        workspaceId,
        channelId,
        invitationId,
      );
    },
    onSuccess: (_res, vars) => {
      void queryClient.invalidateQueries({
        queryKey: channelQueryKeys.invitations(workspaceId),
      });
      void queryClient.invalidateQueries({
        queryKey: shellQueryKeys.channels(workspaceId),
      });
      const label =
        vars.action === "accept"
          ? "Invitation accepted — channel unlocked."
          : vars.action === "reject"
            ? "Invitation declined."
            : "Invitation revoked.";
      toast.success(label);
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}
