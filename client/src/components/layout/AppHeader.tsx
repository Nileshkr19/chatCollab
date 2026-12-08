import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  Bell,
  LogOut,
  Menu,
  PanelLeft,
  PanelRight,
  Search,
  Settings,
  SlidersHorizontal,
  User as UserIcon,
} from "lucide-react";
import { useNavigate } from "react-router";
import { UserAvatar } from "@/components/layout/UserAvatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useLogoutMutation } from "@/features/auth/hooks/useAuth";
import { useAuthStore } from "@/stores/auth.store";
import { useUiStore } from "@/stores/ui.store";

interface AppHeaderProps {
  title: string;
  subtitle?: string;
  workspaceId?: string;
  unreadNotificationsCount: number;
  showRightPanelToggle?: boolean;
}

export function AppHeader({
  title,
  subtitle,
  workspaceId,
  unreadNotificationsCount,
  showRightPanelToggle = true,
}: AppHeaderProps) {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const logoutMutation = useLogoutMutation();

  const leftSidebarOpen = useUiStore((s) => s.leftSidebarOpen);
  const toggleLeftSidebar = useUiStore((s) => s.toggleLeftSidebar);
  const rightPanelOpen = useUiStore((s) => s.rightPanelOpen);
  const toggleRightPanel = useUiStore((s) => s.toggleRightPanel);
  const setMobileNavOpen = useUiStore((s) => s.setMobileNavOpen);
  const setGlobalSearchOpen = useUiStore((s) => s.setGlobalSearchOpen);

  return (
    <header className="flex h-13 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-3 sm:px-4">
      <div className="flex min-w-0 items-center gap-2">
        <Button
          size="icon"
          variant="ghost"
          className="h-8 w-8 lg:hidden"
          aria-label="Open navigation menu"
          onClick={() => setMobileNavOpen(true)}
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
        </Button>

        <Button
          size="icon"
          variant="ghost"
          className="hidden h-8 w-8 lg:inline-flex"
          aria-label={leftSidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
          aria-expanded={leftSidebarOpen}
          onClick={toggleLeftSidebar}
        >
          <PanelLeft className="h-4 w-4" aria-hidden="true" />
        </Button>

        <div className="min-w-0">
          <h1 className="truncate text-sm font-semibold text-[var(--text-primary)]">
            {title}
          </h1>
          {subtitle ? (
            <p className="hidden truncate text-[11px] text-[var(--text-muted)] sm:block">
              {subtitle}
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setGlobalSearchOpen(true)}
          aria-label="Open global search"
          className="h-8 gap-2 px-2.5 text-xs text-[var(--text-secondary)]"
        >
          <Search className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Search</span>
          <kbd className="hidden rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[10px] font-mono text-[var(--text-muted)] md:inline">
            Ctrl+K
          </kbd>
        </Button>

        {workspaceId ? (
          <Button
            size="icon"
            variant="ghost"
            className="relative h-8 w-8"
            aria-label={`Notifications (${unreadNotificationsCount} unread)`}
            onClick={() => navigate(`/app/${workspaceId}/notifications`)}
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            {unreadNotificationsCount > 0 ? (
              <Badge className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px]">
                {unreadNotificationsCount}
              </Badge>
            ) : null}
          </Button>
        ) : null}

        {showRightPanelToggle ? (
          <Button
            size="icon"
            variant={rightPanelOpen ? "secondary" : "ghost"}
            className="h-8 w-8"
            aria-label={
              rightPanelOpen ? "Close details panel" : "Open details panel"
            }
            aria-expanded={rightPanelOpen}
            onClick={() => toggleRightPanel()}
          >
            <PanelRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        ) : null}

        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              aria-label="Open profile menu"
              className="ml-1 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] cursor-pointer"
            >
              <UserAvatar
                size="sm"
                firstName={user?.firstName}
                lastName={user?.lastName}
                username={user?.username}
                avatarUrl={user?.avatar_url}
                presence="online"
              />
            </button>
          </DropdownMenu.Trigger>

          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={6}
              className="z-50 w-56 rounded-[var(--radius-lg)] border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] p-1.5 text-xs shadow-xl"
            >
              <div className="px-2 py-1.5">
                <p className="font-medium text-[var(--text-primary)]">
                  {user?.firstName} {user?.lastName}
                </p>
                <p className="truncate text-[11px] text-[var(--text-muted)]">
                  {user?.email}
                </p>
              </div>
              <DropdownMenu.Separator className="my-1 h-px bg-[var(--border-subtle)]" />

              <DropdownMenu.Item
                onSelect={() => navigate("/app/settings/profile")}
                className="flex items-center gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-[var(--text-secondary)] outline-none hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <UserIcon className="h-3.5 w-3.5" aria-hidden="true" />
                Profile
              </DropdownMenu.Item>
              <DropdownMenu.Item
                onSelect={() => navigate("/app/settings/preferences")}
                className="flex items-center gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-[var(--text-secondary)] outline-none hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                Preferences
              </DropdownMenu.Item>
              {workspaceId ? (
                <DropdownMenu.Item
                  onSelect={() => navigate(`/app/${workspaceId}/settings`)}
                  className="flex items-center gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-[var(--text-secondary)] outline-none hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                  Workspace settings
                </DropdownMenu.Item>
              ) : null}

              <DropdownMenu.Separator className="my-1 h-px bg-[var(--border-subtle)]" />

              <DropdownMenu.Item
                onSelect={() => logoutMutation.mutate(false)}
                className="flex items-center gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-red-300 outline-none hover:bg-red-500/10 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sign out
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
    </header>
  );
}
