import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { dmService } from "@/features/direct-messages/services/dm.service";
import { shellQueryKeys } from "@/features/shell/hooks/useShellData";
import { normalizeApiError } from "@/services/api/errors";

export const dmQueryKeys = {
  list: (workspaceId: string, search = "") =>
    ["workspace", workspaceId, "dms", search] as const,
  detail: (workspaceId: string, channelId: string) =>
    ["workspace", workspaceId, "dms", "detail", channelId] as const,
};

export function useDmConversationsQuery(
  workspaceId: string | undefined,
  search = "",
) {
  return useQuery({
    queryKey: dmQueryKeys.list(workspaceId ?? "", search),
    queryFn: () => dmService.getConversations(workspaceId!, search || undefined),
    enabled: Boolean(workspaceId),
  });
}

export function useDmConversationQuery(
  workspaceId: string | undefined,
  channelId: string | undefined,
) {
  return useQuery({
    queryKey: dmQueryKeys.detail(workspaceId ?? "", channelId ?? ""),
    queryFn: () => dmService.getConversation(workspaceId!, channelId!),
    enabled: Boolean(workspaceId && channelId),
  });
}

export function useStartDmMutation(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (targetUserId: string) =>
      dmService.createOrGetConversation(workspaceId, targetUserId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: shellQueryKeys.dms(workspaceId),
      });
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}
