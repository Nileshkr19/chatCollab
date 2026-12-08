import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, UserPlus } from "lucide-react";
import { useForm } from "react-hook-form";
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
import { FormField } from "@/features/auth/components/FormField";
import { useInviteWorkspaceMemberMutation } from "@/features/workspaces/hooks/useWorkspaces";
import {
  inviteWorkspaceMemberSchema,
  type InviteWorkspaceMemberValues,
} from "@/features/workspaces/schemas/workspace.schemas";

interface InviteWorkspaceMemberDialogProps {
  workspaceId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canInviteManagers: boolean;
}

export function InviteWorkspaceMemberDialog({
  workspaceId,
  open,
  onOpenChange,
  canInviteManagers,
}: InviteWorkspaceMemberDialogProps) {
  const inviteMutation = useInviteWorkspaceMemberMutation(workspaceId);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<InviteWorkspaceMemberValues>({
    resolver: zodResolver(inviteWorkspaceMemberSchema),
    defaultValues: {
      email: "",
      role: "MEMBER",
    },
  });

  const onSubmit = async (values: InviteWorkspaceMemberValues) => {
    try {
      await inviteMutation.mutateAsync(values);
      reset();
      onOpenChange(false);
    } catch {
      // Handled via mutation toast
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-indigo-400" aria-hidden="true" />
            Invite workspace member
          </DialogTitle>
          <DialogDescription>
            Add a teammate by email and assign their workspace role.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <FormField
            id="invite-email"
            label="Teammate email"
            error={errors.email?.message}
          >
            <Input
              id="invite-email"
              type="email"
              placeholder="teammate@company.com"
              aria-invalid={Boolean(errors.email)}
              {...register("email")}
            />
          </FormField>

          <FormField id="invite-role" label="Workspace role" error={errors.role?.message}>
            <select
              id="invite-role"
              className="flex h-9 w-full rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 text-sm text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]"
              {...register("role")}
            >
              <option value="MEMBER">Member (standard access)</option>
              {canInviteManagers ? (
                <option value="MANAGER">Manager (can create/manage channels)</option>
              ) : null}
            </select>
          </FormField>

          <DialogFooter>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={inviteMutation.isPending}>
              {inviteMutation.isPending ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  Inviting…
                </>
              ) : (
                "Send invite"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
