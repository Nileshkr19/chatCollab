import { formatDistanceToNow } from "date-fns";
import { MessageSquare, Plus, Search, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { StatusState } from "@/components/common/StatusState";
import { UserAvatar } from "@/components/layout/UserAvatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useDmConversationsQuery,
  useStartDmMutation,
} from "@/features/direct-messages/hooks/useDirectMessages";
import { useWorkspaceMembersQuery } from "@/features/shell/hooks/useShellData";
import { normalizeApiError } from "@/services/api/errors";
import { useAuthStore } from "@/stores/auth.store";
import { useRealtimeStore } from "@/stores/realtime.store";
import type { PresenceStatus } from "@/types/domain";

function formatPresenceLabel(status: PresenceStatus): string {
  return status === "online" ? "Online" : "Offline";
}

export function DmInboxPage() {
  const { workspaceId = "" } = useParams();
  const navigate = useNavigate();
  const currentUser = useAuthStore((s) => s.user);
  const presenceByUserId = useRealtimeStore((s) => s.presenceByUserId);

  const [searchQuery, setSearchQuery] = useState("");
  const trimmedSearch = searchQuery.trim();

  const dmsQuery = useDmConversationsQuery(workspaceId, trimmedSearch);
  const membersQuery = useWorkspaceMembersQuery(workspaceId);
  const startDmMutation = useStartDmMutation(workspaceId);

  const conversations = useMemo(() => dmsQuery.data ?? [], [dmsQuery.data]);

  const existingByUserId = useMemo(() => {
    const map = new Map<string, string>();
    for (const dm of conversations) {
      map.set(dm.participant.id, dm._id);
    }
    return map;
  }, [conversations]);

  const people = useMemo(() => {
    const list = (membersQuery.data ?? []).filter(
      (member) => member.is_active && member.user_id !== currentUser?.id,
    );
    if (!trimmedSearch) return list;
    const q = trimmedSearch.toLowerCase();
    return list.filter((member) => {
      const fullName =
        `${member.user.firstName} ${member.user.lastName}`.toLowerCase();
      return (
        fullName.includes(q) ||
        member.user.username.toLowerCase().includes(q) ||
        (member.user.email ?? "").toLowerCase().includes(q)
      );
    });
  }, [currentUser?.id, membersQuery.data, trimmedSearch]);

  const handleOpenOrStartDm = async (targetUserId: string) => {
    const existingId = existingByUserId.get(targetUserId);
    if (existingId) {
      navigate(`/app/${workspaceId}/dm/${existingId}`);
      return;
    }

    try {
      const created = await startDmMutation.mutateAsync(targetUserId);
      navigate(`/app/${workspaceId}/dm/${created._id}`);
    } catch {
      // Error toast is already surfaced by useStartDmMutation
    }
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto px-4 py-6 sm:px-6">
      <div className="mx-auto w-full max-w-4xl space-y-6">
        <div className="flex flex-col gap-4 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-semibold text-[var(--text-primary)]">
              <MessageSquare
                className="h-5 w-5 text-violet-400"
                aria-hidden="true"
              />
              Direct Messages
            </h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Continue a 1-to-1 conversation or start a new chat with any active workspace teammate.
            </p>
          </div>
          <Badge variant="default" className="w-fit">
            {conversations.length} active conversation{conversations.length === 1 ? "" : "s"}
          </Badge>
        </div>

        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <Input
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search conversations or teammates by name, username, or email…"
            aria-label="Search conversations or people"
            className="pl-9"
          />
        </div>

        <section aria-labelledby="dm-conversations-heading" className="space-y-3">
          <h2
            id="dm-conversations-heading"
            className="text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase"
          >
            Recent Conversations
          </h2>

          {dmsQuery.isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-16 w-full rounded-xl" />
              <Skeleton className="h-16 w-full rounded-xl" />
            </div>
          ) : dmsQuery.isError ? (
            <StatusState
              variant="error"
              title="Couldn't load direct messages"
              description={normalizeApiError(dmsQuery.error).message}
              action={
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => void dmsQuery.refetch()}
                >
                  Retry
                </Button>
              }
            />
          ) : conversations.length === 0 ? (
            <StatusState
              variant="empty"
              title={
                trimmedSearch
                  ? "No matching conversations"
                  : "No direct messages yet"
              }
              description={
                trimmedSearch
                  ? "Try clearing your search or select a teammate below to start chatting."
                  : "Select any teammate below to start a private 1-to-1 conversation."
              }
            />
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              {conversations.map((dm) => {
                const livePresence =
                  presenceByUserId[dm.participant.id] ??
                  dm.presence ??
                  "offline";
                const updatedLabel = formatDistanceToNow(
                  new Date(dm.lastMessage?.sentAt ?? dm.updatedAt),
                  { addSuffix: true },
                );

                return (
                  <li key={dm._id}>
                    <Link
                      to={`/app/${workspaceId}/dm/${dm._id}`}
                      className="flex items-center justify-between gap-3 px-4 py-3 transition hover:bg-[var(--bg-surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <UserAvatar
                          firstName={dm.participant.firstName}
                          lastName={dm.participant.lastName}
                          username={dm.participant.username}
                          avatarUrl={dm.participant.avatar_url}
                          presence={livePresence}
                          size="lg"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-medium text-[var(--text-primary)]">
                              {dm.participant.firstName} {dm.participant.lastName}
                            </span>
                            <span className="truncate text-xs text-[var(--text-muted)]">
                              @{dm.participant.username}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                            {dm.lastMessage?.content ??
                              "Conversation started — send the first message"}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-3">
                        {dm.unreadCount > 0 ? (
                          <Badge variant="default">
                            {dm.unreadCount} unread
                          </Badge>
                        ) : null}
                        <span className="hidden text-xs text-[var(--text-muted)] sm:inline">
                          {updatedLabel}
                        </span>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section aria-labelledby="dm-people-heading" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2
              id="dm-people-heading"
              className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase"
            >
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              Workspace People
            </h2>
            <span className="text-xs text-[var(--text-muted)]">
              {people.length} teammate{people.length === 1 ? "" : "s"}
            </span>
          </div>

          {membersQuery.isLoading ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Skeleton className="h-20 w-full rounded-xl" />
              <Skeleton className="h-20 w-full rounded-xl" />
            </div>
          ) : membersQuery.isError ? (
            <StatusState
              variant="error"
              title="Couldn't load workspace teammates"
              description={normalizeApiError(membersQuery.error).message}
              action={
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => void membersQuery.refetch()}
                >
                  Retry
                </Button>
              }
            />
          ) : people.length === 0 ? (
            <StatusState
              variant="empty"
              title="No matching teammates"
              description="Invite more members to collaborate or adjust your search filter."
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {people.map((member) => {
                const livePresence =
                  presenceByUserId[member.user_id] ?? "offline";
                const existingId = existingByUserId.get(member.user_id);

                return (
                  <div
                    key={member.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <UserAvatar
                        firstName={member.user.firstName}
                        lastName={member.user.lastName}
                        username={member.user.username}
                        avatarUrl={member.user.avatar_url}
                        presence={livePresence}
                        size="md"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-medium text-[var(--text-primary)]">
                            {member.user.firstName} {member.user.lastName}
                          </span>
                          <Badge variant="default" className="text-[10px]">
                            {member.role}
                          </Badge>
                        </div>
                        <p className="truncate text-xs text-[var(--text-muted)]">
                          @{member.user.username} · {formatPresenceLabel(livePresence)}
                        </p>
                      </div>
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      variant={existingId ? "secondary" : "default"}
                      disabled={startDmMutation.isPending}
                      onClick={() => void handleOpenOrStartDm(member.user_id)}
                    >
                      {existingId ? (
                        "Open chat"
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          Message
                        </>
                      )}
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
