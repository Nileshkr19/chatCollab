import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { attachmentService } from "@/features/attachments/services/attachment.service";
import { chatQueryKeys } from "@/features/chat/hooks/useMessages";
import { normalizeApiError } from "@/services/api/errors";

export function useUploadAttachmentMutation(
  workspaceId: string,
  channelId: string,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      messageId,
      file,
      onProgress,
      signal,
    }: {
      messageId: string;
      file: File;
      onProgress?: (percent: number) => void;
      signal?: AbortSignal;
    }) =>
      attachmentService.uploadAttachment(
        workspaceId,
        channelId,
        messageId,
        file,
        onProgress,
        signal,
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: chatQueryKeys.messages(workspaceId, channelId),
      });
    },
    onError: (err) => {
      toast.error(normalizeApiError(err).message);
    },
  });
}

export function useDeleteAttachmentMutation(
  workspaceId: string,
  channelId: string,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (attachmentId: string) =>
      attachmentService.deleteAttachment(workspaceId, channelId, attachmentId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: chatQueryKeys.messages(workspaceId, channelId),
      });
      toast.success("Attachment deleted.");
    },
    onError: (err) => {
      toast.error(normalizeApiError(err).message);
    },
  });
}
