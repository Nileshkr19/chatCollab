# Tasks & Kanban Board Feature

> Channel-scoped task management, Kanban boards, assignments, subtasks, comments, activity history, real-time Socket.IO updates, and notifications for **ChatCollab**.

---

## Overview

The Tasks module adds structured work tracking directly inside ChatCollab **group channels** (`GROUP` channels). Teams can discuss work in a channel, break it into tracked tasks on a Kanban board, assign channel members, manage checklists, collaborate via comments, and receive instant Socket.IO and notification updates.

### Key Capabilities

- **Channel-Scoped Task Management**: Create, filter, paginate, update, and soft-delete tasks scoped to a workspace and `GROUP` channel (`DM` channels are excluded).
- **Kanban Board & Column Ordering**: Four workflow columns (`TODO`, `IN_PROGRESS`, `REVIEW`, `DONE`) with persistent `boardPosition` ordering and concurrency-safe card moves.
- **Multi-Assignee Workflow**: Assign multiple active channel members to any task with duplicate prevention and membership validation.
- **Subtasks & Progress Tracking**: Create checklist items, update details, mark complete/reopen, and automatically compute `completionPercentage`.
- **Comments & Audit History**: Cursor-paginated comments (with author-only edits and role-based moderation) plus an auditable `TaskActivity` timeline.
- **Configurable Permissions**: Fine-grained `tasks.*` channel permissions stored per workspace role (`ADMIN`, `MANAGER`, `MEMBER`) alongside workspace `OWNER` and `GUEST` rules.
- **Real-Time & Notifications**: Live channel broadcasts over Socket.IO and preference-aware email/in-app notifications via BullMQ.

> **Frontend Note:** All backend REST APIs, permissions, database models, notifications, and Socket.IO events are complete and tested. The React frontend UI for Tasks & Kanban will be built next.

---

## Quick Start (API Examples)

All task endpoints are mounted under:

```text
/api/workspaces/:workspaceId/chat/channels/:channelId/tasks
```

Include a valid JWT access token on every request:

```http
Authorization: Bearer <access_token>
```

### 1. Create a Task

```http
POST /api/workspaces/:workspaceId/chat/channels/:channelId/tasks
Content-Type: application/json

{
  "title": "Implement OAuth callback validation",
  "description": "Verify state parameter and rotate refresh token.",
  "status": "TODO",
  "priority": "HIGH",
  "deadline": "2026-12-31T18:00:00Z"
}
```

### 2. List & Filter Tasks (Cursor Pagination)

```http
GET /api/workspaces/:workspaceId/chat/channels/:channelId/tasks?status=TODO&priority=HIGH&search=OAuth&limit=20
```

Supported query parameters: `status`, `priority`, `assignedTo`, `createdBy`, `search`, `deadlineFrom`, `deadlineTo`, `limit` (`1–100`, default `20`), `cursor`.

### 3. Get the Kanban Board

```http
GET /api/workspaces/:workspaceId/chat/channels/:channelId/tasks/board
```

Returns tasks grouped by status (`TODO`, `IN_PROGRESS`, `REVIEW`, `DONE`), ordered by `boardPosition`:

```json
{
  "statusCode": 200,
  "success": true,
  "message": "Task board retrieved successfully",
  "data": {
    "columns": {
      "TODO": [],
      "IN_PROGRESS": [],
      "REVIEW": [],
      "DONE": []
    },
    "counts": {
      "TODO": 0,
      "IN_PROGRESS": 0,
      "REVIEW": 0,
      "DONE": 0,
      "total": 0
    }
  }
}
```

### 4. Move or Reorder a Card on the Board

```http
PATCH /api/workspaces/:workspaceId/chat/channels/:channelId/tasks/:taskId
Content-Type: application/json

{
  "status": "IN_PROGRESS",
  "boardPosition": 0
}
```

### 5. Assign a Channel Member

```http
POST /api/workspaces/:workspaceId/chat/channels/:channelId/tasks/:taskId/assignees
Content-Type: application/json

{
  "userId": "<user-uuid>"
}
```

### 6. Add & Complete a Subtask

```http
POST /api/workspaces/:workspaceId/chat/channels/:channelId/tasks/:taskId/subtasks
Content-Type: application/json

{
  "title": "Add unit tests for token rotation"
}
```

```http
PATCH /api/workspaces/:workspaceId/chat/channels/:channelId/tasks/:taskId/subtasks/:subtaskId
Content-Type: application/json

{
  "completed": true
}
```

### 7. Add a Comment & View Activity History

