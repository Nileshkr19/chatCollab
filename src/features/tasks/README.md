# Tasks

Channel-scoped task management for ChatCollab. Tasks connect team
conversations to the work that needs to be completed.

## Overview

ChatCollab uses workspaces to organize teams and channels to organize
their conversations. The Tasks feature adds lightweight work tracking to
those channels.

A team can discuss work in a channel and create tasks for the pieces of
work that need owners, priorities, deadlines, and progress updates. A
channel may use tasks heavily, occasionally, or not at all.
General-purpose channels such as announcements or social channels do not
need tasks.

Tasks are associated with a **GROUP channel** and its workspace.
Direct-message channels are not supported.

## Goals

The first release should let channel members:

-   Create, view, update, and delete tasks.
-   Assign a task to one or more active channel members.
-   Track status and priority.
-   Set an optional deadline.
-   Organize work on a Kanban board.
-   Break work into subtasks.
-   Discuss a task through comments.
-   Review a basic activity history.
-   Filter and paginate channel tasks.
-   Receive relevant in-app notifications and real-time updates.

The initial release focuses on completing these core workflows reliably.
Advanced project-management features are intentionally deferred.

## Core concepts

### Workspace

A workspace represents a company, team, or organization. It owns the
membership and role context for its channels.

### Channel

A channel is the context in which a team communicates and tracks related
work.

-   Tasks belong to `GROUP` channels.
-   A channel can contain both messages and tasks.
-   A channel does not need to contain tasks.
-   Tasks are not available in `DM` channels.
-   A task is scoped to the channel and its workspace.

### Task

A task is a unit of work with a title, optional description, status,
priority, optional deadline, creator, and zero or more assignees.

### Assignee

A task can have multiple assignees. Only users who are active members of
the task's channel are eligible for assignment.

### Subtask

A subtask is a smaller checklist item belonging to a task. Subtasks have
their own completion state.

### Comment

A comment is a discussion entry attached to a task. Comments have an
author and timestamps.

### Activity

Activity records important changes to a task, such as creation, updates,
status changes, assignment changes, subtask changes, and comments. It
provides a basic history of how the task has progressed.

## Task lifecycle

### Statuses

  Status          Meaning
  --------------- ---------------------------------------
  `TODO`          Work has not started.
  `IN_PROGRESS`   Someone is actively working on it.
  `REVIEW`        Work is ready for review or feedback.
  `DONE`          Work is complete.

Tasks may move forward or backward between supported statuses. The
feature does not enforce a rigid one-way workflow.

### Priorities

  Priority     Meaning
  ------------ --------------------------------------
  `LOW`        Can be handled when capacity allows.
  `MEDIUM`     Normal priority.
  `HIGH`       Needs timely attention.
  `CRITICAL`   Requires urgent attention.

### Deadlines

A task may have an optional deadline. Tasks can be filtered by deadline
range, and overdue tasks can be identified from their deadline and
status.

Automatic deadline reminder scheduling is not part of the first release.

### Board ordering

The Kanban board groups tasks by status. Tasks have an ordering position
within a status column. Moving a task can change its status, its
position, or both.

## MVP functionality

### 1. Task management

Users with the required channel permission can:

-   Create a task with a title and optional description.
-   Set its initial status and priority.
-   Set an optional deadline.
-   Update task details.
-   View task details, including assignees, subtasks, comments, and
    activity.
-   Soft-delete a task.

Deleted tasks are excluded from normal task lists, task details, and
board results.

### 2. Assignments

-   A task can have multiple assignees.
-   A task can be unassigned.
-   The same user cannot be assigned to the same task more than once.
-   Only active members of the channel can be assigned.
-   Users can be added to or removed from a task according to the
    configured task permissions.

### 3. Kanban board

The channel task board contains four columns:

-   TODO
-   IN_PROGRESS
-   REVIEW
-   DONE

The board supports task ordering within a column and moving tasks
between columns. Board results must respect the same channel access and
task visibility rules as ordinary task queries.

