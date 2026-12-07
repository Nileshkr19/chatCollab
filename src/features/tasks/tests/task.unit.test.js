import "dotenv/config";
import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";

import { prisma } from "@config/connectPostgres.js";
import ChatPermission from "@common/permission/permission.models.js";
import { checkPermission } from "@common/permission/permission.middleware.js";
import {
  CHANNEL_PERMISSION_GROUPS,
  DEFAULT_CHANNEL_PERMISSIONS,
} from "@common/permission/permission.constants.js";
import { getAllPermissionsService } from "@common/permission/permission.service.js";
import {
  NOTIFICATION_TYPES,
  PREFERENCE_KEY_BY_TYPE,
} from "@features/notification/notification.constants.js";
import {
  addTaskAssigneeSchema,
  boardTasksQuerySchema,
  createCommentSchema,
  createSubtaskSchema,
  createTaskSchema,
  listTasksQuerySchema,
  parseTaskCursor,
  taskParamsSchema,
  updateCommentSchema,
  updateSubtaskSchema,
  updateTaskSchema,
} from "@features/tasks/task.validation.js";
import {
  createTaskService,
  formatTask,
} from "@features/tasks/task.service.js";
import {
  dispatchTaskAssignedNotification,
  dispatchTaskCommentNotifications,
  dispatchTaskUpdatedNotifications,
} from "@features/tasks/task.notifications.js";

const IDS = {
  workspace: "11111111-1111-4111-8111-111111111111",
  channel: "507f1f77bcf86cd799439011",
  task: "22222222-2222-4222-8222-222222222222",
  actor: "33333333-3333-4333-8333-333333333333",
  assignee: "44444444-4444-4444-8444-444444444444",
  creator: "55555555-5555-4555-8555-555555555555",
};

const stubs = [];

const stubProp = (target, key, value) => {
  const original = Object.getOwnPropertyDescriptor(target, key);
  stubs.push({ target, key, original });
  Object.defineProperty(target, key, {
    value,
    configurable: true,
    writable: true,
    enumerable: true,
  });
};

afterEach(() => {
  while (stubs.length > 0) {
    const { target, key, original } = stubs.pop();
    if (original) {
      Object.defineProperty(target, key, original);
    } else {
      delete target[key];
    }
  }
});

describe("Tasks Unit Tests - Validation", () => {
  it("validates createTaskSchema required title, enums, strictness, and deadline", () => {
    const valid = createTaskSchema.parse({
      title: "  Implement Kanban  ",
      status: "IN_PROGRESS",
      priority: "HIGH",
      deadline: "2026-12-31T10:00:00Z",
    });

    assert.equal(valid.title, "Implement Kanban");
    assert.equal(valid.status, "IN_PROGRESS");
    assert.equal(valid.priority, "HIGH");
    assert.ok(valid.deadline instanceof Date);

    assert.equal(createTaskSchema.safeParse({ title: "   " }).success, false);
    assert.equal(
      createTaskSchema.safeParse({ title: "Ok", status: "INVALID" }).success,
      false,
    );
    assert.equal(
      createTaskSchema.safeParse({ title: "Ok", priority: "URGENT" }).success,
      false,
    );
    assert.equal(
      createTaskSchema.safeParse({ title: "Ok", extraField: "hack" }).success,
      false,
    );
    assert.equal(
      createTaskSchema.safeParse({ title: "Ok", deadline: "not-a-date" })
        .success,
      false,
    );
  });

  it("validates updateTaskSchema non-empty updates and boardPosition bounds", () => {
    assert.equal(updateTaskSchema.safeParse({}).success, false);
    assert.equal(
      updateTaskSchema.safeParse({ boardPosition: -1 }).success,
      false,
    );
    assert.equal(
      updateTaskSchema.safeParse({ boardPosition: 1.5 }).success,
      false,
    );

    const parsed = updateTaskSchema.parse({
      status: "DONE",
      boardPosition: 0,
      deadline: null,
    });
    assert.equal(parsed.status, "DONE");
    assert.equal(parsed.boardPosition, 0);
    assert.equal(parsed.deadline, null);
  });

  it("enforces pagination caps, deadline range ordering, and cursor parsing", () => {
    assert.equal(
      listTasksQuerySchema.safeParse({ limit: 101 }).success,
      false,
    );
    assert.equal(listTasksQuerySchema.safeParse({ limit: 0 }).success, false);
    assert.equal(
      listTasksQuerySchema.safeParse({
        deadlineFrom: "2026-12-20T00:00:00Z",
        deadlineTo: "2026-12-10T00:00:00Z",
      }).success,
      false,
    );
    assert.equal(
      boardTasksQuerySchema.safeParse({
        deadlineFrom: "2026-12-20T00:00:00Z",
        deadlineTo: "2026-12-10T00:00:00Z",
      }).success,
      false,
    );

    const cursorStr = JSON.stringify({
      id: IDS.task,
      createdAt: "2026-12-07T00:00:00.000Z",
    });
    const parsedQuery = listTasksQuerySchema.parse({ cursor: cursorStr });
    assert.equal(parsedQuery.limit, 20);
    const parsedCursor = parseTaskCursor(parsedQuery.cursor);
    assert.equal(parsedCursor.id, IDS.task);
    assert.ok(parsedCursor.createdAt instanceof Date);

    assert.equal(
      taskParamsSchema.safeParse({
        workspaceId: IDS.workspace,
        channelId: "not-objectid",
        taskId: IDS.task,
      }).success,
      false,
    );
  });

  it("validates assignee, subtask, and comment schemas", () => {
    assert.equal(
      addTaskAssigneeSchema.safeParse({ userId: IDS.assignee }).success,
      true,
    );
    assert.equal(
      addTaskAssigneeSchema.safeParse({ userId: "bad-uuid" }).success,
      false,
    );
    assert.equal(createSubtaskSchema.safeParse({ title: "" }).success, false);
    assert.equal(
      updateSubtaskSchema.safeParse({ completed: true }).success,
      true,
    );
    assert.equal(updateSubtaskSchema.safeParse({}).success, false);
    assert.equal(createCommentSchema.safeParse({ content: "  " }).success, false);
    assert.equal(
      updateCommentSchema.safeParse({ content: "Edited" }).success,
      true,
    );
  });
});

