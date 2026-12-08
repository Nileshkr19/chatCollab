import { apiClient } from "@/services/api/client";
import type { MessageService, SendMessageInput } from "@/services/contracts";
import type { ApiResponse } from "@/types/api";
import type {
  Message,
  MessageCursor,
  MessagePage,
  ReactionSummary,
} from "@/types/domain";

class HttpMessageService implements MessageService {
  async getMessages(
    workspaceId: string,
    channelId: string,
    cursor?: MessageCursor | null,
    limit = 20,
  ): Promise<MessagePage> {
    const res = await apiClient.get<ApiResponse<MessagePage>>(
      `/workspaces/${workspaceId}/chat/channels/${channelId}/messages`,
      {
        params: {
          limit,
          ...(cursor ? { cursor: JSON.stringify(cursor) } : {}),
        },
      },
    );
    return res.data.data;
  }

  async sendMessage(
    workspaceId: string,
    channelId: string,
    input: SendMessageInput,
  ): Promise<Message> {
    if (input.parentId) {
      const res = await apiClient.post<ApiResponse<Message>>(
        `/workspaces/${workspaceId}/chat/channels/${channelId}/messages/${input.parentId}/replies`,
        { content: input.content, type: input.type ?? "TEXT" },
      );
      return res.data.data;
    }

    const res = await apiClient.post<ApiResponse<Message>>(
      `/workspaces/${workspaceId}/chat/channels/${channelId}/messages`,
      { content: input.content, type: input.type ?? "TEXT" },
    );
    return res.data.data;
  }

  async editMessage(
    workspaceId: string,
    channelId: string,
    messageId: string,
    content: string,
  ): Promise<Message> {
    const res = await apiClient.patch<ApiResponse<Message>>(
      `/workspaces/${workspaceId}/chat/channels/${channelId}/messages/${messageId}`,
      { content },
    );
    return res.data.data;
  }

  async deleteMessage(
    workspaceId: string,
    channelId: string,
    messageId: string,
  ): Promise<void> {
    await apiClient.delete(
      `/workspaces/${workspaceId}/chat/channels/${channelId}/messages/${messageId}`,
    );
  }

  async addReaction(
    workspaceId: string,
    channelId: string,
    messageId: string,
    emoji: string,
  ): Promise<ReactionSummary> {
    const res = await apiClient.post<ApiResponse<ReactionSummary>>(
      `/workspaces/${workspaceId}/chat/channels/${channelId}/messages/${messageId}/reactions`,
      { emoji },
    );
    return res.data.data;
  }

  async removeOwnReaction(
    workspaceId: string,
    channelId: string,
    messageId: string,
    emoji: string,
  ): Promise<void> {
    await apiClient.delete(
      `/workspaces/${workspaceId}/chat/channels/${channelId}/messages/${messageId}/reactions`,
      { data: { emoji } },
    );
  }

  async getPinnedMessages(
    workspaceId: string,
    channelId: string,
  ): Promise<Message[]> {
    const res = await apiClient.get<ApiResponse<Message[]>>(
      `/workspaces/${workspaceId}/chat/channels/${channelId}/messages/pinned`,
    );
    return res.data.data;
  }

  async pinMessage(
    workspaceId: string,
    channelId: string,
    messageId: string,
  ): Promise<void> {
    await apiClient.post(
      `/workspaces/${workspaceId}/chat/channels/${channelId}/messages/${messageId}/pin`,
    );
  }

  async unpinMessage(
    workspaceId: string,
    channelId: string,
    messageId: string,
  ): Promise<void> {
    await apiClient.post(
      `/workspaces/${workspaceId}/chat/channels/${channelId}/messages/${messageId}/unpin`,
    );
  }

  async getThreadReplies(
    workspaceId: string,
    channelId: string,
    parentMessageId: string,
    cursor?: MessageCursor | null,
  ): Promise<MessagePage> {
    const res = await apiClient.get<
      ApiResponse<{ replies: Message[]; nextCursor: MessageCursor | null }>
    >(
      `/workspaces/${workspaceId}/chat/channels/${channelId}/messages/${parentMessageId}/replies`,
      {
        params: {
          limit: 30,
          ...(cursor ? { cursor: JSON.stringify(cursor) } : {}),
        },
      },
    );
    return {
      messages: res.data.data.replies,
      nextCursor: res.data.data.nextCursor,
    };
  }
}

export const messageService = new HttpMessageService();
