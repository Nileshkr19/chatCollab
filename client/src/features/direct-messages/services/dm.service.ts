import { apiClient } from "@/services/api/client";
import type { DirectMessageService } from "@/services/contracts";
import type { ApiResponse } from "@/types/api";
import type {
  DirectMessageConversation,
  PresenceStatus,
  PublicUser,
} from "@/types/domain";

type RawDmResponse = Omit<DirectMessageConversation, "participant"> & {
  participant?: PublicUser;
  peer?: (PublicUser & { status?: PresenceStatus }) | null;
};

const FALLBACK_USER: PublicUser = {
  id: "",
  firstName: "Unknown",
  lastName: "User",
  username: "unknown",
  avatar_url: null,
  bio: null,
  title: null,
  customStatus: null,
  statusEmoji: null,
  last_seen: null,
};

function normalizeDmConversation(
  raw: RawDmResponse,
  workspaceId: string,
): DirectMessageConversation {
  const peerOrParticipant = raw.participant ?? raw.peer ?? FALLBACK_USER;
  const presence: PresenceStatus =
    raw.presence ??
    (raw.peer?.status === "online" ? "online" : "offline");

  return {
    _id: raw._id,
    workspaceId: raw.workspaceId ?? workspaceId,
    type: "DM",
    lastMessage: raw.lastMessage ?? null,
    participant: {
      id: peerOrParticipant.id,
      firstName: peerOrParticipant.firstName ?? "",
      lastName: peerOrParticipant.lastName ?? "",
      username: peerOrParticipant.username ?? "",
      avatar_url: peerOrParticipant.avatar_url ?? null,
      bio: peerOrParticipant.bio ?? null,
      title: peerOrParticipant.title ?? null,
      customStatus: peerOrParticipant.customStatus ?? null,
      statusEmoji: peerOrParticipant.statusEmoji ?? null,
      last_seen: peerOrParticipant.last_seen ?? null,
    },
    unreadCount: raw.unreadCount ?? 0,
    presence,
    updatedAt:
      raw.updatedAt ?? raw.lastMessage?.sentAt ?? new Date().toISOString(),
  };
}

class HttpDirectMessageService implements DirectMessageService {
  async getConversations(
    workspaceId: string,
    search?: string,
  ): Promise<DirectMessageConversation[]> {
    const res = await apiClient.get<ApiResponse<RawDmResponse[]>>(
      `/workspaces/${workspaceId}/chat/dms`,
      { params: search ? { search } : undefined },
    );
    return (res.data.data ?? []).map((item) =>
      normalizeDmConversation(item, workspaceId),
    );
  }

  async getConversation(
    workspaceId: string,
    channelId: string,
  ): Promise<DirectMessageConversation> {
    const res = await apiClient.get<ApiResponse<RawDmResponse>>(
      `/workspaces/${workspaceId}/chat/dms/${channelId}`,
    );
    return normalizeDmConversation(res.data.data, workspaceId);
  }

  async createOrGetConversation(
    workspaceId: string,
    targetUserId: string,
  ): Promise<DirectMessageConversation> {
    const res = await apiClient.post<ApiResponse<RawDmResponse>>(
      `/workspaces/${workspaceId}/chat/dms`,
      { targetUserId },
    );
    return normalizeDmConversation(res.data.data, workspaceId);
  }
}

export const dmService = new HttpDirectMessageService();
