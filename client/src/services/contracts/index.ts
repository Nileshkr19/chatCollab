import type {
  Channel,
  ChannelInvitation,
  ChannelMember,
  ChannelRole,
  DirectMessageConversation,
  GlobalSearchResponse,
  GlobalSearchType,
  Message,
  MessageAttachment,
  MessageCursor,
  MessagePage,
  NotificationItem,
  NotificationPreference,
  PublicUser,
  ReactionSummary,
  Subtask,
  Task,
  TaskActivity,
  TaskBoard,
  TaskComment,
  TaskPriority,
  TaskStatus,
  User,
  UserPreference,
  Workspace,
  WorkspaceMember,
  WorkspaceRole,
} from "@/types/domain";
import type {
  ChannelPermissionMatrix,
  WorkspacePermissionMatrix,
} from "@/constants/permissions";

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  password: string;
}

export interface AuthSession {
  user: User;
  accessToken: string;
}

export interface AuthService {
  login(input: LoginInput): Promise<AuthSession>;
  register(input: RegisterInput): Promise<{ message: string }>;
  verifyEmail(input: { token: string; email: string }): Promise<AuthSession>;
  forgotPassword(email: string): Promise<{ message: string }>;
  resendForgotPasswordEmail(email: string): Promise<{ message: string }>;
  resetPassword(input: {
    token: string;
    email: string;
    password: string;
  }): Promise<{ message: string }>;
  refreshSession(): Promise<{ accessToken: string }>;
  logout(): Promise<void>;
  logoutAll(): Promise<void>;
  getMe(): Promise<User>;
}

export interface WorkspaceService {
  getUserWorkspaces(): Promise<Workspace[]>;
  getWorkspace(workspaceId: string): Promise<Workspace>;
  createWorkspace(input: { name: string; logo_url?: string | null }): Promise<Workspace>;
  updateWorkspace(
    workspaceId: string,
    input: { name?: string; logo_url?: string | null },
  ): Promise<Workspace>;
  deleteWorkspace(workspaceId: string): Promise<void>;
  leaveWorkspace(workspaceId: string): Promise<void>;
  transferOwnership(workspaceId: string, newOwnerId: string): Promise<void>;
  getWorkspacePermissions(
    workspaceId: string,
  ): Promise<Record<Exclude<WorkspaceRole, "OWNER">, WorkspacePermissionMatrix>>;
  updateWorkspacePermissions(
    workspaceId: string,
    role: Exclude<WorkspaceRole, "OWNER">,
    permissions: Partial<WorkspacePermissionMatrix>,
  ): Promise<WorkspacePermissionMatrix>;
}

export interface MemberService {
  getWorkspaceMembers(workspaceId: string): Promise<WorkspaceMember[]>;
  inviteWorkspaceMember(
    workspaceId: string,
    input: { email: string; role: "MANAGER" | "MEMBER" },
  ): Promise<WorkspaceMember>;
  updateWorkspaceMemberRole(
    workspaceId: string,
    userId: string,
    role: "MANAGER" | "MEMBER",
  ): Promise<WorkspaceMember>;
  removeWorkspaceMember(workspaceId: string, userId: string): Promise<void>;
}

