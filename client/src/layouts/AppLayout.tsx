import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { Outlet, useParams } from "react-router";
import { AppHeader } from "@/components/layout/AppHeader";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { QuickSearchOverlay } from "@/components/layout/QuickSearchOverlay";
import { RightContextPanel } from "@/components/layout/RightContextPanel";
import { Button } from "@/components/ui/button";
import { ChannelFormDialog } from "@/features/channels/components/ChannelFormDialog";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";
import {
  useDirectMessagesQuery,
  useUnreadNotificationsCountQuery,
  useWorkspaceChannelsQuery,
  useWorkspaceMembersQuery,
  useWorkspaceQuery,
  useWorkspacesQuery,
} from "@/features/shell/hooks/useShellData";
import { useUiStore } from "@/stores/ui.store";
import { useWorkspaceStore } from "@/stores/workspace.store";

export function AppLayout() {
  const { workspaceId, channelId, conversationId } = useParams();
  useRealtimeSync(workspaceId);

  const setActiveWorkspaceId = useWorkspaceStore((s) => s.setActiveWorkspaceId);
  const setActiveChannelId = useWorkspaceStore((s) => s.setActiveChannelId);

  const leftSidebarOpen = useUiStore((s) => s.leftSidebarOpen);
  const rightPanelOpen = useUiStore((s) => s.rightPanelOpen);
  const setRightPanelOpen = useUiStore((s) => s.setRightPanelOpen);
  const mobileNavOpen = useUiStore((s) => s.mobileNavOpen);
  const setMobileNavOpen = useUiStore((s) => s.setMobileNavOpen);
  const [createChannelOpen, setCreateChannelOpen] = useState(false);

  useEffect(() => {
    if (workspaceId) {
      setActiveWorkspaceId(workspaceId);
      if (channelId) {
        setActiveChannelId(workspaceId, channelId);
      }
    }
  }, [channelId, setActiveChannelId, setActiveWorkspaceId, workspaceId]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (mobileNavOpen) setMobileNavOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileNavOpen, setMobileNavOpen]);

  const workspacesQuery = useWorkspacesQuery();
  const workspaceQuery = useWorkspaceQuery(workspaceId);
  const channelsQuery = useWorkspaceChannelsQuery(workspaceId);
  const membersQuery = useWorkspaceMembersQuery(workspaceId);
  const dmsQuery = useDirectMessagesQuery(workspaceId);
  const unreadQuery = useUnreadNotificationsCountQuery(workspaceId);

  const workspaces = workspacesQuery.data ?? [];
  const activeWorkspace =
    workspaceQuery.data ?? workspaces.find((w) => w.id === workspaceId);
  const channels = channelsQuery.data ?? [];
  const members = membersQuery.data ?? [];
  const directMessages = dmsQuery.data ?? [];
  const unreadNotificationsCount = unreadQuery.data ?? 0;

  const activeChannel = channels.find((c) => c._id === channelId);
  const activeDm = directMessages.find((d) => d._id === conversationId);

  const headerTitle = activeChannel
    ? `# ${activeChannel.name}`
    : activeDm
      ? `${activeDm.participant.firstName} ${activeDm.participant.lastName}`
      : activeWorkspace
        ? activeWorkspace.name
        : "Workspaces";

  const headerSubtitle = activeChannel
    ? activeChannel.topic || activeChannel.description
    : activeDm
      ? `@${activeDm.participant.username}`
      : activeWorkspace
        ? `${members.length || activeWorkspace.memberCount || 1} members`
        : "Select or create a workspace";

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-indigo-600 focus:px-3 focus:py-2 focus:text-xs focus:font-medium focus:text-white"
      >
        Skip to main content
      </a>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Desktop left navigation sidebar */}
        {leftSidebarOpen ? (
          <div className="hidden h-full lg:block">
            <AppSidebar
              workspaceId={workspaceId}
              workspaces={workspaces}
              activeWorkspace={activeWorkspace}
              channels={channels}
              directMessages={directMessages}
              unreadNotificationsCount={unreadNotificationsCount}
              isLoadingData={
                workspacesQuery.isLoading ||
                (Boolean(workspaceId) && channelsQuery.isLoading)
              }
              onCreateChannel={() => setCreateChannelOpen(true)}
            />
          </div>
        ) : null}

        {/* Mobile / tablet navigation drawer */}
        {mobileNavOpen ? (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Workspace navigation drawer"
            className="fixed inset-0 z-40 flex lg:hidden"
          >
            <button
              type="button"
              aria-label="Close navigation drawer"
              onClick={() => setMobileNavOpen(false)}
              className="fixed inset-0 bg-black/65"
            />
            <div className="relative z-10 flex h-full">
              <AppSidebar
                workspaceId={workspaceId}
                workspaces={workspaces}
                activeWorkspace={activeWorkspace}
                channels={channels}
                directMessages={directMessages}
                unreadNotificationsCount={unreadNotificationsCount}
                isLoadingData={
                  workspacesQuery.isLoading ||
                  (Boolean(workspaceId) && channelsQuery.isLoading)
                }
                onNavigate={() => setMobileNavOpen(false)}
                onCreateChannel={() => {
                  setMobileNavOpen(false);
                  setCreateChannelOpen(true);
                }}
              />
              <Button
                size="icon"
                variant="secondary"
                aria-label="Close navigation"
                onClick={() => setMobileNavOpen(false)}
                className="m-2 h-8 w-8 rounded-full"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        ) : null}

        {/* Main center content column */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <AppHeader
            title={headerTitle}
            subtitle={headerSubtitle}
            workspaceId={workspaceId}
            unreadNotificationsCount={unreadNotificationsCount}
            showRightPanelToggle={Boolean(workspaceId)}
          />

          <main
            id="main-content"
            tabIndex={-1}
            className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6 focus:outline-none"
          >
            <Outlet />
          </main>
        </div>

        {/* Desktop right contextual panel */}
        {workspaceId && rightPanelOpen ? (
          <div className="hidden h-full xl:block">
            <RightContextPanel
              workspace={activeWorkspace}
              activeChannel={activeChannel}
              members={members}
              onClose={() => setRightPanelOpen(false)}
            />
          </div>
        ) : null}

        {/* Tablet & mobile contextual panel drawer */}
        {workspaceId && rightPanelOpen ? (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Details drawer"
            className="fixed inset-0 z-40 flex justify-end xl:hidden"
          >
            <button
              type="button"
              aria-label="Close details drawer"
              onClick={() => setRightPanelOpen(false)}
              className="fixed inset-0 bg-black/65"
            />
            <div className="relative z-10 h-full">
              <RightContextPanel
                workspace={activeWorkspace}
                activeChannel={activeChannel}
                members={members}
                onClose={() => setRightPanelOpen(false)}
              />
            </div>
          </div>
        ) : null}
      </div>

      <QuickSearchOverlay
        workspaceId={workspaceId}
        channels={channels}
        directMessages={directMessages}
      />

      {workspaceId ? (
        <ChannelFormDialog
          workspaceId={workspaceId}
          open={createChannelOpen}
          onOpenChange={setCreateChannelOpen}
        />
      ) : null}
    </div>
  );
}
