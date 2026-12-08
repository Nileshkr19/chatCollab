import type { ChannelRole, WorkspaceRole } from "@/types/domain";

export interface WorkspacePermissionMatrix {
  channels: {
    create: boolean;
    edit: boolean;
    delete: boolean;
    archive: boolean;
  };
  channelMembers: {
    invite: boolean;
    canRemove: boolean;
    manageRoles: boolean;
  };
}

export interface ChannelPermissionMatrix {
  messages: {
    send: boolean;
    editOwn: boolean;
    editAll: boolean;
    deleteOwn: boolean;
    deleteAll: boolean;
    pin: boolean;
  };
  attachments: {
    deleteOwn: boolean;
    deleteAll: boolean;
  };
  channelMembers: {
    invite: boolean;
    canRemove: boolean;
    manageRoles: boolean;
  };
  moderation: {
    mute: boolean;
    ban: boolean;
  };
  reactions: {
    add: boolean;
    removeOwn: boolean;
    removeAll: boolean;
  };
  threads: {
    create: boolean;
    reply: boolean;
  };
  tasks: {
    create: boolean;
    updateOwn: boolean;
    updateAll: boolean;
    deleteOwn: boolean;
    deleteAll: boolean;
    assign: boolean;
    changeStatus: boolean;
    comment: boolean;
    deleteCommentAll: boolean;
  };
}

export const DEFAULT_WORKSPACE_ROLE_PERMISSIONS: Record<
  Exclude<WorkspaceRole, "OWNER">,
  WorkspacePermissionMatrix
> = {
  MANAGER: {
    channels: { create: true, edit: true, delete: false, archive: true },
    channelMembers: { invite: true, canRemove: true, manageRoles: false },
  },
  MEMBER: {
    channels: { create: false, edit: false, delete: false, archive: false },
    channelMembers: { invite: false, canRemove: false, manageRoles: false },
  },
  GUEST: {
    channels: { create: false, edit: false, delete: false, archive: false },
    channelMembers: { invite: false, canRemove: false, manageRoles: false },
  },
};

export const DEFAULT_CHANNEL_ROLE_PERMISSIONS: Record<
  ChannelRole,
  ChannelPermissionMatrix
> = {
  ADMIN: {
    messages: {
      send: true,
      editOwn: true,
      editAll: true,
      deleteOwn: true,
      deleteAll: true,
      pin: true,
    },
    attachments: { deleteOwn: true, deleteAll: true },
    channelMembers: { invite: true, canRemove: true, manageRoles: true },
    moderation: { mute: true, ban: true },
    reactions: { add: true, removeOwn: true, removeAll: true },
    threads: { create: true, reply: true },
    tasks: {
      create: true,
      updateOwn: true,
      updateAll: true,
      deleteOwn: true,
      deleteAll: true,
      assign: true,
      changeStatus: true,
      comment: true,
      deleteCommentAll: true,
    },
  },
  MANAGER: {
    messages: {
      send: true,
      editOwn: true,
      editAll: false,
      deleteOwn: true,
      deleteAll: false,
      pin: true,
    },
    attachments: { deleteOwn: true, deleteAll: false },
    channelMembers: { invite: true, canRemove: true, manageRoles: false },
    moderation: { mute: true, ban: false },
    reactions: { add: true, removeOwn: true, removeAll: false },
    threads: { create: true, reply: true },
    tasks: {
      create: true,
      updateOwn: true,
      updateAll: true,
      deleteOwn: true,
      deleteAll: false,
      assign: true,
      changeStatus: true,
      comment: true,
      deleteCommentAll: false,
    },
  },
  MEMBER: {
    messages: {
      send: true,
      editOwn: true,
      editAll: false,
      deleteOwn: true,
      deleteAll: false,
      pin: false,
    },
    attachments: { deleteOwn: true, deleteAll: false },
    channelMembers: { invite: false, canRemove: false, manageRoles: false },
    moderation: { mute: false, ban: false },
    reactions: { add: true, removeOwn: true, removeAll: false },
    threads: { create: true, reply: true },
    tasks: {
      create: true,
      updateOwn: true,
      updateAll: false,
      deleteOwn: true,
      deleteAll: false,
      assign: false,
      changeStatus: true,
      comment: true,
      deleteCommentAll: false,
    },
  },
};