### 4. Subtasks

Users with the required task permission can:

-   Add a subtask.
-   Update a subtask.
-   Mark a subtask complete.
-   Reopen a completed subtask.
-   Delete a subtask.

The task detail response may include a completion percentage derived
from the number of completed subtasks. The percentage is zero when a
task has no subtasks.

### 5. Comments

Users with the required task permission can:

-   List task comments with pagination.
-   Add a comment.
-   Edit their own comment, subject to the configured permissions.
-   Delete their own comment, subject to the configured permissions.

Comments must always be scoped to their parent task.

### 6. Activity history

The system records meaningful task changes, including:

-   Task creation and deletion.
-   Task detail changes.
-   Status and priority changes.
-   Assignee additions and removals.
-   Deadline changes.
-   Subtask changes.
-   Comment creation, edits, and deletion where appropriate.

Activity is an audit/history view, not a separate chat thread.

### 7. Filtering and pagination

The channel task list supports:

-   Status.
-   Priority.
-   Assignee.
-   Creator.
-   Text search across task title and description.
-   Deadline range.
-   Pagination with a bounded page size.

The board and list endpoints must apply the same authorization and
soft-delete rules.

## Data model

Task-domain data is stored in **PostgreSQL through Prisma**. Existing
channels and channel memberships are stored in **MongoDB through
Mongoose**.

The following describes the conceptual model. Field naming, ID defaults,
relation naming, and indexes must follow the existing Prisma schema
conventions.

### Task

A task contains:

  Field             Purpose
  ----------------- -------------------------------------------------
  `id`              Task identifier.
  `workspaceId`     PostgreSQL workspace relation and tenant scope.
  `channelId`       MongoDB channel ObjectId stored as a string.
  `title`           Required task title.
  `description`     Optional task description.
  `status`          `TODO`, `IN_PROGRESS`, `REVIEW`, or `DONE`.
  `priority`        `LOW`, `MEDIUM`, `HIGH`, or `CRITICAL`.
  `createdBy`       User who created the task.
  `createdAt`       Creation timestamp.
  `updatedAt`       Last update timestamp.
  `deadline`        Optional deadline.
  `boardPosition`   Position within the status column.
  `deletedAt`       Nullable soft-delete timestamp.

A task has relations to assignments, subtasks, comments, and activity
entries.

### TaskAssignment

Stores the many-to-many relationship between tasks and users.

-   `taskId`
-   `userId`
-   `assignedAt`

A unique constraint on `(taskId, userId)` prevents duplicate
assignments.

### Subtask

Stores checklist items belonging to a task.

-   `id`
-   `taskId`
-   `title`
-   Optional `description`
-   `completed`
-   Optional `completedAt`
-   `createdAt`
-   `updatedAt`

### TaskComment

Stores comments belonging to a task.

-   `id`
-   `taskId`
-   `userId`
-   `content`
-   `createdAt`
-   `updatedAt`
-   Optional `deletedAt`

### TaskActivity

Stores meaningful task history.

The record should identify the task, actor, activity type, timestamp,
and the relevant change details using a structured representation
consistent with project conventions.

## Data ownership and cross-database boundary

-   `workspaceId` is a normal Prisma relation to the existing PostgreSQL
    `Workspace` model.
-   `createdBy`, assignee user IDs, and comment authors reference
    existing PostgreSQL users.
-   `channelId` is a string containing the MongoDB channel ObjectId. It
    is not a Prisma relation.
-   The service layer validates that the channel exists in MongoDB,
    belongs to the supplied workspace, is a `GROUP` channel, and is not
    removed.
-   A PostgreSQL transaction cannot atomically include MongoDB
    operations. Channel and membership checks must be performed with
    this boundary in mind.

## API

Task endpoints are nested under the existing channel API:

`/api/workspaces/:workspaceId/chat/channels/:channelId`

