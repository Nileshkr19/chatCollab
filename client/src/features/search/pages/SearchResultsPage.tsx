import { formatDistanceToNow } from "date-fns";
import {
  CheckSquare,
  FileText,
  Hash,
  Lock,
  MessageSquare,
  Search,
  Users,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { StatusState } from "@/components/common/StatusState";
import { UserAvatar } from "@/components/layout/UserAvatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { formatFileSize } from "@/constants/attachments";
import { useWorkspaceSearchQuery } from "@/features/search/hooks/useSearch";
import {
  useWorkspaceChannelsQuery,
  useWorkspaceMembersQuery,
} from "@/features/shell/hooks/useShellData";
import { TASK_STATUS_LABELS } from "@/features/tasks/constants/task-ui";
import { normalizeApiError } from "@/services/api/errors";
import type { GlobalSearchType } from "@/types/domain";

const SEARCH_TABS: Array<{
  id: GlobalSearchType;
  label: string;
}> = [
  { id: "all", label: "All" },
  { id: "messages", label: "Messages" },
  { id: "files", label: "Files" },
  { id: "channels", label: "Channels" },
  { id: "dms", label: "Direct Messages" },
  { id: "users", label: "People" },
];

export function SearchResultsPage() {
  const { workspaceId = "" } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const visibleTabs = SEARCH_TABS;

  const urlQuery = searchParams.get("q") ?? "";
  const urlType = (searchParams.get("type") ?? "all") as GlobalSearchType;
  const urlChannelId = searchParams.get("channelId") ?? "";
  const urlSenderId = searchParams.get("senderId") ?? "";

  const [inputValue, setInputValue] = useState(urlQuery);
  const [limit, setLimit] = useState<number>(urlType === "all" ? 5 : 20);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, []);

  const channelsQuery = useWorkspaceChannelsQuery(workspaceId);
  const membersQuery = useWorkspaceMembersQuery(workspaceId);

  const searchQuery = useWorkspaceSearchQuery(workspaceId, {
    q: urlQuery,
    type: urlType,
    limit,
    offset: 0,
    channelId: urlChannelId || undefined,
    senderId: urlSenderId || undefined,
  });

  const updateUrlParams = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    for (const [key, val] of Object.entries(updates)) {
      if (!val) next.delete(key);
      else next.set(key, val);
    }
    setSearchParams(next);
  };

  const handleInputChange = (value: string) => {
    setInputValue(value);
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => {
      updateUrlParams({ q: value.trim() || null });
    }, 250);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    updateUrlParams({ q: inputValue.trim() || null });
  };

  const handleSelectTab = (nextType: GlobalSearchType) => {
    setLimit(nextType === "all" ? 5 : 20);
    updateUrlParams({ type: nextType === "all" ? null : nextType });
  };

  const channels = useMemo(() => channelsQuery.data ?? [], [channelsQuery.data]);
  const members = useMemo(() => membersQuery.data ?? [], [membersQuery.data]);

  const trimmedUrlQuery = urlQuery.trim();
  const trimmedInput = inputValue.trim();
  const tooShort = trimmedInput.length === 1 && trimmedUrlQuery.length < 2;

  const results = searchQuery.data?.results;
  const messagesSection = results?.messages;
  const filesSection = results?.files;
  const channelsSection = results?.channels;
  const dmsSection = results?.dms;
  const usersSection = results?.users;
  const tasksSection = results?.tasks;

  const totalMatches =
    (messagesSection?.total ?? 0) +
    (filesSection?.total ?? 0) +
    (channelsSection?.total ?? 0) +
    (dmsSection?.total ?? 0) +
    (usersSection?.total ?? 0) +
    (tasksSection?.total ?? 0);

  const hasSingleSectionMore =
    urlType !== "all" &&
    Boolean(
      messagesSection?.hasMore ||
        filesSection?.hasMore ||
        channelsSection?.hasMore ||
        dmsSection?.hasMore ||
        usersSection?.hasMore ||
        tasksSection?.hasMore,
    );

  return (
    <div className="flex h-full flex-col overflow-y-auto px-4 py-6 sm:px-6">
      <div className="mx-auto w-full max-w-4xl space-y-6">
        <div className="border-b border-[var(--border-subtle)] pb-5">
          <h1 className="flex items-center gap-2 text-xl font-semibold text-[var(--text-primary)]">
            <Search className="h-5 w-5 text-indigo-400" aria-hidden="true" />
            Workspace Search
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Search messages, files, channels, direct messages, people, and workspace tasks.
          </p>

          <form onSubmit={handleSubmit} className="mt-4 flex flex-wrap gap-2">
            <div className="relative min-w-60 flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <Input
                value={inputValue}
                onChange={(e) => handleInputChange(e.target.value)}
                placeholder="Search workspace content (min 2 characters)…"
                aria-label="Workspace search query"
                className="pl-9"
              />
            </div>
            <Button type="submit" disabled={trimmedInput.length < 2}>
              Search
            </Button>
          </form>

          {tooShort ? (
            <p className="mt-2 text-xs text-amber-300">
              Enter at least 2 characters to search.
            </p>
          ) : null}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter results by channel"
              value={urlChannelId}
              onChange={(e) =>
                updateUrlParams({ channelId: e.target.value || null })
              }
              className="h-8 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)]"
            >
              <option value="">All channels</option>
              {channels
                .filter((c) => c.type === "GROUP" && !c.isRemoved)
                .map((ch) => (
                  <option key={ch._id} value={ch._id}>
                    #{ch.name}
                  </option>
                ))}
            </select>

            <select
              aria-label="Filter results by sender"
              value={urlSenderId}
              onChange={(e) =>
                updateUrlParams({ senderId: e.target.value || null })
              }
              className="h-8 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)]"
            >
              <option value="">All senders</option>
              {members
                .filter((m) => m.is_active)
                .map((m) => (
                  <option key={m.user_id} value={m.user_id}>
                    {m.user.firstName} {m.user.lastName}
                  </option>
                ))}
            </select>

            {(urlChannelId || urlSenderId) ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() =>
                  updateUrlParams({ channelId: null, senderId: null })
                }
              >
                Reset filters
              </Button>
            ) : null}
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Search categories"
          className="flex flex-wrap gap-1.5"
        >
          {visibleTabs.map((tab) => {
            const active = urlType === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                  active
                    ? "border-indigo-500/45 bg-indigo-500/15 text-indigo-200"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]"
                }`}
              >
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {trimmedUrlQuery.length < 2 ? (
          <StatusState
            variant="empty"
            title="Start searching your workspace"
            description="Type at least 2 characters above to search messages, uploaded files, channels, direct messages, teammates, and tasks."
          />
        ) : searchQuery.isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-20 rounded-xl" />
            <Skeleton className="h-20 rounded-xl" />
            <Skeleton className="h-20 rounded-xl" />
          </div>
        ) : searchQuery.isError ? (
          <StatusState
            variant="error"
            title="Search failed"
            description={normalizeApiError(searchQuery.error).message}
            action={
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => void searchQuery.refetch()}
              >
                Retry
              </Button>
            }
          />
        ) : totalMatches === 0 ? (
          <StatusState
            variant="empty"
            title={`No results for "${trimmedUrlQuery}"`}
            description="Try a different keyword or clear channel/sender filters."
          />
        ) : (
          <div className="space-y-6">
            {messagesSection && messagesSection.items.length > 0 ? (
              <section className="space-y-2">
                <div className="flex items-center justify-between">
                  <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    Messages ({messagesSection.total})
                  </h2>
                  {urlType === "all" && messagesSection.hasMore ? (
                    <button
                      type="button"
                      onClick={() => handleSelectTab("messages")}
                      className="text-xs text-indigo-300 hover:underline"
                    >
                      View all messages
                    </button>
                  ) : null}
                </div>
                <ul className="space-y-2">
                  {messagesSection.items.map((msg) => (
                    <li key={msg._id}>
                      <Link
                        to={
                          msg.channel?.type === "DM"
                            ? `/app/${workspaceId}/dm/${msg.channelId}`
                            : `/app/${workspaceId}/channels/${msg.channelId}`
                        }
                        className="block rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-hover)]"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-medium text-[var(--text-primary)]">
                            {msg.sender
                              ? `${msg.sender.firstName} ${msg.sender.lastName}`
                              : "Teammate"}
                            {msg.channel?.name ? (
                              <span className="ml-2 text-[var(--text-muted)]">
                                in #{msg.channel.name}
                              </span>
                            ) : null}
                          </span>
                          <span className="text-[11px] text-[var(--text-muted)]">
                            {formatDistanceToNow(new Date(msg.createdAt), {
                              addSuffix: true,
                            })}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-[var(--text-secondary)]">
                          {msg.content}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {channelsSection && channelsSection.items.length > 0 ? (
              <section className="space-y-2">
                <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <Hash className="h-3.5 w-3.5" aria-hidden="true" />
                  Channels ({channelsSection.total})
                </h2>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {channelsSection.items.map((ch) => (
                    <li key={ch._id}>
                      <Link
                        to={`/app/${workspaceId}/channels/${ch._id}`}
                        className="flex items-start gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-hover)]"
                      >
                        {ch.isPrivate ? (
                          <Lock
                            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-muted)]"
                            aria-hidden="true"
                          />
                        ) : (
                          <Hash
                            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-muted)]"
                            aria-hidden="true"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[var(--text-primary)]">
                            {ch.name}
                          </p>
                          <p className="truncate text-xs text-[var(--text-muted)]">
                            {ch.topic || ch.description || "Channel"}
                          </p>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {tasksSection && tasksSection.items.length > 0 ? (
              <section className="space-y-2">
                <div className="flex items-center gap-2">
                  <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    Tasks ({tasksSection.total})
                  </h2>
                  <Badge variant="warning">Mock-only indexing</Badge>
                </div>
                <ul className="space-y-2">
                  {tasksSection.items.map((task) => (
                    <li key={task.id}>
                      <Link
                        to={`/app/${workspaceId}/tasks?channel=${task.channelId}`}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-hover)]"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[var(--text-primary)]">
                            {task.title}
                          </p>
                          {task.description ? (
                            <p className="truncate text-xs text-[var(--text-muted)]">
                              {task.description}
                            </p>
                          ) : null}
                        </div>
                        <Badge variant="secondary">
                          {TASK_STATUS_LABELS[task.status]}
                        </Badge>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {filesSection && filesSection.items.length > 0 ? (
              <section className="space-y-2">
                <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  Files ({filesSection.total})
                </h2>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {filesSection.items.map((file) => (
                    <li key={file._id}>
                      <Link
                        to={`/app/${workspaceId}/channels/${file.channelId}`}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-hover)]"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                            {file.name}
                          </p>
                          <p className="text-xs text-[var(--text-muted)]">
                            {formatFileSize(file.size)}
                            {file.channel?.name ? ` · #${file.channel.name}` : ""}
                          </p>
                        </div>
                        <Badge variant="secondary">{file.fileType}</Badge>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {dmsSection && dmsSection.items.length > 0 ? (
              <section className="space-y-2">
                <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                  Direct Messages ({dmsSection.total})
                </h2>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {dmsSection.items.map((dm) => (
                    <li key={dm._id}>
                      <Link
                        to={`/app/${workspaceId}/dm/${dm._id}`}
                        className="flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-hover)]"
                      >
                        <UserAvatar
                          firstName={dm.participant.firstName}
                          lastName={dm.participant.lastName}
                          username={dm.participant.username}
                          avatarUrl={dm.participant.avatar_url}
                          size="md"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[var(--text-primary)]">
                            {dm.participant.firstName} {dm.participant.lastName}
                          </p>
                          <p className="truncate text-xs text-[var(--text-muted)]">
                            @{dm.participant.username}
                          </p>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {usersSection && usersSection.items.length > 0 ? (
              <section className="space-y-2">
                <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  People ({usersSection.total})
                </h2>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {usersSection.items.map((item) => (
                    <li key={item.user.id}>
                      <Link
                        to={`/app/${workspaceId}/members`}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-hover)]"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <UserAvatar
                            firstName={item.user.firstName}
                            lastName={item.user.lastName}
                            username={item.user.username}
                            avatarUrl={item.user.avatar_url}
                            size="md"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                              {item.user.firstName} {item.user.lastName}
                            </p>
                            <p className="truncate text-xs text-[var(--text-muted)]">
                              @{item.user.username}
                            </p>
                          </div>
                        </div>
                        <Badge variant="secondary">{item.role}</Badge>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {hasSingleSectionMore ? (
              <div className="flex justify-center pt-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setLimit((prev) => Math.min(prev + 20, 50))}
                >
                  Load more results
                </Button>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