describe("Tasks Unit Tests - Formatters & Transactions", () => {
  it("computes completionPercentage as 0 when subtasks are empty and rounds otherwise", () => {
    const empty = formatTask({
      id: IDS.task,
      subtasks: [],
      _count: { comments: 2, subtasks: 0 },
    });
    assert.equal(empty.completionPercentage, 0);
    assert.equal(empty.commentCount, 2);
    assert.equal(empty.subtaskCount, 0);

    const partial = formatTask({
      id: IDS.task,
      subtasks: [
        { id: "1", completed: true },
        { id: "2", completed: false },
        { id: "3", completed: true },
      ],
      _count: { comments: 1, subtasks: 3 },
    });
    assert.equal(partial.completedSubtaskCount, 2);
    assert.equal(partial.completionPercentage, 67);
  });

  it("preserves atomicity when taskActivity write fails inside $transaction", async () => {
    const store = [];
    stubProp(prisma, "$transaction", async (fn) => {
      const staged = [];
      const tx = {
        $queryRaw: async () => [],
        task: {
          aggregate: async () => ({ _max: { boardPosition: null } }),
          create: async ({ data }) => {
            const row = { id: IDS.task, ...data, createdAt: new Date() };
            staged.push(row);
            return row;
          },
        },
        taskActivity: {
          create: async () => {
            throw new Error("Simulated activity insert failure");
          },
        },
      };

      const result = await fn(tx);
      store.push(...staged);
      return result;
    });

    await assert.rejects(
      () =>
        createTaskService(
          IDS.workspace,
          IDS.channel,
          IDS.actor,
          { title: "Atomic Task" },
          {
            channel: {
              _id: IDS.channel,
              workspaceId: IDS.workspace,
              type: "GROUP",
              isRemoved: false,
              isArchived: false,
            },
          },
        ),
      /Simulated activity insert failure/,
    );
    assert.equal(store.length, 0);
  });
});

describe("Tasks Unit Tests - Permissions & Legacy Fallback", () => {
  it("exposes all expected task permission keys in defaults", () => {
    assert.deepEqual(CHANNEL_PERMISSION_GROUPS.tasks, [
      "create",
      "updateOwn",
      "updateAll",
      "deleteOwn",
      "deleteAll",
      "assign",
      "changeStatus",
      "comment",
      "deleteCommentAll",
    ]);

    assert.equal(DEFAULT_CHANNEL_PERMISSIONS.ADMIN.tasks.deleteAll, true);
    assert.equal(DEFAULT_CHANNEL_PERMISSIONS.MANAGER.tasks.assign, true);
    assert.equal(DEFAULT_CHANNEL_PERMISSIONS.MANAGER.tasks.deleteAll, false);
    assert.equal(DEFAULT_CHANNEL_PERMISSIONS.MEMBER.tasks.assign, false);
    assert.equal(DEFAULT_CHANNEL_PERMISSIONS.MEMBER.tasks.changeStatus, true);
  });

  it("backfills missing tasks permissions on legacy ChatPermission documents", async () => {
    stubProp(ChatPermission, "find", () => ({
      lean: async () => [
        {
          workspaceId: IDS.workspace,
          role: "MEMBER",
          permissions: {
            messages: { send: true },
          },
        },
      ],
    }));

    const docs = await getAllPermissionsService(IDS.workspace);
    assert.equal(docs[0].permissions.tasks.create, true);
    assert.equal(docs[0].permissions.tasks.assign, false);

    stubProp(ChatPermission, "findOne", () => ({
      select: () => ({
        lean: async () => ({
          permissions: {
            messages: { send: true },
          },
        }),
      }),
    }));

    let nextCalled = false;
    const req = {
      params: { workspaceId: IDS.workspace },
      user: { userId: IDS.actor },
      membership: { role: "GUEST" },
      channelMembership: { role: "MEMBER" },
    };

    await new Promise((resolve, reject) => {
      const mw = checkPermission("tasks.create");
      mw(req, {}, (err) => {
        if (err) return reject(err);
        nextCalled = true;
        resolve();
      });
    });

    assert.equal(nextCalled, true);
    assert.equal(req.permission.tasks.create, true);
    assert.equal(req.permission.tasks.assign, false);
  });

  it("blocks GUEST without channel membership when checking task permission", async () => {
    const req = {
      params: { workspaceId: IDS.workspace },
      user: { userId: IDS.actor },
      membership: { role: "GUEST" },
      channelMembership: null,
    };

    await assert.rejects(
      () =>
        new Promise((resolve, reject) => {
          const mw = checkPermission("tasks.create");
          mw(req, {}, (err) => (err ? reject(err) : resolve()));
        }),
      (err) => err.statusCode === 403,
    );
  });
});