```http
POST /api/workspaces/:workspaceId/chat/channels/:channelId/tasks/:taskId/comments
Content-Type: application/json

{
  "content": "Ready for peer review."
}
```

```http
GET /api/workspaces/:workspaceId/chat/channels/:channelId/tasks/:taskId/activity?limit=20
```

---

## Architecture

### Directory Structure

```text
features/tasks/
├── task.routes.js             # Express routes & access/permission guards
├── task.controller.js         # HTTP handlers + post-commit events/notifications
├── task.service.js            # Core task CRUD, filters, assignees & Kanban ordering
├── task.subtask.service.js    # Subtask creation, updates & completion logic
├── task.comment.service.js    # Comment CRUD (soft delete) & activity feed queries
├── task.notifications.js      # Socket.IO broadcasters & notification triggers
├── task.validation.js         # Strict Zod validation schemas & cursor parser
├── task.constants.js          # Shared enums, pagination caps & Prisma projections
├── tests/
│   ├── task.unit.test.js      # Validation, formatter, permission & notification tests
│   └── task.integration.test.js # End-to-end HTTP, auth, board, IDOR & Socket.IO tests
└── README.md                  # This documentation
```

### Request & Event Flow

```text
Client Request
  │
  ▼
JWT Auth (protect) ──▶ Zod Param/Body Validation ──▶ Workspace & Channel Guards
                                                          │
                                                          ▼
                                              Permission Check (Redis / Mongo)
                                                          │
                                                          ▼
                                              Controller ──▶ Service ($transaction)
                                                          │        │
                                                          │        ▼
                                                          │   PostgreSQL (Prisma)
                                                          │   + MongoDB checks
                                                          ▼
                                              Post-Commit Side Effects
                                              ├── Socket.IO (channel room)
                                              └── BullMQ / In-App & Email Notifications
```

---

## API Reference

Base path: `/api/workspaces/:workspaceId/chat/channels/:channelId/tasks`

| Method | Endpoint | Required Permission | Description |
|---|---|---|---|
| `POST` | `/` | `tasks.create` | Create a new task |
| `GET` | `/` | Channel read access | List & filter channel tasks (cursor-paginated) |
| `GET` | `/board` | Channel read access | Fetch 4-column Kanban board view |
| `GET` | `/:taskId` | Channel read access | Get full task details, assignees, subtasks & progress |
| `PATCH` | `/:taskId` | `tasks.updateOwn` / `tasks.updateAll` / `tasks.changeStatus` | Update task fields, status, or board position |
| `DELETE` | `/:taskId` | `tasks.deleteOwn` / `tasks.deleteAll` | Soft-delete task and compact column positions |
| `POST` | `/:taskId/assignees` | `tasks.assign` | Assign an active channel member |
| `DELETE` | `/:taskId/assignees/:userId` | `tasks.assign` | Remove an assignee |
| `POST` | `/:taskId/subtasks` | `tasks.updateOwn` / `tasks.updateAll` | Create a subtask |
| `PATCH` | `/:taskId/subtasks/:subtaskId` | `tasks.updateOwn` / `tasks.updateAll` / `tasks.changeStatus` | Update text or toggle completion |
| `DELETE` | `/:taskId/subtasks/:subtaskId` | `tasks.updateOwn` / `tasks.updateAll` | Delete a subtask |
| `GET` | `/:taskId/comments` | Channel read access | List comments (cursor-paginated) |
| `POST` | `/:taskId/comments` | `tasks.comment` | Post a new comment |
| `PATCH` | `/:taskId/comments/:commentId` | `tasks.comment` *(author only)* | Edit your own comment |
| `DELETE` | `/:taskId/comments/:commentId` | `tasks.comment` / `tasks.deleteCommentAll` | Soft-delete a comment |
| `GET` | `/:taskId/activity` | Channel read access | Fetch task audit log (cursor-paginated) |

---

## Data Model

Task data lives in **PostgreSQL (Prisma)** while channel metadata and permissions live in **MongoDB (Mongoose)**:

- **`Task`**: `id`, `workspaceId`, `channelId` (Mongo ObjectId string), `title`, `description`, `status` (`TODO | IN_PROGRESS | REVIEW | DONE`), `priority` (`LOW | MEDIUM | HIGH | CRITICAL`), `createdBy`, `deadline`, `boardPosition`, `completedAt`, `deletedAt`, `deletedBy`, timestamps.
- **`TaskAssignment`**: `id`, `taskId`, `userId`, `assignedBy`, `assignedAt` with `@@unique([taskId, userId])`.
- **`Subtask`**: `id`, `taskId`, `title`, `description`, `completed`, `completedAt`, timestamps.
- **`TaskComment`**: `id`, `taskId`, `userId`, `content`, `deletedAt`, timestamps.
- **`TaskActivity`**: `id`, `taskId`, `actorId` (nullable on user delete), `type`, structured `metadata` JSON, `createdAt`.

