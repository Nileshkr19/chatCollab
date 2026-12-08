import axios from "axios";
import type { ChannelPermissionMatrix } from "@/constants/permissions";
import { apiClient } from "@/services/api/client";
import type { ChannelService } from "@/services/contracts";
import type { ApiResponse } from "@/types/api";
import type {
  Channel,
  ChannelInvitation,
  ChannelMember,
  ChannelRole,
} from "@/types/domain";

function normalizeChannel(raw: Partial<Channel> & { _id: string }, workspaceId: string): Channel {
  return {
    _id: raw._id,
    name: raw.name ?? "channel",
    description: raw.description ?? "",
    avatarUrl: raw.avatarUrl ?? null,
    type: raw.type ?? "GROUP",
    workspaceId: raw.workspaceId ?? workspaceId,
    createdBy: raw.createdBy ?? "",
    pinnedMessages: raw.pinnedMessages,
    lastMessage: raw.lastMessage ?? null,
    memberCount: raw.memberCount ?? 1,
    topic: raw.topic ?? null,
    isPrivate: Boolean(raw.isPrivate),
    isArchived: Boolean(raw.isArchived),
    isRemoved: Boolean(raw.isRemoved),
    unreadCount: raw.unreadCount ?? 0,
    isMember: raw.isMember ?? true,
    currentRole: raw.currentRole ?? null,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

type RawChannelInvitation = Omit<ChannelInvitation, "channelId" | "status"> & {
  channelId: string | { _id: string; name?: string; isPrivate?: boolean };
  status: string;
};

function normalizeInvitation(
  raw: RawChannelInvitation,
  workspaceId: string,
): ChannelInvitation {
  const populatedChannel =
    typeof raw.channelId === "object" && raw.channelId !== null
      ? raw.channelId
      : null;
  const channelId = populatedChannel ? populatedChannel._id : String(raw.channelId);
  const channelName = raw.channelName ?? populatedChannel?.name;
  const upperStatus = String(raw.status ?? "PENDING").toUpperCase();
  const status: ChannelInvitation["status"] =
    upperStatus === "ACCEPTED" ||
    upperStatus === "REJECTED" ||
    upperStatus === "REVOKED"
      ? upperStatus
      : "PENDING";

  return {
    ...raw,
    channelId,
    workspaceId: raw.workspaceId ?? workspaceId,
    channelName,
    status,
  };
}

class HttpChannelService implements ChannelService {
  async getWorkspaceChannels(workspaceId: string): Promise<Channel[]> {
    const res = await apiClient.get<ApiResponse<Channel[]>>(
      `/workspaces/${workspaceId}/chat/channels`,
    );
    return (res.data.data ?? []).map((ch) => normalizeChannel(ch, workspaceId));
  }

  async getChannel(workspaceId: string, channelId: string): Promise<Channel> {
    const res = await apiClient.get<ApiResponse<Channel>>(
      `/workspaces/${workspaceId}/chat/channels/${channelId}`,
    );
    return normalizeChannel(res.data.data, workspaceId);
  }

  async createChannel(
    workspaceId: string,
    input: {
      name: string;
      description?: string;
      topic?: string;
      isPrivate?: boolean;
      avatarUrl?: string;
    },
  ): Promise<Channel> {
    const res = await apiClient.post<ApiResponse<Channel>>(
      `/workspaces/${workspaceId}/chat/channels`,
      { ...input, type: "GROUP" },
    );
    return normalizeChannel(res.data.data, workspaceId);
  }

  async updateChannel(
    workspaceId: string,
    channelId: string,
    input: {
      name?: string;
      description?: string;
      topic?: string;
      isPrivate?: boolean;
      avatarUrl?: string;
    },
  ): Promise<Channel> {
    const res = await apiClient.patch<ApiResponse<Channel>>(
      `/workspaces/${workspaceId}/chat/channels/${channelId}`,
      input,
    );
    return normalizeChannel(res.data.data, workspaceId);
  }

  async archiveChannel(workspaceId: string, channelId: string): Promise<Channel> {
    const res = await apiClient.patch<ApiResponse<Channel>>(
      `/workspaces/${workspaceId}/chat/channels/${channelId}/archive`,
    );
    return normalizeChannel(res.data.data, workspaceId);
  }

  async unarchiveChannel(workspaceId: string, channelId: string): Promise<Channel> {
    const res = await apiClient.patch<ApiResponse<Channel>>(
      `/workspaces/${workspaceId}/chat/channels/${channelId}/unarchive`,
    );
    return normalizeChannel(res.data.data, workspaceId);
  }

  async deleteChannel(workspaceId: string, channelId: string): Promise<void> {
    await apiClient.delete(
      `/workspaces/${workspaceId}/chat/channels/${channelId}`,
    );
  }

  async getChannelMembers(
    workspaceId: string,
    channelId: string,
  ): Promise<ChannelMember[]> {
    try {
      const res = await apiClient.get<ApiResponse<ChannelMember[]>>(
        `/workspaces/${workspaceId}/chat/channels/${channelId}/members`,
      );
      return res.data.data ?? [];
    } catch (err) {
      // Backend currently exposes POST/DELETE/PATCH /members without GET /members.
      if (axios.isAxiosError(err) && err.response?.status === 404) {
        return [];
      }
      throw err;
    }
  }

  async addChannelMember(
    workspaceId: string,
    channelId: string,
    targetUserId: string,
  ): Promise<ChannelMember> {
    const res = await apiClient.post<ApiResponse<ChannelMember>>(
      `/workspaces/${workspaceId}/chat/channels/${channelId}/members`,
      { targetUserId },
    );
    return res.data.data;
  }

  async removeChannelMember(
    workspaceId: string,
    channelId: string,
    targetUserId: string,
  ): Promise<void> {
    await apiClient.delete(
      `/workspaces/${workspaceId}/chat/channels/${channelId}/members`,
      { data: { targetUserId } },
    );
  }

  async updateChannelMemberRole(
    workspaceId: string,
    channelId: string,
    targetUserId: string,
    newRole: ChannelRole,
  ): Promise<ChannelMember> {
    const res = await apiClient.patch<ApiResponse<ChannelMember>>(
      `/workspaces/${workspaceId}/chat/channels/${channelId}/members/role`,
      { targetUserId, newRole },
    );
    return res.data.data;
  }

  async leaveChannel(workspaceId: string, channelId: string): Promise<void> {
    await apiClient.post(
      `/workspaces/${workspaceId}/chat/channels/${channelId}/members/leave`,
    );
  }

  async getChannelInvitations(
    workspaceId: string,
    channelId: string,
    status?: ChannelInvitation["status"],
  ): Promise<ChannelInvitation[]> {
    const serverStatus = status ? status.toLowerCase() : undefined;
    const res = await apiClient.get<ApiResponse<RawChannelInvitation[]>>(
      `/workspaces/${workspaceId}/chat/channels/${channelId}/invitations`,
      { params: serverStatus ? { status: serverStatus } : undefined },
    );
    return (res.data.data ?? []).map((inv) =>
      normalizeInvitation(inv, workspaceId),
    );
  }

  async getWorkspaceInvitations(
    workspaceId: string,
    status?: ChannelInvitation["status"],
  ): Promise<ChannelInvitation[]> {
    // Backend exposes invitations scoped by channelId; aggregate across accessible channels.
    const channels = await this.getWorkspaceChannels(workspaceId);
    const groupChannels = channels.filter((ch) => ch.type === "GROUP");
    if (groupChannels.length === 0) return [];

    const settled = await Promise.allSettled(
      groupChannels.map((ch) =>
        this.getChannelInvitations(workspaceId, ch._id, status),
      ),
    );

    const byId = new Map<string, ChannelInvitation>();
    for (const res of settled) {
      if (res.status !== "fulfilled") continue;
      for (const inv of res.value) {
        byId.set(inv._id, inv);
      }
    }

    return [...byId.values()].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }

  async createChannelInvitation(
    workspaceId: string,
    channelId: string,
    invitedUserId: string,
  ): Promise<ChannelInvitation> {
    const res = await apiClient.post<ApiResponse<RawChannelInvitation>>(
      `/workspaces/${workspaceId}/chat/channels/${channelId}/invitations`,
      { invitedUserId },
    );
    return normalizeInvitation(res.data.data, workspaceId);
  }

  async acceptChannelInvitation(
    workspaceId: string,
    channelId: string,
    invitationId: string,
  ): Promise<ChannelMember> {
    const res = await apiClient.post<ApiResponse<ChannelMember>>(
      `/workspaces/${workspaceId}/chat/channels/${channelId}/invitations/${invitationId}/accept`,
    );
    return res.data.data;
  }

  async rejectChannelInvitation(
    workspaceId: string,
    channelId: string,
    invitationId: string,
  ): Promise<ChannelInvitation> {
    const res = await apiClient.post<ApiResponse<RawChannelInvitation>>(
      `/workspaces/${workspaceId}/chat/channels/${channelId}/invitations/${invitationId}/reject`,
    );
    return normalizeInvitation(res.data.data, workspaceId);
  }

  async revokeChannelInvitation(
    workspaceId: string,
    channelId: string,
    invitationId: string,
  ): Promise<ChannelInvitation> {
    const res = await apiClient.post<ApiResponse<RawChannelInvitation>>(
      `/workspaces/${workspaceId}/chat/channels/${channelId}/invitations/${invitationId}/revoke`,
    );
    return normalizeInvitation(res.data.data, workspaceId);
  }

  async getChannelPermissions(
    workspaceId: string,
  ): Promise<Record<ChannelRole, ChannelPermissionMatrix>> {
    const res = await apiClient.get<
      ApiResponse<Record<ChannelRole, ChannelPermissionMatrix>>
    >(`/workspaces/${workspaceId}/chat/permissions`);
    return res.data.data;
  }
}

export const channelService = new HttpChannelService();
