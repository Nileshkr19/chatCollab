export const NOTIFICATION_TYPES = {
  // Tasks
  TASK_ASSIGNED: "TASK_ASSIGNED",
  TASK_UPDATED: "TASK_UPDATED",
  TASK_COMPLETED: "TASK_COMPLETED",
  TASK_OVERDUE: "TASK_OVERDUE",

  // Chat & DMs
  MESSAGE_MENTIONED: "MESSAGE_MENTIONED",
  MESSAGE_REPLY: "MESSAGE_REPLY",
  DIRECT_MESSAGE: "DIRECT_MESSAGE",
  CHANNEL_INVITATION: "CHANNEL_INVITATION",
  CHANNEL_JOINED: "CHANNEL_JOINED",

  // Workspace
  WORKSPACE_INVITE_RECEIVED: "WORKSPACE_INVITE_RECEIVED",
  WORKSPACE_MEMBER_JOINED: "WORKSPACE_MEMBER_JOINED",
  WORKSPACE_ROLE_CHANGED: "WORKSPACE_ROLE_CHANGED",
  WORKSPACE_MEMBER_REMOVED: "WORKSPACE_MEMBER_REMOVED",

  // Account
  WELCOME: "WELCOME",
  ACCOUNT_VERIFICATION: "ACCOUNT_VERIFICATION",
};

export const NOTIFICATION_ENTITY_TYPES = {
  CHANNEL: "CHANNEL",
  DM: "DM",
  MESSAGE: "MESSAGE",
  CHANNEL_INVITATION: "CHANNEL_INVITATION",
  WORKSPACE: "WORKSPACE",
  TASK: "TASK",
  USER: "USER",
};

export const DEFAULT_NOTIFICATION_PREFERENCES = {
  inAppEnabled: true,
  emailTaskAssigned: true,
  emailTaskUpdated: true,
  emailMessageMention: true,
  emailChannelInvite: true,
  emailDirectMessage: true,
  emailWorkspaceInvite: true,
  pushTaskAssigned: true,
  pushMessageMention: true,
  pushDirectMessage: true,
  pushMessageReply: true,
  pushChannelInvite: true,
  quietHoursEnabled: false,
  quietHoursStart: null,
  quietHoursEnd: null,
  timezone: "UTC",
};

export const PREFERENCE_KEY_BY_TYPE = {
  [NOTIFICATION_TYPES.TASK_ASSIGNED]: {
    email: "emailTaskAssigned",
    push: "pushTaskAssigned",
  },
  [NOTIFICATION_TYPES.TASK_UPDATED]: {
    email: "emailTaskUpdated",
    push: null,
  },
  [NOTIFICATION_TYPES.TASK_COMPLETED]: {
    email: "emailTaskUpdated",
    push: null,
  },
  [NOTIFICATION_TYPES.MESSAGE_MENTIONED]: {
    email: "emailMessageMention",
    push: "pushMessageMention",
  },
  [NOTIFICATION_TYPES.MESSAGE_REPLY]: {
    email: null,
    push: "pushMessageReply",
  },
  [NOTIFICATION_TYPES.DIRECT_MESSAGE]: {
    email: "emailDirectMessage",
    push: "pushDirectMessage",
  },
  [NOTIFICATION_TYPES.CHANNEL_INVITATION]: {
    email: "emailChannelInvite",
    push: "pushChannelInvite",
  },
  [NOTIFICATION_TYPES.WORKSPACE_INVITE_RECEIVED]: {
    email: "emailWorkspaceInvite",
    push: null,
  },
};

export const getCurrentHourInTimezone = (timezone = "UTC") => {
  try {
    const formatted = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone || "UTC",
      hour: "numeric",
      hour12: false,
    }).format(new Date());

    const hour = Number.parseInt(formatted, 10);
    return Number.isNaN(hour) ? new Date().getUTCHours() : hour % 24;
  } catch {
    return new Date().getUTCHours();
  }
};

export const isQuietHours = (currentHour, start, end) => {
  if (
    typeof currentHour !== "number" ||
    typeof start !== "number" ||
    typeof end !== "number"
  ) {
    return false;
  }

  if (start === end) {
    return false;
  }

  if (start < end) {
    return currentHour >= start && currentHour < end;
  }

  return currentHour >= start || currentHour < end;
};

export const getQuietHoursDelayMs = (timezone = "UTC", quietHoursEnd) => {
  if (typeof quietHoursEnd !== "number" || quietHoursEnd < 0 || quietHoursEnd > 23) {
    return 0;
  }

  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone || "UTC",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
      hour12: false,
    }).formatToParts(new Date());

    const getPart = (type) => {
      const value = Number.parseInt(
        parts.find((part) => part.type === type)?.value ?? "0",
        10,
      );
      return Number.isNaN(value) ? 0 : value;
    };

    const hour = getPart("hour") % 24;
    const minute = getPart("minute");
    const second = getPart("second");

    const nowSec = hour * 3600 + minute * 60 + second;
    const endSec = quietHoursEnd * 3600;
    const diffSec =
      endSec > nowSec ? endSec - nowSec : 24 * 3600 - nowSec + endSec;

    return Math.max(diffSec * 1000, 60_000);
  } catch {
    const now = new Date();
    const nowSec =
      now.getUTCHours() * 3600 + now.getUTCMinutes() * 60 + now.getUTCSeconds();
    const endSec = quietHoursEnd * 3600;
    const diffSec =
      endSec > nowSec ? endSec - nowSec : 24 * 3600 - nowSec + endSec;

    return Math.max(diffSec * 1000, 60_000);
  }
};
