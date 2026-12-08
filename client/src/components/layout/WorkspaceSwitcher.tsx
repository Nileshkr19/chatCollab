import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Check, ChevronsUpDown, Plus, Settings } from "lucide-react";
import { useNavigate } from "react-router";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { useWorkspaceStore } from "@/stores/workspace.store";
import type { Workspace } from "@/types/domain";

interface WorkspaceSwitcherProps {
  workspaces: Workspace[];
  activeWorkspace?: Workspace;
  onNavigate?: () => void;
}

export function WorkspaceSwitcher({
  workspaces,
  activeWorkspace,
  onNavigate,
}: WorkspaceSwitcherProps) {
  const navigate = useNavigate();
  const setActiveWorkspaceId = useWorkspaceStore((s) => s.setActiveWorkspaceId);

  const handleSelectWorkspace = (workspaceId: string) => {
    setActiveWorkspaceId(workspaceId);
    navigate(`/app/${workspaceId}`);
    onNavigate?.();
  };

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label="Switch workspace"
          className="flex w-full items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2 text-left transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-elevated)] cursor-pointer"
        >
          <span className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--accent-primary)] text-xs font-semibold text-white">
              {activeWorkspace?.name.slice(0, 2).toUpperCase() ?? "WS"}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-[var(--text-primary)]">
                {activeWorkspace?.name ?? "Select workspace"}
              </span>
              {activeWorkspace ? (
                <span className="block truncate text-[11px] text-[var(--text-muted)]">
                  {activeWorkspace.role}
                </span>
              ) : null}
            </span>
          </span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          sideOffset={6}
          className="z-50 w-64 rounded-[var(--radius-lg)] border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] p-1.5 text-sm shadow-xl"
        >
          <DropdownMenu.Label className="px-2 py-1 text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Workspaces
          </DropdownMenu.Label>

          {workspaces.map((ws) => {
            const isSelected = ws.id === activeWorkspace?.id;
            return (
              <DropdownMenu.Item
                key={ws.id}
                onSelect={() => handleSelectWorkspace(ws.id)}
                className={cn(
                  "flex items-center justify-between gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-xs outline-none cursor-pointer",
                  isSelected
                    ? "bg-[var(--bg-surface-active)] text-[var(--text-primary)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]",
                )}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-indigo-500/20 text-[10px] font-semibold text-indigo-300">
                    {ws.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="truncate font-medium">{ws.name}</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                    {ws.role}
                  </Badge>
                  {isSelected ? (
                    <Check className="h-3.5 w-3.5 text-indigo-400" aria-hidden="true" />
                  ) : null}
                </span>
              </DropdownMenu.Item>
            );
          })}

          <DropdownMenu.Separator className="my-1 h-px bg-[var(--border-subtle)]" />

          {activeWorkspace ? (
            <DropdownMenu.Item
              onSelect={() => {
                navigate(`/app/${activeWorkspace.id}/settings`);
                onNavigate?.();
              }}
              className="flex items-center gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-xs text-[var(--text-secondary)] outline-none hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <Settings className="h-3.5 w-3.5" aria-hidden="true" />
              Workspace settings
            </DropdownMenu.Item>
          ) : null}

          <DropdownMenu.Item
            onSelect={() => {
              navigate("/app/workspaces/new");
              onNavigate?.();
            }}
            className="flex items-center gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-xs text-indigo-300 outline-none hover:bg-[var(--bg-surface)] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Create workspace
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
