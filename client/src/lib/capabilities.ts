import {
  DEFAULT_CHANNEL_ROLE_PERMISSIONS,
  DEFAULT_WORKSPACE_ROLE_PERMISSIONS,
  type ChannelPermissionMatrix,
  type WorkspacePermissionMatrix,
} from "@/constants/permissions";
import type { ChannelRole, WorkspaceRole } from "@/types/domain";

export interface WorkspaceCapabilities {
  canUpdateWorkspace: boolean;
  canDeleteWorkspace: boolean;
  canTransferOwnership: boolean;
  canManageWorkspacePermissions: boolean;
  canManageChannelPermissions: boolean;
  canInviteMembers: boolean;
  canInviteManagers: boolean;
  canManageMemberRoles: boolean;
  canRemoveMembers: boolean;
  canCreateChannel: boolean;
  canEditChannel: boolean;
  canDeleteChannel: boolean;
  canArchiveChannel: boolean;
}

export interface ChannelCapabilities {
  canSendMessages: boolean;
  canEditMessage: (isAuthor: boolean) => boolean;
  canDeleteMessage: (isAuthor: boolean) => boolean;
  canPinMessages: boolean;
  canDeleteAttachment: (isUploader: boolean) => boolean;
  canAddReaction: boolean;
  canRemoveReaction: (isOwnReaction: boolean) => boolean;
  canReplyInThread: boolean;
  canInviteChannelMembers: boolean;
  canRemoveChannelMembers: boolean;
  canManageChannelRoles: boolean;
  canCreateTask: boolean;
  canUpdateTask: (isCreatorOrAssignee: boolean) => boolean;
  canDeleteTask: (isCreator: boolean) => boolean;
  canAssignTask: boolean;
  canChangeTaskStatus: (isCreatorOrAssignee: boolean) => boolean;
  canCommentOnTask: boolean;
}

export function getWorkspaceCapabilities(
  role: WorkspaceRole | null | undefined,
  customPermissions?: Partial<WorkspacePermissionMatrix>,
): WorkspaceCapabilities {
  if (!role) {
    return {
      canUpdateWorkspace: false,
      canDeleteWorkspace: false,
      canTransferOwnership: false,
      canManageWorkspacePermissions: false,
      canManageChannelPermissions: false,
      canInviteMembers: false,
      canInviteManagers: false,
      canManageMemberRoles: false,
      canRemoveMembers: false,
      canCreateChannel: false,
      canEditChannel: false,
      canDeleteChannel: false,
      canArchiveChannel: false,
    };
  }

  if (role === "OWNER") {
    return {
      canUpdateWorkspace: true,
      canDeleteWorkspace: true,
      canTransferOwnership: true,
      canManageWorkspacePermissions: true,
      canManageChannelPermissions: true,
      canInviteMembers: true,
      canInviteManagers: true,
      canManageMemberRoles: true,
      canRemoveMembers: true,
      canCreateChannel: true,
      canEditChannel: true,
      canDeleteChannel: true,
      canArchiveChannel: true,
    };
  }

  const defaults = DEFAULT_WORKSPACE_ROLE_PERMISSIONS[role];
  const channels = { ...defaults.channels, ...customPermissions?.channels };
  const channelMembers = {
    ...defaults.channelMembers,
    ...customPermissions?.channelMembers,
  };

  return {
    canUpdateWorkspace: false,
    canDeleteWorkspace: false,
    canTransferOwnership: false,
    canManageWorkspacePermissions: false,
    canManageChannelPermissions: false,
    canInviteMembers: channelMembers.invite,
    canInviteManagers: channelMembers.manageRoles,
    canManageMemberRoles: channelMembers.manageRoles,
    canRemoveMembers: channelMembers.canRemove,
    canCreateChannel: channels.create,
    canEditChannel: channels.edit,
    canDeleteChannel: channels.delete,
    canArchiveChannel: channels.archive,
  };
}

