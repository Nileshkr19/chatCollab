import { z } from "zod";
import type { Task, TaskPriority, TaskStatus } from "@/types/domain";

export const TASK_STATUS_COLUMNS: Array<{
  status: TaskStatus;
  label: string;
  accentClass: string;
}> = [
  { status: "TODO", label: "To Do", accentClass: "border-slate-500/40" },
  {
    status: "IN_PROGRESS",
    label: "In Progress",
    accentClass: "border-indigo-500/50",
  },
  { status: "REVIEW", label: "In Review", accentClass: "border-amber-500/50" },
  { status: "DONE", label: "Done", accentClass: "border-emerald-500/50" },
];

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  TODO: "To Do",
  IN_PROGRESS: "In Progress",
  REVIEW: "In Review",
  DONE: "Done",
};

export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
  CRITICAL: "Critical",
};

export function getPriorityBadgeVariant(
  priority: TaskPriority,
): "default" | "secondary" | "warning" | "danger" {
  if (priority === "CRITICAL") return "danger";
  if (priority === "HIGH") return "warning";
  if (priority === "MEDIUM") return "default";
  return "secondary";
}

export function isTaskOverdue(task: Pick<Task, "deadline" | "status">): boolean {
  if (!task.deadline || task.status === "DONE") return false;
  return new Date(task.deadline).getTime() < Date.now();
}

export function toDateInputValue(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

export const createTaskFormSchema = z.object({
  channelId: z.string().min(1, "Select a channel for this task"),
  title: z
    .string()
    .trim()
    .min(1, "Task title is required")
    .max(200, "Task title cannot exceed 200 characters"),
  description: z
    .string()
    .trim()
    .max(10000, "Description cannot exceed 10000 characters")
    .optional(),
  status: z.enum(["TODO", "IN_PROGRESS", "REVIEW", "DONE"]),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]),
  deadlineDate: z.string().optional(),
});

export type CreateTaskFormValues = z.infer<typeof createTaskFormSchema>;