### Tasks

  -----------------------------------------------------------------------
  Method                  Endpoint                Purpose
  ----------------------- ----------------------- -----------------------
  `POST`                  `/tasks`                Create a task.

  `GET`                   `/tasks`                List channel tasks with
                                                  filters and pagination.

  `GET`                   `/tasks/:taskId`        Get task details.

  `PATCH`                 `/tasks/:taskId`        Update task details,
                                                  status, priority,
                                                  deadline, or board
                                                  position.

  `DELETE`                `/tasks/:taskId`        Soft-delete a task.
  -----------------------------------------------------------------------

### Assignments

  Method     Endpoint                             Purpose
  ---------- ------------------------------------ ---------------------
  `POST`     `/tasks/:taskId/assignees`           Add an assignee.
  `DELETE`   `/tasks/:taskId/assignees/:userId`   Remove an assignee.

### Subtasks

  --------------------------------------------------------------------------------------
  Method                  Endpoint                               Purpose
  ----------------------- -------------------------------------- -----------------------
  `POST`                  `/tasks/:taskId/subtasks`              Create a subtask.

  `PATCH`                 `/tasks/:taskId/subtasks/:subtaskId`   Update or
                                                                 complete/reopen a
                                                                 subtask.

  `DELETE`                `/tasks/:taskId/subtasks/:subtaskId`   Delete a subtask.
  --------------------------------------------------------------------------------------

### Comments

  Method     Endpoint                               Purpose
  ---------- -------------------------------------- --------------------------------
  `GET`      `/tasks/:taskId/comments`              List comments with pagination.
  `POST`     `/tasks/:taskId/comments`              Add a comment.
  `PATCH`    `/tasks/:taskId/comments/:commentId`   Edit a comment.
  `DELETE`   `/tasks/:taskId/comments/:commentId`   Delete a comment.

### Activity and board

  Method   Endpoint                    Purpose
  -------- --------------------------- -------------------------------
  `GET`    `/tasks/:taskId/activity`   Get task activity history.
  `GET`    `/tasks/board`              Get the channel Kanban board.

All nested resources must be verified against the task, channel, and
workspace in the request path. Exact request/response envelopes and
validation rules follow existing ChatCollab API conventions.

## Authorization and channel state

Tasks reuse ChatCollab's existing authentication, workspace membership,
channel access, and configurable permission infrastructure.

The implementation must not create a separate hard-coded role matrix.

Task actions are controlled by configured capabilities for:

-   Creating tasks.
-   Updating own tasks or all tasks.
-   Deleting own tasks or all tasks.
-   Assigning users.
-   Changing status.
-   Commenting.

The exact permission keys and defaults must be integrated into the
existing permission definitions and checking mechanism.

Important rules:

-   Every operation requires authentication and valid workspace/channel
    access.
-   Private-channel access remains restricted by existing channel rules.
-   Tasks are available only in `GROUP` channels.
-   Removed channels are not accessible through normal task APIs.
-   Archived channels are read-only: users may view tasks, but may not
    mutate tasks or nested resources.
-   Assignment eligibility requires active channel membership, not
    merely privileged access to a public channel.
-   Task, subtask, comment, and activity IDs must always be scoped to
    their parent resources.
-   `GUEST` behavior follows the existing configured permissions; it
    must not be guessed or bypassed.

## Notifications

Use the existing ChatCollab notification system for relevant task
events.

The implementation should reuse:

-   The existing notification model.
-   `notifyUser()` and `notifyUsers()`.
-   Existing notification preference handling.
-   Existing Redis/BullMQ notification dispatch and email processing.

Task notifications should identify the task through the existing entity
reference fields and include the workspace context. Respect in-app/email
preferences and quiet-hours behavior. Avoid notifying a user about their
own action when that matches the existing notification convention.

MVP notification cases include task assignment and meaningful task
updates. Automatic deadline reminders are deferred.

## Real-time updates

Use the existing Socket.IO server, authenticated user/channel/workspace
rooms, and emit helpers.

