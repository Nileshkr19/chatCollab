import { apiClient } from "@/services/api/client";
import type { AttachmentService } from "@/services/contracts";
import type { ApiResponse } from "@/types/api";
import type { MessageAttachment } from "@/types/domain";

class HttpAttachmentService implements AttachmentService {
  async uploadAttachment(
    workspaceId: string,
    channelId: string,
    messageId: string,
    file: File,
    onProgress?: (percent: number) => void,
    signal?: AbortSignal,
  ): Promise<MessageAttachment> {
    const formData = new FormData();
    formData.append("file", file);

    const res = await apiClient.post<ApiResponse<MessageAttachment>>(
      `/workspaces/${workspaceId}/chat/channels/${channelId}/attachments/${messageId}`,
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
        signal,
        onUploadProgress: (event) => {
          if (!onProgress) return;
          const total = event.total || file.size || 1;
          const percent = Math.min(100, Math.round((event.loaded / total) * 100));
          onProgress(percent);
        },
      },
    );
    return res.data.data;
  }

  async getMessageAttachments(
    workspaceId: string,
    channelId: string,
    messageId: string,
  ): Promise<MessageAttachment[]> {
    const res = await apiClient.get<ApiResponse<MessageAttachment[]>>(
      `/workspaces/${workspaceId}/chat/channels/${channelId}/attachments/message/${messageId}`,
    );
    return res.data.data;
  }

  async getChannelAttachments(
    workspaceId: string,
    channelId: string,
    fileType?: MessageAttachment["fileType"],
  ): Promise<MessageAttachment[]> {
    const res = await apiClient.get<ApiResponse<MessageAttachment[]>>(
      `/workspaces/${workspaceId}/chat/channels/${channelId}/attachments`,
      { params: fileType ? { fileType } : undefined },
    );
    return res.data.data;
  }

  async deleteAttachment(
    workspaceId: string,
    channelId: string,
    attachmentId: string,
  ): Promise<void> {
    await apiClient.delete(
      `/workspaces/${workspaceId}/chat/channels/${channelId}/attachments/${attachmentId}`,
    );
  }
}

export const attachmentService = new HttpAttachmentService();
