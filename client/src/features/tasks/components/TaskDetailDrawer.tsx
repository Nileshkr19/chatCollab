import { formatDistanceToNow } from "date-fns";
import {
  Activity,
  Calendar,
  CheckSquare,
  MessageSquare,
  Plus,
  Send,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { UserAvatar } from "@/components/layout/UserAvatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  getPriorityBadgeVariant,
  isTaskOverdue,
  toDateInputValue,
} from "@/features/tasks/constants/task-ui";
import {
  useAddTaskAssigneeMutation,
  useCreateSubtaskMutation,
  useCreateTaskCommentMutation,
  useDeleteSubtaskMutation,
  useDeleteTaskMutation,
  useRemoveTaskAssigneeMutation,
  useTaskActivityQuery,
  useTaskCommentsQuery,
  useTaskDetailQuery,
  useUpdateSubtaskMutation,
  useUpdateTaskMutation,
} from "@/features/tasks/hooks/useTasks";
import type {
  Task,
  TaskPriority,
  TaskStatus,
  WorkspaceMember,
} from "@/types/domain";

interface TaskDetailDrawerProps {
  workspaceId: string;
  task: Task;
  channelName: string;
  members: WorkspaceMember[];
  onClose: () => void;
}

export function TaskDetailDrawer({
  workspaceId,
  task: initialTask,
  channelName,
  members,
  onClose,
}: TaskDetailDrawerProps) {
  const detailQuery = useTaskDetailQuery(
    workspaceId,
    initialTask.channelId,
    initialTask.id,
  );
  const commentsQuery = useTaskCommentsQuery(
    workspaceId,
    initialTask.channelId,
    initialTask.id,
  );
  const activityQuery = useTaskActivityQuery(
    workspaceId,
    initialTask.channelId,
    initialTask.id,
  );

  const task = detailQuery.data ?? initialTask;
  const overdue = isTaskOverdue(task);

  const updateTaskMutation = useUpdateTaskMutation(workspaceId);
  const deleteTaskMutation = useDeleteTaskMutation(workspaceId);
  const addAssigneeMutation = useAddTaskAssigneeMutation(workspaceId);
  const removeAssigneeMutation = useRemoveTaskAssigneeMutation(workspaceId);
  const createSubtaskMutation = useCreateSubtaskMutation(workspaceId);
  const updateSubtaskMutation = useUpdateSubtaskMutation(workspaceId);
  const deleteSubtaskMutation = useDeleteSubtaskMutation(workspaceId);
  const createCommentMutation = useCreateTaskCommentMutation(workspaceId);

  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(task.title);
  const [descDraft, setDescDraft] = useState(task.description ?? "");
  const [newSubtaskTitle, setNewSubtaskTitle] = useState("");
  const [commentText, setCommentText] = useState("");
  const [activeFeedTab, setActiveFeedTab] = useState<"comments" | "activity">(
    "comments",
  );
  const [deleteOpen, setDeleteOpen] = useState(false);

  const assignedUserIds = new Set(task.assignments.map((a) => a.userId));
  const unassignedMembers = members.filter(
    (m) => m.is_active && !assignedUserIds.has(m.user_id),
  );

  const completedSubtasks = task.subtasks.filter((s) => s.completed).length;
  const totalSubtasks = task.subtasks.length;
  const completionPct =
    totalSubtasks === 0
      ? 0
      : Math.round((completedSubtasks / totalSubtasks) * 100);

  const handleSaveTitleAndDescription = () => {
    const cleanTitle = titleDraft.trim();
    if (!cleanTitle) return;
    updateTaskMutation.mutate({
      channelId: task.channelId,
      taskId: task.id,
      patch: {
        title: cleanTitle,
        description: descDraft.trim() || null,
      },
    });
    setEditingTitle(false);
  };

  const handleAddSubtask = async (event: FormEvent) => {
    event.preventDefault();
    const title = newSubtaskTitle.trim();
    if (!title) return;
    await createSubtaskMutation.mutateAsync({
      channelId: task.channelId,
      taskId: task.id,
      title,
    });
    setNewSubtaskTitle("");
  };

  const handleAddComment = async (event: FormEvent) => {
    event.preventDefault();
    const content = commentText.trim();
    if (!content) return;
    await createCommentMutation.mutateAsync({
      channelId: task.channelId,
      taskId: task.id,
      content,
    });
    setCommentText("");
  };

  return (
    <aside
      aria-label="Task details"
      className="fixed inset-y-0 right-0 z-40 flex w-full max-w-md flex-col border-l border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Badge variant="secondary">#{channelName}</Badge>
          {overdue ? <Badge variant="danger">Overdue</Badge> : null}
        </div>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label="Delete task"
            onClick={() => setDeleteOpen(true)}
            className="h-8 w-8 text-[var(--text-muted)] hover:text-rose-300"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label="Close task details"
            onClick={onClose}
            className="h-8 w-8"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div className="flex-1 space-y-6 overflow-y-auto px-5 py-4">
        <section className="space-y-3">
          {editingTitle ? (
            <div className="space-y-2">
              <Input
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                aria-label="Edit task title"
              />
              <Textarea
                rows={3}
                value={descDraft}
                onChange={(e) => setDescDraft(e.target.value)}
                aria-label="Edit task description"
                placeholder="Add description…"
              />
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={handleSaveTitleAndDescription}
                  disabled={updateTaskMutation.isPending}
                >
                  Save
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setTitleDraft(task.title);
                    setDescDraft(task.description ?? "");
                    setEditingTitle(false);
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <div>
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  {task.title}
                </h2>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setTitleDraft(task.title);
                    setDescDraft(task.description ?? "");
                    setEditingTitle(true);
                  }}
                >
                  Edit
                </Button>
              </div>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                {task.description || "No description provided."}
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="space-y-1">
              <label
                htmlFor="detail-task-status"
                className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]"
              >
                Status
              </label>
              <select
                id="detail-task-status"
                value={task.status}
                onChange={(e) =>
                  updateTaskMutation.mutate({
                    channelId: task.channelId,
                    taskId: task.id,
                    patch: { status: e.target.value as TaskStatus },
                  })
                }
                className="flex h-8 w-full rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface-active)] px-2 text-xs text-[var(--text-primary)]"
              >
                {(Object.keys(TASK_STATUS_LABELS) as TaskStatus[]).map((st) => (
                  <option key={st} value={st}>
                    {TASK_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="detail-task-priority"
                className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]"
              >
                Priority
              </label>
              <select
                id="detail-task-priority"
                value={task.priority}
                onChange={(e) =>
                  updateTaskMutation.mutate({
                    channelId: task.channelId,
                    taskId: task.id,
                    patch: { priority: e.target.value as TaskPriority },
                  })
                }
                className="flex h-8 w-full rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface-active)] px-2 text-xs text-[var(--text-primary)]"
              >
                {(Object.keys(TASK_PRIORITY_LABELS) as TaskPriority[]).map(
                  (pr) => (
                    <option key={pr} value={pr}>
                      {TASK_PRIORITY_LABELS[pr]}
                    </option>
                  ),
                )}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-active)] px-3 py-2 text-xs">
            <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              Deadline
            </span>
            <input
              type="date"
              aria-label="Task deadline"
              value={toDateInputValue(task.deadline)}
              onChange={(e) =>
                updateTaskMutation.mutate({
                  channelId: task.channelId,
                  taskId: task.id,
                  patch: {
                    deadline: e.target.value
                      ? new Date(`${e.target.value}T18:00:00.000Z`).toISOString()
                      : null,
                  },
                })
              }
              className="rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-0.5 text-xs text-[var(--text-primary)]"
            />
          </div>

          <div className="flex items-center gap-2">
            <Badge variant={getPriorityBadgeVariant(task.priority)}>
              {TASK_PRIORITY_LABELS[task.priority]} priority
            </Badge>
          </div>
        </section>

        <section className="space-y-2.5 border-t border-[var(--border-subtle)] pt-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Assignees
            </h3>
            {unassignedMembers.length > 0 ? (
              <select
                aria-label="Add assignee"
                value=""
                onChange={(e) => {
                  const userId = e.target.value;
                  if (!userId) return;
                  addAssigneeMutation.mutate({
                    channelId: task.channelId,
                    taskId: task.id,
                    userId,
                  });
                }}
                className="h-7 rounded border border-[var(--border-strong)] bg-[var(--bg-surface-active)] px-2 text-xs text-[var(--text-primary)]"
              >
                <option value="">+ Add assignee</option>
                {unassignedMembers.map((m) => (
                  <option key={m.user_id} value={m.user_id}>
                    {m.user.firstName} {m.user.lastName}
                  </option>
                ))}
              </select>
            ) : null}
          </div>

          {task.assignments.length === 0 ? (
            <p className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              Unassigned
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {task.assignments.map((assignment) => (
                <div
                  key={assignment.id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-active)] py-1 pr-2 pl-1.5 text-xs"
                >
                  <UserAvatar
                    firstName={assignment.user.firstName}
                    lastName={assignment.user.lastName}
                    username={assignment.user.username}
                    avatarUrl={assignment.user.avatar_url}
                    size="sm"
                  />
                  <span>
                    {assignment.user.firstName} {assignment.user.lastName}
                  </span>
                  <button
                    type="button"
                    aria-label={`Remove ${assignment.user.firstName} ${assignment.user.lastName}`}
                    onClick={() =>
                      removeAssigneeMutation.mutate({
                        channelId: task.channelId,
                        taskId: task.id,
                        userId: assignment.userId,
                      })
                    }
                    className="rounded-full p-0.5 text-[var(--text-muted)] hover:text-rose-300"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
              Subtasks ({completedSubtasks}/{totalSubtasks})
            </h3>
            {totalSubtasks > 0 ? (
              <span className="text-xs text-[var(--text-secondary)]">
                {completionPct}%
              </span>
            ) : null}
          </div>

          {totalSubtasks > 0 ? (
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface-active)]">
              <div
                className="h-full bg-indigo-500 transition-all"
                style={{ width: `${completionPct}%` }}
              />
            </div>
          ) : null}

          <ul className="space-y-1.5">
            {task.subtasks.map((sub) => (
              <li
                key={sub.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-active)] px-3 py-2 text-xs"
              >
                <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={sub.completed}
                    onChange={(e) =>
                      updateSubtaskMutation.mutate({
                        channelId: task.channelId,
                        taskId: task.id,
                        subtaskId: sub.id,
                        patch: { completed: e.target.checked },
                      })
                    }
                    className="h-3.5 w-3.5 rounded accent-indigo-500"
                  />
                  <span
                    className={
                      sub.completed
                        ? "truncate text-[var(--text-muted)] line-through"
                        : "truncate text-[var(--text-primary)]"
                    }
                  >
                    {sub.title}
                  </span>
                </label>
                <button
                  type="button"
                  aria-label={`Delete subtask ${sub.title}`}
                  onClick={() =>
                    deleteSubtaskMutation.mutate({
                      channelId: task.channelId,
                      taskId: task.id,
                      subtaskId: sub.id,
                    })
                  }
                  className="text-[var(--text-muted)] hover:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>

          <form onSubmit={(e) => void handleAddSubtask(e)} className="flex gap-2">
            <Input
              value={newSubtaskTitle}
              onChange={(e) => setNewSubtaskTitle(e.target.value)}
              placeholder="Add a subtask…"
              aria-label="New subtask title"
              className="h-8 text-xs"
            />
            <Button
              type="submit"
              size="sm"
              variant="secondary"
              disabled={!newSubtaskTitle.trim() || createSubtaskMutation.isPending}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add
            </Button>
          </form>
        </section>

        <section className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
          <div className="flex gap-2 border-b border-[var(--border-subtle)] pb-2">
            <button
              type="button"
              onClick={() => setActiveFeedTab("comments")}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${
                activeFeedTab === "comments"
                  ? "bg-indigo-500/15 text-indigo-200"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              Comments ({commentsQuery.data?.length ?? 0})
            </button>
            <button
              type="button"
              onClick={() => setActiveFeedTab("activity")}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${
                activeFeedTab === "activity"
                  ? "bg-indigo-500/15 text-indigo-200"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Activity className="h-3.5 w-3.5" aria-hidden="true" />
              Activity ({activityQuery.data?.length ?? 0})
            </button>
          </div>

          {activeFeedTab === "comments" ? (
            <div className="space-y-3">
              <form
                onSubmit={(e) => void handleAddComment(e)}
                className="flex gap-2"
              >
                <Input
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Write a comment…"
                  aria-label="Task comment"
                  className="h-8 text-xs"
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={
                    !commentText.trim() || createCommentMutation.isPending
                  }
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </form>

              {(commentsQuery.data ?? []).length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">
                  No comments yet.
                </p>
              ) : (
                <ul className="space-y-2">
                  {(commentsQuery.data ?? []).map((comment) => (
                    <li
                      key={comment.id}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-active)] p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[var(--text-primary)]">
                          {comment.user
                            ? `${comment.user.firstName} ${comment.user.lastName}`
                            : "Teammate"}
                        </span>
                        <span className="text-[11px] text-[var(--text-muted)]">
                          {formatDistanceToNow(new Date(comment.createdAt), {
                            addSuffix: true,
                          })}
                        </span>
                      </div>
                      <p className="mt-1 text-[var(--text-secondary)]">
                        {comment.content}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <ul className="space-y-2">
              {(activityQuery.data ?? []).length === 0 ? (
                <li className="text-xs text-[var(--text-muted)]">
                  No activity recorded yet.
                </li>
              ) : (
                (activityQuery.data ?? []).map((entry) => (
                  <li
                    key={entry.id}
                    className="flex items-start justify-between gap-2 text-xs text-[var(--text-secondary)]"
                  >
                    <span>
                      <strong className="text-[var(--text-primary)]">
                        {entry.actor
                          ? `${entry.actor.firstName} ${entry.actor.lastName}`
                          : "System"}
                      </strong>{" "}
                      — {entry.type.toLowerCase().replaceAll("_", " ")}
                    </span>
                    <span className="shrink-0 text-[11px] text-[var(--text-muted)]">
                      {formatDistanceToNow(new Date(entry.createdAt), {
                        addSuffix: true,
                      })}
                    </span>
                  </li>
                ))
              )}
            </ul>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={`Delete "${task.title}"?`}
        description="This deletes the task and its subtasks and comments from the channel."
        confirmLabel="Delete task"
        isPending={deleteTaskMutation.isPending}
        onConfirm={async () => {
          await deleteTaskMutation.mutateAsync({
            channelId: task.channelId,
            taskId: task.id,
          });
          setDeleteOpen(false);
          onClose();
        }}
      />
    </aside>
  );
}
