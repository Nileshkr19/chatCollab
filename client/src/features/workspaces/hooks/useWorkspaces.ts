import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { WorkspacePermissionMatrix } from "@/constants/permissions";
import { shellQueryKeys } from "@/features/shell/hooks/useShellData";
import { workspaceService } from "@/features/workspaces/services/workspace.service";
import { normalizeApiError } from "@/services/api/errors";
import type { WorkspaceRole } from "@/types/domain";

export function useWorkspacePermissionsQuery(
  workspaceId: string | undefined,
  enabled = true,
) {
  return useQuery({
    queryKey: ["workspace", workspaceId ?? "", "permissions"],
    queryFn: () => workspaceService.getWorkspacePermissions(workspaceId!),
    enabled: Boolean(workspaceId) && enabled,
  });
}

export function useCreateWorkspaceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { name: string; logo_url?: string | null }) =>
      workspaceService.createWorkspace(input),
    onSuccess: (ws) => {
      void queryClient.invalidateQueries({ queryKey: shellQueryKeys.workspaces });
      toast.success(`Workspace "${ws.name}" created.`);
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}

export function useUpdateWorkspaceMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { name?: string; logo_url?: string | null }) =>
      workspaceService.updateWorkspace(workspaceId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: shellQueryKeys.workspaces });
      void queryClient.invalidateQueries({
        queryKey: shellQueryKeys.workspace(workspaceId),
      });
      toast.success("Workspace updated.");
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}

export function useDeleteWorkspaceMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => workspaceService.deleteWorkspace(workspaceId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: shellQueryKeys.workspaces });
      toast.success("Workspace deleted.");
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}

export function useUpdateWorkspacePermissionsMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      role,
      permissions,
    }: {
      role: Exclude<WorkspaceRole, "OWNER">;
      permissions: Partial<WorkspacePermissionMatrix>;
    }) =>
      workspaceService.updateWorkspacePermissions(
        workspaceId,
        role,
        permissions,
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["workspace", workspaceId, "permissions"],
      });
      toast.success("Role permissions updated.");
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}

export function useTransferOwnershipMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (newOwnerId: string) =>
      workspaceService.transferOwnership(workspaceId, newOwnerId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: shellQueryKeys.workspaces });
      void queryClient.invalidateQueries({
        queryKey: shellQueryKeys.workspace(workspaceId),
      });
      void queryClient.invalidateQueries({
        queryKey: shellQueryKeys.workspaceMembers(workspaceId),
      });
      toast.success("Workspace ownership transferred.");
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}

export function useLeaveWorkspaceMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => workspaceService.leaveWorkspace(workspaceId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: shellQueryKeys.workspaces });
      toast.success("You left the workspace.");
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}

export function useInviteWorkspaceMemberMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { email: string; role: "MANAGER" | "MEMBER" }) =>
      workspaceService.inviteWorkspaceMember(workspaceId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: shellQueryKeys.workspaceMembers(workspaceId),
      });
      void queryClient.invalidateQueries({
        queryKey: shellQueryKeys.workspace(workspaceId),
      });
      toast.success("Member added to workspace.");
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}

export function useUpdateMemberRoleMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      userId,
      role,
    }: {
      userId: string;
      role: "MANAGER" | "MEMBER";
    }) => workspaceService.updateWorkspaceMemberRole(workspaceId, userId, role),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: shellQueryKeys.workspaceMembers(workspaceId),
      });
      toast.success("Member role updated.");
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}

export function useRemoveMemberMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) =>
      workspaceService.removeWorkspaceMember(workspaceId, userId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: shellQueryKeys.workspaceMembers(workspaceId),
      });
      void queryClient.invalidateQueries({
        queryKey: shellQueryKeys.workspace(workspaceId),
      });
      toast.success("Member removed.");
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}