Task events are server broadcasts emitted after the corresponding
database mutation succeeds. The event set should cover the implemented
task lifecycle, such as:

-   `task:created`
-   `task:updated`
-   `task:deleted`
-   `task:assignee_added`
-   `task:assignee_removed`
-   `task:status_changed`
-   `task:comment_created`
-   `task:board_updated`

The existing event constants already include `task:updated`;
implementation must reuse or extend that definition rather than creating
a duplicate.

Clients use the authenticated HTTP API for task mutations. Socket.IO
broadcasts notify connected clients about successful changes; room
membership is not a substitute for API authorization.

## Validation and error behavior

Validate:

-   Required task title and supported status/priority values.
-   Deadline format and valid date handling.
-   Assignee IDs and active channel membership.
-   Subtask and comment payloads.
-   Pagination bounds and filter values.
-   Task/channel/workspace ownership for every nested resource.
-   Board positions and status changes.

Use the existing API error and response conventions.

Expected behavior includes:

-   `400` for invalid input or unsupported channel type.
-   `401` for unauthenticated requests.
-   `403` for denied workspace/channel/permission access.
-   `404` for missing or out-of-scope resources.
-   `410` for mutation attempts against archived channels, following
    existing channel behavior.
-   `409` where a uniqueness or conflicting operation is appropriately
    represented.

Exact error messages and response envelopes should match existing
ChatCollab conventions.

## Performance and reliability

-   Paginate task lists, comments, and activity.
-   Add indexes based on actual query patterns, especially
    channel/workspace/status, deadline, assignee, and task-child
    lookups.
-   Avoid N+1 queries when returning task details or board data.
-   Bound page sizes and validate filters.
-   Use PostgreSQL transactions for related task-domain writes.
-   Handle board reordering and duplicate assignment attempts safely.
-   Do not assume cross-database transactions between PostgreSQL and
    MongoDB.
-   Do not add caching until there is a measured need or a matching
    established pattern.

## Testing

The feature should include unit and integration coverage for:

-   Task CRUD and soft deletion.
-   Listing, filters, pagination, and board grouping.
-   GROUP-channel-only behavior.
-   Workspace/channel ownership checks.
-   Archived and removed channel behavior.
-   Private-channel access and configured permissions.
-   Multiple assignments, duplicate prevention, and active-member
    eligibility.
-   Subtask completion and reopening.
-   Comment ownership and nested-resource scoping.
-   Activity history.
-   Notification preference integration.
-   Socket.IO event emission after successful mutations.
-   Failure paths and multi-record consistency.

Authorization tests must cover attempts to access another workspace's or
channel's tasks, including nested resources.

## MVP boundaries

### Included

-   Channel-scoped task CRUD.
-   Multiple assignees.
-   Four statuses and four priorities.
-   Optional deadlines.
-   Kanban board and ordering.
-   Subtasks.
-   Comments.
-   Basic activity history.
-   Filters and pagination.
-   Existing notification integration.
-   Existing Socket.IO integration.

### Deferred

-   Workspace-wide task aggregation/dashboard.
-   Automatic deadline reminders and recurring reminders.
-   Task dependencies.
-   Gantt charts and sprint management.
-   Story points and time tracking.
-   Advanced analytics and workload scoring.
-   Message-to-task conversion.
-   External Slack integration.
-   Separate Projects module.

## Definition of Done

The MVP is complete when:

1.  All included functionality is implemented using the existing
    ChatCollab architecture.
2.  Task access is correctly scoped to workspace and GROUP channel.
3.  Authorization, active membership, archived/removed channel behavior,
    and nested-resource ownership are enforced.
4.  PostgreSQL schema and migrations are valid.
5.  Notifications and Socket.IO reuse the existing infrastructure.
6.  Relevant unit and integration tests pass.
7.  No known critical security, data-integrity, or cross-workspace
    data-leak issue remains.
8.  The implementation and test status are accurately documented.