export function getChannelCapabilities(params: {
  workspaceRole: WorkspaceRole | null | undefined;
  channelRole?: ChannelRole | null;
  isArchived?: boolean;
  isChannelMember?: boolean;
  customPermissions?: Partial<ChannelPermissionMatrix>;
}): ChannelCapabilities {
  const {
    workspaceRole,
    channelRole = "MEMBER",
    isArchived = false,
    isChannelMember = false,
    customPermissions,
  } = params;

  const isOwner = workspaceRole === "OWNER";
  const hasReadWriteMembership = isOwner || isChannelMember;

  if (!workspaceRole || !hasReadWriteMembership) {
    return {
      canSendMessages: false,
      canEditMessage: () => false,
      canDeleteMessage: () => false,
      canPinMessages: false,
      canDeleteAttachment: () => false,
      canAddReaction: false,
      canRemoveReaction: () => false,
      canReplyInThread: false,
      canInviteChannelMembers: false,
      canRemoveChannelMembers: false,
      canManageChannelRoles: false,
      canCreateTask: false,
      canUpdateTask: () => false,
      canDeleteTask: () => false,
      canAssignTask: false,
      canChangeTaskStatus: () => false,
      canCommentOnTask: false,
    };
  }

  const effectiveRole: ChannelRole = isOwner ? "ADMIN" : (channelRole ?? "MEMBER");
  const defaults = DEFAULT_CHANNEL_ROLE_PERMISSIONS[effectiveRole];
  const perms: ChannelPermissionMatrix = {
    messages: { ...defaults.messages, ...customPermissions?.messages },
    attachments: { ...defaults.attachments, ...customPermissions?.attachments },
    channelMembers: {
      ...defaults.channelMembers,
      ...customPermissions?.channelMembers,
    },
    moderation: { ...defaults.moderation, ...customPermissions?.moderation },
    reactions: { ...defaults.reactions, ...customPermissions?.reactions },
    threads: { ...defaults.threads, ...customPermissions?.threads },
    tasks: { ...defaults.tasks, ...customPermissions?.tasks },
  };

  const writable = !isArchived;

  return {
    canSendMessages: writable && (isOwner || perms.messages.send),
    canEditMessage: (isAuthor) =>
      writable &&
      (isOwner || perms.messages.editAll || (isAuthor && perms.messages.editOwn)),
    canDeleteMessage: (isAuthor) =>
      writable &&
      (isOwner ||
        perms.messages.deleteAll ||
        (isAuthor && perms.messages.deleteOwn)),
    canPinMessages: writable && (isOwner || perms.messages.pin),
    canDeleteAttachment: (isUploader) =>
      writable &&
      (isOwner ||
        perms.attachments.deleteAll ||
        (isUploader && perms.attachments.deleteOwn)),
    canAddReaction: writable && (isOwner || perms.reactions.add),
    canRemoveReaction: (isOwnReaction) =>
      writable &&
      (isOwner ||
        perms.reactions.removeAll ||
        (isOwnReaction && perms.reactions.removeOwn)),
    canReplyInThread: writable && (isOwner || perms.threads.reply),
    canInviteChannelMembers: writable && (isOwner || perms.channelMembers.invite),
    canRemoveChannelMembers:
      writable && (isOwner || perms.channelMembers.canRemove),
    canManageChannelRoles:
      writable && (isOwner || perms.channelMembers.manageRoles),
    canCreateTask: writable && (isOwner || perms.tasks.create),
    canUpdateTask: (isCreatorOrAssignee) =>
      writable &&
      (isOwner ||
        perms.tasks.updateAll ||
        (isCreatorOrAssignee && perms.tasks.updateOwn)),
    canDeleteTask: (isCreator) =>
      writable &&
      (isOwner ||
        perms.tasks.deleteAll ||
        (isCreator && perms.tasks.deleteOwn)),
    canAssignTask: writable && (isOwner || perms.tasks.assign),
    canChangeTaskStatus: (isCreatorOrAssignee) =>
      writable &&
      (isOwner ||
        perms.tasks.updateAll ||
        (isCreatorOrAssignee && perms.tasks.changeStatus)),
    canCommentOnTask: writable && (isOwner || perms.tasks.comment),
  };
}
