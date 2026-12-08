import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { notificationService } from "@/features/notifications/services/notification.service";
import { shellQueryKeys } from "@/features/shell/hooks/useShellData";
import { normalizeApiError } from "@/services/api/errors";

export const notificationQueryKeys = {
  all: ["notifications"] as const,
  list: (params: {
    workspaceId?: string;
    unread?: boolean;
    type?: string;
  }) => ["notifications", "list", params] as const,
};

export function useNotificationsQuery(params: {
  workspaceId?: string;
  unread?: boolean;
  type?: string;
}) {
  return useQuery({
    queryKey: notificationQueryKeys.list(params),
    queryFn: () => notificationService.getNotifications(params),
  });
}

export function useMarkNotificationReadMutation(workspaceId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      notificationId,
      isRead = true,
    }: {
      notificationId: string;
      isRead?: boolean;
    }) => notificationService.markAsRead(notificationId, isRead),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: notificationQueryKeys.all });
      void queryClient.invalidateQueries({
        queryKey: shellQueryKeys.notificationsUnread(workspaceId),
      });
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}

export function useMarkAllNotificationsReadMutation(workspaceId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => notificationService.markAllAsRead(workspaceId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: notificationQueryKeys.all });
      void queryClient.invalidateQueries({
        queryKey: shellQueryKeys.notificationsUnread(workspaceId),
      });
      toast.success("All notifications marked as read.");
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}

export function useDeleteNotificationMutation(workspaceId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (notificationId: string) =>
      notificationService.deleteNotification(notificationId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: notificationQueryKeys.all });
      void queryClient.invalidateQueries({
        queryKey: shellQueryKeys.notificationsUnread(workspaceId),
      });
      toast.success("Notification removed.");
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}