Task responses also compute:
- `completionPercentage`: rounded percentage of completed subtasks (`0` when no subtasks exist)
- `subtaskCount`, `completedSubtaskCount`, and `commentCount` (excluding soft-deleted comments)

---

## Permissions & Access Control

### Channel & Scope Rules

- **Group channels only**: `DM` channels return `400`.
- **Archived channels**: Read endpoints (`GET`) remain accessible (`200`), while all mutations (`POST`, `PATCH`, `DELETE`) return `410`.
- **Removed or cross-workspace channels**: Return `404`.
- **Private channels**: Require active channel membership (`403` for non-members).
- **IDOR protection**: Every task, assignment, subtask, comment, and activity query verifies full parent ownership (`workspaceId -> channelId -> taskId -> childId`).
- **Assignee eligibility**: An assignee must have an active `User` account, active `WorkspaceMember`, **and** active `ChannelMember` record in that channel.

### Configurable Role Defaults (`tasks.*`)

Permissions are configurable per workspace via the existing `/api/workspaces/:workspaceId/chat/permissions` API (with automatic fallback defaults for older workspaces):

| Permission | `ADMIN` | `MANAGER` | `MEMBER` |
|---|:---:|:---:|:---:|
| `tasks.create` | `true` | `true` | `true` |
| `tasks.updateOwn` | `true` | `true` | `true` |
| `tasks.updateAll` | `true` | `true` | `false` |
| `tasks.deleteOwn` | `true` | `true` | `true` |
| `tasks.deleteAll` | `true` | `false` | `false` |
| `tasks.assign` | `true` | `true` | `false` |
| `tasks.changeStatus` | `true` | `true` | `true` |
| `tasks.comment` | `true` | `true` | `true` |
| `tasks.deleteCommentAll` | `true` | `false` | `false` |

- Workspace `OWNER` bypasses channel-role permission checks for management actions.
- Workspace `GUEST` follows the assigned `ChannelMember` role permissions (and is denied if not a member of the channel).

---

## Real-Time Socket.IO Events

Events are emitted to the channel room (`channel:<channelId>`) **only after** the database transaction succeeds:

| Event | Trigger |
|---|---|
| `task:created` | Task created |
| `task:updated` | Task details, subtasks, or edited/deleted comments updated |
| `task:deleted` | Task soft-deleted |
| `task:assignee_added` | Assignee added |
| `task:assignee_removed` | Assignee removed |
| `task:status_changed` | Task status transitioned |
| `task:comment_created` | New comment posted |
| `task:board_updated` | Card created, deleted, moved between columns, or reordered |

---

## Notifications

Notifications reuse ChatCollab's `Notification`, `NotificationPreference`, quiet hours, and BullMQ email/push pipeline (`entityType: "TASK"`):

- **`TASK_ASSIGNED`**: Sent to the newly assigned user (`emailTaskAssigned`, `pushTaskAssigned`).
- **`TASK_COMPLETED`**: Sent to the task creator and assignees when a task transitions to `DONE` (`emailTaskUpdated`).
- **`TASK_UPDATED`**: Sent to the task creator and assignees on meaningful task updates or new comments (`emailTaskUpdated`).

Actors are never notified about their own actions, and transient notification errors are logged without rolling back committed task mutations.

---

## Setup & Running Tests

### 1. Push Schema & Generate Prisma Client

```bash
cd server
npx prisma validate
npx prisma generate
npx prisma db push
```

### 2. Run the Tasks Test Suite

```bash
cd server
node --loader ./src/path-alias-loader.js --test src/features/tasks/tests/*.test.js
```

---

## Roadmap / Upcoming Enhancements

- **Frontend UI (`client/`)**: React + Vite Kanban board, drag-and-drop card reordering, task detail drawer, subtasks checklist, comments, and real-time socket sync.
- **Global Search**: Index and search tasks via `/api/workspaces/:workspaceId/search`.
- **Advanced Task Workflows**: Scheduled deadline/overdue reminders (`TASK_OVERDUE`), workspace-wide manager dashboard, task dependencies, and converting chat messages directly into tasks.
