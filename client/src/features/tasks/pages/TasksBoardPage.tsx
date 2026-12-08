import { format } from "date-fns";
import {
  AlertTriangle,
  Calendar,
  CheckSquare,
  LayoutGrid,
  List,
  MessageSquare,
  Plus,
  Search,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useParams, useSearchParams } from "react-router";
import { StatusState } from "@/components/common/StatusState";
import { UserAvatar } from "@/components/layout/UserAvatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useWorkspaceChannelsQuery,
  useWorkspaceMembersQuery,
} from "@/features/shell/hooks/useShellData";
import { TaskDetailDrawer } from "@/features/tasks/components/TaskDetailDrawer";
import { TaskFormDialog } from "@/features/tasks/components/TaskFormDialog";
import {
  TASK_PRIORITY_LABELS,
  TASK_STATUS_COLUMNS,
  TASK_STATUS_LABELS,
  getPriorityBadgeVariant,
  isTaskOverdue,
} from "@/features/tasks/constants/task-ui";
import {
  useUpdateTaskMutation,
  useWorkspaceTasksQuery,
} from "@/features/tasks/hooks/useTasks";
import { normalizeApiError } from "@/services/api/errors";
import { useAuthStore } from "@/stores/auth.store";
import type { Task, TaskPriority, TaskStatus } from "@/types/domain";

