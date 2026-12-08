# chatCollab — Architecture Documentation

> System design, data flows, database responsibilities, real-time events, and background workers verified against `server/src/` and `client/src/`.

## Table of Contents

- [System Overview](#system-overview)
- [Architecture Layers](#architecture-layers)
- [Data Flow](#data-flow)
- [Database Design](#database-design)
- [Real-Time Communication](#real-time-communication)
- [Authentication & Security](#authentication--security)
- [Background Jobs & Cleanup Workers](#background-jobs--cleanup-workers)
- [Implemented vs. Planned](#implemented-vs-planned)

---

## System Overview

chatCollab is a **multi-tenant, real-time team collaboration platform** with a React + TypeScript frontend (`client/`) and a Node.js + Express 5 + Socket.IO backend (`server/`). Persistent relational entities live in PostgreSQL (Prisma), high-volume chat/messaging and permission documents live in MongoDB (Mongoose), and auth tokens, caching, rate limits, presence, and BullMQ queues live in Redis.

### High-Level Architecture Diagram

```text
┌─────────────────────────────────────────────────────────────┐
│                CLIENT (React 19 + TypeScript + Vite 8)      │
│      Zustand Stores | TanStack Query | Socket.IO Client     │
└──────────────────────────────┬──────────────────────────────┘
                               │
                    ┌──────────┴──────────┐
                    │                     │
              REST / Multipart         WebSocket
               HTTP/HTTPS              Socket.IO
                    │                     │
┌───────────────────▼─────────────────────▼───────────────────┐
│                  NODE.JS / EXPRESS 5 SERVER                 │
│  ┌────────────────────────────────────────────────────────┐ │
│  │ Middleware: Helmet | CORS | Morgan | Cookie Parser     │ │
│  │ Auth (protect JWT) | Redis Rate Limiters | Zod Validate│ │
│  └────────────────────────────────────────────────────────┘ │
│  ┌────────────────────────────────────────────────────────┐ │
│  │ Feature Modules: auth | workspace | chat | tasks |     │ │
│  │                  notification | search | user          │ │
│  │ Common:          permission (workspace & channel RBAC) │ │
│  └────────────────────────────────────────────────────────┘ │
│  ┌──────────────────┬──────────────────┬──────────────────┐ │
│  │ Socket.IO Server │ BullMQ Queue &   │ Interval Cleanup │ │
│  │ (JWT + Rooms)    │ Worker (notif.)  │ Workers (60s/1h) │ │
│  └──────────────────┴──────────────────┴──────────────────┘ │
└──────┬──────────────────────┬────────────────────┬──────────┘
       │                      │                    │
┌──────▼──────┐      ┌────────▼────────┐    ┌──────▼──────┐
│  MONGODB    │      │   POSTGRESQL    │    │    REDIS    │
│ (Mongoose)  │      │  (Prisma ORM)   │    │  (ioredis)  │
│ Chat & RBAC │      │ Users/Workspaces│    │ Auth/Cache/ │
│ Documents   │      │ Tasks/Notif.    │    │ Rate/BullMQ │
└─────────────┘      └─────────────────┘    └─────────────┘
       │
       ▼
┌─────────────────────────────────────┐
│ External Services                   │
│ Supabase Storage (Avatars & Files)  │
│ Resend (Transactional Emails)       │
└─────────────────────────────────────┘
```

---

## Architecture Layers

### 1. **Presentation Layer (`client/`)**

- React 19 + strict TypeScript (`vite-plugin-react`, Tailwind CSS v4, Radix UI primitives)
- Axios (`apiClient`) with `withCredentials: true` and single-flight `401` refresh interceptor
- TanStack Query for server-state caching and optimistic mutations
- Zustand (`useAuthStore`, `useWorkspaceStore`, `useUiStore`, `useRealtimeStore`) for client/session UI state
- `socket.io-client` (`SocketIoRealtimeAdapter`) for live updates

### 2. **HTTP & Middleware Layer (`server/src/app.js`)**

Route mounts in `src/app.js`:

- `/api/auth` — Authentication routes (per-endpoint Redis rate limiters on register/login/forgot-password)
- `/api/workspaces` — `apiLimiter` + `protect` + `workspaceRoutes` (plus `/:workspaceId/permissions`)
- `/api/workspaces/:workspaceId/chat` — `chatRoutes` (`chatRateLimiter` + `protect`, mounting channels, members, messages, invitations, attachments, DMs, reactions, read receipts, tasks, presence, and channel permissions)
- `/api/workspaces/:workspaceId/search` — `apiLimiter` + `protect` + `searchRoutes`
- `/api/notifications` — `apiLimiter` + `protect` + `notificationRoutes`
- `/api/users` — `apiLimiter` + `protect` + `userRoutes`
- `GET /health` — Health check (`{ status: "ok" }`)

Note: When `NODE_ENV === "development"`, `apiLimiter` in `src/app.js` and Redis-backed limiters in `src/middleware/rateLimitter.middleware.js` bypass throttling.

Request flow:

```text
Request → Global Middleware (Helmet, CORS, Morgan, JSON/Cookie)
        → Route Limiter & protect (JWT)
        → Membership / Permission Middleware
        → Zod validate Middleware
        → Controller (asyncHandler) → Service → apiResponse / Error Handler
```

### 3. **Service Layer (`server/src/features/*`)**

Dedicated service modules encapsulate business logic, cross-store coordination (Prisma + Mongoose + Redis), authorization checks, BullMQ job enqueueing, and domain errors (`apiError`).

### 4. **Data Access Layer**

```text
Mongoose (MongoDB)                 Prisma ORM (PostgreSQL)
├── Channel                        ├── User
├── ChannelMember                  ├── UserPreference
├── ChannelInvitation              ├── Workspace
├── Message                        ├── WorkspaceMember
├── MessageAttachment              ├── Task
├── Reaction                       ├── TaskAssignment
├── ReadReceipt                    ├── Subtask
├── ChatPermission                 ├── TaskComment
└── WorkspacePermission            ├── TaskActivity
                                   ├── Notification
                                   └── NotificationPreference
```

---

## Data Flow

### Example: Sending a Chat Message or Emoji Reaction

Chat writes are submitted over **REST HTTP** (there is no client-to-server WebSocket message-send event). Socket.IO is used for **server-to-client broadcasts**, room membership, and typing indicators.

```text
1. CLIENT SIDE (HTTP POST)
   → TanStack Query mutation applies optimistic state
   → POST /api/workspaces/:workspaceId/chat/channels/:channelId/messages
     (or POST .../messages/:messageId/reactions with { emoji })

2. SERVER SIDE (Controller & Service)
   → protect verifies Bearer JWT
   → checkWorkspaceMembership & checkChannelMembership validate access
   → checkPermission("messages.send") or checkPermission("reactions.add")
   → Zod validates payload (reactions use Unicode RGI_Emoji regex /^\p{RGI_Emoji}$/v)
   → Persist Message / Reaction in MongoDB (Reaction uses Mongoose transaction)

3. SERVER BROADCASTS (Socket.IO)
   → emitToChannel(channelId, "message:created", { channelId, message })
     or emitToChannel(channelId, "reaction:added", { channelId, messageId, reaction })

4. CLIENT RECEIVES
   → SocketIoRealtimeAdapter receives event in useRealtimeSync
   → Updates TanStack Query infinite message cache directly
```

### Example: Creating a Channel Task

```text
1. CLIENT → POST /api/workspaces/:workspaceId/chat/channels/:channelId/tasks
   { title, description?, priority?, status?, deadline? }

2. MIDDLEWARE
   → protect → checkWorkspaceMembership → checkChannelMembership
   → checkChannelNotRemoved → checkGroupChannel → checkChannelNotArchived
   → checkPermission("tasks.create") → Zod validate

3. SERVICE (task.service.js)
   → Computes concurrency-safe boardPosition in PostgreSQL
   → Creates Task and TaskActivity (TASK_CREATED) via Prisma
   → Emits Socket.IO task:created event
   → Enqueues notifications via BullMQ (when applicable, e.g. assignees/updates)
```

---

## Database Design

### MongoDB (`Mongoose` Models)

- **`Channel`** (`channel.models.js`): `name`, `description`, `avatarUrl`, `type` (`"GROUP" | "DM"`), `dmKey`, `workspaceId`, `createdBy`, `removedBy`, `pinnedMessages` (`ObjectId[]`), `lastMessage` embedded snapshot, `memberCount`, `topic`, `isPrivate`, `isArchived`, `isRemoved`. Memberships live in `ChannelMember`, not embedded on `Channel`.
- **`ChannelMember`** (`channelMember.models.js`): `channelId`, `userId`, `role` (`"ADMIN" | "MANAGER" | "MEMBER"`), `joinedAt`, `invitedBy`, `isMuted`, `mutedUntil`, `isRemoved`, `removedBy`. Unique index on `{ channelId, userId }`.
- **`ChannelInvitation`** (`channelInvitation.models.js`): Channel invite lifecycle (`pending`, `accepted`, `rejected`, `revoked`).
- **`Message`** (`message.models.js`): `channelId`, `senderId`, `content`, `type` (`"TEXT" | "FILE" | "IMAGE" | "VIDEO" | "AUDIO"`), `hasAttachments`, `attachmentCount`, `reactionsCount`, `parentId` (threads), `replyCount`, `isEdited`, `isDeleted`, `deletedAt`, `deletedBy`. Includes partial pagination index, sender history, thread replies, and text search index (`{ channelId: 1, content: "text" }`).
- **`Reaction`** (`reaction.models.js`): Separate collection with `messageId`, `userId`, `emoji` (Unicode string). Unique compound index `{ messageId: 1, userId: 1, emoji: 1 }`.
- **`MessageAttachment`** (`messageAttachment.models.js`): Metadata (`url`, `name`, `size`, `mimeType`, `key`, `fileType`), upload lease (`uploadStatus`, `uploadLeaseExpiresAt`), and Supabase cleanup lease (`storageCleanupStatus`, `cleanupLeaseExpiresAt`).
- **`ReadReceipt`** (`readReceipts.models.js`): `channelId`, `userId`, `lastReadMessageId`, `lastReadAt`, `unreadCount`, `status`. Unique index on `{ channelId, userId }`.
- **`WorkspacePermission` & `ChatPermission`**: Per-workspace configurable role permission matrices cached in Redis.

### PostgreSQL (`prisma/schema.prisma`)

All PostgreSQL models use UUID primary keys (`@id @default(uuid())`):

- **`User`** (`id`, `firstName`, `lastName`, `username`, `email`, `password`, `provider`, `status`, `is_verified`, `avatar_url`, `avatarKey`, `bio`, `title`, `customStatus`, `statusEmoji`, `last_seen`, `deleted_at`) and **`UserPreference`** (`theme`, `messageDensity`, `sidebarCollapsed`, `soundEnabled`, `desktopNotifications`, `enterToSend`, `language`).
- **`Workspace`** (`id`, `name`, `slug`, `logo_url`, `owner_id`, `deleted_at`) and **`WorkspaceMember`** (`workspace_id`, `user_id`, `role`: `OWNER | MANAGER | MEMBER | GUEST`, `is_active`, unique `[workspace_id, user_id]`).
- **`Task`** (`id`, `workspaceId`, `channelId`, `title`, `description`, `status`: `TODO | IN_PROGRESS | REVIEW | DONE`, `priority`: `LOW | MEDIUM | HIGH | CRITICAL`, `createdBy`, `deadline`, `boardPosition`, `completedAt`, `deletedAt`), plus **`TaskAssignment`**, **`Subtask`**, **`TaskComment`**, and **`TaskActivity`**.
- **`Notification`** (7-day `expireAt` default) and **`NotificationPreference`** (`inAppEnabled`, per-event `email*` / `push*` flags, `quietHoursEnabled`, `quietHoursStart`, `quietHoursEnd`, `timezone`).

### Redis (`ioredis`, `src/utils/redisKey.js`)

```text
Auth & Tokens:
├── pending:user:{hashedToken}            → Pending unverified registration (15m TTL)
├── verify:token:{hashedToken}            → Email verification token lookup
├── verify:user:{userId}                  → User verification cooldown/lookup
├── reset:token:{hashedToken}             → Password reset token (15m TTL)
├── reset:user:{userId}                   → Password reset user lookup
└── refresh:{userId}:{tokenId}            → Active refresh token family/session (7d TTL)

Cache & Rate Limiting:
├── rl:{prefix}:{key}                     → rate-limit-redis counters
├── cache:workspace:{workspaceId}
├── cache:workspace:{workspaceId}:members
├── cache:user:{userId}:workspaces
├── cache:channel:{channelId}
├── cache:workspace:{workspaceId}:channels
├── cache:channel:{channelId}:members
├── cache:workspace-permissions:{workspaceId}:{role}
└── cache:permissions:{workspaceId}:{role}

Real-Time Presence & Typing:
├── presence:workspace:{workspaceId}:user:{userId} → Redis Set of active socket IDs (websocket.presence.js)
├── presence:{workspaceId}:{userId}                → 30s presence cache (userPresence.service.js)
└── typing:{channelId}:{userId}                    → Typing key pattern
```

---

## Real-Time Communication

### Socket.IO Events (`src/realtime/websocket.events.js` & `websocket.handlers.js`)

#### Client → Server

| Event | Payload | Purpose |
| --- | --- | --- |
| `channel:join` | `{ channelId }` | Verify channel membership and join `channel:<channelId>` room (returns `{ success, message }` ack) |
| `channel:leave` | `{ channelId }` | Leave `channel:<channelId>` room and stop typing timer |
| `typing:started` | `{ channelId }` | Broadcast `typing:started` to `channel:<channelId>` with `5s` server auto-stop timeout |
| `typing:stopped` | `{ channelId }` | Clear typing timer and broadcast `typing:stopped` |

#### Server → Client

- **Chat & DMs**: `dm:created`, `message:created`, `message:updated`, `message:deleted`, `messages:deleted`, `reaction:added`, `reaction:removed`, `read_receipt:created`, `read_receipt:updated`, `typing:started`, `typing:stopped`, `presence:updated`
- **Tasks**: `task:created`, `task:updated`, `task:deleted`, `task:assignee_added`, `task:assignee_removed`, `task:status_changed`, `task:comment_created`, `task:board_updated`
- **Notifications & Users**: `notification:created`, `notification:read`, `notification:all_read`, `notification:deleted`, `user:profile_updated`, `user:preferences_updated`

### Connection Lifecycle (`src/realtime/websocket.server.js`)

1. Client connects via `socket.io-client` passing `auth: { token: accessToken }` and `withCredentials: true`.
2. `authenticateWebSocket` (`websocket.auth.js`) verifies the JWT access token from `socket.handshake.auth?.token`.
3. Server joins `user:<userId>`, and `registerPresence` (`websocket.presence.js`) joins `workspace:<workspaceId>` for all active workspaces, adding `socket.id` to `presence:workspace:<workspaceId>:user:<userId>` and emitting `presence:updated` (`"online"`) on first connection.
4. On active channel navigation, client emits `channel:join`; on disconnect, `unregisterPresence` removes `socket.id` and emits `"offline"` when no sockets remain.

---

## Authentication & Security

### Registration, Login & Refresh Flow

1. **Register (`POST /api/auth/register`)**: Hashes password with `bcryptjs` and stores pending registration data in Redis (`pending:user:<hashedToken>`, `15m` TTL). In `NODE_ENV === "development"`, logs the verification URL to console; otherwise sends an email via Resend.
2. **Verify Email (`POST /api/auth/verify-email`)**: Consumes Redis pending record, creates the `User` row in PostgreSQL, issues `accessToken` (`15m` default) in JSON and `refreshToken` (`7d` default) in Redis + `httpOnly` cookie (`sameSite: "strict"`, `path: "/api/auth/refresh-token"`, `secure` in production).
3. **Login (`POST /api/auth/login`)**: Verifies credentials (`bcryptjs`), stores refresh token in Redis (`refresh:<userId>:<tokenId>`), sets the `refreshToken` `httpOnly` cookie, and returns `{ user, accessToken }`.
4. **Protected Requests**: Clients send `Authorization: Bearer <accessToken>`; `protect` (`auth.middleware.js`) verifies the JWT signature and attaches `req.user`. On `401`, `client/` triggers a single-flight `POST /api/auth/refresh-token` cookie rotation before retrying.

### Role-Based Access Control (RBAC)

- **Workspace Roles (`WorkspaceRole` in Prisma)**: `OWNER`, `MANAGER`, `MEMBER`, `GUEST`
  - `OWNER` has full workspace privileges (rename/delete workspace, transfer ownership, manage workspace and chat permission matrices).
  - `WorkspacePermission` (MongoDB, `WORKSPACE_ROLES = ["MANAGER", "MEMBER"]` in `permission.constants.js`) configures `channels` (`create`, `edit`, `delete`, `archive`) and `channelMembers` (`invite`, `canRemove`, `manageRoles`).
- **Channel Roles (`ChannelMember.role` in MongoDB)**: `ADMIN`, `MANAGER`, `MEMBER`
  - `ChatPermission` (MongoDB) configures `messages`, `attachments`, `channelMembers`, `moderation`, `reactions`, `threads`, and `tasks` permissions per channel role. Workspace `OWNER` bypasses channel-level permission checks via `permission.middleware.js`.

---

## Background Jobs & Cleanup Workers

Initialized in `src/server.js` with graceful shutdown handlers:

1. **BullMQ Notification Queue (`src/features/notification/notification.queue.js`)**:
   - Queue name: `notifications` (concurrency: `5`, attempts: `5`, exponential backoff starting at `5000ms`).
   - Job types: `dispatch-notification` (creates notification records, broadcasts `notification:created` via Socket.IO, schedules email) and `send-email` (delivers email via Resend honoring user preferences & quiet hours).
2. **Attachment Cleanup Worker (`src/features/chat/messageAttachment/messageAttachment.cleanup.js`)**:
   - Interval: every `60s`, batch size `50`, atomic `5m` claim lease (`cleanupLeaseExpiresAt`).
   - Recovers stalled `UPLOADING` records past `uploadLeaseExpiresAt` and deletes soft-deleted attachment objects from Supabase Storage.
3. **Notification Cleanup Worker (`src/features/notification/notification.cleanup.js`)**:
   - Runs on startup and every `1h`, deleting notifications whose 7-day `expireAt` timestamp has passed.

---

## Implemented vs. Planned

| Capability | Status | Notes |
| --- | --- | --- |
| Auth (JWT + refresh rotation, verify email, password reset) | **Implemented** | OAuth providers (`GOOGLE`, `GITHUB` in Prisma enum) have no backend routes yet |
| Workspaces, members, configurable workspace/channel permissions | **Implemented** | `WorkspacePermission` currently stores configurable rules for `MANAGER` and `MEMBER` (`GUEST` uses defaults) |
| Channels, DMs, threads, pins, Unicode reactions, attachments, read receipts | **Implemented** | File/avatar storage uses Supabase Storage |
| Channel-scoped Tasks & Kanban board (`TODO`/`IN_PROGRESS`/`REVIEW`/`DONE`) | **Implemented** | Scoped to `GROUP` channels; no workspace-wide `/tasks` endpoint yet |
| Notifications + preferences + quiet hours + BullMQ email dispatch | **Implemented** | `inApp` & Resend email implemented; push notification transport is preference-only (`push*` flags) |
| Workspace global search (`messages`, `files`, `channels`, `dms`, `users`) | **Implemented** | Global task search (`type=tasks`) is not yet implemented |
| React 19 + TypeScript + Vite 8 frontend (`client/`) | **Implemented** | Integrated directly with Express REST API and Socket.IO |
| Socket.IO Redis adapter for multi-instance horizontal scaling | **Planned** | Single-instance `Socket.IO` server currently |
| Deadline reminder jobs, analytics dashboard & audit log UI | **Planned** | Not implemented |
