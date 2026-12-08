import * as Dialog from "@radix-ui/react-dialog";
import { Hash, Lock, MessageSquare, Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SEARCH_SHORTCUT_KEY } from "@/constants/app";
import { useUiStore } from "@/stores/ui.store";
import type { Channel, DirectMessageConversation } from "@/types/domain";

interface QuickSearchOverlayProps {
  workspaceId?: string;
  channels: Channel[];
  directMessages: DirectMessageConversation[];
}

export function QuickSearchOverlay({
  workspaceId,
  channels,
  directMessages,
}: QuickSearchOverlayProps) {
  const navigate = useNavigate();
  const open = useUiStore((s) => s.globalSearchOpen);
  const setOpen = useUiStore((s) => s.setGlobalSearchOpen);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === SEARCH_SHORTCUT_KEY) {
        event.preventDefault();
        setOpen(!useUiStore.getState().globalSearchOpen);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setOpen]);

  const trimmed = query.trim().toLowerCase();
  const matchingChannels = channels.filter(
    (ch) =>
      !trimmed ||
      ch.name.toLowerCase().includes(trimmed) ||
      ch.description.toLowerCase().includes(trimmed),
  );

  const matchingDms = directMessages.filter((dm) => {
    if (!trimmed) return true;
    const name = `${dm.participant.firstName} ${dm.participant.lastName} ${dm.participant.username}`.toLowerCase();
    return name.includes(trimmed);
  });

  const handleGo = (path: string) => {
    setOpen(false);
    setQuery("");
    navigate(path);
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed left-1/2 top-[14vh] z-50 w-[min(92vw,36rem)] -translate-x-1/2 rounded-[var(--radius-lg)] border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl outline-none"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!workspaceId || query.trim().length < 2) return;
              handleGo(
                `/app/${workspaceId}/search?q=${encodeURIComponent(query.trim())}`,
              );
            }}
            className="flex items-center gap-2 border-b border-[var(--border-subtle)] px-3 py-2.5"
          >
            <Search className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
            <Dialog.Title className="sr-only">Global quick search</Dialog.Title>
            <Input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Jump to a channel or conversation (Enter for full search)…"
              className="border-0 bg-transparent px-1 focus-visible:ring-0"
            />
            <Dialog.Close asChild>
              <Button size="icon" variant="ghost" className="h-7 w-7" aria-label="Close search">
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </Dialog.Close>
          </form>

          <div className="max-h-80 space-y-4 overflow-y-auto p-3 text-xs">
            {!workspaceId ? (
              <p className="py-6 text-center text-[var(--text-muted)]">
                Select a workspace first to search channels and conversations.
              </p>
            ) : matchingChannels.length === 0 && matchingDms.length === 0 ? (
              <div className="space-y-2 py-6 text-center">
                <p className="text-[var(--text-secondary)]">No quick matches for “{query}”.</p>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    handleGo(`/app/${workspaceId}/search?q=${encodeURIComponent(query)}`)
                  }
                >
                  Open full workspace search
                </Button>
              </div>
            ) : (
              <>
                {matchingChannels.length > 0 ? (
                  <div className="space-y-1">
                    <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Channels
                    </p>
                    {matchingChannels.map((ch) => (
                      <button
                        key={ch._id}
                        type="button"
                        onClick={() => handleGo(`/app/${workspaceId}/channels/${ch._id}`)}
                        className="flex w-full items-center gap-2 rounded-[var(--radius-md)] px-2.5 py-2 text-left text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] cursor-pointer"
                      >
                        {ch.isPrivate ? (
                          <Lock className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                        ) : (
                          <Hash className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                        )}
                        <span className="font-medium">{ch.name}</span>
                        {ch.topic ? (
                          <span className="truncate text-[var(--text-muted)]">
                            — {ch.topic}
                          </span>
                        ) : null}
                      </button>
                    ))}
                  </div>
                ) : null}

                {matchingDms.length > 0 ? (
                  <div className="space-y-1">
                    <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Direct Messages
                    </p>
                    {matchingDms.map((dm) => (
                      <button
                        key={dm._id}
                        type="button"
                        onClick={() => handleGo(`/app/${workspaceId}/dm/${dm._id}`)}
                        className="flex w-full items-center gap-2 rounded-[var(--radius-md)] px-2.5 py-2 text-left text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] cursor-pointer"
                      >
                        <MessageSquare className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                        <span className="font-medium">
                          {dm.participant.firstName} {dm.participant.lastName}
                        </span>
                        <span className="text-[var(--text-muted)]">
                          @{dm.participant.username}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : null}
                {workspaceId && query.trim().length >= 2 ? (
                  <div className="border-t border-[var(--border-subtle)] pt-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleGo(
                          `/app/${workspaceId}/search?q=${encodeURIComponent(query.trim())}`,
                        )
                      }
                      className="flex w-full items-center justify-between rounded-[var(--radius-md)] px-2.5 py-2 text-left text-indigo-300 hover:bg-[var(--bg-surface-elevated)] cursor-pointer"
                    >
                      <span>Open full workspace search</span>
                      <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                        Enter ↵
                      </span>
                    </button>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
