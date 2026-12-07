export const CHAT_ROLES = ["ADMIN", "MANAGER", "MEMBER"];

export const WORKSPACE_ROLES = ["MANAGER", "MEMBER",];

// ==========================================
// WORKSPACE PERMISSIONS
// ==========================================

export const WORKSPACE_PERMISSION_GROUPS = {
  channels: ["create", "edit", "delete", "archive"],
  channelMembers: ["invite", "canRemove", "manageRoles"],
};

export const DEFAULT_WORKSPACE_PERMISSIONS = {
  MANAGER: {
    channels: {
      create: true,
      edit: true,
      delete: false,
      archive: true,
    },
    channelMembers: {
      invite: true,
      canRemove: true,
      manageRoles: false,
    },
  },

  MEMBER: {
    channels: {
      create: false,
      edit: false,
      delete: false,
      archive: false,
    },
    channelMembers: {
      invite: false,
      canRemove: false,
      manageRoles: false,
    },
  },
};

// ==========================================
// CHANNEL PERMISSIONS
// ==========================================

export const CHANNEL_PERMISSION_GROUPS = {
  messages: ["send", "editOwn", "editAll", "deleteOwn", "deleteAll", "pin"],
  attachments: ["deleteOwn", "deleteAll"],
  channelMembers: ["invite", "canRemove", "manageRoles"],
  moderation: ["mute", "ban"],
  reactions: ["add", "removeOwn", "removeAll"],
  threads: ["create", "reply"],
  tasks: [
    "create",
    "updateOwn",
    "updateAll",
    "deleteOwn",
    "deleteAll",
    "assign",
    "changeStatus",
    "comment",
    "deleteCommentAll",
  ],
};

export const DEFAULT_CHANNEL_PERMISSIONS = {
  ADMIN: {
    messages: {
      send: true,
      editOwn: true,
      editAll: true,
      deleteOwn: true,
      deleteAll: true,
      pin: true,
    },
    attachments: {
      deleteOwn: true,
      deleteAll: true,
    },
    channelMembers: {
      invite: true,
      canRemove: true,
      manageRoles: true,
    },
    moderation: {
      mute: true,
      ban: true,
    },
    reactions: {
      add: true,
      removeOwn: true,
      removeAll: true,
    },
    threads: {
      create: true,
      reply: true,
    },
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
    attachments: {
      deleteOwn: true,
      deleteAll: false,
    },
    channelMembers: {
      invite: true,
      canRemove: true,
      manageRoles: false,
    },
    moderation: {
      mute: true,
      ban: false,
    },
    reactions: {
      add: true,
      removeOwn: true,
      removeAll: false,
    },
    threads: {
      create: true,
      reply: true,
    },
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
    attachments: {
      deleteOwn: true,
      deleteAll: false,
    },
    channelMembers: {
      invite: false,
      canRemove: false,
      manageRoles: false,
    },
    moderation: {
      mute: false,
      ban: false,
    },
    reactions: {
      add: true,
      removeOwn: true,
      removeAll: false,
    },
    threads: {
      create: true,
      reply: true,
    },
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
