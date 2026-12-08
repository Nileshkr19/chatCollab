import {
  Download,
  ExternalLink,
  FileAudio,
  FileText,
  FileVideo,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { formatFileSize } from "@/constants/attachments";
import { useAuthStore } from "@/stores/auth.store";
import type { MessageAttachment } from "@/types/domain";

interface AttachmentPreviewListProps {
  attachments: MessageAttachment[];
  canDeleteAttachment: (isUploader: boolean) => boolean;
  onDeleteAttachment: (attachmentId: string) => Promise<unknown>;
}

export function AttachmentPreviewList({
  attachments,
  canDeleteAttachment,
  onDeleteAttachment,
}: AttachmentPreviewListProps) {
  const currentUserId = useAuthStore((s) => s.user?.id);
  const [targetToDelete, setTargetToDelete] =
    useState<MessageAttachment | null>(null);

  if (attachments.length === 0) return null;

  return (
    <div className="mt-2 grid gap-2 sm:grid-cols-2">
      {attachments.map((att) => {
        const canDelete = canDeleteAttachment(att.uploadedBy === currentUserId);

        return (
          <div
            key={att._id}
            className="flex flex-col justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-xs"
          >
            {att.fileType === "IMAGE" ? (
              <a
                href={att.url}
                target="_blank"
                rel="noopener noreferrer"
                className="block overflow-hidden rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
              >
                <img
                  src={att.url}
                  alt={att.name}
                  className="max-h-44 w-full object-cover"
                />
              </a>
            ) : null}

            {att.fileType === "VIDEO" ? (
              <video
                controls
                preload="metadata"
                src={att.url}
                className="max-h-44 w-full rounded-[var(--radius-sm)] bg-black"
              />
            ) : null}

            {att.fileType === "AUDIO" ? (
              <audio controls preload="metadata" src={att.url} className="w-full" />
            ) : null}

            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                {att.fileType === "AUDIO" ? (
                  <FileAudio className="h-4 w-4 shrink-0 text-indigo-400" aria-hidden="true" />
                ) : att.fileType === "VIDEO" ? (
                  <FileVideo className="h-4 w-4 shrink-0 text-violet-400" aria-hidden="true" />
                ) : (
                  <FileText className="h-4 w-4 shrink-0 text-slate-300" aria-hidden="true" />
                )}
                <div className="min-w-0">
                  <p className="truncate font-medium text-[var(--text-primary)]">
                    {att.name}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {formatFileSize(att.size)} · {att.fileType}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <Button
                  asChild
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7"
                  title="Open attachment"
                >
                  <a
                    href={att.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${att.name}`}
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </Button>

                <Button
                  asChild
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7"
                  title="Download attachment"
                >
                  <a
                    href={att.url}
                    download={att.name}
                    aria-label={`Download ${att.name}`}
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </Button>

                {canDelete ? (
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7 text-[var(--text-muted)] hover:text-red-400"
                    aria-label={`Delete ${att.name}`}
                    onClick={() => setTargetToDelete(att)}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                ) : null}
              </div>
            </div>
          </div>
        );
      })}

      <ConfirmDialog
        open={Boolean(targetToDelete)}
        onOpenChange={(open) => {
          if (!open) setTargetToDelete(null);
        }}
        title="Delete attachment?"
        description={
          targetToDelete
            ? `Permanently delete "${targetToDelete.name}" from this message?`
            : ""
        }
        confirmLabel="Delete attachment"
        onConfirm={async () => {
          if (!targetToDelete) return;
          const id = targetToDelete._id;
          setTargetToDelete(null);
          try {
            await onDeleteAttachment(id);
          } catch {
            // Handled via mutation toast
          }
        }}
      />
    </div>
  );
}
