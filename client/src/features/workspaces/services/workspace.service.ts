import {
  DEFAULT_WORKSPACE_ROLE_PERMISSIONS,
  type WorkspacePermissionMatrix,
} from "@/constants/permissions";
import { apiClient } from "@/services/api/client";
import type { MemberService, WorkspaceService } from "@/services/contracts";
import type { ApiResponse } from "@/types/api";
import type {
  PublicUser,
  Workspace,
  WorkspaceMember,
  WorkspaceRole,
} from "@/types/domain";

type RawWorkspaceMemberResponse =
  | WorkspaceMember
  | (Partial<PublicUser> & {
      id: string;
      email?: string;
      role: WorkspaceRole;
      joined_at?: string;
      invited_by?: string | null;
      user?: Partial<PublicUser> & { id?: string; email?: string };
    });

function normalizeWorkspaceMember(
  raw: RawWorkspaceMemberResponse,
  workspaceId: string,
): WorkspaceMember {
  if ("user" in raw && raw.user && typeof raw.user === "object") {
    const u = raw.user;
    const uid =
      ("user_id" in raw && raw.user_id) || u.id || raw.id;
    return {
      id: raw.id || uid,
      workspace_id:
        ("workspace_id" in raw && raw.workspace_id) || workspaceId,
      user_id: uid,
      role: raw.role,
      joined_at: raw.joined_at ?? "",
      invited_by: raw.invited_by ?? null,
      is_active: "is_active" in raw && typeof raw.is_active === "boolean"
        ? raw.is_active
        : true,
      user: {
        id: uid,
        firstName: u.firstName ?? "",
        lastName: u.lastName ?? "",
        username: u.username ?? "",
        avatar_url: u.avatar_url ?? null,
        bio: u.bio ?? null,
        title: u.title ?? null,
        customStatus: u.customStatus ?? null,
        statusEmoji: u.statusEmoji ?? null,
        last_seen: u.last_seen ?? null,
        email: u.email,
      },
    };
  }

  const flat = raw as Partial<PublicUser> & {
    id: string;
    email?: string;
    role: WorkspaceRole;
    joined_at?: string;
    invited_by?: string | null;
  };
  return {
    id: flat.id,
    workspace_id: workspaceId,
    user_id: flat.id,
    role: flat.role,
    joined_at: flat.joined_at ?? "",
    invited_by: flat.invited_by ?? null,
    is_active: true,
    user: {
      id: flat.id,
      firstName: flat.firstName ?? "",
      lastName: flat.lastName ?? "",
      username: flat.username ?? "",
      avatar_url: flat.avatar_url ?? null,
      bio: flat.bio ?? null,
      title: flat.title ?? null,
      customStatus: flat.customStatus ?? null,
      statusEmoji: flat.statusEmoji ?? null,
      last_seen: flat.last_seen ?? null,
      email: flat.email,
    },
  };
}

type WorkspacePermissionRole = Exclude<WorkspaceRole, "OWNER">;

interface RawWorkspacePermissionDoc {
  role?: WorkspaceRole;
  permissions?: Partial<WorkspacePermissionMatrix>;
}

type RawWorkspacePermissionsResponse =
  | Record<string, Partial<WorkspacePermissionMatrix> | undefined>
  | RawWorkspacePermissionDoc[];

function mergePermissionMatrix(
  role: WorkspacePermissionRole,
  partial?: Partial<WorkspacePermissionMatrix> | null,
): WorkspacePermissionMatrix {
  const defaults = DEFAULT_WORKSPACE_ROLE_PERMISSIONS[role];
  return {
    channels: {
      ...defaults.channels,
      ...(partial?.channels ?? {}),
    },
    channelMembers: {
      ...defaults.channelMembers,
      ...(partial?.channelMembers ?? {}),
    },
  };
}

function normalizeWorkspacePermissions(
  raw: RawWorkspacePermissionsResponse | null | undefined,
): Record<WorkspacePermissionRole, WorkspacePermissionMatrix> {
  const result: Record<WorkspacePermissionRole, WorkspacePermissionMatrix> = {
    MANAGER: mergePermissionMatrix("MANAGER"),
    MEMBER: mergePermissionMatrix("MEMBER"),
    GUEST: mergePermissionMatrix("GUEST"),
  };

  if (!raw) return result;

  if (Array.isArray(raw)) {
    for (const entry of raw) {
      if (
        entry?.role === "MANAGER" ||
        entry?.role === "MEMBER" ||
        entry?.role === "GUEST"
      ) {
        result[entry.role] = mergePermissionMatrix(
          entry.role,
          entry.permissions,
        );
      }
    }
    return result;
  }

  for (const role of ["MANAGER", "MEMBER", "GUEST"] as const) {
    if (raw[role]) {
      result[role] = mergePermissionMatrix(role, raw[role]);
    }
  }
  return result;
}

