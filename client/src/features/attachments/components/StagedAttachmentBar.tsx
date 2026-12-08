import { AlertCircle, FileText, RotateCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatFileSize } from "@/constants/attachments";

export interface StagedAttachmentItem {
  localId: string;
  file: File;
  previewUrl?: string;
  status: "staged" | "uploading" | "failed";
  progress: number;
  error?: string;
  messageId?: string;
}

interface StagedAttachmentBarProps {
  items: StagedAttachmentItem[];
  onRemove: (localId: string) => void;
  onRetry: (item: StagedAttachmentItem) => void;
}

export function StagedAttachmentBar({
  items,
  onRemove,
  onRetry,
}: StagedAttachmentBarProps) {
  if (items.length === 0) return null;

  return (
    <div
      aria-label="Pending attachments"
      className="mb-2 flex flex-wrap gap-2"
    >
      {items.map((item) => (
        <div
          key={item.localId}
          className="flex w-56 flex-col gap-1.5 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-2 text-xs"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              {item.previewUrl ? (
                <img
                  src={item.previewUrl}
                  alt={item.file.name}
                  className="h-8 w-8 shrink-0 rounded object-cover"
                />
              ) : (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-[var(--bg-surface-elevated)]">
                  <FileText className="h-4 w-4 text-indigo-300" aria-hidden="true" />
                </div>
              )}

              <div className="min-w-0">
                <p className="truncate font-medium text-[var(--text-primary)]">
                  {item.file.name}
                </p>
                <p className="text-[10px] text-[var(--text-muted)]">
                  {formatFileSize(item.file.size)}
                </p>
              </div>
            </div>

            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-6 w-6 shrink-0"
              aria-label={`Remove ${item.file.name}`}
              disabled={item.status === "uploading"}
              onClick={() => onRemove(item.localId)}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>

          {item.status === "uploading" ? (
            <div className="space-y-1">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-canvas)]">
                <div
                  className="h-full bg-[var(--accent-primary)] transition-all"
                  style={{ width: `${item.progress}%` }}
                />
              </div>
              <p className="text-[10px] text-[var(--text-muted)]">
                Uploading {item.progress}%
              </p>
            </div>
          ) : null}

          {item.status === "failed" ? (
            <div className="flex items-center justify-between gap-1 text-[11px] text-red-300">
              <span className="flex items-center gap-1 truncate">
                <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
                {item.error || "Upload failed"}
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-5 px-1.5 text-[10px]"
                onClick={() => onRetry(item)}
              >
                <RotateCw className="h-2.5 w-2.5" aria-hidden="true" />
                Retry
              </Button>
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}