export interface ChannelService {
  getWorkspaceChannels(workspaceId: string): Promise<Channel[]>;
  getChannel(workspaceId: string, channelId: string): Promise<Channel>;
  createChannel(
    workspaceId: string,
    input: {
      name: string;
      description?: string;
      topic?: string;
      isPrivate?: boolean;
      avatarUrl?: string;
    },
  ): Promise<Channel>;
  updateChannel(
    workspaceId: string,
    channelId: string,
    input: {
      name?: string;
      description?: string;
      topic?: string;
      isPrivate?: boolean;
      avatarUrl?: string;
    },
  ): Promise<Channel>;
  archiveChannel(workspaceId: string, channelId: string): Promise<Channel>;
  unarchiveChannel(workspaceId: string, channelId: string): Promise<Channel>;
  deleteChannel(workspaceId: string, channelId: string): Promise<void>;
  getChannelMembers(workspaceId: string, channelId: string): Promise<ChannelMember[]>;
  addChannelMember(
    workspaceId: string,
    channelId: string,
    targetUserId: string,
  ): Promise<ChannelMember>;
  removeChannelMember(
    workspaceId: string,
    channelId: string,
    targetUserId: string,
  ): Promise<void>;
  updateChannelMemberRole(
    workspaceId: string,
    channelId: string,
    targetUserId: string,
    newRole: ChannelRole,
  ): Promise<ChannelMember>;
  leaveChannel(workspaceId: string, channelId: string): Promise<void>;
  getChannelInvitations(
    workspaceId: string,
    channelId: string,
    status?: ChannelInvitation["status"],
  ): Promise<ChannelInvitation[]>;
  createChannelInvitation(
    workspaceId: string,
    channelId: string,
    invitedUserId: string,
  ): Promise<ChannelInvitation>;
  acceptChannelInvitation(
    workspaceId: string,
    channelId: string,
    invitationId: string,
  ): Promise<ChannelMember>;
  rejectChannelInvitation(
    workspaceId: string,
    channelId: string,
    invitationId: string,
  ): Promise<ChannelInvitation>;
  revokeChannelInvitation(
    workspaceId: string,
    channelId: string,
    invitationId: string,
  ): Promise<ChannelInvitation>;
  getChannelPermissions(
    workspaceId: string,
  ): Promise<Record<ChannelRole, ChannelPermissionMatrix>>;
}

export interface SendMessageInput {
  content: string;
  type?: Message["type"];
  parentId?: string | null;
}

export interface MessageService {
  getMessages(
    workspaceId: string,
    channelId: string,
    cursor?: MessageCursor | null,
    limit?: number,
  ): Promise<MessagePage>;
  sendMessage(
    workspaceId: string,
    channelId: string,
    input: SendMessageInput,
  ): Promise<Message>;
  editMessage(
    workspaceId: string,
    channelId: string,
    messageId: string,
    content: string,
  ): Promise<Message>;
  deleteMessage(
    workspaceId: string,
    channelId: string,
    messageId: string,
  ): Promise<void>;
  addReaction(
    workspaceId: string,
    channelId: string,
    messageId: string,
    emoji: string,
  ): Promise<ReactionSummary>;
  removeOwnReaction(
    workspaceId: string,
    channelId: string,
    messageId: string,
    emoji: string,
  ): Promise<void>;
  getPinnedMessages(workspaceId: string, channelId: string): Promise<Message[]>;
  pinMessage(workspaceId: string, channelId: string, messageId: string): Promise<void>;
  unpinMessage(workspaceId: string, channelId: string, messageId: string): Promise<void>;
  getThreadReplies(
    workspaceId: string,
    channelId: string,
    parentMessageId: string,
    cursor?: MessageCursor | null,
  ): Promise<MessagePage>;
}

export interface AttachmentService {
  uploadAttachment(
    workspaceId: string,
    channelId: string,
    messageId: string,
    file: File,
    onProgress?: (percent: number) => void,
    signal?: AbortSignal,
  ): Promise<MessageAttachment>;
  getMessageAttachments(
    workspaceId: string,
    channelId: string,
    messageId: string,
  ): Promise<MessageAttachment[]>;
  getChannelAttachments(
    workspaceId: string,
    channelId: string,
    fileType?: MessageAttachment["fileType"],
  ): Promise<MessageAttachment[]>;
  deleteAttachment(
    workspaceId: string,
    channelId: string,
    attachmentId: string,
  ): Promise<void>;
}

export interface DirectMessageService {
  getConversations(
    workspaceId: string,
    search?: string,
  ): Promise<DirectMessageConversation[]>;
  getConversation(
    workspaceId: string,
    channelId: string,
  ): Promise<DirectMessageConversation>;
  createOrGetConversation(
    workspaceId: string,
    targetUserId: string,
  ): Promise<DirectMessageConversation>;
}

