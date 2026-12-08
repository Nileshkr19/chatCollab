import { formatDistanceToNow } from "date-fns";
import {
  AtSign,
  Bell,
  Check,
  CheckCheck,
  CheckSquare,
  Mail,
  MessageSquare,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { StatusState } from "@/components/common/StatusState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useDeleteNotificationMutation,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  useNotificationsQuery,
} from "@/features/notifications/hooks/useNotifications";
import { normalizeApiError } from "@/services/api/errors";
import type { NotificationItem } from "@/types/domain";

type CategoryFilter =
  | "all"
  | "unread"
  | "mentions"
  | "dms"
  | "invitations"
  | "tasks";

const MENTION_TYPES = new Set<string>([
  "MESSAGE_MENTIONED",
  "MESSAGE_REPLY",
]);
const INVITATION_TYPES = new Set<string>([
  "CHANNEL_INVITATION",
  "CHANNEL_JOINED",
  "WORKSPACE_INVITE_RECEIVED",
  "WORKSPACE_MEMBER_JOINED",
]);
const TASK_TYPES = new Set<string>([
  "TASK_ASSIGNED",
  "TASK_UPDATED",
  "TASK_COMPLETED",
  "TASK_OVERDUE",
]);

function matchesCategory(
  item: NotificationItem,
  category: CategoryFilter,
): boolean {
  if (category === "all") return true;
  if (category === "unread") return !item.isRead;
  if (category === "mentions") return MENTION_TYPES.has(item.type);
  if (category === "dms") return item.type === "DIRECT_MESSAGE";
  if (category === "invitations") return INVITATION_TYPES.has(item.type);
  if (category === "tasks") return TASK_TYPES.has(item.type);
  return true;
}

function getCategoryLabel(type: string): string {
  if (MENTION_TYPES.has(type)) return "Mention";
  if (type === "DIRECT_MESSAGE") return "Direct Message";
  if (INVITATION_TYPES.has(type)) return "Invitation";
  if (TASK_TYPES.has(type)) return "Task";
  return "Update";
}

function renderCategoryIcon(type: string) {
  if (MENTION_TYPES.has(type)) {
    return <AtSign className="h-4 w-4 text-indigo-400" aria-hidden="true" />;
  }
  if (type === "DIRECT_MESSAGE") {
    return (
      <MessageSquare className="h-4 w-4 text-violet-400" aria-hidden="true" />
    );
  }
  if (INVITATION_TYPES.has(type)) {
    return <Mail className="h-4 w-4 text-amber-400" aria-hidden="true" />;
  }
  if (TASK_TYPES.has(type)) {
    return (
      <CheckSquare className="h-4 w-4 text-emerald-400" aria-hidden="true" />
    );
  }
  return <Bell className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />;
}

function resolveNotificationTarget(
  item: NotificationItem,
  workspaceId: string,
): string | null {
  const wsId = item.workspaceId || workspaceId;
  if (!wsId) return null;

  const metaChannelId =
    typeof item.metadata?.channelId === "string"
      ? item.metadata.channelId
      : undefined;

  if (item.type === "DIRECT_MESSAGE" || item.entityType === "DM") {
    const dmId = metaChannelId ?? item.entityId;
    return dmId ? `/app/${wsId}/dm/${dmId}` : `/app/${wsId}/dm`;
  }

  if (
    item.type === "CHANNEL_INVITATION" ||
    item.type === "WORKSPACE_INVITE_RECEIVED"
  ) {
    return `/app/${wsId}/invitations`;
  }

  if (TASK_TYPES.has(item.type) || item.entityType === "TASK") {
    return `/app/${wsId}/tasks`;
  }

  if (item.entityType === "CHANNEL") {
    return `/app/${wsId}/channels/${item.entityId}`;
  }

  if (item.entityType === "MESSAGE" && metaChannelId) {
    return `/app/${wsId}/channels/${metaChannelId}`;
  }

  return `/app/${wsId}`;
}

