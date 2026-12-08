# chatCollab — Server

Backend API and real-time WebSocket server for **chatCollab**, a multi-tenant team collaboration platform combining real-time channels and direct messaging, workspace RBAC and configurable permissions, channel-scoped Kanban task tracking, global search, file/avatar storage, and background notification delivery.

**📚 Documentation Navigation:**

- 🏗️ [System Architecture](./ARCHITECTURE.md) — System design, data flows, database design, and background workers
- 👤 [Authentication](./src/features/auth/README.md) — Registration, login, JWT tokens, email verification, password reset
- 👥 [Workspaces](./src/features/workspace/README.md) — Multi-tenant teams, invitations, roles, ownership transfer
- 💬 [Chat](./src/features/chat/README.md) — Channels, DMs, messages, threads, attachments, reactions, read receipts, presence
- 📋 [Tasks](./src/features/tasks/README.md) — Channel-scoped tasks, Kanban board, subtasks, comments, activity log
- 🔔 [Notifications](./src/features/notification/README.md) — In-app bell, preferences, quiet hours, email delivery via BullMQ

---

## Features

### 👤 Authentication
- JWT access & refresh token authentication (`bcryptjs` password hashing)
- Redis-staged email verification (`pending:user:*`), password reset flows, and Redis-backed refresh token rotation (`httpOnly` cookie)
- Single-session logout and logout-all-devices

### 👥 Workspaces & Permissions
- Multi-tenant workspaces with role hierarchy (`OWNER`, `MANAGER`, `MEMBER`, `GUEST`)
- Member invitations, role updates, and ownership transfer
- Configurable workspace and per-channel permissions cached in Redis and stored in MongoDB

### 💬 Real-Time Chat
- Group channels (public/private, archived/removed states) and 1-to-1 direct messages (`DM`)
- REST message & Unicode `RGI_Emoji` reaction endpoints paired with Socket.IO real-time broadcasts, threaded replies, pinning, editing, and soft deletion
- File/media attachments stored in Supabase Storage with magic-byte inspection (`file-type`) and lease-based orphan cleanup workers
- Read receipts, typing indicators (`5s` server auto-stop), and Redis-backed user presence

