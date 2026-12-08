import {
  CheckSquare,
  Hash,
  MessageSquare,
  Settings,
  Users,
} from "lucide-react";
import { Link, useParams } from "react-router";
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
import {
  useDirectMessagesQuery,
  useWorkspaceChannelsQuery,
  useWorkspaceMembersQuery,
  useWorkspaceQuery,
} from "@/features/shell/hooks/useShellData";
import { normalizeApiError } from "@/services/api/errors";

export function WorkspaceHomePage() {
  const { workspaceId } = useParams();
  const workspaceQuery = useWorkspaceQuery(workspaceId);
  const channelsQuery = useWorkspaceChannelsQuery(workspaceId);
  const membersQuery = useWorkspaceMembersQuery(workspaceId);
  const dmsQuery = useDirectMessagesQuery(workspaceId);

  if (workspaceQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 w-full" />
        <div className="grid gap-4 sm:grid-cols-3">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      </div>
    );
  }

  if (workspaceQuery.isError) {
    const err = normalizeApiError(workspaceQuery.error);
    return (
      <div className="mx-auto max-w-md py-10">
        <StatusState
          variant={err.isForbidden ? "forbidden" : "error"}
          title={err.isForbidden ? "Access restricted" : "Workspace unavailable"}
          description={err.message}
          action={
            <Button asChild size="sm" variant="secondary">
              <Link to="/app">Back to workspaces</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const workspace = workspaceQuery.data;
  const channels = channelsQuery.data ?? [];
  const members = membersQuery.data ?? [];
  const dms = dmsQuery.data ?? [];
  const firstChannel = channels[0];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4">
          <div>
            <div className="mb-1.5 flex items-center gap-2">
              <Badge>{workspace?.role}</Badge>
              <span className="text-xs text-[var(--text-muted)]">
                /{workspace?.slug}
              </span>
            </div>
            <CardTitle className="text-xl">{workspace?.name}</CardTitle>
            <CardDescription>
              Jump into a channel, message a teammate, or review active tasks.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            {firstChannel ? (
              <Button asChild size="sm">
                <Link to={`/app/${workspaceId}/channels/${firstChannel._id}`}>
                  <Hash className="h-3.5 w-3.5" aria-hidden="true" />
                  Open #{firstChannel.name}
                </Link>
              </Button>
            ) : null}
            <Button asChild size="sm" variant="secondary">
              <Link to={`/app/${workspaceId}/settings`}>
                <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                Settings
              </Link>
            </Button>
          </div>
        </CardHeader>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 text-xs">
              <Hash className="h-3.5 w-3.5 text-indigo-400" aria-hidden="true" />
              Channels
            </CardDescription>
            <CardTitle className="text-2xl">{channels.length}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-[var(--text-muted)]">
              Public &amp; private rooms accessible to you
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 text-xs">
              <MessageSquare className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
              Direct Messages
            </CardDescription>
            <CardTitle className="text-2xl">{dms.length}</CardTitle>
          </CardHeader>
          <CardContent>
            <Link
              to={`/app/${workspaceId}/dm`}
              className="text-xs font-medium text-indigo-400 hover:text-indigo-300"
            >
              Open inbox →
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 text-xs">
              <Users className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              Members
            </CardDescription>
            <CardTitle className="text-2xl">{members.length}</CardTitle>
          </CardHeader>
          <CardContent>
            <Link
              to={`/app/${workspaceId}/members`}
              className="text-xs font-medium text-indigo-400 hover:text-indigo-300"
            >
              View directory →
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5 text-xs">
              <CheckSquare className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
              Tasks
            </CardDescription>
            <CardTitle className="text-2xl">Board</CardTitle>
          </CardHeader>
          <CardContent>
            <Link
              to={`/app/${workspaceId}/tasks`}
              className="text-xs font-medium text-indigo-400 hover:text-indigo-300"
            >
              Open tasks →
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
