import "dotenv/config";
import http from "node:http";
import { randomUUID } from "node:crypto";
import { describe, it, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import express from "express";

import { prisma } from "@config/connectPostgres.js";
import Channel from "@features/chat/channel/channel.models.js";
import ChannelMember from "@features/chat/member/channelMember.models.js";
import ChatPermission from "@common/permission/permission.models.js";
import { DEFAULT_CHANNEL_PERMISSIONS } from "@common/permission/permission.constants.js";
import chatRoutes from "@features/chat/index.js";
import { initializeRateLimiters } from "@middleware/rateLimitter.middleware.js";
import { generateAccessToken } from "@utils/jwt.js";
import {
  initWebSocketServer,
  getIO,
} from "../../../realtime/websocket.server.js";
import { channelRoom } from "../../../realtime/websocket.rooms.js";

const WORKSPACE_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_WORKSPACE_ID = "99999999-9999-4999-8999-999999999999";

const CHANNELS = {
  PUBLIC_GROUP: "507f1f77bcf86cd799439011",
  SECOND_GROUP: "507f1f77bcf86cd799439012",
  PRIVATE_GROUP: "507f1f77bcf86cd799439013",
  ARCHIVED_GROUP: "507f1f77bcf86cd799439014",
  REMOVED_GROUP: "507f1f77bcf86cd799439015",
  DM_CHANNEL: "507f1f77bcf86cd799439016",
  OTHER_WS_GROUP: "507f1f77bcf86cd799439017",
};

const USERS = {
  OWNER: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
  MANAGER: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2",
  ADMIN_MEMBER: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3",
  MEMBER_B: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4",
  GUEST_USER: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa5",
  OUTSIDER: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa6",
  INACTIVE_USER: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa7",
};

const tokenFor = (userId, username = "tester") =>
  generateAccessToken({
    userId,
    email: `${username}@example.com`,
    username,
  });

const pickSelect = (record, select) => {
  if (!record || !select) return record ? { ...record } : null;
  const result = {};
  for (const [key, enabled] of Object.entries(select)) {
    if (enabled) result[key] = record[key];
  }
  return result;
};

const matchesWhere = (record, where = {}) => {
  for (const [key, cond] of Object.entries(where)) {
    if (key === "AND") {
      if (!cond.every((sub) => matchesWhere(record, sub))) return false;
      continue;
    }
    if (key === "OR") {
      if (!cond.some((sub) => matchesWhere(record, sub))) return false;
      continue;
    }
    if (key === "assignments" && cond?.some) {
      const hasMatch = state.taskAssignments.some(
        (a) => a.taskId === record.id && matchesWhere(a, cond.some),
      );
      if (!hasMatch) return false;
      continue;
    }

    const val = record[key];
    if (cond === null || typeof cond !== "object" || cond instanceof Date) {
      const left = val instanceof Date ? val.getTime() : val;
      const right = cond instanceof Date ? cond.getTime() : cond;
      if (left !== right) return false;
    } else {
      const toComparable = (v) => (v instanceof Date ? v.getTime() : v);
      const cmpVal = toComparable(val);
      if ("contains" in cond) {
        const hay = String(val ?? "");
        const needle = String(cond.contains);
        const matched =
          cond.mode === "insensitive"
            ? hay.toLowerCase().includes(needle.toLowerCase())
            : hay.includes(needle);
        if (!matched) return false;
      }
      if ("gte" in cond && (val == null || cmpVal < toComparable(cond.gte))) {
        return false;
      }
      if ("lte" in cond && (val == null || cmpVal > toComparable(cond.lte))) {
        return false;
      }
      if ("lt" in cond && (val == null || cmpVal >= toComparable(cond.lt))) {
        return false;
      }
      if ("gt" in cond && (val == null || cmpVal <= toComparable(cond.gt))) {
        return false;
      }
      if ("in" in cond && !cond.in.includes(val)) {
        return false;
      }
    }
  }
  return true;
};

const sortRows = (rows, orderBy) => {
  if (!orderBy) return [...rows];
  const criteria = Array.isArray(orderBy) ? orderBy : [orderBy];
  return [...rows].sort((a, b) => {
    for (const entry of criteria) {
      const [field, dir] = Object.entries(entry)[0];
      const av = a[field] instanceof Date ? a[field].getTime() : a[field];
      const bv = b[field] instanceof Date ? b[field].getTime() : b[field];
      if (av === bv) continue;
      if (dir === "asc") return av < bv ? -1 : 1;
      return av > bv ? -1 : 1;
    }
    return 0;
  });
};

const hydrateTask = (task, include) => {
  const base = { ...task };
  if (!include) return base;

  if (include.creator) {
    const user = state.users.find((u) => u.id === task.createdBy) || null;
    base.creator = pickSelect(user, include.creator.select);
  }

  if (include.assignments) {
    const rows = state.taskAssignments
      .filter((a) => a.taskId === task.id)
      .sort((a, b) => a.assignedAt - b.assignedAt);
    base.assignments = rows.map((assignment) => {
      const user = state.users.find((u) => u.id === assignment.userId) || null;
      return {
        ...assignment,
        user: include.assignments.include?.user
          ? pickSelect(user, include.assignments.include.user.select)
          : undefined,
      };
    });
  }

  if (include.subtasks) {
    base.subtasks = state.subtasks
      .filter((s) => s.taskId === task.id)
      .sort((a, b) => a.createdAt - b.createdAt)
      .map((s) => ({ ...s }));
  }

  if (include._count?.select) {
    const commentWhere = include._count.select.comments?.where || {};
    base._count = {
      comments: state.taskComments.filter(
        (c) => c.taskId === task.id && matchesWhere(c, commentWhere),
      ).length,
      subtasks: state.subtasks.filter((s) => s.taskId === task.id).length,
    };
  }

  return base;
};

const state = {
  users: [],
  workspaceMembers: [],
  channels: [],
  channelMembers: [],
  chatPermissions: [],
  tasks: [],
  taskAssignments: [],
  subtasks: [],
  taskComments: [],
  taskActivities: [],
  notifications: [],
  notificationPreferences: [],
  emittedEvents: [],
};

let seqCounter = 0;
const nextTimestamp = () => new Date(1796600000000 + ++seqCounter * 10);

const resetState = () => {
  seqCounter = 0;
  state.users = [
    { id: USERS.OWNER, firstName: "Owner", lastName: "User", username: "owner", avatar_url: null, status: "ACTIVE", deleted_at: null },
    { id: USERS.MANAGER, firstName: "Manager", lastName: "User", username: "manager", avatar_url: null, status: "ACTIVE", deleted_at: null },
    { id: USERS.ADMIN_MEMBER, firstName: "Alice", lastName: "Admin", username: "alice", avatar_url: null, status: "ACTIVE", deleted_at: null },
    { id: USERS.MEMBER_B, firstName: "Bob", lastName: "Member", username: "bob", avatar_url: null, status: "ACTIVE", deleted_at: null },
    { id: USERS.GUEST_USER, firstName: "Gus", lastName: "Guest", username: "guest", avatar_url: null, status: "ACTIVE", deleted_at: null },
    { id: USERS.OUTSIDER, firstName: "Out", lastName: "Sider", username: "outsider", avatar_url: null, status: "ACTIVE", deleted_at: null },
    { id: USERS.INACTIVE_USER, firstName: "In", lastName: "Active", username: "inactive", avatar_url: null, status: "INACTIVE", deleted_at: null },
  ];

  state.workspaceMembers = [
    { workspace_id: WORKSPACE_ID, user_id: USERS.OWNER, role: "OWNER", is_active: true, workspace: { id: WORKSPACE_ID, deleted_at: null } },
    { workspace_id: WORKSPACE_ID, user_id: USERS.MANAGER, role: "MANAGER", is_active: true, workspace: { id: WORKSPACE_ID, deleted_at: null } },
    { workspace_id: WORKSPACE_ID, user_id: USERS.ADMIN_MEMBER, role: "MEMBER", is_active: true, workspace: { id: WORKSPACE_ID, deleted_at: null } },
    { workspace_id: WORKSPACE_ID, user_id: USERS.MEMBER_B, role: "MEMBER", is_active: true, workspace: { id: WORKSPACE_ID, deleted_at: null } },
    { workspace_id: WORKSPACE_ID, user_id: USERS.GUEST_USER, role: "GUEST", is_active: true, workspace: { id: WORKSPACE_ID, deleted_at: null } },
    { workspace_id: WORKSPACE_ID, user_id: USERS.INACTIVE_USER, role: "MEMBER", is_active: true, workspace: { id: WORKSPACE_ID, deleted_at: null } },
    { workspace_id: OTHER_WORKSPACE_ID, user_id: USERS.OUTSIDER, role: "OWNER", is_active: true, workspace: { id: OTHER_WORKSPACE_ID, deleted_at: null } },
  ];

  state.channels = [
    { _id: CHANNELS.PUBLIC_GROUP, name: "engineering", type: "GROUP", workspaceId: WORKSPACE_ID, isArchived: false, isRemoved: false, isPrivate: false },
    { _id: CHANNELS.SECOND_GROUP, name: "design", type: "GROUP", workspaceId: WORKSPACE_ID, isArchived: false, isRemoved: false, isPrivate: false },
    { _id: CHANNELS.PRIVATE_GROUP, name: "secret-ops", type: "GROUP", workspaceId: WORKSPACE_ID, isArchived: false, isRemoved: false, isPrivate: true },
    { _id: CHANNELS.ARCHIVED_GROUP, name: "legacy", type: "GROUP", workspaceId: WORKSPACE_ID, isArchived: true, isRemoved: false, isPrivate: false },
    { _id: CHANNELS.REMOVED_GROUP, name: "deleted-ch", type: "GROUP", workspaceId: WORKSPACE_ID, isArchived: false, isRemoved: true, isPrivate: false },
    { _id: CHANNELS.DM_CHANNEL, name: "dm-1", type: "DM", workspaceId: WORKSPACE_ID, isArchived: false, isRemoved: false, isPrivate: true },
    { _id: CHANNELS.OTHER_WS_GROUP, name: "other-ws", type: "GROUP", workspaceId: OTHER_WORKSPACE_ID, isArchived: false, isRemoved: false, isPrivate: false },
  ];

  state.channelMembers = [
    { _id: "cm1", channelId: CHANNELS.PUBLIC_GROUP, userId: USERS.ADMIN_MEMBER, role: "ADMIN", isRemoved: false },
    { _id: "cm2", channelId: CHANNELS.PUBLIC_GROUP, userId: USERS.MEMBER_B, role: "MEMBER", isRemoved: false },
    { _id: "cm3", channelId: CHANNELS.PUBLIC_GROUP, userId: USERS.GUEST_USER, role: "MEMBER", isRemoved: false },
    { _id: "cm4", channelId: CHANNELS.SECOND_GROUP, userId: USERS.ADMIN_MEMBER, role: "ADMIN", isRemoved: false },
    { _id: "cm5", channelId: CHANNELS.PRIVATE_GROUP, userId: USERS.ADMIN_MEMBER, role: "ADMIN", isRemoved: false },
    { _id: "cm6", channelId: CHANNELS.ARCHIVED_GROUP, userId: USERS.ADMIN_MEMBER, role: "ADMIN", isRemoved: false },
    { _id: "cm7", channelId: CHANNELS.DM_CHANNEL, userId: USERS.ADMIN_MEMBER, role: "ADMIN", isRemoved: false },
    { _id: "cm8", channelId: CHANNELS.OTHER_WS_GROUP, userId: USERS.OUTSIDER, role: "ADMIN", isRemoved: false },
  ];

  state.chatPermissions = ["ADMIN", "MANAGER", "MEMBER"].map((role) => ({
    workspaceId: WORKSPACE_ID,
    role,
    permissions: structuredClone(DEFAULT_CHANNEL_PERMISSIONS[role]),
  }));

  state.tasks = [];
  state.taskAssignments = [];
  state.subtasks = [];
  state.taskComments = [];
  state.taskActivities = [];
  state.notifications = [];
  state.notificationPreferences = [];
  state.emittedEvents = [];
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

const installStatefulMocks = () => {
  stubProp(Channel, "findById", (id) => ({
    select: () => ({
      lean: async () =>
        state.channels.find((c) => String(c._id) === String(id)) || null,
    }),
  }));

  stubProp(Channel, "findOne", (query) => ({
    select: () => ({
      lean: async () =>
        state.channels.find(
          (c) =>
            String(c._id) === String(query._id) &&
            (!query.workspaceId ||
              String(c.workspaceId) === String(query.workspaceId)),
        ) || null,
    }),
  }));

  stubProp(ChannelMember, "findOne", (query) => {
    const resolve = async () =>
      state.channelMembers.find(
        (m) =>
          String(m.channelId) === String(query.channelId) &&
          String(m.userId) === String(query.userId) &&
          (query.isRemoved === undefined || m.isRemoved === query.isRemoved),
      ) || null;
    return {
      lean: resolve,
      select: () => ({ lean: resolve }),
    };
  });

  stubProp(ChatPermission, "findOne", (query) => ({
    select: () => ({
      lean: async () =>
        state.chatPermissions.find(
          (p) =>
            String(p.workspaceId) === String(query.workspaceId) &&
            p.role === query.role,
        ) || null,
    }),
  }));

  stubProp(prisma.workspaceMember, "findUnique", async ({ where }) => {
    const key = where.workspace_id_user_id;
    return (
      state.workspaceMembers.find(
        (m) => m.workspace_id === key.workspace_id && m.user_id === key.user_id,
      ) || null
    );
  });

  stubProp(prisma.user, "findFirst", async ({ where, select }) => {
    const found = state.users.find((u) => matchesWhere(u, where)) || null;
    return pickSelect(found, select);
  });

  stubProp(prisma.user, "findMany", async ({ where, select }) =>
    state.users
      .filter((u) => matchesWhere(u, where))
      .map((u) => pickSelect(u, select)),
  );

  stubProp(prisma.notificationPreference, "findUnique", async ({ where }) =>
    state.notificationPreferences.find((p) => p.userId === where.userId) ||
    null,
  );

  stubProp(prisma.notification, "create", async ({ data }) => {
    const record = {
      id: data.id || randomUUID(),
      ...data,
      isRead: false,
      createdAt: nextTimestamp(),
      expireAt: new Date(Date.now() + 86400000),
    };
    state.notifications.push(record);
    return record;
  });

  stubProp(prisma.notification, "count", async ({ where }) =>
    state.notifications.filter((n) => matchesWhere(n, where)).length,
  );

  stubProp(prisma.notification, "findUnique", async () => null);

  let lockQueue = Promise.resolve();

  stubProp(prisma, "$transaction", async (fn) => {
    const run = async () => {
      const snapshot = {
        tasks: structuredClone(state.tasks),
        taskAssignments: structuredClone(state.taskAssignments),
        subtasks: structuredClone(state.subtasks),
        taskComments: structuredClone(state.taskComments),
        taskActivities: structuredClone(state.taskActivities),
      };
      try {
        return await fn(prisma);
      } catch (err) {
        state.tasks = snapshot.tasks;
        state.taskAssignments = snapshot.taskAssignments;
        state.subtasks = snapshot.subtasks;
        state.taskComments = snapshot.taskComments;
        state.taskActivities = snapshot.taskActivities;
        throw err;
      }
    };

    const prev = lockQueue;
    let release;
    lockQueue = new Promise((r) => {
      release = r;
    });
    await prev;
    try {
      return await run();
    } finally {
      release();
    }
  });

  stubProp(prisma, "$queryRaw", async () => [{ ok: 1 }]);

  stubProp(prisma.task, "aggregate", async ({ where }) => {
    const matching = state.tasks.filter((t) => matchesWhere(t, where));
    const maxPos = matching.reduce(
      (max, t) => (t.boardPosition > max ? t.boardPosition : max),
      -1,
    );
    return { _max: { boardPosition: matching.length ? maxPos : null } };
  });

  stubProp(prisma.task, "create", async ({ data, include }) => {
    const now = nextTimestamp();
    const record = {
      id: randomUUID(),
      ...data,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      deletedBy: null,
    };
    state.tasks.push(record);
    return hydrateTask(record, include);
  });

  stubProp(prisma.task, "findFirst", async ({ where, include, select }) => {
    const found = state.tasks.find((t) => matchesWhere(t, where)) || null;
    if (!found) return null;
    if (select) return pickSelect(found, select);
    return hydrateTask(found, include);
  });

  stubProp(prisma.task, "findMany", async ({ where, orderBy, take, include, select }) => {
    let rows = sortRows(
      state.tasks.filter((t) => matchesWhere(t, where)),
      orderBy,
    );
    if (typeof take === "number") rows = rows.slice(0, take);
    if (select) return rows.map((r) => pickSelect(r, select));
    return rows.map((r) => hydrateTask(r, include));
  });

  stubProp(prisma.task, "update", async ({ where, data, include }) => {
    const idx = state.tasks.findIndex((t) => t.id === where.id);
    if (idx === -1) throw new Error("Task not found");
    state.tasks[idx] = {
      ...state.tasks[idx],
      ...data,
      updatedAt: nextTimestamp(),
    };
    return hydrateTask(state.tasks[idx], include);
  });

  stubProp(prisma.taskAssignment, "findUnique", async ({ where, include }) => {
    const key = where.taskId_userId;
    const found =
      state.taskAssignments.find(
        (a) => a.taskId === key.taskId && a.userId === key.userId,
      ) || null;
    if (!found) return null;
    const result = { ...found };
    if (include?.user) {
      result.user = pickSelect(
        state.users.find((u) => u.id === found.userId),
        include.user.select,
      );
    }
    return result;
  });

  stubProp(prisma.taskAssignment, "create", async ({ data, include }) => {
    if (
      state.taskAssignments.some(
        (a) => a.taskId === data.taskId && a.userId === data.userId,
      )
    ) {
      const err = new Error("Unique constraint");
      err.code = "P2002";
      throw err;
    }
    const record = {
      id: randomUUID(),
      ...data,
      assignedAt: nextTimestamp(),
    };
    state.taskAssignments.push(record);
    const result = { ...record };
    if (include?.user) {
      result.user = pickSelect(
        state.users.find((u) => u.id === record.userId),
        include.user.select,
      );
    }
    return result;
  });

  stubProp(prisma.taskAssignment, "delete", async ({ where }) => {
    const key = where.taskId_userId;
    const idx = state.taskAssignments.findIndex(
      (a) => a.taskId === key.taskId && a.userId === key.userId,
    );
    const [removed] = state.taskAssignments.splice(idx, 1);
    return removed;
  });

  stubProp(prisma.subtask, "create", async ({ data }) => {
    const now = nextTimestamp();
    const record = {
      id: randomUUID(),
      ...data,
      completed: false,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    state.subtasks.push(record);
    return { ...record };
  });

  stubProp(prisma.subtask, "findFirst", async ({ where }) => {
    const found = state.subtasks.find((s) => matchesWhere(s, where)) || null;
    return found ? { ...found } : null;
  });

  stubProp(prisma.subtask, "update", async ({ where, data }) => {
    const idx = state.subtasks.findIndex((s) => s.id === where.id);
    state.subtasks[idx] = {
      ...state.subtasks[idx],
      ...data,
      updatedAt: nextTimestamp(),
    };
    return { ...state.subtasks[idx] };
  });

  stubProp(prisma.subtask, "delete", async ({ where }) => {
    const idx = state.subtasks.findIndex((s) => s.id === where.id);
    const [removed] = state.subtasks.splice(idx, 1);
    return removed;
  });

  const hydrateComment = (comment, include) => {
    const result = { ...comment };
    if (include?.user) {
      result.user = pickSelect(
        state.users.find((u) => u.id === comment.userId),
        include.user.select,
      );
    }
    return result;
  };

  stubProp(prisma.taskComment, "create", async ({ data, include }) => {
    const now = nextTimestamp();
    const record = {
      id: randomUUID(),
      ...data,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    state.taskComments.push(record);
    return hydrateComment(record, include);
  });

  stubProp(prisma.taskComment, "findFirst", async ({ where, include, select }) => {
    const found = state.taskComments.find((c) => matchesWhere(c, where)) || null;
    if (!found) return null;
    if (select) return pickSelect(found, select);
    return hydrateComment(found, include);
  });

  stubProp(prisma.taskComment, "findMany", async ({ where, orderBy, take, include }) => {
    let rows = sortRows(
      state.taskComments.filter((c) => matchesWhere(c, where)),
      orderBy,
    );
    if (typeof take === "number") rows = rows.slice(0, take);
    return rows.map((c) => hydrateComment(c, include));
  });

  stubProp(prisma.taskComment, "update", async ({ where, data, include }) => {
    const idx = state.taskComments.findIndex((c) => c.id === where.id);
    state.taskComments[idx] = {
      ...state.taskComments[idx],
      ...data,
      updatedAt: nextTimestamp(),
    };
    return hydrateComment(state.taskComments[idx], include);
  });

  stubProp(prisma.taskActivity, "create", async ({ data }) => {
    const record = {
      id: randomUUID(),
      ...data,
      createdAt: nextTimestamp(),
    };
    state.taskActivities.push(record);
    return record;
  });

  stubProp(prisma.taskActivity, "findMany", async ({ where, orderBy, take, include }) => {
    let rows = sortRows(
      state.taskActivities.filter((a) => matchesWhere(a, where)),
      orderBy,
    );
    if (typeof take === "number") rows = rows.slice(0, take);
    return rows.map((a) => ({
      ...a,
      actor: include?.actor
        ? pickSelect(
            state.users.find((u) => u.id === a.actorId),
            include.actor.select,
          )
        : undefined,
    }));
  });
};

let server;
let baseUrl;

const requestJson = async (
  path,
  { method = "GET", userId = USERS.ADMIN_MEMBER, body } = {},
) => {
  const headers = { "Content-Type": "application/json" };
  if (userId) headers.Authorization = `Bearer ${tokenFor(userId)}`;

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await response.json();
  return { status: response.status, body: json };
};

const tasksPath = (channelId, suffix = "", workspaceId = WORKSPACE_ID) =>
  `/api/workspaces/${workspaceId}/chat/channels/${channelId}/tasks${suffix}`;

let prevNodeEnv;

before(async () => {
  prevNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = "development";
  initializeRateLimiters();

  resetState();
  installStatefulMocks();

  const app = express();
  app.use(express.json());
  app.use("/api/workspaces/:workspaceId/chat", chatRoutes);
  app.use((err, req, res, next) => {
    const statusCode = err.statusCode || err.status || 500;
    res.status(statusCode).json({
      success: false,
      message: statusCode >= 500 ? "Internal server error" : err.message,
    });
  });

  server = http.createServer(app);
  const io = initWebSocketServer(server);
  const originalTo = io.to.bind(io);
  io.to = (room) => {
    const target = originalTo(room);
    const originalEmit = target.emit.bind(target);
    target.emit = (event, payload) => {
      state.emittedEvents.push({ room, event, payload });
      return originalEmit(event, payload);
    };
    return target;
  };

  await new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  process.env.NODE_ENV = prevNodeEnv;
  const io = getIO();
  await io?.close();
  await new Promise((resolve) => server.close(resolve));
  while (stubs.length > 0) {
    const { target, key, original } = stubs.pop();
    if (original) Object.defineProperty(target, key, original);
    else delete target[key];
  }
});

beforeEach(() => {
  resetState();
});

describe("Tasks API Integration Tests", () => {
  it("enforces authentication, channel types, workspace scope, archived/removed/private rules", async () => {
    // 1. Unauthenticated rejected (401)
    const unauth = await requestJson(tasksPath(CHANNELS.PUBLIC_GROUP), {
      userId: null,
    });
    assert.equal(unauth.status, 401);

    // 2. Reject DM creation (400) and non-emit check
    const dmRes = await requestJson(tasksPath(CHANNELS.DM_CHANNEL), {
      method: "POST",
      body: { title: "Bad DM task" },
    });
    assert.equal(dmRes.status, 400);
    assert.equal(state.emittedEvents.length, 0);

    // 3. Reject missing / cross-workspace / removed channels (404)
    const missing = await requestJson(
      tasksPath("507f1f77bcf86cd799439099"),
      { method: "POST", body: { title: "Missing" } },
    );
    assert.equal(missing.status, 404);

    const crossWs = await requestJson(tasksPath(CHANNELS.OTHER_WS_GROUP), {
      userId: USERS.ADMIN_MEMBER,
    });
    assert.equal(crossWs.status, 404);

    const removed = await requestJson(tasksPath(CHANNELS.REMOVED_GROUP));
    assert.equal(removed.status, 404);

    // 4. Reject non-member on private channel (403)
    const privateDeny = await requestJson(tasksPath(CHANNELS.PRIVATE_GROUP), {
      userId: USERS.MEMBER_B,
    });
    assert.equal(privateDeny.status, 403);

    // 5. Archived channel allows reads (200) and rejects mutations (410)
    const archivedSeedTask = {
      id: randomUUID(),
      workspaceId: WORKSPACE_ID,
      channelId: CHANNELS.ARCHIVED_GROUP,
      title: "Archived readable",
      description: null,
      status: "TODO",
      priority: "MEDIUM",
      createdBy: USERS.ADMIN_MEMBER,
      deadline: null,
      boardPosition: 0,
      completedAt: null,
      createdAt: nextTimestamp(),
      updatedAt: nextTimestamp(),
      deletedAt: null,
      deletedBy: null,
    };
    state.tasks.push(archivedSeedTask);

    const archRead = await requestJson(tasksPath(CHANNELS.ARCHIVED_GROUP));
    assert.equal(archRead.status, 200);
    assert.equal(archRead.body.data.tasks.length, 1);

    const archBoard = await requestJson(
      tasksPath(CHANNELS.ARCHIVED_GROUP, "/board"),
    );
    assert.equal(archBoard.status, 200);

    const archCreate = await requestJson(tasksPath(CHANNELS.ARCHIVED_GROUP), {
      method: "POST",
      body: { title: "Fail" },
    });
    assert.equal(archCreate.status, 410);

    const archPatch = await requestJson(
      tasksPath(CHANNELS.ARCHIVED_GROUP, `/${archivedSeedTask.id}`),
      { method: "PATCH", body: { title: "Fail edit" } },
    );
    assert.equal(archPatch.status, 410);

    const archSubtask = await requestJson(
      tasksPath(CHANNELS.ARCHIVED_GROUP, `/${archivedSeedTask.id}/subtasks`),
      { method: "POST", body: { title: "Fail subtask" } },
    );
    assert.equal(archSubtask.status, 410);

    const archComment = await requestJson(
      tasksPath(CHANNELS.ARCHIVED_GROUP, `/${archivedSeedTask.id}/comments`),
      { method: "POST", body: { content: "Fail comment" } },
    );
    assert.equal(archComment.status, 410);
    assert.equal(state.emittedEvents.length, 0);
  });

  it("handles CRUD, filtering, pagination, soft-delete, and cross-channel IDOR", async () => {
    const t1 = await requestJson(tasksPath(CHANNELS.PUBLIC_GROUP), {
      method: "POST",
      userId: USERS.ADMIN_MEMBER,
      body: {
        title: "Build Auth API",
        priority: "HIGH",
        deadline: "2026-12-20T00:00:00Z",
      },
    });
    assert.equal(t1.status, 201);
    assert.equal(t1.body.data.boardPosition, 0);
    assert.equal(t1.body.data.completionPercentage, 0);

    const t2 = await requestJson(tasksPath(CHANNELS.PUBLIC_GROUP), {
      method: "POST",
      userId: USERS.MEMBER_B,
      body: {
        title: "Design Banner",
        priority: "LOW",
        status: "IN_PROGRESS",
        deadline: "2026-12-28T00:00:00Z",
      },
    });
    assert.equal(t2.status, 201);

    // Emit checks after task creation
    assert.ok(
      state.emittedEvents.some(
        (e) =>
          e.room === channelRoom(CHANNELS.PUBLIC_GROUP) &&
          e.event === "task:created" &&
          e.payload.task.id === t1.body.data.id,
      ),
    );

    // Filtering + pagination
    const filtered = await requestJson(
      tasksPath(CHANNELS.PUBLIC_GROUP, "?priority=HIGH&search=Auth"),
    );
    assert.equal(filtered.status, 200);
    assert.equal(filtered.body.data.tasks.length, 1);
    assert.equal(filtered.body.data.tasks[0].id, t1.body.data.id);

    const page1 = await requestJson(
      tasksPath(CHANNELS.PUBLIC_GROUP, "?limit=1"),
    );
    assert.equal(page1.body.data.tasks.length, 1);
    assert.equal(page1.body.data.pagination.hasMore, true);

    const page2 = await requestJson(
      tasksPath(
        CHANNELS.PUBLIC_GROUP,
        `?limit=1&cursor=${encodeURIComponent(page1.body.data.pagination.nextCursor)}`,
      ),
    );
    assert.equal(page2.body.data.tasks.length, 1);
    assert.equal(page2.body.data.pagination.hasMore, false);

    // Cross-channel IDOR prevented (404)
    const crossChannelGet = await requestJson(
      tasksPath(CHANNELS.SECOND_GROUP, `/${t1.body.data.id}`),
      { userId: USERS.ADMIN_MEMBER },
    );
    assert.equal(crossChannelGet.status, 404);

    // Ownership: MEMBER_B cannot delete ADMIN_MEMBER's task (403)
    const forbidDelete = await requestJson(
      tasksPath(CHANNELS.PUBLIC_GROUP, `/${t1.body.data.id}`),
      { method: "DELETE", userId: USERS.MEMBER_B },
    );
    assert.equal(forbidDelete.status, 403);

    // Soft delete works for owner & excludes from reads
    const delRes = await requestJson(
      tasksPath(CHANNELS.PUBLIC_GROUP, `/${t1.body.data.id}`),
      { method: "DELETE", userId: USERS.ADMIN_MEMBER },
    );
    assert.equal(delRes.status, 200);
    assert.ok(
      state.emittedEvents.some((e) => e.event === "task:deleted"),
    );

    const afterDelGet = await requestJson(
      tasksPath(CHANNELS.PUBLIC_GROUP, `/${t1.body.data.id}`),
    );
    assert.equal(afterDelGet.status, 404);

    const afterDelList = await requestJson(tasksPath(CHANNELS.PUBLIC_GROUP));
    assert.equal(afterDelList.body.data.tasks.length, 1);
  });

  it("enforces assignee eligibility (active ChannelMember + Workspace + User), duplicates, and notifications", async () => {
    const created = await requestJson(tasksPath(CHANNELS.PUBLIC_GROUP), {
      method: "POST",
      userId: USERS.ADMIN_MEMBER,
      body: { title: "Assignee Test Task" },
    });
    const taskId = created.body.data.id;

    // Workspace OWNER & MANAGER can access public channel, yet WITHOUT ChannelMember cannot be assigned (400)
    const ownerAssign = await requestJson(
      tasksPath(CHANNELS.PUBLIC_GROUP, `/${taskId}/assignees`),
      {
        method: "POST",
        userId: USERS.ADMIN_MEMBER,
        body: { userId: USERS.OWNER },
      },
    );
    assert.equal(ownerAssign.status, 400);

    const managerAssign = await requestJson(
      tasksPath(CHANNELS.PUBLIC_GROUP, `/${taskId}/assignees`),
      {
        method: "POST",
        userId: USERS.MANAGER,
        body: { userId: USERS.MANAGER },
      },
    );
    assert.equal(managerAssign.status, 400);

    // Inactive user rejected (404)
    const inactiveAssign = await requestJson(
      tasksPath(CHANNELS.PUBLIC_GROUP, `/${taskId}/assignees`),
      {
        method: "POST",
        userId: USERS.ADMIN_MEMBER,
        body: { userId: USERS.INACTIVE_USER },
      },
    );
    assert.equal(inactiveAssign.status, 404);

    // Member without tasks.assign permission cannot assign (403)
    const memberAssign = await requestJson(
      tasksPath(CHANNELS.PUBLIC_GROUP, `/${taskId}/assignees`),
      {
        method: "POST",
        userId: USERS.MEMBER_B,
        body: { userId: USERS.MEMBER_B },
      },
    );
    assert.equal(memberAssign.status, 403);

    // Admin assigns MEMBER_B & GUEST_USER (multiple assignees)
    const assignB = await requestJson(
      tasksPath(CHANNELS.PUBLIC_GROUP, `/${taskId}/assignees`),
      {
        method: "POST",
        userId: USERS.ADMIN_MEMBER,
        body: { userId: USERS.MEMBER_B },
      },
    );
    assert.equal(assignB.status, 201);

    const assignGuest = await requestJson(
      tasksPath(CHANNELS.PUBLIC_GROUP, `/${taskId}/assignees`),
      {
        method: "POST",
        userId: USERS.ADMIN_MEMBER,
        body: { userId: USERS.GUEST_USER },
      },
    );
    assert.equal(assignGuest.status, 201);

    // Duplicate assignment rejected (409)
    const dup = await requestJson(
      tasksPath(CHANNELS.PUBLIC_GROUP, `/${taskId}/assignees`),
      {
        method: "POST",
        userId: USERS.ADMIN_MEMBER,
        body: { userId: USERS.MEMBER_B },
      },
    );
    assert.equal(dup.status, 409);

    // Remove assignee succeeds & emits task:assignee_removed
    const unassign = await requestJson(
      tasksPath(
        CHANNELS.PUBLIC_GROUP,
        `/${taskId}/assignees/${USERS.GUEST_USER}`,
      ),
      { method: "DELETE", userId: USERS.ADMIN_MEMBER },
    );
    assert.equal(unassign.status, 200);
    assert.ok(
      state.emittedEvents.some(
        (e) =>
          e.event === "task:assignee_added" &&
          e.payload.assignment.userId === USERS.MEMBER_B,
      ),
    );
    assert.ok(
      state.emittedEvents.some(
        (e) =>
          e.event === "task:assignee_removed" &&
          e.payload.userId === USERS.GUEST_USER,
      ),
    );
    assert.ok(
      state.notifications.some(
        (n) => n.type === "TASK_ASSIGNED" && n.userId === USERS.MEMBER_B,
      ),
    );
  });

  it("supports Kanban board ordering, concurrent reorders, completion, subtasks, comments, and activity", async () => {
    const t1 = (
      await requestJson(tasksPath(CHANNELS.PUBLIC_GROUP), {
        method: "POST",
        userId: USERS.ADMIN_MEMBER,
        body: { title: "Card 1" },
      })
    ).body.data;
    const t2 = (
      await requestJson(tasksPath(CHANNELS.PUBLIC_GROUP), {
        method: "POST",
        userId: USERS.ADMIN_MEMBER,
        body: { title: "Card 2" },
      })
    ).body.data;
    const t3 = (
      await requestJson(tasksPath(CHANNELS.PUBLIC_GROUP), {
        method: "POST",
        userId: USERS.ADMIN_MEMBER,
        body: { title: "Card 3" },
      })
    ).body.data;

    // Concurrent reorders stay serialized without gaps/duplicates
    const [r1, r2] = await Promise.all([
      requestJson(tasksPath(CHANNELS.PUBLIC_GROUP, `/${t3.id}`), {
        method: "PATCH",
        userId: USERS.MEMBER_B,
        body: { boardPosition: 0 },
      }),
      requestJson(tasksPath(CHANNELS.PUBLIC_GROUP, `/${t1.id}`), {
        method: "PATCH",
        userId: USERS.MEMBER_B,
        body: { boardPosition: 2 },
      }),
    ]);
    assert.equal(r1.status, 200);
    assert.equal(r2.status, 200);

    // Invalid out-of-range boardPosition rejected (400)
    const badPos = await requestJson(
      tasksPath(CHANNELS.PUBLIC_GROUP, `/${t1.id}`),
      {
        method: "PATCH",
        userId: USERS.ADMIN_MEMBER,
        body: { boardPosition: 99 },
      },
    );
    assert.equal(badPos.status, 400);

    // Board check contiguous positions 0, 1, 2
    const boardBeforeDone = await requestJson(
      tasksPath(CHANNELS.PUBLIC_GROUP, "/board"),
    );
    assert.equal(boardBeforeDone.status, 200);
    assert.deepEqual(
      boardBeforeDone.body.data.columns.TODO.map((t) => t.boardPosition),
      [0, 1, 2],
    );

    // Move task to DONE sets completedAt & emits status_changed + board_updated + updated
    const moveDone = await requestJson(
      tasksPath(CHANNELS.PUBLIC_GROUP, `/${t2.id}`),
      {
        method: "PATCH",
        userId: USERS.ADMIN_MEMBER,
        body: { status: "DONE", boardPosition: 0 },
      },
    );
    assert.equal(moveDone.status, 200);
    assert.ok(moveDone.body.data.completedAt);
    assert.ok(
      state.emittedEvents.some(
        (e) =>
          e.event === "task:status_changed" && e.payload.toStatus === "DONE",
      ),
    );
    assert.ok(
      state.emittedEvents.some(
        (e) =>
          e.event === "task:board_updated" &&
          e.payload.status === "DONE" &&
          e.payload.boardPosition === 0,
      ),
    );

    // Subtasks: create, complete, reopen, cross-task IDOR
    const st1 = await requestJson(
      tasksPath(CHANNELS.PUBLIC_GROUP, `/${t2.id}/subtasks`),
      {
        method: "POST",
        userId: USERS.ADMIN_MEMBER,
        body: { title: "Check edge cases" },
      },
    );
    assert.equal(st1.status, 201);

    const completeSt = await requestJson(
      tasksPath(
        CHANNELS.PUBLIC_GROUP,
        `/${t2.id}/subtasks/${st1.body.data.id}`,
      ),
      {
        method: "PATCH",
        userId: USERS.MEMBER_B,
        body: { completed: true },
      },
    );
    assert.equal(completeSt.status, 200);
    assert.equal(completeSt.body.data.completed, true);

    const detailAfterSubtask = await requestJson(
      tasksPath(CHANNELS.PUBLIC_GROUP, `/${t2.id}`),
    );
    assert.equal(detailAfterSubtask.body.data.completionPercentage, 100);

    const crossTaskSubtask = await requestJson(
      tasksPath(
        CHANNELS.PUBLIC_GROUP,
        `/${t1.id}/subtasks/${st1.body.data.id}`,
      ),
      {
        method: "PATCH",
        userId: USERS.ADMIN_MEMBER,
        body: { completed: false },
      },
    );
    assert.equal(crossTaskSubtask.status, 404);

    // Comments: create, author-only edit, delete permission, cross-task IDOR, pagination
    const commentRes = await requestJson(
      tasksPath(CHANNELS.PUBLIC_GROUP, `/${t2.id}/comments`),
      {
        method: "POST",
        userId: USERS.MEMBER_B,
        body: { content: "Ready for final check" },
      },
    );
    assert.equal(commentRes.status, 201);
    const commentId = commentRes.body.data.id;

    assert.ok(
      state.emittedEvents.some(
        (e) =>
          e.event === "task:comment_created" &&
          e.payload.comment.id === commentId,
      ),
    );
    assert.ok(
      state.notifications.some(
        (n) => n.type === "TASK_UPDATED" && n.userId === USERS.ADMIN_MEMBER,
      ),
    );
    // Actor (MEMBER_B) must not be notified of their own comment
    assert.equal(
      state.notifications.some(
        (n) => n.userId === USERS.MEMBER_B && n.entityId === t2.id,
      ),
      false,
    );

    // Non-author (even ADMIN_MEMBER) cannot edit MEMBER_B's comment (403)
    const nonAuthorEdit = await requestJson(
      tasksPath(CHANNELS.PUBLIC_GROUP, `/${t2.id}/comments/${commentId}`),
      {
        method: "PATCH",
        userId: USERS.ADMIN_MEMBER,
        body: { content: "Rewriting" },
      },
    );
    assert.equal(nonAuthorEdit.status, 403);

    // Cross-task comment IDOR (404)
    const crossTaskComment = await requestJson(
      tasksPath(CHANNELS.PUBLIC_GROUP, `/${t1.id}/comments/${commentId}`),
      {
        method: "DELETE",
        userId: USERS.ADMIN_MEMBER,
      },
    );
    assert.equal(crossTaskComment.status, 404);

    // Admin with deleteCommentAll deletes MEMBER_B's comment (200)
    const modDelete = await requestJson(
      tasksPath(CHANNELS.PUBLIC_GROUP, `/${t2.id}/comments/${commentId}`),
      {
        method: "DELETE",
        userId: USERS.ADMIN_MEMBER,
      },
    );
    assert.equal(modDelete.status, 200);

    const commentsList = await requestJson(
      tasksPath(CHANNELS.PUBLIC_GROUP, `/${t2.id}/comments`),
    );
    assert.equal(commentsList.body.data.comments.length, 0);

    // Activity history includes recorded mutations
    const activityRes = await requestJson(
      tasksPath(CHANNELS.PUBLIC_GROUP, `/${t2.id}/activity`),
    );
    assert.equal(activityRes.status, 200);
    const activityTypes = activityRes.body.data.activities.map((a) => a.type);
    assert.ok(activityTypes.includes("TASK_CREATED"));
    assert.ok(activityTypes.includes("TASK_STATUS_CHANGED"));
    assert.ok(activityTypes.includes("TASK_BOARD_MOVED"));
    assert.ok(activityTypes.includes("SUBTASK_CREATED"));
    assert.ok(activityTypes.includes("SUBTASK_COMPLETED"));
    assert.ok(activityTypes.includes("COMMENT_CREATED"));
    assert.ok(activityTypes.includes("COMMENT_DELETED"));
  });

  it("preserves OWNER/MANAGER channel behavior and GUEST configurable permission behavior", async () => {
    // Workspace OWNER bypasses channel membership and permission docs
    const ownerCreate = await requestJson(tasksPath(CHANNELS.PUBLIC_GROUP), {
      method: "POST",
      userId: USERS.OWNER,
      body: { title: "Owner Task" },
    });
    assert.equal(ownerCreate.status, 201);

    // Workspace MANAGER inherits MANAGER role permissions in public channel without ChannelMember
    const mgrCreate = await requestJson(tasksPath(CHANNELS.PUBLIC_GROUP), {
      method: "POST",
      userId: USERS.MANAGER,
      body: { title: "Manager Task" },
    });
    assert.equal(mgrCreate.status, 201);

    // GUEST_USER with MEMBER role on public channel can create when tasks.create=true,
    // and is blocked (403) when workspace disables tasks.create for MEMBER role
    const guestOk = await requestJson(tasksPath(CHANNELS.PUBLIC_GROUP), {
      method: "POST",
      userId: USERS.GUEST_USER,
      body: { title: "Guest Allowed" },
    });
    assert.equal(guestOk.status, 201);

    const memberPerm = state.chatPermissions.find((p) => p.role === "MEMBER");
    memberPerm.permissions.tasks.create = false;

    const guestBlocked = await requestJson(tasksPath(CHANNELS.PUBLIC_GROUP), {
      method: "POST",
      userId: USERS.GUEST_USER,
      body: { title: "Guest Blocked" },
    });
    assert.equal(guestBlocked.status, 403);
  });
});
