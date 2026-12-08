export type UserStatus = "ACTIVE" | "INACTIVE" | "BANNED";
export type AuthProvider = "LOCAL" | "GOOGLE" | "GITHUB";
export type WorkspaceRole = "OWNER" | "MANAGER" | "MEMBER" | "GUEST";
export type ChannelRole = "ADMIN" | "MANAGER" | "MEMBER";
export type ChannelType = "GROUP" | "DM";
export type MessageType = "TEXT" | "FILE" | "IMAGE" | "VIDEO" | "AUDIO";
export type AttachmentFileType = "IMAGE" | "VIDEO" | "AUDIO" | "DOCUMENT" | "OTHER";
export type PresenceStatus = "online" | "offline";
export type ThemePreference = "SYSTEM" | "LIGHT" | "DARK";
export type MessageDensity = "COMFORTABLE" | "COMPACT";
export type TaskStatus = "TODO" | "IN_PROGRESS" | "REVIEW" | "DONE";
export type TaskPriority = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export interface PublicUser {
  id: string;
  firstName: string;
  lastName: string;
  username: string;
  avatar_url: string | null;
  bio: string | null;
  title: string | null;
  customStatus: string | null;
  statusEmoji: string | null;
  last_seen: string | null;
}

export interface User extends PublicUser {
  email: string;
  provider: AuthProvider;
  status: UserStatus;
  is_verified: boolean;
  created_at: string;
  updated_at?: string;
}

export interface UserPreference {
  id?: string;
  userId?: string;
  theme: ThemePreference;
  messageDensity: MessageDensity;
  sidebarCollapsed: boolean;
  soundEnabled: boolean;
  desktopNotifications: boolean;
  enterToSend: boolean;
  language: string;
  updatedAt?: string;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  owner_id: string;
  role: WorkspaceRole;
  joined_at?: string;
  created_at: string;
  memberCount?: number;
}

export interface WorkspaceMember {
  id: string;
  workspace_id: string;
  user_id: string;
  role: WorkspaceRole;
  joined_at: string;
  invited_by: string | null;
  is_active: boolean;
  user: PublicUser & { email?: string };
}

export interface ChannelLastMessage {
  messageId: string;
  content: string;
  senderId: string | null;
  sentAt: string | null;
}

export interface Channel {
  _id: string;
  name: string;
  description: string;
  avatarUrl: string | null;
  type: ChannelType;
  workspaceId: string;
  createdBy: string;
  pinnedMessages?: string[];
  lastMessage: ChannelLastMessage | null;
  memberCount: number;
  topic: string | null;
  isPrivate: boolean;
  isArchived: boolean;
  isRemoved: boolean;
  unreadCount?: number;
  isMember?: boolean;
  currentRole?: ChannelRole | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface ChannelMember {
  _id: string;
  channelId: string;
  userId: string;
  role: ChannelRole;
  isRemoved?: boolean;
  isMuted?: boolean;
  isBanned?: boolean;
  user?: PublicUser;
}

export interface ChannelInvitation {
  _id: string;
  channelId: string;
  workspaceId: string;
  invitedBy: string;
  invitedUserId: string;
  status: "PENDING" | "ACCEPTED" | "REJECTED" | "REVOKED";
  channelName?: string;
  invitedByUser?: PublicUser;
  invitedUser?: PublicUser;
  createdAt: string;
}

export interface MessageCursor {
  _id: string;
  createdAt: string;
}

export interface MessageAttachment {
  _id: string;
  messageId: string;
  channelId: string;
  workspaceId: string;
  uploadedBy: string;
  url: string;
  name: string;
  size: number;
  mimeType: string;
  fileType: AttachmentFileType;
  uploadStatus: "PENDING" | "COMPLETED" | "FAILED";
  createdAt: string;
}

export interface ReactionSummary {
  emoji: string;
  count: number;
  userIds: string[];
  reactedByMe: boolean;
}

export interface Message {
  _id: string;
  channelId: string;
  senderId: string;
  sender?: PublicUser;
  content: string;
  type: MessageType;
  hasAttachments: boolean;
  attachmentCount: number;
  attachments?: MessageAttachment[];
  reactionsCount: number;
  reactions?: ReactionSummary[];
  parentId: string | null;
  replyCount: number;
  isEdited: boolean;
  isDeleted: boolean;
  createdAt: string;
  updatedAt: string;
  clientStatus?: "sending" | "sent" | "failed";
  clientTempId?: string;
}

export interface MessagePage {
  messages: Message[];
  nextCursor: MessageCursor | null;
}

export interface DirectMessageConversation {
  _id: string;
  workspaceId: string;
  type: "DM";
  lastMessage: ChannelLastMessage | null;
  participant: PublicUser;
  unreadCount: number;
  presence?: PresenceStatus;
  updatedAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  workspaceId: string | null;
  actorId: string | null;
  type: string;
  title: string;
  content: string | null;
  entityType: string | null;
  entityId: string | null;
  metadata: Record<string, unknown> | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationPreference {
  inAppEnabled: boolean;
  emailTaskAssigned: boolean;
  emailTaskUpdated: boolean;
  emailMessageMention: boolean;
  emailChannelInvite: boolean;
  emailDirectMessage: boolean;
  emailWorkspaceInvite: boolean;
  pushTaskAssigned: boolean;
  pushMessageMention: boolean;
  pushDirectMessage: boolean;
  pushMessageReply: boolean;
  pushChannelInvite: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart: number | null;
  quietHoursEnd: number | null;
  timezone: string;
}

export interface Subtask {
  id: string;
  taskId: string;
  title: string;
  description: string | null;
  completed: boolean;
  completedAt: string | null;
  createdAt: string;
}

export interface TaskComment {
  id: string;
  taskId: string;
  userId: string;
  user?: PublicUser;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface TaskActivity {
  id: string;
  taskId: string;
  actorId: string | null;
  actor?: PublicUser | null;
  type: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface TaskAssignee {
  id: string;
  taskId: string;
  userId: string;
  assignedBy: string;
  assignedAt: string;
  user: PublicUser;
}

export interface Task {
  id: string;
  workspaceId: string;
  channelId: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  createdBy: string;
  creator?: PublicUser;
  deadline: string | null;
  boardPosition: number;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  assignments: TaskAssignee[];
  subtasks: Subtask[];
  completionPercentage?: number;
  commentCount?: number;
  subtaskCount?: number;
  _count?: {
    comments: number;
    subtasks: number;
  };
}

export interface TaskBoard {
  TODO: Task[];
  IN_PROGRESS: Task[];
  REVIEW: Task[];
  DONE: Task[];
}

export type GlobalSearchType =
  | "all"
  | "messages"
  | "files"
  | "channels"
  | "dms"
  | "users"
  | "tasks";

export interface SearchSection<T> {
  items: T[];
  total: number;
  hasMore: boolean;
}

export interface GlobalSearchResponse {
  query: string;
  type: GlobalSearchType;
  limit: number;
  offset: number;
  results: {
    messages?: SearchSection<Message & { channel?: Partial<Channel> | null }>;
    files?: SearchSection<MessageAttachment & { channel?: Partial<Channel> | null }>;
    channels?: SearchSection<Channel>;
    dms?: SearchSection<DirectMessageConversation>;
    users?: SearchSection<{ role: WorkspaceRole; user: PublicUser }>;
    /** Mock-only until backend global search adds task indexing */
    tasks?: SearchSection<Task>;
  };
}