### 📋 Tasks & Kanban Board
- Channel-scoped tasks (`GROUP` channels only) with statuses (`TODO`, `IN_PROGRESS`, `REVIEW`, `DONE`), priorities (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`), and deadlines
- Kanban board view (`GET /board`) with concurrency-safe `boardPosition` ordering
- Multiple assignees (validated against active channel/workspace/user membership), subtasks with automatic `completionPercentage`, soft-deletable comments, and `TaskActivity` audit history
- Real-time `task:*` Socket.IO broadcasts and task assignment/update/completion notifications

### 🔔 Notifications & Background Jobs
- In-app notification feed, unread count tracking, read/mark-all-read, and 7-day TTL cleanup (`1h` worker)
- User preferences (`inAppEnabled`, per-event email/push flags, timezone-aware quiet hours)
- Redis + BullMQ `notifications` queue for async dispatch and transactional email delivery via Resend

### 🔍 Global Search & User Profiles
- Workspace-scoped global search across messages, files, channels, DMs, and users (`/api/workspaces/:workspaceId/search`)
- User profile updates, password changes, Supabase avatar uploads, and UI preferences (`/api/users`)

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Runtime & Framework** | Node.js (ESM), Express 5 |
| **Real-Time** | Socket.IO |
| **PostgreSQL + ORM** | Neon / PostgreSQL, Prisma ORM (`@prisma/client` + `@prisma/adapter-pg`) |
| **MongoDB + ODM** | MongoDB, Mongoose |
| **Cache, Presence & Queues** | Redis (`ioredis`), BullMQ, `rate-limit-redis` |
| **Validation & Security** | Zod, Helmet, CORS, Express Rate Limit, JWT, bcryptjs |
| **Storage & Email** | Supabase Storage (`@supabase/supabase-js`), Multer, Resend |
| **Logging** | Winston, Morgan |

---

## Project Structure

```text
server/
├── ARCHITECTURE.md                  # System architecture overview
├── prisma/
│   ├── schema.prisma                # PostgreSQL schema (Users, Workspaces, Tasks, Notifications)
│   └── migrations/                  # Prisma migration history
├── prisma.config.js                 # Prisma CLI configuration
├── scripts/
│   └── migration/                   # Maintenance / data migration scripts
├── src/
│   ├── app.js                       # Express app, middleware, API route mounting & error handler
│   ├── server.js                    # HTTP server, DB/Redis bootstrap, Socket.IO & BullMQ workers
│   ├── path-alias-loader.js         # Node ESM path alias loader (@config, @features, @common, ...)
│   ├── common/
│   │   └── permission/              # Configurable workspace & channel permission models/middleware
│   ├── config/
│   │   ├── connectMongoDB.js        # MongoDB connection
│   │   ├── connectPostgres.js       # PostgreSQL + Prisma client setup
│   │   ├── connectRedis.js          # Redis client initialization
│   │   └── storage.js               # Supabase storage client & upload/delete helpers
│   ├── features/
│   │   ├── auth/                    # Authentication & tokens
│   │   ├── chat/                    # Channels, DMs, messages, attachments, reactions, read receipts, presence
│   │   ├── notification/            # Notifications, preferences, BullMQ queue & cleanup worker
│   │   ├── search/                  # Workspace-scoped global search
│   │   ├── tasks/                   # Tasks, Kanban board, assignments, subtasks, comments, activity & tests
│   │   ├── user/                    # Profiles, avatars & UI preferences
│   │   └── workspace/               # Workspaces & membership management
│   ├── middleware/
│   │   ├── rateLimitter.middleware.js # Redis-backed per-route rate limiters
│   │   └── validate.middleware.js     # Zod request validation middleware
│   ├── realtime/
│   │   ├── websocket.server.js      # Socket.IO server initialization
│   │   ├── websocket.auth.js        # Socket JWT authentication
│   │   ├── websocket.access.js      # Channel access verification & revocation
│   │   ├── websocket.handlers.js    # channel:join, channel:leave, typing:started, typing:stopped
│   │   ├── websocket.events.js      # Server broadcast event constants & room emitters
│   │   ├── websocket.presence.js    # Online/offline Socket.IO presence hooks
│   │   ├── websocket.rooms.js       # workspace:<id>, channel:<id>, user:<id> room helpers
│   │   └── websocket.helper.js      # Room membership helpers
│   └── utils/                       # apiError, apiResponse, asyncHandler, cache, jwt, logger, sendEmail, etc.
├── package.json
└── README.md
```

---

## Getting Started

### Prerequisites

- **Node.js 20+** (tested on Node v24 with ESM loader)
- **PostgreSQL** (e.g. [Neon](https://neon.tech))
- **MongoDB** (local or [MongoDB Atlas](https://www.mongodb.com/atlas))
- **Redis** (local or [Upstash](https://upstash.com))
- **Supabase** project buckets (for avatars and chat attachments) & **Resend** API key (for transactional emails)

### 1. Clone the repository

```bash
git clone https://github.com/Nileshkr19/chatCollab.git
cd chatCollab
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file in `server/` with the variables below:

| Variable | Required | Description |
|---|---|---|
| `PORT` | No | HTTP server port (default `3000`; set `5000` if matching client `.env.development`) |
| `NODE_ENV` | No | `development` or `production` (`development` bypasses rate limiters and logs verification/reset URLs) |
| `DATABASE_URL` | Yes | PostgreSQL connection string for Prisma |
| `MONGODB_URI` | Yes | MongoDB connection string |
| `REDIS_URL` | Yes | Redis connection URI |
| `JWT_ACCESS_TOKEN` | Yes | Secret used to sign/verify JWT access tokens |
| `JWT_ACCESS_TOKEN_EXPIRATION` | No | Access token TTL (default `15m`) |
| `JWT_REFRESH_TOKEN` | Yes | Secret used to sign/verify JWT refresh tokens |
| `JWT_REFRESH_TOKEN_EXPIRATION` | No | Refresh token TTL (default `7d`) |
| `CLIENT_URL` | No | Allowed CORS origin for API & Socket.IO (default `http://localhost:5173`) |
| `FRONTEND_URL` | No | Frontend base URL used in email verification/reset links |
| `RESEND_API_KEY` | Yes* | Resend API key for email delivery (*logged to console in `NODE_ENV=development` for auth emails) |
| `EMAIL_FROM` | No | Sender address for outgoing emails |
| `SUPABASE_URL` | Yes | Supabase project URL for object storage |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Supabase service-role key for uploads/deletions |
| `SUPABASE_AVATARS_BUCKET` | No | Bucket name for user avatars |
| `SUPABASE_ATTACHMENTS_BUCKET` | No | Bucket name for chat attachments |

### 4. Generate Prisma client & sync PostgreSQL schema

```bash
npx prisma validate
npx prisma generate
npx prisma db push
```

### 5. Start the server

```bash
npm run dev
```

The server starts on `http://localhost:3000` (or your configured `PORT`). Health check: `GET /health`.

---

## Database Overview

### PostgreSQL (Prisma)
- `User`, `UserPreference`
- `Workspace`, `WorkspaceMember`
- `Task`, `TaskAssignment`, `Subtask`, `TaskComment`, `TaskActivity`
- `Notification`, `NotificationPreference`

### MongoDB (Mongoose)
- `Channel`, `ChannelMember`, `ChannelInvitation`
- `Message`, `MessageAttachment`, `Reaction`, `ReadReceipt`
- `ChatPermission`, `WorkspacePermission`

### Redis Key Patterns (`src/utils/redisKey.js` & `websocket.presence.js`)
- `refresh:{userId}:{tokenId}`, `pending:user:{hashedToken}`, `verify:token:{hashedToken}`, `verify:user:{userId}`, `reset:token:{hashedToken}`, `reset:user:{userId}`
- `cache:workspace:{workspaceId}`, `cache:workspace:{workspaceId}:members`, `cache:user:{userId}:workspaces`, `cache:channel:{channelId}`, `cache:workspace:{workspaceId}:channels`, `cache:channel:{channelId}:members`, `cache:permissions:{workspaceId}:{role}`, `cache:workspace-permissions:{workspaceId}:{role}`
- `presence:workspace:{workspaceId}:user:{userId}` (Socket.IO connection set), `presence:{workspaceId}:{userId}` (30s HTTP presence cache), `typing:{channelId}:{userId}`, `rl:{prefix}:{key}`

---

## API Overview

Base route mounts in [`src/app.js`](./src/app.js):

```text
GET    /health

# Authentication
POST   /api/auth/register
POST   /api/auth/login
POST   /api/auth/refresh-token
POST   /api/auth/logout
POST   /api/auth/logout-all
POST   /api/auth/verify-email
POST   /api/auth/forgot-password
POST   /api/auth/resend-forgot-password-email?email=
POST   /api/auth/reset-password
GET    /api/auth/me

# Users & Preferences
GET    /api/users/me
PATCH  /api/users/me
PATCH  /api/users/me/password
POST   /api/users/me/avatar
DELETE /api/users/me/avatar
GET    /api/users/me/preferences
PATCH  /api/users/me/preferences
GET    /api/users/:userId

# Workspaces, Members, Permissions & Search
POST   /api/workspaces
GET    /api/workspaces
GET    /api/workspaces/:workspaceId
PATCH  /api/workspaces/:workspaceId
DELETE /api/workspaces/:workspaceId
GET    /api/workspaces/:workspaceId/members
POST   /api/workspaces/:workspaceId/members/invite
PATCH  /api/workspaces/:workspaceId/members/:userId
DELETE /api/workspaces/:workspaceId/members/:userId
POST   /api/workspaces/:workspaceId/leave
POST   /api/workspaces/:workspaceId/transfer-ownership
GET    /api/workspaces/:workspaceId/permissions
PATCH  /api/workspaces/:workspaceId/permissions/:role
PUT    /api/workspaces/:workspaceId/permissions/:role/reset
GET    /api/workspaces/:workspaceId/search?q=...

# Chat, Presence & Channel Tasks (mounted under /api/workspaces/:workspaceId/chat)
/api/workspaces/:workspaceId/chat/channels
/api/workspaces/:workspaceId/chat/channels/:channelId/members
/api/workspaces/:workspaceId/chat/channels/:channelId/invitations
/api/workspaces/:workspaceId/chat/channels/:channelId/messages
/api/workspaces/:workspaceId/chat/channels/:channelId/messages/:messageId/reactions
/api/workspaces/:workspaceId/chat/channels/:channelId/attachments
/api/workspaces/:workspaceId/chat/channels/:channelId/read-receipts
/api/workspaces/:workspaceId/chat/channels/:channelId/tasks
/api/workspaces/:workspaceId/chat/channels/:channelId/tasks/board
/api/workspaces/:workspaceId/chat/dms
/api/workspaces/:workspaceId/chat/presence
/api/workspaces/:workspaceId/chat/permissions

# Notifications
GET    /api/notifications
GET    /api/notifications/unread-count
GET    /api/notifications/preferences
PATCH  /api/notifications/preferences
POST   /api/notifications/mark-all-read
PATCH  /api/notifications/:notificationId
DELETE /api/notifications/:notificationId
```

See each feature's README for full payloads, validation rules, and query parameters.

---

## Socket.IO Events

### Client → Server
- `channel:join` — Verify channel access and join `channel:<channelId>` room
- `channel:leave` — Leave `channel:<channelId>` room and clear typing timer
- `typing:started` — Broadcast typing state in channel (`5s` auto-stop timer)
- `typing:stopped` — Clear typing indicator

### Server → Client
- **Chat & Messaging**: `dm:created`, `message:created`, `message:updated`, `message:deleted`, `messages:deleted`, `reaction:added`, `reaction:removed`, `read_receipt:created`, `read_receipt:updated`, `typing:started`, `typing:stopped`, `presence:updated`
- **Tasks**: `task:created`, `task:updated`, `task:deleted`, `task:assignee_added`, `task:assignee_removed`, `task:status_changed`, `task:comment_created`, `task:board_updated`
- **Notifications & User**: `notification:created`, `notification:read`, `notification:all_read`, `notification:deleted`, `user:profile_updated`, `user:preferences_updated`

---

## Scripts & Testing

```bash
# Start development server
npm run dev

# Start production server
npm start

# Validate & manage Prisma schema
npx prisma validate
npx prisma generate
npx prisma db push
npx prisma migrate deploy
npx prisma studio

# Run Tasks unit & integration test suites
node --loader ./src/path-alias-loader.js --test src/features/tasks/tests/*.test.js
```

---

## Roadmap

- [x] Project setup & multi-database connections (PostgreSQL, MongoDB, Redis)
- [x] Authentication (register, login, JWT rotation, verification, password reset)
- [x] Workspace management, RBAC & configurable channel permissions
- [x] Real-time chat (channels, DMs, threads, Unicode reactions, read receipts, presence)
- [x] File & avatar uploads (Supabase Storage + cleanup workers)
- [x] Channel-scoped task management, Kanban board, subtasks, comments & activity history
- [x] Notifications, preferences, quiet hours & BullMQ email dispatch
- [x] Workspace-scoped global search & user preferences
- [x] React + Vite frontend application (`client/`)
- [ ] OAuth login (Google/GitHub), deadline reminders, manager analytics dashboard & global task search
- [ ] Production deployment

---

## License

ISC
