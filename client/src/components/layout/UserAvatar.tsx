import * as Avatar from "@radix-ui/react-avatar";
import { cn } from "@/lib/cn";
import type { PresenceStatus } from "@/types/domain";

interface UserAvatarProps {
  firstName?: string;
  lastName?: string;
  username?: string;
  avatarUrl?: string | null;
  presence?: PresenceStatus;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function UserAvatar({
  firstName,
  lastName,
  username,
  avatarUrl,
  presence,
  size = "md",
  className,
}: UserAvatarProps) {
  const initials =
    `${firstName?.[0] ?? ""}${lastName?.[0] ?? ""}`.toUpperCase() ||
    username?.slice(0, 2).toUpperCase() ||
    "CC";

  const sizeClass =
    size === "sm"
      ? "h-6 w-6 text-[10px]"
      : size === "lg"
        ? "h-10 w-10 text-sm"
        : "h-8 w-8 text-xs";

  return (
    <span className={cn("relative inline-flex shrink-0", className)}>
      <Avatar.Root
        className={cn(
          "inline-flex select-none items-center justify-center overflow-hidden rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface-active)] font-medium text-[var(--text-primary)]",
          sizeClass,
        )}
      >
        {avatarUrl ? (
          <Avatar.Image
            src={avatarUrl}
            alt={username ?? "User avatar"}
            className="h-full w-full object-cover"
          />
        ) : null}
        <Avatar.Fallback delayMs={100}>{initials}</Avatar.Fallback>
      </Avatar.Root>

      {presence ? (
        <span
          aria-label={`Status: ${presence}`}
          className={cn(
            "absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--bg-sidebar)]",
            presence === "online" ? "bg-emerald-500" : "bg-slate-500",
          )}
        />
      ) : null}
    </span>
  );
}
