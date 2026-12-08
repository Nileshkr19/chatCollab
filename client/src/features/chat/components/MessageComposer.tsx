import { Paperclip, Send, Smile } from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  ATTACHMENT_ACCEPT_ATTRIBUTE,
  validateAttachmentCandidate,
} from "@/constants/attachments";
import {
  StagedAttachmentBar,
  type StagedAttachmentItem,
} from "@/features/attachments/components/StagedAttachmentBar";
import { EmojiPickerPopover } from "@/features/chat/components/EmojiPickerPopover";

interface MessageComposerProps {
  placeholder?: string;
  disabled?: boolean;
  disabledReason?: string;
  isSending?: boolean;
  allowAttachments?: boolean;
  stagedAttachments?: StagedAttachmentItem[];
  onStageFiles?: (files: File[]) => void;
  onRemoveStagedAttachment?: (localId: string) => void;
  onRetryStagedAttachment?: (item: StagedAttachmentItem) => void;
  onTypingChange?: (isTyping: boolean) => void;
  onSend: (content: string) => void | Promise<unknown>;
}

export function MessageComposer({
  placeholder = "Message channel…",
  disabled = false,
  disabledReason,
  isSending = false,
  allowAttachments = false,
  stagedAttachments = [],
  onStageFiles,
  onRemoveStagedAttachment,
  onRetryStagedAttachment,
  onTypingChange,
  onSend,
}: MessageComposerProps) {
  const [content, setContent] = useState("");
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const typingActiveRef = useRef(false);

  useEffect(() => {
    return () => {
      if (typingActiveRef.current) {
        onTypingChange?.(false);
      }
    };
  }, [onTypingChange]);

  const hasReadyAttachments = stagedAttachments.some(
    (item) => item.status === "staged",
  );
  const canSubmit = !disabled && !isSending && (Boolean(content.trim()) || hasReadyAttachments);

  const submitMessage = () => {
    if (!canSubmit) return;
    const trimmed = content.trim();
    setContent("");
    setEmojiOpen(false);
    setValidationError(null);
    if (typingActiveRef.current) {
      typingActiveRef.current = false;
      onTypingChange?.(false);
    }
    void onSend(trimmed);
  };

  const handleContentChange = (value: string) => {
    setContent(value);
    const hasText = Boolean(value.trim());
    if (hasText && !typingActiveRef.current) {
      typingActiveRef.current = true;
      onTypingChange?.(true);
    } else if (!hasText && typingActiveRef.current) {
      typingActiveRef.current = false;
      onTypingChange?.(false);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submitMessage();
    }
  };

  const handleFilesSelected = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!selected.length || !onStageFiles) return;

    const validFiles: File[] = [];
    for (const file of selected) {
      const check = validateAttachmentCandidate(file);
      if (!check.valid) {
        const msg = check.reason ?? `Rejected ${file.name}`;
        setValidationError(msg);
        toast.error(msg);
      } else {
        validFiles.push(file);
      }
    }

    if (validFiles.length > 0) {
      setValidationError(null);
      onStageFiles(validFiles);
    }
  };

  return (
    <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
      {disabled && disabledReason ? (
        <p className="mb-2 text-xs text-amber-300">{disabledReason}</p>
      ) : null}

      {validationError ? (
        <p role="alert" className="mb-2 text-xs text-red-400">
          {validationError}
        </p>
      ) : null}

      <StagedAttachmentBar
        items={stagedAttachments}
        onRemove={(id) => onRemoveStagedAttachment?.(id)}
        onRetry={(item) => onRetryStagedAttachment?.(item)}
      />

      <div className="relative rounded-[var(--radius-lg)] border border-[var(--border-strong)] bg-[var(--bg-input)] p-2 focus-within:ring-2 focus-within:ring-[var(--border-focus)]">
        <Textarea
          aria-label={placeholder}
          value={content}
          disabled={disabled}
          onChange={(e) => handleContentChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={() => {
            if (typingActiveRef.current) {
              typingActiveRef.current = false;
              onTypingChange?.(false);
            }
          }}
          placeholder={placeholder}
          rows={2}
          className="min-h-12 resize-none border-0 bg-transparent p-1 text-sm focus-visible:ring-0"
        />

        {allowAttachments ? (
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept={ATTACHMENT_ACCEPT_ATTRIBUTE}
            aria-label="Choose files to attach"
            className="hidden"
            onChange={handleFilesSelected}
          />
        ) : null}

        <div className="mt-1.5 flex items-center justify-between gap-2">
          <div className="relative flex items-center gap-1">
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-7 w-7"
              aria-label="Insert emoji"
              disabled={disabled}
              onClick={() => setEmojiOpen((open) => !open)}
            >
              <Smile className="h-4 w-4" aria-hidden="true" />
            </Button>

            {allowAttachments ? (
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="h-7 w-7"
                aria-label="Attach file"
                disabled={disabled}
                title="Attach file (max 10 MB; JPG, PNG, WebP, GIF, PDF, MP3, WAV, OGG, MP4, WebM)"
                onClick={() => fileInputRef.current?.click()}
              >
                <Paperclip className="h-4 w-4" aria-hidden="true" />
              </Button>
            ) : null}

            {emojiOpen ? (
              <EmojiPickerPopover
                align="left"
                position="top"
                ariaLabel="Emoji picker"
                onClose={() => setEmojiOpen(false)}
                onSelect={(emoji) => {
                  handleContentChange(`${content}${emoji}`);
                  setEmojiOpen(false);
                }}
              />
            ) : null}

            <span className="hidden pl-2 text-[11px] text-[var(--text-muted)] sm:inline">
              Enter to send · Shift+Enter for newline
            </span>
          </div>

          <Button
            type="button"
            size="sm"
            disabled={!canSubmit}
            aria-label="Send message"
            onClick={submitMessage}
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            Send
          </Button>
        </div>
      </div>
    </div>
  );
}
