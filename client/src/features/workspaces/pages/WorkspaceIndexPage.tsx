import { ArrowRight, Building2, Plus } from "lucide-react";
import { useEffect } from "react";
import { Link, useNavigate } from "react-router";
import { StatusState } from "@/components/common/StatusState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useWorkspacesQuery } from "@/features/shell/hooks/useShellData";
import { useWorkspaceStore } from "@/stores/workspace.store";

export function WorkspaceIndexPage() {
  const navigate = useNavigate();
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const setActiveWorkspaceId = useWorkspaceStore((s) => s.setActiveWorkspaceId);
  const workspacesQuery = useWorkspacesQuery();

  const workspaces = workspacesQuery.data ?? [];

  useEffect(() => {
    const items = workspacesQuery.data;
    if (!workspacesQuery.isSuccess || !items || items.length === 0) return;

    const preferred =
      items.find((w) => w.id === activeWorkspaceId) ?? items[0];
    if (preferred) {
      setActiveWorkspaceId(preferred.id);
      navigate(`/app/${preferred.id}`, { replace: true });
    }
  }, [
    activeWorkspaceId,
    navigate,
    setActiveWorkspaceId,
    workspacesQuery.data,
    workspacesQuery.isSuccess,
  ]);

  if (workspacesQuery.isLoading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Skeleton className="h-8 w-56" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      </div>
    );
  }

  if (workspacesQuery.isError) {
    return (
      <div className="mx-auto max-w-md py-10">
        <StatusState
          variant="error"
          title="Unable to load workspaces"
          description="We could not fetch your workspace list. Try refreshing."
          action={
            <Button size="sm" onClick={() => workspacesQuery.refetch()}>
              Retry
            </Button>
          }
        />
      </div>
    );
  }

  if (workspaces.length === 0) {
    return (
      <div className="mx-auto max-w-md py-10">
        <StatusState
          variant="empty"
          title="No workspaces yet"
          description="Create your first workspace to invite teammates and organize channels."
          action={
            <Button asChild size="sm">
              <Link to="/app/workspaces/new">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create workspace
              </Link>
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Select a workspace</h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Choose a team workspace or create a new one.
          </p>
        </div>
        <Button asChild size="sm">
          <Link to="/app/workspaces/new">
            <Plus className="h-4 w-4" aria-hidden="true" />
            New workspace
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {workspaces.map((ws) => (
          <Card key={ws.id} className="hover:border-[var(--border-strong)]">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <Building2 className="h-4 w-4 text-indigo-400" aria-hidden="true" />
                  {ws.name}
                </CardTitle>
                <Badge variant="secondary">{ws.role}</Badge>
              </div>
              <CardDescription className="text-xs">/{ws.slug}</CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                size="sm"
                className="w-full"
                onClick={() => {
                  setActiveWorkspaceId(ws.id);
                  navigate(`/app/${ws.id}`);
                }}
              >
                Open workspace
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