export interface NotificationService {
  getNotifications(params?: {
    workspaceId?: string;
    unread?: boolean;
    type?: string;
    limit?: number;
  }): Promise<{ notifications: NotificationItem[]; unreadCount: number }>;
  getUnreadCount(workspaceId?: string): Promise<number>;
  markAsRead(notificationId: string, isRead?: boolean): Promise<NotificationItem>;
  markAllAsRead(workspaceId?: string): Promise<void>;
  deleteNotification(notificationId: string): Promise<void>;
  getNotificationPreferences(): Promise<NotificationPreference>;
  updateNotificationPreferences(
    input: Partial<NotificationPreference>,
  ): Promise<NotificationPreference>;
}

export interface TaskFilterInput {
  channelId?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  assignedTo?: string;
  search?: string;
}

export interface TaskService {
  listTasks(workspaceId: string, filters?: TaskFilterInput): Promise<Task[]>;
  getTaskBoard(
    workspaceId: string,
    channelId: string,
    filters?: Omit<TaskFilterInput, "channelId" | "status">,
  ): Promise<TaskBoard>;
  getTask(workspaceId: string, channelId: string, taskId: string): Promise<Task>;
  createTask(
    workspaceId: string,
    channelId: string,
    input: {
      title: string;
      description?: string | null;
      status?: TaskStatus;
      priority?: TaskPriority;
      deadline?: string | null;
      assigneeIds?: string[];
    },
  ): Promise<Task>;
  updateTask(
    workspaceId: string,
    channelId: string,
    taskId: string,
    input: Partial<{
      title: string;
      description: string | null;
      status: TaskStatus;
      priority: TaskPriority;
      deadline: string | null;
      boardPosition: number;
    }>,
  ): Promise<Task>;
  deleteTask(workspaceId: string, channelId: string, taskId: string): Promise<void>;
  addAssignee(
    workspaceId: string,
    channelId: string,
    taskId: string,
    userId: string,
  ): Promise<Task>;
  removeAssignee(
    workspaceId: string,
    channelId: string,
    taskId: string,
    userId: string,
  ): Promise<Task>;
  createSubtask(
    workspaceId: string,
    channelId: string,
    taskId: string,
    input: { title: string; description?: string | null },
  ): Promise<Subtask>;
  updateSubtask(
    workspaceId: string,
    channelId: string,
    taskId: string,
    subtaskId: string,
    input: Partial<{ title: string; description: string | null; completed: boolean }>,
  ): Promise<Subtask>;
  deleteSubtask(
    workspaceId: string,
    channelId: string,
    taskId: string,
    subtaskId: string,
  ): Promise<void>;
  listComments(
    workspaceId: string,
    channelId: string,
    taskId: string,
  ): Promise<TaskComment[]>;
  createComment(
    workspaceId: string,
    channelId: string,
    taskId: string,
    content: string,
  ): Promise<TaskComment>;
  listActivity(
    workspaceId: string,
    channelId: string,
    taskId: string,
  ): Promise<TaskActivity[]>;
}

export interface SearchService {
  searchWorkspace(
    workspaceId: string,
    params: {
      q: string;
      type?: GlobalSearchType;
      limit?: number;
      offset?: number;
      channelId?: string;
    },
    signal?: AbortSignal,
  ): Promise<GlobalSearchResponse>;
}

export interface ProfileService {
  getMyProfile(): Promise<User>;
  getPublicProfile(userId: string): Promise<PublicUser>;
  updateMyProfile(
    input: Partial<{
      firstName: string;
      lastName: string;
      username: string;
      bio: string | null;
      title: string | null;
      customStatus: string | null;
      statusEmoji: string | null;
    }>,
  ): Promise<User>;
  uploadAvatar(file: File): Promise<User>;
  removeAvatar(): Promise<User>;
  changePassword(input: {
    currentPassword: string;
    newPassword: string;
  }): Promise<{ message: string }>;
  getPreferences(): Promise<UserPreference>;
  updatePreferences(input: Partial<UserPreference>): Promise<UserPreference>;
}
