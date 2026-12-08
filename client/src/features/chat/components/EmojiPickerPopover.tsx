import { useEffect, useRef, useState } from "react";

interface EmojiMartSelection {
  id?: string;
  name?: string;
  native?: string;
  unified?: string;
  shortcodes?: string;
  skin?: number;
}

interface EmojiPickerPopoverProps {
  onSelect: (emoji: string) => void;
  onClose: () => void;
  align?: "left" | "right";
  position?: "top" | "bottom";
  ariaLabel?: string;
}

export function EmojiPickerPopover({
  onSelect,
  onClose,
  align = "right",
  position = "bottom",
  ariaLabel = "Emoji picker",
}: EmojiPickerPopoverProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pickerHostRef = useRef<HTMLDivElement | null>(null);
  const onSelectRef = useRef(onSelect);
  const onCloseRef = useRef(onClose);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    onSelectRef.current = onSelect;
    onCloseRef.current = onClose;
  }, [onClose, onSelect]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    const onPointerDown = (e: MouseEvent) => {
      const container = containerRef.current;
      if (!container) return;
      const path = typeof e.composedPath === "function" ? e.composedPath() : [];
      if (path.includes(container)) return;
      const target = e.target as Node | null;
      if (target && container.contains(target)) return;
      onCloseRef.current();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onPointerDown);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const host = pickerHostRef.current;
    if (!host) return;

    const activeTheme =
      typeof document !== "undefined" &&
      document.documentElement.dataset.theme === "light"
        ? "light"
        : "dark";

    void Promise.all([import("emoji-mart"), import("@emoji-mart/data")])
      .then(([{ Picker }, dataModule]) => {
        if (cancelled || !pickerHostRef.current) return;

        const emojiData =
          "default" in dataModule ? dataModule.default : dataModule;

        const pickerElement = new Picker({
          data: emojiData,
          set: "native",
          theme: activeTheme,
          searchPosition: "sticky",
          navPosition: "top",
          skinTonePosition: "search",
          previewPosition: "none",
          perLine: 8,
          emojiSize: 20,
          emojiButtonSize: 32,
          maxFrequentRows: 1,
          autoFocus: true,
          onEmojiSelect: (selection: EmojiMartSelection) => {
            const unicodeEmoji = selection?.native?.trim();
            if (!unicodeEmoji) return;
            onSelectRef.current(unicodeEmoji);
            onCloseRef.current();
          },
        });

        pickerHostRef.current.innerHTML = "";
        pickerHostRef.current.appendChild(
          pickerElement as unknown as Node,
        );
        setIsLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setLoadError("Unable to load emoji picker.");
        setIsLoading(false);
      });

    return () => {
      cancelled = true;
      host.innerHTML = "";
    };
  }, []);

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-label={ariaLabel}
      className={`absolute z-30 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] shadow-2xl ${
        align === "right" ? "right-0" : "left-0"
      } ${position === "top" ? "bottom-9" : "top-9"}`}
    >
      {isLoading ? (
        <div className="flex h-64 w-72 items-center justify-center text-xs text-[var(--text-muted)]">
          Loading emojis…
        </div>
      ) : null}
      {loadError ? (
        <div
          role="alert"
          className="flex h-32 w-64 items-center justify-center px-4 text-center text-xs text-rose-400"
        >
          {loadError}
        </div>
      ) : null}
      <div
        ref={pickerHostRef}
        className={isLoading || loadError ? "hidden" : "block"}
      />
    </div>
  );
}