class HttpWorkspaceService implements WorkspaceService, MemberService {
  async getUserWorkspaces(): Promise<Workspace[]> {
    const res = await apiClient.get<ApiResponse<Workspace[]>>("/workspaces");
    return res.data.data;
  }

  async getWorkspace(workspaceId: string): Promise<Workspace> {
    const res = await apiClient.get<ApiResponse<Workspace>>(
      `/workspaces/${workspaceId}`,
    );
    return res.data.data;
  }

  async createWorkspace(input: {
    name: string;
    logo_url?: string | null;
  }): Promise<Workspace> {
    const res = await apiClient.post<ApiResponse<Workspace>>(
      "/workspaces",
      input,
    );
    return res.data.data;
  }

  async updateWorkspace(
    workspaceId: string,
    input: { name?: string; logo_url?: string | null },
  ): Promise<Workspace> {
    const res = await apiClient.patch<ApiResponse<Workspace>>(
      `/workspaces/${workspaceId}`,
      input,
    );
    return res.data.data;
  }

  async deleteWorkspace(workspaceId: string): Promise<void> {
    await apiClient.delete(`/workspaces/${workspaceId}`);
  }

  async leaveWorkspace(workspaceId: string): Promise<void> {
    await apiClient.post(`/workspaces/${workspaceId}/leave`);
  }

  async transferOwnership(
    workspaceId: string,
    newOwnerId: string,
  ): Promise<void> {
    await apiClient.post(`/workspaces/${workspaceId}/transfer-ownership`, {
      newOwnerId,
    });
  }

  async getWorkspacePermissions(
    workspaceId: string,
  ): Promise<Record<WorkspacePermissionRole, WorkspacePermissionMatrix>> {
    const res = await apiClient.get<
      ApiResponse<RawWorkspacePermissionsResponse>
    >(`/workspaces/${workspaceId}/permissions`);
    return normalizeWorkspacePermissions(res.data.data);
  }

  async updateWorkspacePermissions(
    workspaceId: string,
    role: WorkspacePermissionRole,
    permissions: Partial<WorkspacePermissionMatrix>,
  ): Promise<WorkspacePermissionMatrix> {
    const res = await apiClient.patch<
      ApiResponse<WorkspacePermissionMatrix | RawWorkspacePermissionDoc>
    >(`/workspaces/${workspaceId}/permissions/${role}`, permissions);
    const raw = res.data.data;
    const extracted =
      raw &&
      typeof raw === "object" &&
      "permissions" in raw &&
      raw.permissions
        ? raw.permissions
        : (raw as Partial<WorkspacePermissionMatrix> | undefined);
    return mergePermissionMatrix(role, extracted);
  }

  async getWorkspaceMembers(workspaceId: string): Promise<WorkspaceMember[]> {
    const res = await apiClient.get<ApiResponse<RawWorkspaceMemberResponse[]>>(
      `/workspaces/${workspaceId}/members`,
    );
    return (res.data.data ?? []).map((item) =>
      normalizeWorkspaceMember(item, workspaceId),
    );
  }

  async inviteWorkspaceMember(
    workspaceId: string,
    input: { email: string; role: "MANAGER" | "MEMBER" },
  ): Promise<WorkspaceMember> {
    const res = await apiClient.post<ApiResponse<RawWorkspaceMemberResponse>>(
      `/workspaces/${workspaceId}/members/invite`,
      input,
    );
    return normalizeWorkspaceMember(res.data.data, workspaceId);
  }

  async updateWorkspaceMemberRole(
    workspaceId: string,
    userId: string,
    role: "MANAGER" | "MEMBER",
  ): Promise<WorkspaceMember> {
    const res = await apiClient.patch<ApiResponse<RawWorkspaceMemberResponse>>(
      `/workspaces/${workspaceId}/members/${userId}`,
      { role },
    );
    return normalizeWorkspaceMember(res.data.data, workspaceId);
  }

  async removeWorkspaceMember(
    workspaceId: string,
    userId: string,
  ): Promise<void> {
    await apiClient.delete(`/workspaces/${workspaceId}/members/${userId}`);
  }
}

export const workspaceService = new HttpWorkspaceService();