describe("Tasks Unit Tests - Notifications", () => {
  it("maps TASK_COMPLETED to emailTaskUpdated preference and avoids self-notifications", async () => {
    assert.deepEqual(
      PREFERENCE_KEY_BY_TYPE[NOTIFICATION_TYPES.TASK_COMPLETED],
      { email: "emailTaskUpdated", push: null },
    );

    const createCalls = [];
    stubProp(prisma.notificationPreference, "findUnique", async () => null);
    stubProp(prisma.notification, "create", async ({ data }) => {
      createCalls.push(data);
      return { id: "notif-1", ...data, createdAt: new Date() };
    });
    stubProp(prisma.user, "findMany", async () => []);
    stubProp(prisma.notification, "count", async () => 1);
    stubProp(prisma.notification, "findUnique", async () => null);

    // Self-assignment should not notify actor
    await dispatchTaskAssignedNotification({
      workspaceId: IDS.workspace,
      channel: { name: "general" },
      channelId: IDS.channel,
      taskId: IDS.task,
      taskTitle: "Self task",
      assigneeUserId: IDS.actor,
      actorId: IDS.actor,
    });
    assert.equal(createCalls.length, 0);

    // Assigning another user dispatches TASK_ASSIGNED
    await dispatchTaskAssignedNotification({
      workspaceId: IDS.workspace,
      channel: { name: "general" },
      channelId: IDS.channel,
      taskId: IDS.task,
      taskTitle: "Assigned task",
      assigneeUserId: IDS.assignee,
      actorId: IDS.actor,
    });
    assert.equal(createCalls.length, 1);
    assert.equal(createCalls[0].type, "TASK_ASSIGNED");
    assert.equal(createCalls[0].userId, IDS.assignee);
    assert.equal(createCalls[0].entityType, "TASK");
    assert.equal(createCalls[0].entityId, IDS.task);

    // Task completion notifies creator & assignees excluding actor
    await dispatchTaskUpdatedNotifications({
      workspaceId: IDS.workspace,
      channel: { name: "general" },
      channelId: IDS.channel,
      task: {
        id: IDS.task,
        title: "Ship phase 7",
        status: "DONE",
        priority: "HIGH",
        createdBy: IDS.creator,
        assignments: [{ userId: IDS.assignee }, { userId: IDS.actor }],
      },
      meta: { statusChanged: true, previousStatus: "REVIEW" },
      actorId: IDS.actor,
    });

    const completedTargets = createCalls
      .filter((c) => c.type === "TASK_COMPLETED")
      .map((c) => c.userId)
      .sort();
    assert.deepEqual(completedTargets, [IDS.assignee, IDS.creator].sort());
  });

  it("does not throw when notification dispatch fails and skips users with inAppEnabled=false", async () => {
    const createCalls = [];
    stubProp(prisma.notificationPreference, "findUnique", async () => ({
      inAppEnabled: false,
    }));
    stubProp(prisma.notification, "create", async ({ data }) => {
      createCalls.push(data);
      return data;
    });

    await dispatchTaskAssignedNotification({
      workspaceId: IDS.workspace,
      channel: { name: "general" },
      channelId: IDS.channel,
      taskId: IDS.task,
      taskTitle: "Muted notif",
      assigneeUserId: IDS.assignee,
      actorId: IDS.actor,
    });
    assert.equal(createCalls.length, 0);

    // Simulate DB failure during comment lookup
    stubProp(prisma.task, "findFirst", async () => {
      throw new Error("Postgres transient failure");
    });

    await assert.doesNotReject(() =>
      dispatchTaskCommentNotifications({
        workspaceId: IDS.workspace,
        channel: { name: "general" },
        channelId: IDS.channel,
        taskId: IDS.task,
        comment: { id: "c1", content: "Hello" },
        actorId: IDS.actor,
      }),
    );
  });
});