export function NotificationsPage() {
  const { workspaceId = "" } = useParams();
  const navigate = useNavigate();

  const [activeCategory, setActiveCategory] = useState<CategoryFilter>("all");

  const notificationsQuery = useNotificationsQuery({
    workspaceId: workspaceId || undefined,
  });
  const markReadMutation = useMarkNotificationReadMutation(
    workspaceId || undefined,
  );
  const markAllReadMutation = useMarkAllNotificationsReadMutation(
    workspaceId || undefined,
  );
  const deleteMutation = useDeleteNotificationMutation(
    workspaceId || undefined,
  );

  const allItems = useMemo(
    () => notificationsQuery.data?.notifications ?? [],
    [notificationsQuery.data?.notifications],
  );
  const unreadCount = notificationsQuery.data?.unreadCount ?? 0;

  const filteredItems = useMemo(
    () => allItems.filter((item) => matchesCategory(item, activeCategory)),
    [activeCategory, allItems],
  );

  const categoryTabs: { id: CategoryFilter; label: string; count: number }[] =
    useMemo(
      () => [
        { id: "all", label: "All", count: allItems.length },
        {
          id: "unread",
          label: "Unread",
          count: allItems.filter((n) => !n.isRead).length,
        },
        {
          id: "mentions",
          label: "Mentions",
          count: allItems.filter((n) => matchesCategory(n, "mentions")).length,
        },
        {
          id: "dms",
          label: "Direct Messages",
          count: allItems.filter((n) => matchesCategory(n, "dms")).length,
        },
        {
          id: "invitations",
          label: "Invitations",
          count: allItems.filter((n) => matchesCategory(n, "invitations"))
            .length,
        },
        {
          id: "tasks",
          label: "Tasks",
          count: allItems.filter((n) => matchesCategory(n, "tasks")).length,
        },
      ],
      [allItems],
    );

  const handleOpenNotification = (item: NotificationItem) => {
    if (!item.isRead) {
      markReadMutation.mutate({ notificationId: item.id, isRead: true });
    }
    const targetPath = resolveNotificationTarget(item, workspaceId);
    if (targetPath) {
      navigate(targetPath);
    }
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto px-4 py-6 sm:px-6">
      <div className="mx-auto w-full max-w-4xl space-y-6">
        <div className="flex flex-col gap-4 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <Bell className="h-5 w-5 text-indigo-400" aria-hidden="true" />
              <h1 className="text-xl font-semibold text-[var(--text-primary)]">
                Notification Center
              </h1>
              {unreadCount > 0 ? (
                <Badge variant="default">{unreadCount} unread</Badge>
              ) : null}
            </div>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Stay updated on mentions, direct messages, channel invitations, and task updates.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="default"
              disabled={unreadCount === 0 || markAllReadMutation.isPending}
              onClick={() => markAllReadMutation.mutate()}
            >
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Mark all as read
            </Button>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Notification categories"
          className="flex flex-wrap gap-1.5"
        >
          {categoryTabs.map((tab) => {
            const active = tab.id === activeCategory;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveCategory(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                  active
                    ? "border-indigo-500/40 bg-indigo-500/15 text-indigo-200"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]"
                }`}
              >
                <span>{tab.label}</span>
                <span className="rounded-full bg-black/25 px-1.5 py-0.2 text-[10px]">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {notificationsQuery.isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
          </div>
        ) : notificationsQuery.isError ? (
          <StatusState
            variant="error"
            title="Couldn't load notifications"
            description={normalizeApiError(notificationsQuery.error).message}
            action={
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => void notificationsQuery.refetch()}
              >
                Retry
              </Button>
            }
          />
        ) : filteredItems.length === 0 ? (
          <StatusState
            variant="empty"
            title={
              activeCategory === "unread"
                ? "You're all caught up"
                : "No notifications in this category"
            }
            description={
              activeCategory === "unread"
                ? "Unread mentions, DMs, invitations, and task updates will appear here."
                : "Switch categories or simulate a live notification to test real-time alerts."
            }
          />
        ) : (
          <ul className="space-y-2">
            {filteredItems.map((item) => {
              const timeLabel = formatDistanceToNow(new Date(item.createdAt), {
                addSuffix: true,
              });
              return (
                <li
                  key={item.id}
                  className={`flex flex-col justify-between gap-3 rounded-xl border p-4 transition sm:flex-row sm:items-center ${
                    item.isRead
                      ? "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                      : "border-indigo-500/35 bg-indigo-500/5"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleOpenNotification(item)}
                    className="flex min-w-0 flex-1 items-start gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                  >
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-active)]">
                      {renderCategoryIcon(item.type)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {!item.isRead ? (
                          <span
                            className="h-2 w-2 rounded-full bg-indigo-400"
                            aria-label="Unread"
                          />
                        ) : null}
                        <span className="text-sm font-medium text-[var(--text-primary)]">
                          {item.title}
                        </span>
                        <Badge variant="default" className="text-[10px]">
                          {getCategoryLabel(item.type)}
                        </Badge>
                      </div>
                      {item.content ? (
                        <p className="mt-1 line-clamp-2 text-xs text-[var(--text-secondary)]">
                          {item.content}
                        </p>
                      ) : null}
                      <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                        {timeLabel}
                      </p>
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-center">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={markReadMutation.isPending}
                      onClick={() =>
                        markReadMutation.mutate({
                          notificationId: item.id,
                          isRead: !item.isRead,
                        })
                      }
                      aria-label={
                        item.isRead ? "Mark notification unread" : "Mark notification read"
                      }
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      {item.isRead ? "Mark unread" : "Mark read"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={deleteMutation.isPending}
                      onClick={() => deleteMutation.mutate(item.id)}
                      aria-label={`Delete notification: ${item.title}`}
                      className="text-[var(--text-muted)] hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
