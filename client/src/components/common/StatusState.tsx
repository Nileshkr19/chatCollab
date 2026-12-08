import type { ReactNode } from "react";
import { AlertCircle, Inbox, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/cn";

export interface StatusStateProps {
  variant?: "empty" | "error" | "forbidden";
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function StatusState({
  variant = "empty",
  title,
  description,
  action,
  className,
}: StatusStateProps) {
  const Icon =
    variant === "error"
      ? AlertCircle
      : variant === "forbidden"
        ? ShieldAlert
        : Inbox;

  const iconTone =
    variant === "error"
      ? "text-red-400 bg-red-500/10 border-red-500/20"
      : variant === "forbidden"
        ? "text-amber-400 bg-amber-500/10 border-amber-500/20"
        : "text-indigo-400 bg-indigo-500/10 border-indigo-500/20";

  return (
    <div
      role={variant === "error" || variant === "forbidden" ? "alert" : "status"}
      className={cn(
        "flex flex-col items-center justify-center rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-10 text-center",
        className,
      )}
    >
      <div
        className={cn(
          "mb-3 flex h-11 w-11 items-center justify-center rounded-full border",
          iconTone,
        )}
      >
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h3>
      {description ? (
        <p className="mt-1 max-w-sm text-xs text-[var(--text-secondary)]">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
