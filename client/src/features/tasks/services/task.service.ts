import { apiClient } from "@/services/api/client";
import type { TaskFilterInput, TaskService } from "@/services/contracts";
import type { ApiResponse } from "@/types/api";
import type {
  Subtask,
  Task,
  TaskActivity,
  TaskBoard,
  TaskComment,
} from "@/types/domain";

export const taskService: TaskService = {
  async listTasks(
    workspaceId: string,
    filters?: TaskFilterInput,
  ): Promise<Task[]> {
    if (filters?.channelId) {
      const { channelId, ...rest } = filters;
      const res = await apiClient.get<ApiResponse<{ tasks?: Task[] } | Task[]>>(
        `/workspaces/${workspaceId}/chat/channels/${channelId}/tasks`,
        { params: rest },
      );
      const data = res.data.data;
      return Array.isArray(data) ? data : (data.tasks ?? []);
    }

    // Backend scopes tasks to group channels; aggregate across accessible channels.
    const chRes = await apiClient.get<
      ApiResponse<Array<{ _id: string; type?: string }>>
    >(`/workspaces/${workspaceId}/chat/channels`);
    const groupChannels = (chRes.data.data ?? []).filter(
      (ch) => !ch.type || ch.type === "GROUP",
    );
    if (groupChannels.length === 0) return [];

    const settled = await Promise.allSettled(
      groupChannels.map((ch) =>
        taskService.listTasks(workspaceId, { ...filters, channelId: ch._id }),
      ),
    );

    const byId = new Map<string, Task>();
    for (const item of settled) {
      if (item.status !== "fulfilled") continue;
      for (const task of item.value) {
        byId.set(task.id, task);
      }
    }

    return [...byId.values()].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  },

  async getTaskBoard(
    workspaceId: string,
    channelId: string,
    filters?: Omit<TaskFilterInput, "channelId" | "status">,
  ): Promise<TaskBoard> {
    const res = await apiClient.get<
      ApiResponse<{ columns?: TaskBoard } | TaskBoard>
    >(`/workspaces/${workspaceId}/chat/channels/${channelId}/tasks/board`, {
      params: filters,
    });
    const data = res.data.data;
    return "columns" in data && data.columns ? data.columns : (data as TaskBoard);
  },

  async getTask(
    workspaceId: string,
    channelId: string,
    taskId: string,
  ): Promise<Task> {
    const res = await apiClient.get<ApiResponse<Task>>(
      `/workspaces/${workspaceId}/chat/channels/${channelId}/tasks/${taskId}`,
    );
    return res.data.data;
  },

  async createTask(workspaceId, channelId, input): Promise<Task> {
    const { assigneeIds, ...payload } = input;
    const res = await apiClient.post<ApiResponse<Task>>(
      `/workspaces/${workspaceId}/chat/channels/${channelId}/tasks`,
      payload,
    );
    let created = res.data.data;

    if (assigneeIds && assigneeIds.length > 0) {
      for (const userId of assigneeIds) {
        created = await taskService.addAssignee(
          workspaceId,
          channelId,
          created.id,
          userId,
        );
      }
    }

    return created;
  },

  async updateTask(workspaceId, channelId, taskId, input): Promise<Task> {
    const res = await apiClient.patch<ApiResponse<Task>>(
      `/workspaces/${workspaceId}/chat/channels/${channelId}/tasks/${taskId}`,
      input,
    );
    return res.data.data;
  },

  async deleteTask(workspaceId, channelId, taskId): Promise<void> {
    await apiClient.delete(
      `/workspaces/${workspaceId}/chat/channels/${channelId}/tasks/${taskId}`,
    );
  },

  async addAssignee(workspaceId, channelId, taskId, userId): Promise<Task> {
    const res = await apiClient.post<ApiResponse<Task>>(
      `/workspaces/${workspaceId}/chat/channels/${channelId}/tasks/${taskId}/assignees`,
      { userId },
    );
    return res.data.data;
  },

  async removeAssignee(workspaceId, channelId, taskId, userId): Promise<Task> {
    const res = await apiClient.delete<ApiResponse<Task>>(
      `/workspaces/${workspaceId}/chat/channels/${channelId}/tasks/${taskId}/assignees/${userId}`,
    );
    return res.data.data;
  },

  async createSubtask(workspaceId, channelId, taskId, input): Promise<Subtask> {
    const res = await apiClient.post<ApiResponse<Subtask>>(
      `/workspaces/${workspaceId}/chat/channels/${channelId}/tasks/${taskId}/subtasks`,
      input,
    );
    return res.data.data;
  },

  async updateSubtask(
    workspaceId,
    channelId,
    taskId,
    subtaskId,
    input,
  ): Promise<Subtask> {
    const res = await apiClient.patch<ApiResponse<Subtask>>(
      `/workspaces/${workspaceId}/chat/channels/${channelId}/tasks/${taskId}/subtasks/${subtaskId}`,
      input,
    );
    return res.data.data;
  },

  async deleteSubtask(workspaceId, channelId, taskId, subtaskId): Promise<void> {
    await apiClient.delete(
      `/workspaces/${workspaceId}/chat/channels/${channelId}/tasks/${taskId}/subtasks/${subtaskId}`,
    );
  },

  async listComments(
    workspaceId,
    channelId,
    taskId,
  ): Promise<TaskComment[]> {
    const res = await apiClient.get<
      ApiResponse<{ comments?: TaskComment[] } | TaskComment[]>
    >(
      `/workspaces/${workspaceId}/chat/channels/${channelId}/tasks/${taskId}/comments`,
    );
    const data = res.data.data;
    return Array.isArray(data) ? data : (data.comments ?? []);
  },

  async createComment(
    workspaceId,
    channelId,
    taskId,
    content,
  ): Promise<TaskComment> {
    const res = await apiClient.post<ApiResponse<TaskComment>>(
      `/workspaces/${workspaceId}/chat/channels/${channelId}/tasks/${taskId}/comments`,
      { content },
    );
    return res.data.data;
  },

  async listActivity(
    workspaceId,
    channelId,
    taskId,
  ): Promise<TaskActivity[]> {
    const res = await apiClient.get<
      ApiResponse<{ activities?: TaskActivity[] } | TaskActivity[]>
    >(
      `/workspaces/${workspaceId}/chat/channels/${channelId}/tasks/${taskId}/activity`,
    );
    const data = res.data.data;
    return Array.isArray(data) ? data : (data.activities ?? []);
  },
};
