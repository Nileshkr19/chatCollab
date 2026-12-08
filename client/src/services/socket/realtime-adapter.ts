import type {
  Message,
  NotificationItem,
  PresenceStatus,
  ReactionSummary,
  Task,
  User,
  UserPreference,
} from "@/types/domain";

/**
 * Mirrors server/src/realtime/websocket.events.js SOCKET_EVENTS.
 */
export interface RealtimeEventMap {
  "message:created": { channelId: string; message: Message };
  "message:updated": { channelId: string; message: Message };
  "message:deleted": { channelId: string; messageId: string; parentId?: string | null };
  "messages:deleted": { channelId: string; messageIds: string[]; deletedCount: number };
  "typing:started": { channelId: string; userId: string };
  "typing:stopped": { channelId: string; userId: string };
  "reaction:added": { channelId: string; messageId: string; reaction: ReactionSummary };
  "reaction:removed": { channelId: string; messageId: string; reaction: ReactionSummary };
  "presence:updated": { workspaceId: string; userId: string; status: PresenceStatus };
  "read_receipt:created": {
    channelId: string;
    userId: string;
    lastReadMessageId: string;
    lastReadAt: string;
  };
  "read_receipt:updated": {
    channelId: string;
    userId: string;
    lastReadMessageId: string;
    lastReadAt: string;
  };
  "notification:created": { notification: NotificationItem; unreadCount?: number };
  "notification:read": { notificationId: string; isRead: boolean; unreadCount: number };
  "notification:all_read": { workspaceId: string | null };
  "notification:deleted": { notificationId: string };
  "user:profile_updated": { user: Partial<User> & { id: string } };
  "user:preferences_updated": { preferences: UserPreference };
  "task:created": { workspaceId: string; channelId: string; task: Task };
  "task:updated": { workspaceId: string; channelId: string; task: Task };
  "task:deleted": { workspaceId: string; channelId: string; taskId: string };
  "task:status_changed": {
    workspaceId: string;
    channelId: string;
    taskId: string;
    toStatus: Task["status"];
  };
}

export type RealtimeEventName = keyof RealtimeEventMap;
export type RealtimeListener<K extends RealtimeEventName> = (
  payload: RealtimeEventMap[K],
) => void;

export interface RealtimeAdapter {
  connect(accessToken: string): void;
  disconnect(): void;
  isConnected(): boolean;
  joinChannel(channelId: string): Promise<{ success: boolean; message?: string }>;
  leaveChannel(channelId: string): Promise<{ success: boolean; message?: string }>;
  emitTypingStart(channelId: string): void;
  emitTypingStop(channelId: string): void;
  subscribe<K extends RealtimeEventName>(
    event: K,
    listener: RealtimeListener<K>,
  ): () => void;
  publishLocal?<K extends RealtimeEventName>(
    event: K,
    payload: RealtimeEventMap[K],
  ): void;
}
