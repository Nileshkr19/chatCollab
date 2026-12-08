import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { taskService } from "@/features/tasks/services/task.service";
import { normalizeApiError } from "@/services/api/errors";
import type { TaskFilterInput } from "@/services/contracts";
import type { TaskPriority, TaskStatus } from "@/types/domain";

export const taskQueryKeys = {
  all: (workspaceId: string) => ["workspace", workspaceId, "tasks"] as const,
  list: (workspaceId: string, filters?: TaskFilterInput) =>
    ["workspace", workspaceId, "tasks", "list", filters ?? {}] as const,
  detail: (workspaceId: string, channelId: string, taskId: string) =>
    ["workspace", workspaceId, "tasks", "detail", channelId, taskId] as const,
  comments: (workspaceId: string, channelId: string, taskId: string) =>
    ["workspace", workspaceId, "tasks", "comments", channelId, taskId] as const,
  activity: (workspaceId: string, channelId: string, taskId: string) =>
    ["workspace", workspaceId, "tasks", "activity", channelId, taskId] as const,
};

export function useWorkspaceTasksQuery(
  workspaceId: string | undefined,
  filters?: TaskFilterInput,
) {
  return useQuery({
    queryKey: taskQueryKeys.list(workspaceId ?? "", filters),
    queryFn: () => taskService.listTasks(workspaceId!, filters),
    enabled: Boolean(workspaceId),
  });
}

export function useTaskDetailQuery(
  workspaceId: string | undefined,
  channelId: string | undefined,
  taskId: string | undefined,
) {
  return useQuery({
    queryKey: taskQueryKeys.detail(
      workspaceId ?? "",
      channelId ?? "",
      taskId ?? "",
    ),
    queryFn: () => taskService.getTask(workspaceId!, channelId!, taskId!),
    enabled: Boolean(workspaceId && channelId && taskId),
  });
}

export function useTaskCommentsQuery(
  workspaceId: string | undefined,
  channelId: string | undefined,
  taskId: string | undefined,
) {
  return useQuery({
    queryKey: taskQueryKeys.comments(
      workspaceId ?? "",
      channelId ?? "",
      taskId ?? "",
    ),
    queryFn: () => taskService.listComments(workspaceId!, channelId!, taskId!),
    enabled: Boolean(workspaceId && channelId && taskId),
  });
}

export function useTaskActivityQuery(
  workspaceId: string | undefined,
  channelId: string | undefined,
  taskId: string | undefined,
) {
  return useQuery({
    queryKey: taskQueryKeys.activity(
      workspaceId ?? "",
      channelId ?? "",
      taskId ?? "",
    ),
    queryFn: () => taskService.listActivity(workspaceId!, channelId!, taskId!),
    enabled: Boolean(workspaceId && channelId && taskId),
  });
}

export function useCreateTaskMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      channelId: string;
      title: string;
      description?: string | null;
      status?: TaskStatus;
      priority?: TaskPriority;
      deadline?: string | null;
      assigneeIds?: string[];
    }) => {
      const { channelId, ...body } = input;
      return taskService.createTask(workspaceId, channelId, body);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: taskQueryKeys.all(workspaceId),
      });
      toast.success("Task created.");
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}

export function useUpdateTaskMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      channelId: string;
      taskId: string;
      patch: Partial<{
        title: string;
        description: string | null;
        status: TaskStatus;
        priority: TaskPriority;
        deadline: string | null;
        boardPosition: number;
      }>;
    }) => taskService.updateTask(workspaceId, input.channelId, input.taskId, input.patch),
    onSuccess: (_, vars) => {
      void queryClient.invalidateQueries({
        queryKey: taskQueryKeys.all(workspaceId),
      });
      void queryClient.invalidateQueries({
        queryKey: taskQueryKeys.detail(workspaceId, vars.channelId, vars.taskId),
      });
      void queryClient.invalidateQueries({
        queryKey: taskQueryKeys.activity(workspaceId, vars.channelId, vars.taskId),
      });
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}

