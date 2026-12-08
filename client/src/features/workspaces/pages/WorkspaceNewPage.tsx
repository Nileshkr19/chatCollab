import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Building2, Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { FormField } from "@/features/auth/components/FormField";
import { useCreateWorkspaceMutation } from "@/features/workspaces/hooks/useWorkspaces";
import {
  createWorkspaceSchema,
  type CreateWorkspaceValues,
} from "@/features/workspaces/schemas/workspace.schemas";
import { useWorkspaceStore } from "@/stores/workspace.store";

export function WorkspaceNewPage() {
  const navigate = useNavigate();
  const setActiveWorkspaceId = useWorkspaceStore((s) => s.setActiveWorkspaceId);
  const createMutation = useCreateWorkspaceMutation();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CreateWorkspaceValues>({
    resolver: zodResolver(createWorkspaceSchema),
    defaultValues: {
      name: "",
      logo_url: "",
    },
  });

  const onSubmit = async (values: CreateWorkspaceValues) => {
    try {
      const workspace = await createMutation.mutateAsync({
        name: values.name,
        logo_url: values.logo_url ? values.logo_url : null,
      });
      setActiveWorkspaceId(workspace.id);
      navigate(`/app/${workspace.id}`, { replace: true });
    } catch {
      // Handled via mutation toast
    }
  };

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <Button asChild variant="ghost" size="sm">
        <Link to="/app">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to workspaces
        </Link>
      </Button>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Building2 className="h-5 w-5 text-indigo-400" aria-hidden="true" />
            Create a workspace
          </CardTitle>
          <CardDescription>
            Create a dedicated space for your team&apos;s channels, direct messages, and tasks. You will be assigned as Owner.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            <FormField
              id="ws-name"
              label="Workspace name"
              hint="3–50 characters (a unique URL slug is generated automatically)"
              error={errors.name?.message}
            >
              <Input
                id="ws-name"
                placeholder="Acme Engineering"
                aria-invalid={Boolean(errors.name)}
                {...register("name")}
              />
            </FormField>

            <FormField
              id="ws-logo"
              label="Logo URL (optional)"
              error={errors.logo_url?.message}
            >
              <Input
                id="ws-logo"
                type="url"
                placeholder="https://example.com/logo.png"
                aria-invalid={Boolean(errors.logo_url)}
                {...register("logo_url")}
              />
            </FormField>

            <div className="flex justify-end gap-2 pt-2">
              <Button asChild variant="secondary" size="sm">
                <Link to="/app">Cancel</Link>
              </Button>
              <Button type="submit" size="sm" disabled={createMutation.isPending}>
                {createMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Creating…
                  </>
                ) : (
                  "Create workspace"
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
