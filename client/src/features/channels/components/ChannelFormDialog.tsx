import { zodResolver } from "@hookform/resolvers/zod";
import { Hash, Loader2, Lock } from "lucide-react";
import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/features/auth/components/FormField";
import {
  useCreateChannelMutation,
  useUpdateChannelMutation,
} from "@/features/channels/hooks/useChannels";
import {
  channelFormSchema,
  type ChannelFormValues,
} from "@/features/channels/schemas/channel.schemas";
import type { Channel } from "@/types/domain";

interface ChannelFormDialogProps {
  workspaceId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  channel?: Channel;
}

export function ChannelFormDialog({
  workspaceId,
  open,
  onOpenChange,
  channel,
}: ChannelFormDialogProps) {
  const navigate = useNavigate();
  const isEditing = Boolean(channel);

  const createMutation = useCreateChannelMutation(workspaceId);
  const updateMutation = useUpdateChannelMutation(
    workspaceId,
    channel?._id ?? "",
  );

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ChannelFormValues>({
    resolver: zodResolver(channelFormSchema),
    defaultValues: {
      name: channel?.name ?? "",
      topic: channel?.topic ?? "",
      description: channel?.description ?? "",
      isPrivate: channel?.isPrivate ?? false,
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        name: channel?.name ?? "",
        topic: channel?.topic ?? "",
        description: channel?.description ?? "",
        isPrivate: channel?.isPrivate ?? false,
      });
    }
  }, [channel, open, reset]);

  const isPrivate = useWatch({ control, name: "isPrivate" });
  const isPending = createMutation.isPending || updateMutation.isPending;

  const onSubmit = async (values: ChannelFormValues) => {
    try {
      if (isEditing && channel) {
        await updateMutation.mutateAsync(values);
        onOpenChange(false);
      } else {
        const created = await createMutation.mutateAsync(values);
        onOpenChange(false);
        navigate(`/app/${workspaceId}/channels/${created._id}`);
      }
    } catch {
      // Handled via mutation toast
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {isPrivate ? (
              <Lock className="h-4 w-4 text-amber-400" aria-hidden="true" />
            ) : (
              <Hash className="h-4 w-4 text-indigo-400" aria-hidden="true" />
            )}
            {isEditing ? `Edit #${channel?.name}` : "Create channel"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update channel name, topic, description, or visibility."
              : "Channels organize team discussions around a topic or project."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <FormField id="ch-name" label="Channel name" error={errors.name?.message}>
            <Input
              id="ch-name"
              placeholder="product-launches"
              aria-invalid={Boolean(errors.name)}
              {...register("name")}
            />
          </FormField>

          <FormField id="ch-topic" label="Topic (optional)" error={errors.topic?.message}>
            <Input
              id="ch-topic"
              placeholder="Release coordination & milestones"
              aria-invalid={Boolean(errors.topic)}
              {...register("topic")}
            />
          </FormField>

          <FormField
            id="ch-description"
            label="Description (optional)"
            error={errors.description?.message}
          >
            <Textarea
              id="ch-description"
              placeholder="What should teammates discuss here?"
              aria-invalid={Boolean(errors.description)}
              {...register("description")}
            />
          </FormField>

          <label className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs cursor-pointer">
            <input
              type="checkbox"
              className="mt-0.5 accent-[var(--accent-primary)]"
              {...register("isPrivate")}
            />
            <span>
              <span className="block font-medium text-[var(--text-primary)]">
                Make private channel
              </span>
              <span className="block text-[var(--text-muted)]">
                Only invited members (and workspace owners) can view and join.
              </span>
            </span>
          </label>

          <DialogFooter>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  Saving…
                </>
              ) : isEditing ? (
                "Save changes"
              ) : (
                "Create channel"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
