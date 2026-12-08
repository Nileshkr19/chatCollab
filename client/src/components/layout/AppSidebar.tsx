import {
  Archive,
  Bell,
  CheckSquare,
  Hash,
  Home,
  Lock,
  LogOut,
  Mail,
  MessageSquare,
  Plus,
  Search,
  Settings,
  SlidersHorizontal,
  User as UserIcon,
  Users,
} from "lucide-react";
import { NavLink } from "react-router";
import { UserAvatar } from "@/components/layout/UserAvatar";
import { WorkspaceSwitcher } from "@/components/layout/WorkspaceSwitcher";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useLogoutMutation } from "@/features/auth/hooks/useAuth";
import { getWorkspaceCapabilities } from "@/lib/capabilities";
import { cn } from "@/lib/cn";
import { useAuthStore } from "@/stores/auth.store";
import { useRealtimeStore } from "@/stores/realtime.store";
import type {
  Channel,
  DirectMessageConversation,
  Workspace,
} from "@/types/domain";

interface AppSidebarProps {
  workspaceId?: string;
  workspaces: Workspace[];
  activeWorkspace?: Workspace;
  channels: Channel[];
  directMessages: DirectMessageConversation[];
  unreadNotificationsCount: number;
  isLoadingData: boolean;
  onNavigate?: () => void;
  onCreateChannel?: () => void;
}

