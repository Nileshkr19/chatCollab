import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  createTaskFormSchema,
  type CreateTaskFormValues,
} from "@/features/tasks/constants/task-ui";
import { useCreateTaskMutation } from "@/features/tasks/hooks/useTasks";
import type { Channel, TaskStatus, WorkspaceMember } from "@/types/domain";

interface TaskFormDialogProps {
  workspaceId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  channels: Channel[];
  members: WorkspaceMember[];
  defaultChannelId?: string;
  defaultStatus?: TaskStatus;
}

export function TaskFormDialog({
  workspaceId,
  open,
  onOpenChange,
  channels,
  members,
  defaultChannelId,
  defaultStatus = "TODO",
}: TaskFormDialogProps) {
  const activeChannels = channels.filter(
    (ch) => ch.type === "GROUP" && !ch.isArchived && !ch.isRemoved,
  );
  const initialChannelId =
    defaultChannelId && activeChannels.some((c) => c._id === defaultChannelId)
      ? defaultChannelId
      : (activeChannels[0]?._id ?? "");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Create Task</DialogTitle>
          <DialogDescription>
            Tasks belong to a group channel and appear on the workspace board.
          </DialogDescription>
        </DialogHeader>
        {open ? (
          <TaskFormBody
            key={`${initialChannelId}-${defaultStatus}`}
            workspaceId={workspaceId}
            activeChannels={activeChannels}
            members={members}
            initialChannelId={initialChannelId}
            defaultStatus={defaultStatus}
            onClose={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function TaskFormBody({
  workspaceId,
  activeChannels,
  members,
  initialChannelId,
  defaultStatus,
  onClose,
}: {
  workspaceId: string;
  activeChannels: Channel[];
  members: WorkspaceMember[];
  initialChannelId: string;
  defaultStatus: TaskStatus;
  onClose: () => void;
}) {
  const createTaskMutation = useCreateTaskMutation(workspaceId);
  const [selectedAssignees, setSelectedAssignees] = useState<string[]>([]);

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<CreateTaskFormValues>({
    resolver: zodResolver(createTaskFormSchema),
    defaultValues: {
      channelId: initialChannelId,
      title: "",
      description: "",
      status: defaultStatus,
      priority: "MEDIUM",
      deadlineDate: "",
    },
  });

  const selectedStatus = useWatch({ control, name: "status" });

  const toggleAssignee = (userId: string) => {
    setSelectedAssignees((prev) =>
      prev.includes(userId)
        ? prev.filter((id) => id !== userId)
        : [...prev, userId],
    );
  };

  const onSubmit = async (values: CreateTaskFormValues) => {
    const deadlineIso = values.deadlineDate
      ? new Date(`${values.deadlineDate}T18:00:00.000Z`).toISOString()
      : null;

    await createTaskMutation.mutateAsync({
      channelId: values.channelId,
      title: values.title,
      description: values.description?.trim() || null,
      status: values.status,
      priority: values.priority,
      deadline: deadlineIso,
      assigneeIds: selectedAssignees,
    });
    onClose();
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-1.5">
        <label
          htmlFor="task-channel"
          className="text-xs font-medium text-[var(--text-secondary)]"
        >
          Channel
        </label>
        <select
          id="task-channel"
          {...register("channelId")}
          className="flex h-9 w-full rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]"
        >
          {activeChannels.map((ch) => (
            <option key={ch._id} value={ch._id}>
              #{ch.name}
            </option>
          ))}
        </select>
        {errors.channelId ? (
          <p className="text-xs text-rose-400">{errors.channelId.message}</p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="task-title"
          className="text-xs font-medium text-[var(--text-secondary)]"
        >
          Title
        </label>
        <Input
          id="task-title"
          placeholder="e.g., Implement Phase 8 global search filters"
          {...register("title")}
        />
        {errors.title ? (
          <p className="text-xs text-rose-400">{errors.title.message}</p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="task-description"
          className="text-xs font-medium text-[var(--text-secondary)]"
        >
          Description
        </label>
        <Textarea
          id="task-description"
          rows={3}
          placeholder="Add acceptance criteria or implementation notes…"
          {...register("description")}
        />
        {errors.description ? (
          <p className="text-xs text-rose-400">{errors.description.message}</p>
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <label
            htmlFor="task-status"
            className="text-xs font-medium text-[var(--text-secondary)]"
          >
            Status ({TASK_STATUS_LABELS[selectedStatus]})
          </label>
          <select
            id="task-status"
            {...register("status")}
            className="flex h-9 w-full rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-sm text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]"
          >
            {(Object.keys(TASK_STATUS_LABELS) as TaskStatus[]).map((status) => (
              <option key={status} value={status}>
                {TASK_STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="task-priority"
            className="text-xs font-medium text-[var(--text-secondary)]"
          >
            Priority
          </label>
          <select
            id="task-priority"
            {...register("priority")}
            className="flex h-9 w-full rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-sm text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]"
          >
            {(
              Object.keys(TASK_PRIORITY_LABELS) as Array<
                keyof typeof TASK_PRIORITY_LABELS
              >
            ).map((priority) => (
              <option key={priority} value={priority}>
                {TASK_PRIORITY_LABELS[priority]}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="task-deadline"
            className="text-xs font-medium text-[var(--text-secondary)]"
          >
            Deadline
          </label>
          <Input id="task-deadline" type="date" {...register("deadlineDate")} />
        </div>
      </div>

      <div className="space-y-1.5">
        <span className="text-xs font-medium text-[var(--text-secondary)]">
          Assignees
        </span>
        <div className="flex flex-wrap gap-1.5">
          {members
            .filter((m) => m.is_active)
            .map((member) => {
              const checked = selectedAssignees.includes(member.user_id);
              return (
                <button
                  key={member.user_id}
                  type="button"
                  onClick={() => toggleAssignee(member.user_id)}
                  aria-pressed={checked}
                  className={`rounded-full border px-2.5 py-1 text-xs transition ${
                    checked
                      ? "border-indigo-500/50 bg-indigo-500/20 text-indigo-200"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface-active)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {member.user.firstName} {member.user.lastName}
                </button>
              );
            })}
        </div>
      </div>

      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={createTaskMutation.isPending || activeChannels.length === 0}
        >
          {createTaskMutation.isPending ? "Creating…" : "Create task"}
        </Button>
      </DialogFooter>
    </form>
  );
}