export function TasksBoardPage() {
  const { workspaceId = "" } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const currentUser = useAuthStore((s) => s.user);

  const channelFilter = searchParams.get("channel") ?? "all";
  const [viewMode, setViewMode] = useState<"board" | "list">("board");
  const [searchText, setSearchText] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | "ALL">(
    "ALL",
  );
  const [statusFilter, setStatusFilter] = useState<TaskStatus | "ALL">("ALL");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("ALL");
  const [onlyMyTasks, setOnlyMyTasks] = useState(false);
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [createDefaultStatus, setCreateDefaultStatus] =
    useState<TaskStatus>("TODO");
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);

  const channelsQuery = useWorkspaceChannelsQuery(workspaceId);
  const membersQuery = useWorkspaceMembersQuery(workspaceId);
  const tasksQuery = useWorkspaceTasksQuery(workspaceId, {
    channelId: channelFilter !== "all" ? channelFilter : undefined,
  });
  const updateTaskMutation = useUpdateTaskMutation(workspaceId);

  const channels = useMemo(() => channelsQuery.data ?? [], [channelsQuery.data]);
  const members = useMemo(() => membersQuery.data ?? [], [membersQuery.data]);
  const channelNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const ch of channels) map.set(ch._id, ch.name);
    return map;
  }, [channels]);

  const rawTasks = useMemo(() => tasksQuery.data ?? [], [tasksQuery.data]);

  const overdueCount = useMemo(
    () => rawTasks.filter((t) => isTaskOverdue(t)).length,
    [rawTasks],
  );

  const filteredTasks = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return rawTasks.filter((task) => {
      if (statusFilter !== "ALL" && task.status !== statusFilter) return false;
      if (priorityFilter !== "ALL" && task.priority !== priorityFilter) {
        return false;
      }
      if (
        assigneeFilter !== "ALL" &&
        !task.assignments.some((a) => a.userId === assigneeFilter)
      ) {
        return false;
      }
      if (
        onlyMyTasks &&
        currentUser &&
        !task.assignments.some((a) => a.userId === currentUser.id)
      ) {
        return false;
      }
      if (onlyOverdue && !isTaskOverdue(task)) return false;
      if (q) {
        const hay = `${task.title} ${task.description ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    assigneeFilter,
    currentUser,
    onlyMyTasks,
    onlyOverdue,
    priorityFilter,
    rawTasks,
    searchText,
    statusFilter,
  ]);

  const groupedByStatus = useMemo(() => {
    return {
      TODO: filteredTasks.filter((t) => t.status === "TODO"),
      IN_PROGRESS: filteredTasks.filter((t) => t.status === "IN_PROGRESS"),
      REVIEW: filteredTasks.filter((t) => t.status === "REVIEW"),
      DONE: filteredTasks.filter((t) => t.status === "DONE"),
    };
  }, [filteredTasks]);

  const activeSelectedTask = selectedTask
    ? (rawTasks.find((t) => t.id === selectedTask.id) ?? selectedTask)
    : null;

  const handleOpenCreate = (status: TaskStatus = "TODO") => {
    setCreateDefaultStatus(status);
    setCreateOpen(true);
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto px-4 py-6 sm:px-6">
      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col space-y-5">
        <div className="flex flex-col gap-4 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <CheckSquare
                className="h-5 w-5 text-amber-400"
                aria-hidden="true"
              />
              <h1 className="text-xl font-semibold text-[var(--text-primary)]">
                Workspace Tasks
              </h1>
              <Badge variant="default">{rawTasks.length} total</Badge>
              {overdueCount > 0 ? (
                <Badge variant="danger">{overdueCount} overdue</Badge>
              ) : null}
            </div>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Track channel-scoped deliverables across Kanban columns, subtasks, assignees, and deadlines.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label="View mode"
              className="inline-flex rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-0.5"
            >
              <button
                type="button"
                aria-pressed={viewMode === "board"}
                onClick={() => setViewMode("board")}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium ${
                  viewMode === "board"
                    ? "bg-indigo-500/20 text-indigo-200"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                Board
              </button>
              <button
                type="button"
                aria-pressed={viewMode === "list"}
                onClick={() => setViewMode("list")}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium ${
                  viewMode === "list"
                    ? "bg-indigo-500/20 text-indigo-200"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                <List className="h-3.5 w-3.5" aria-hidden="true" />
                List
              </button>
            </div>

            <Button type="button" size="sm" onClick={() => handleOpenCreate()}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              New task
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-52 flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <Input
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Filter tasks by title or description…"
              aria-label="Filter tasks"
              className="h-9 pl-9 text-xs"
            />
          </div>

          <select
            aria-label="Filter by channel"
            value={channelFilter}
            onChange={(e) => {
              const next = e.target.value;
              if (next === "all") {
                searchParams.delete("channel");
              } else {
                searchParams.set("channel", next);
              }
              setSearchParams(searchParams);
            }}
            className="h-9 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)]"
          >
            <option value="all">All channels</option>
            {channels
              .filter((c) => c.type === "GROUP" && !c.isRemoved)
              .map((ch) => (
                <option key={ch._id} value={ch._id}>
                  #{ch.name}
                </option>
              ))}
          </select>

          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) =>
              setPriorityFilter(e.target.value as TaskPriority | "ALL")
            }
            className="h-9 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)]"
          >
            <option value="ALL">All priorities</option>
            {(Object.keys(TASK_PRIORITY_LABELS) as TaskPriority[]).map((p) => (
              <option key={p} value={p}>
                {TASK_PRIORITY_LABELS[p]}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as TaskStatus | "ALL")
            }
            className="h-9 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)]"
          >
            <option value="ALL">All statuses</option>
            {(Object.keys(TASK_STATUS_LABELS) as TaskStatus[]).map((st) => (
              <option key={st} value={st}>
                {TASK_STATUS_LABELS[st]}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by assignee"
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            className="h-9 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)]"
          >
            <option value="ALL">All assignees</option>
            {members
              .filter((m) => m.is_active)
              .map((m) => (
                <option key={m.user_id} value={m.user_id}>
                  {m.user.firstName} {m.user.lastName}
                </option>
              ))}
          </select>

          <button
            type="button"
            aria-pressed={onlyMyTasks}
            onClick={() => setOnlyMyTasks((v) => !v)}
            className={`h-9 rounded-full border px-3 text-xs font-medium transition ${
              onlyMyTasks
                ? "border-indigo-500/50 bg-indigo-500/15 text-indigo-200"
                : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            Assigned to me
          </button>

          <button
            type="button"
            aria-pressed={onlyOverdue}
            onClick={() => setOnlyOverdue((v) => !v)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition ${
              onlyOverdue
                ? "border-rose-500/50 bg-rose-500/15 text-rose-200"
                : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            Overdue
          </button>
        </div>

        {tasksQuery.isLoading ? (
          <div className="grid gap-4 md:grid-cols-4">
            <Skeleton className="h-64 rounded-xl" />
            <Skeleton className="h-64 rounded-xl" />
            <Skeleton className="h-64 rounded-xl" />
            <Skeleton className="h-64 rounded-xl" />
          </div>
        ) : tasksQuery.isError ? (
          <StatusState
            variant="error"
            title="Couldn't load workspace tasks"
            description={normalizeApiError(tasksQuery.error).message}
            action={
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => void tasksQuery.refetch()}
              >
                Retry
              </Button>
            }
          />
        ) : filteredTasks.length === 0 ? (
          <StatusState
            variant="empty"
            title="No tasks match your filters"
            description="Adjust filters or create a new channel task to start tracking work."
            action={
              <Button
                type="button"
                size="sm"
                onClick={() => handleOpenCreate()}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Create task
              </Button>
            }
          />
        ) : viewMode === "board" ? (
          <div className="grid flex-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {TASK_STATUS_COLUMNS.map((col) => {
              const items = groupedByStatus[col.status];
              return (
                <section
                  key={col.status}
                  aria-label={`${col.label} column`}
                  className={`flex flex-col rounded-xl border border-t-2 border-[var(--border-subtle)] ${col.accentClass} bg-[var(--bg-surface)] p-3`}
                >
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                        {col.label}
                      </h2>
                      <Badge variant="secondary">{items.length}</Badge>
                    </div>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={`Add task to ${col.label}`}
                      onClick={() => handleOpenCreate(col.status)}
                      className="h-6 w-6"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>

                  <div className="space-y-2.5">
                    {items.map((task) => {
                      const overdue = isTaskOverdue(task);
                      const chName =
                        channelNameById.get(task.channelId) ?? "channel";
                      const completedSubs = task.subtasks.filter(
                        (s) => s.completed,
                      ).length;

                      return (
                        <article
                          key={task.id}
                          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-active)] p-3 transition hover:border-[var(--border-strong)]"
                        >
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <Badge variant="secondary">#{chName}</Badge>
                            <div className="flex items-center gap-1">
                              {overdue ? (
                                <Badge variant="danger">Overdue</Badge>
                              ) : null}
                              <Badge
                                variant={getPriorityBadgeVariant(task.priority)}
                              >
                                {TASK_PRIORITY_LABELS[task.priority]}
                              </Badge>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => setSelectedTask(task)}
                            className="w-full text-left text-sm font-medium text-[var(--text-primary)] hover:text-indigo-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                          >
                            {task.title}
                          </button>

                          {task.subtasks.length > 0 ? (
                            <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">
                              Subtasks: {completedSubs}/{task.subtasks.length}
                            </p>
                          ) : null}

                          <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2">
                            <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
                              {task.deadline ? (
                                <span className="inline-flex items-center gap-1">
                                  <Calendar
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                  {format(new Date(task.deadline), "MMM d")}
                                </span>
                              ) : null}
                              <span className="inline-flex items-center gap-1">
                                <MessageSquare
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                                {task._count?.comments ?? task.commentCount ?? 0}
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5">
                              <div className="flex -space-x-1.5">
                                {task.assignments.slice(0, 3).map((a) => (
                                  <UserAvatar
                                    key={a.id}
                                    firstName={a.user.firstName}
                                    lastName={a.user.lastName}
                                    username={a.user.username}
                                    avatarUrl={a.user.avatar_url}
                                    size="sm"
                                  />
                                ))}
                              </div>

                              <select
                                aria-label={`Move ${task.title} status`}
                                value={task.status}
                                onChange={(e) =>
                                  updateTaskMutation.mutate({
                                    channelId: task.channelId,
                                    taskId: task.id,
                                    patch: {
                                      status: e.target.value as TaskStatus,
                                    },
                                  })
                                }
                                className="h-6 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-1 text-[11px] text-[var(--text-secondary)]"
                              >
                                {(
                                  Object.keys(TASK_STATUS_LABELS) as TaskStatus[]
                                ).map((st) => (
                                  <option key={st} value={st}>
                                    {TASK_STATUS_LABELS[st]}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <ul className="divide-y divide-[var(--border-subtle)]">
              {filteredTasks.map((task) => {
                const overdue = isTaskOverdue(task);
                const chName =
                  channelNameById.get(task.channelId) ?? "channel";
                return (
                  <li
                    key={task.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-[var(--bg-surface-hover)]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedTask(task)}
                          className="truncate text-sm font-medium text-[var(--text-primary)] hover:text-indigo-300"
                        >
                          {task.title}
                        </button>
                        <Badge variant="secondary">#{chName}</Badge>
                        {overdue ? (
                          <Badge variant="danger">Overdue</Badge>
                        ) : null}
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                        {TASK_PRIORITY_LABELS[task.priority]} priority
                        {task.deadline
                          ? ` · Due ${format(new Date(task.deadline), "MMM d, yyyy")}`
                          : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <Badge variant="default">
                        {TASK_STATUS_LABELS[task.status]}
                      </Badge>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => setSelectedTask(task)}
                      >
                        Details
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>

      <TaskFormDialog
        workspaceId={workspaceId}
        open={createOpen}
        onOpenChange={setCreateOpen}
        channels={channels}
        members={members}
        defaultChannelId={channelFilter !== "all" ? channelFilter : undefined}
        defaultStatus={createDefaultStatus}
      />

      {activeSelectedTask ? (
        <TaskDetailDrawer
          key={activeSelectedTask.id}
          workspaceId={workspaceId}
          task={activeSelectedTask}
          channelName={
            channelNameById.get(activeSelectedTask.channelId) ?? "channel"
          }
          members={members}
          onClose={() => setSelectedTask(null)}
        />
      ) : null}
    </div>
  );
}