export function AppSidebar({
  workspaceId,
  workspaces,
  activeWorkspace,
  channels,
  directMessages,
  unreadNotificationsCount,
  isLoadingData,
  onNavigate,
  onCreateChannel,
}: AppSidebarProps) {
  const user = useAuthStore((s) => s.user);
  const presenceByUserId = useRealtimeStore((s) => s.presenceByUserId);
  const logoutMutation = useLogoutMutation();
  const wsCaps = getWorkspaceCapabilities(activeWorkspace?.role);

  const publicChannels = channels.filter((c) => !c.isPrivate && !c.isArchived);
  const privateChannels = channels.filter((c) => c.isPrivate && !c.isArchived);
  const archivedChannels = channels.filter((c) => c.isArchived);

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      "flex items-center justify-between gap-2 rounded-[var(--radius-md)] px-2.5 py-1.5 text-xs font-medium transition-colors",
      isActive
        ? "bg-[var(--bg-surface-active)] text-[var(--text-primary)]"
        : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]",
    );

  return (
    <aside
      aria-label="Workspace navigation"
      className="flex h-full w-64 shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)]"
    >
      <div className="p-3">
        <WorkspaceSwitcher
          workspaces={workspaces}
          activeWorkspace={activeWorkspace}
          onNavigate={onNavigate}
        />
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-2.5 pb-4">
        {workspaceId ? (
          <>
            <nav aria-label="Workspace sections" className="space-y-0.5">
              <NavLink
                to={`/app/${workspaceId}`}
                end
                onClick={onNavigate}
                className={navLinkClass}
              >
                <span className="flex items-center gap-2">
                  <Home className="h-3.5 w-3.5" aria-hidden="true" />
                  Overview
                </span>
              </NavLink>
              <NavLink
                to={`/app/${workspaceId}/dm`}
                onClick={onNavigate}
                className={navLinkClass}
              >
                <span className="flex items-center gap-2">
                  <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                  Direct Messages
                </span>
              </NavLink>
              <NavLink
                to={`/app/${workspaceId}/tasks`}
                onClick={onNavigate}
                className={navLinkClass}
              >
                <span className="flex items-center gap-2">
                  <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
                  Tasks
                </span>
              </NavLink>
              <NavLink
                to={`/app/${workspaceId}/members`}
                onClick={onNavigate}
                className={navLinkClass}
              >
                <span className="flex items-center gap-2">
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  Members
                </span>
              </NavLink>
              <NavLink
                to={`/app/${workspaceId}/invitations`}
                onClick={onNavigate}
                className={navLinkClass}
              >
                <span className="flex items-center gap-2">
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  Invitations
                </span>
              </NavLink>
              <NavLink
                to={`/app/${workspaceId}/notifications`}
                onClick={onNavigate}
                className={navLinkClass}
              >
                <span className="flex items-center gap-2">
                  <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                  Notifications
                </span>
                {unreadNotificationsCount > 0 ? (
                  <Badge className="px-1.5 py-0 text-[10px]">
                    {unreadNotificationsCount}
                  </Badge>
                ) : null}
              </NavLink>
              <NavLink
                to={`/app/${workspaceId}/search`}
                onClick={onNavigate}
                className={navLinkClass}
              >
                <span className="flex items-center gap-2">
                  <Search className="h-3.5 w-3.5" aria-hidden="true" />
                  Search
                </span>
              </NavLink>
              <NavLink
                to={`/app/${workspaceId}/settings`}
                onClick={onNavigate}
                className={navLinkClass}
              >
                <span className="flex items-center gap-2">
                  <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                  Workspace Settings
                </span>
              </NavLink>
            </nav>

            <section aria-label="Channels">
              <div className="mb-1.5 flex items-center justify-between px-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Channels
                </span>
                <div className="flex items-center gap-1">
                  <span className="text-[11px] text-[var(--text-muted)]">
                    {publicChannels.length + privateChannels.length}
                  </span>
                  {onCreateChannel ? (
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-5 w-5"
                      aria-label="Create channel"
                      disabled={!wsCaps.canCreateChannel}
                      title={
                        wsCaps.canCreateChannel
                          ? "Create channel"
                          : "Requires Owner or Manager role"
                      }
                      onClick={onCreateChannel}
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  ) : null}
                </div>
              </div>

              {isLoadingData ? (
                <div className="space-y-1.5 px-2">
                  <Skeleton className="h-7 w-full" />
                  <Skeleton className="h-7 w-4/5" />
                </div>
              ) : channels.length === 0 ? (
                <p className="px-2 py-1 text-xs text-[var(--text-muted)]">
                  No channels available
                </p>
              ) : (
                <div className="space-y-0.5">
                  {publicChannels.map((ch) => (
                    <NavLink
                      key={ch._id}
                      to={`/app/${workspaceId}/channels/${ch._id}`}
                      onClick={onNavigate}
                      className={navLinkClass}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <Hash className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                        <span className="truncate">{ch.name}</span>
                      </span>
                      {ch.unreadCount && ch.unreadCount > 0 ? (
                        <Badge className="px-1.5 py-0 text-[10px]">
                          {ch.unreadCount}
                        </Badge>
                      ) : null}
                    </NavLink>
                  ))}
                  {privateChannels.map((ch) => (
                    <NavLink
                      key={ch._id}
                      to={`/app/${workspaceId}/channels/${ch._id}`}
                      onClick={onNavigate}
                      className={navLinkClass}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <Lock className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                        <span className="truncate">{ch.name}</span>
                      </span>
                      {ch.unreadCount && ch.unreadCount > 0 ? (
                        <Badge className="px-1.5 py-0 text-[10px]">
                          {ch.unreadCount}
                        </Badge>
                      ) : null}
                    </NavLink>
                  ))}
                  {archivedChannels.map((ch) => (
                    <NavLink
                      key={ch._id}
                      to={`/app/${workspaceId}/channels/${ch._id}`}
                      onClick={onNavigate}
                      className={navLinkClass}
                    >
                      <span className="flex min-w-0 items-center gap-2 opacity-70">
                        <Archive className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                        <span className="truncate line-through">{ch.name}</span>
                      </span>
                    </NavLink>
                  ))}
                </div>
              )}
            </section>

            <section aria-label="Direct messages">
              <div className="mb-1.5 flex items-center justify-between px-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Direct Messages
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">
                  {directMessages.length}
                </span>
              </div>

              {isLoadingData ? (
                <div className="space-y-1.5 px-2">
                  <Skeleton className="h-7 w-full" />
                </div>
              ) : directMessages.length === 0 ? (
                <p className="px-2 py-1 text-xs text-[var(--text-muted)]">
                  No active conversations
                </p>
              ) : (
                <div className="space-y-0.5">
                  {directMessages.map((dm) => (
                    <NavLink
                      key={dm._id}
                      to={`/app/${workspaceId}/dm/${dm._id}`}
                      onClick={onNavigate}
                      className={navLinkClass}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <UserAvatar
                          size="sm"
                          firstName={dm.participant.firstName}
                          lastName={dm.participant.lastName}
                          username={dm.participant.username}
                          avatarUrl={dm.participant.avatar_url}
                          presence={presenceByUserId[dm.participant.id] ?? dm.presence}
                        />
                        <span className="truncate">
                          {dm.participant.firstName} {dm.participant.lastName}
                        </span>
                      </span>
                      {dm.unreadCount > 0 ? (
                        <Badge className="px-1.5 py-0 text-[10px]">
                          {dm.unreadCount}
                        </Badge>
                      ) : null}
                    </NavLink>
                  ))}
                </div>
              )}
            </section>
          </>
        ) : (
          <div className="px-2 py-4 text-xs text-[var(--text-muted)]">
            Select or create a workspace to browse channels and conversations.
          </div>
        )}
      </div>

      <div className="border-t border-[var(--border-subtle)] p-2.5">
        <div className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] bg-[var(--bg-surface)] px-2.5 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <UserAvatar
              size="sm"
              firstName={user?.firstName}
              lastName={user?.lastName}
              username={user?.username}
              avatarUrl={user?.avatar_url}
              presence="online"
            />
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-[var(--text-primary)]">
                {user?.firstName} {user?.lastName}
              </p>
              <p className="truncate text-[11px] text-[var(--text-muted)]">
                {user?.customStatus || `@${user?.username ?? "user"}`}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-0.5">
            <Button
              asChild
              size="icon"
              variant="ghost"
              className="h-7 w-7"
              title="Profile settings"
            >
              <NavLink
                to="/app/settings/profile"
                onClick={onNavigate}
                aria-label="Profile settings"
              >
                <UserIcon className="h-3.5 w-3.5" aria-hidden="true" />
              </NavLink>
            </Button>
            <Button
              asChild
              size="icon"
              variant="ghost"
              className="h-7 w-7"
              title="Preferences"
            >
              <NavLink
                to="/app/settings/preferences"
                onClick={onNavigate}
                aria-label="User preferences"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              </NavLink>
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-7 w-7 text-[var(--text-muted)] hover:text-red-300"
              aria-label="Sign out"
              title="Sign out"
              disabled={logoutMutation.isPending}
              onClick={() => logoutMutation.mutate(false)}
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </div>
    </aside>
  );
}