export function useDeleteTaskMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ channelId, taskId }: { channelId: string; taskId: string }) =>
      taskService.deleteTask(workspaceId, channelId, taskId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: taskQueryKeys.all(workspaceId),
      });
      toast.success("Task deleted.");
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}

export function useAddTaskAssigneeMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vars: { channelId: string; taskId: string; userId: string }) =>
      taskService.addAssignee(workspaceId, vars.channelId, vars.taskId, vars.userId),
    onSuccess: (_, vars) => {
      void queryClient.invalidateQueries({
        queryKey: taskQueryKeys.all(workspaceId),
      });
      void queryClient.invalidateQueries({
        queryKey: taskQueryKeys.detail(workspaceId, vars.channelId, vars.taskId),
      });
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}

export function useRemoveTaskAssigneeMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vars: { channelId: string; taskId: string; userId: string }) =>
      taskService.removeAssignee(
        workspaceId,
        vars.channelId,
        vars.taskId,
        vars.userId,
      ),
    onSuccess: (_, vars) => {
      void queryClient.invalidateQueries({
        queryKey: taskQueryKeys.all(workspaceId),
      });
      void queryClient.invalidateQueries({
        queryKey: taskQueryKeys.detail(workspaceId, vars.channelId, vars.taskId),
      });
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}

export function useCreateSubtaskMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vars: {
      channelId: string;
      taskId: string;
      title: string;
      description?: string | null;
    }) =>
      taskService.createSubtask(workspaceId, vars.channelId, vars.taskId, {
        title: vars.title,
        description: vars.description,
      }),
    onSuccess: (_, vars) => {
      void queryClient.invalidateQueries({
        queryKey: taskQueryKeys.all(workspaceId),
      });
      void queryClient.invalidateQueries({
        queryKey: taskQueryKeys.detail(workspaceId, vars.channelId, vars.taskId),
      });
      void queryClient.invalidateQueries({
        queryKey: taskQueryKeys.activity(workspaceId, vars.channelId, vars.taskId),
      });
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}

export function useUpdateSubtaskMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vars: {
      channelId: string;
      taskId: string;
      subtaskId: string;
      patch: Partial<{ title: string; description: string | null; completed: boolean }>;
    }) =>
      taskService.updateSubtask(
        workspaceId,
        vars.channelId,
        vars.taskId,
        vars.subtaskId,
        vars.patch,
      ),
    onSuccess: (_, vars) => {
      void queryClient.invalidateQueries({
        queryKey: taskQueryKeys.all(workspaceId),
      });
      void queryClient.invalidateQueries({
        queryKey: taskQueryKeys.detail(workspaceId, vars.channelId, vars.taskId),
      });
      void queryClient.invalidateQueries({
        queryKey: taskQueryKeys.activity(workspaceId, vars.channelId, vars.taskId),
      });
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}

export function useDeleteSubtaskMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vars: {
      channelId: string;
      taskId: string;
      subtaskId: string;
    }) =>
      taskService.deleteSubtask(
        workspaceId,
        vars.channelId,
        vars.taskId,
        vars.subtaskId,
      ),
    onSuccess: (_, vars) => {
      void queryClient.invalidateQueries({
        queryKey: taskQueryKeys.all(workspaceId),
      });
      void queryClient.invalidateQueries({
        queryKey: taskQueryKeys.detail(workspaceId, vars.channelId, vars.taskId),
      });
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}

export function useCreateTaskCommentMutation(workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vars: { channelId: string; taskId: string; content: string }) =>
      taskService.createComment(
        workspaceId,
        vars.channelId,
        vars.taskId,
        vars.content,
      ),
    onSuccess: (_, vars) => {
      void queryClient.invalidateQueries({
        queryKey: taskQueryKeys.comments(
          workspaceId,
          vars.channelId,
          vars.taskId,
        ),
      });
      void queryClient.invalidateQueries({
        queryKey: taskQueryKeys.activity(
          workspaceId,
          vars.channelId,
          vars.taskId,
        ),
      });
      void queryClient.invalidateQueries({
        queryKey: taskQueryKeys.all(workspaceId),
      });
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });
}
