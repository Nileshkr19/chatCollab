import { randomUUID } from "crypto";
import { prisma } from "@config/connectPostgres.js";
import { avatarStorageProvider } from "@config/storage.js";
import apiError from "@utils/apiError.js";
import logger from "@utils/logger.js";
import { hashPassword, verifyPassword } from "@utils/password.js";
import { deleteAllRefreshTokens } from "@utils/tokens.js";
import {
  DEFAULT_USER_PREFERENCES,
  PUBLIC_USER_SELECT,
  USER_PROFILE_SELECT,
} from "./user.constants.js";
import { validateAvatarFile } from "./user.security.js";

const NULLABLE_PROFILE_FIELDS = ["bio", "title", "customStatus", "statusEmoji"];

const normalizeProfileUpdates = (updates) => {
  const data = { ...updates };

  for (const field of NULLABLE_PROFILE_FIELDS) {
    if (data[field] === "") {
      data[field] = null;
    }
  }

  return data;
};

const getActiveWorkspaceIdsForUser = async (userId) => {
  const memberships = await prisma.workspaceMember.findMany({
    where: {
      user_id: userId,
      is_active: true,
      workspace: {
        deleted_at: null,
      },
    },
    select: {
      workspace_id: true,
    },
  });

  return memberships.map((membership) => membership.workspace_id);
};

const getActiveUserOrThrow = async (userId, select = USER_PROFILE_SELECT) => {
  const user = await prisma.user.findFirst({
    where: {
      id: userId,
      deleted_at: null,
      status: "ACTIVE",
    },
    select,
  });

  if (!user) {
    throw new apiError(404, "User not found");
  }

  return user;
};

export const getMyProfileService = async (userId) => {
  const user = await prisma.user.findFirst({
    where: {
      id: userId,
      deleted_at: null,
    },
    select: {
      ...USER_PROFILE_SELECT,
      uiPreferences: true,
    },
  });

  if (!user) {
    throw new apiError(404, "User not found");
  }

  const { uiPreferences, ...profile } = user;

  return {
    ...profile,
    preferences: uiPreferences ?? { userId, ...DEFAULT_USER_PREFERENCES },
  };
};

export const getPublicUserProfileService = async (requesterId, targetUserId) => {
  const targetUser = await getActiveUserOrThrow(
    targetUserId,
    PUBLIC_USER_SELECT,
  );

  if (requesterId === targetUserId) {
    return targetUser;
  }

  const sharedMembership = await prisma.workspaceMember.findFirst({
    where: {
      user_id: targetUserId,
      is_active: true,
      workspace: {
        deleted_at: null,
        members: {
          some: {
            user_id: requesterId,
            is_active: true,
          },
        },
      },
    },
    select: { id: true },
  });

  if (!sharedMembership) {
    throw new apiError(403, "You do not share an active workspace with this user");
  }

  return targetUser;
};

export const updateMyProfileService = async (userId, updates) => {
  await getActiveUserOrThrow(userId, { id: true });

  const data = normalizeProfileUpdates(updates);

  if (data.username) {
    const existingUsername = await prisma.user.findFirst({
      where: {
        username: data.username,
        id: { not: userId },
      },
      select: { id: true },
    });

    if (existingUsername) {
      throw new apiError(409, "Username already taken");
    }
  }

  let profile;
  try {
    profile = await prisma.user.update({
      where: { id: userId },
      data,
      select: USER_PROFILE_SELECT,
    });
  } catch (error) {
    if (error?.code === "P2002") {
      throw new apiError(409, "Username already taken");
    }
    throw error;
  }

  const workspaceIds = await getActiveWorkspaceIdsForUser(userId);
  logger.info(`Updated profile for user ${userId}`);

  return { profile, workspaceIds };
};

export const changePasswordService = async (
  userId,
  { currentPassword, newPassword },
) => {
  const user = await prisma.user.findFirst({
    where: {
      id: userId,
      deleted_at: null,
      status: "ACTIVE",
    },
    select: {
      id: true,
      password: true,
      provider: true,
    },
  });

  if (!user) {
    throw new apiError(404, "User not found");
  }

  if (user.provider !== "LOCAL" || !user.password) {
    throw new apiError(
      400,
      "Password change is only available for local accounts",
    );
  }

  const isCurrentValid = await verifyPassword(currentPassword, user.password);
  if (!isCurrentValid) {
    throw new apiError(400, "Current password is incorrect");
  }

  const hashedPassword = await hashPassword(newPassword);

  await prisma.user.update({
    where: { id: userId },
    data: { password: hashedPassword },
  });

  await deleteAllRefreshTokens(userId);
  logger.info(`Password changed for user ${userId}`);

  return { message: "Password changed successfully. Please log in again." };
};

export const uploadAvatarService = async (userId, file) => {
  const existingUser = await getActiveUserOrThrow(userId, {
    id: true,
    avatarKey: true,
  });

  const { mimeType, extension } = await validateAvatarFile(file);
  const newKey = `${userId}/${randomUUID()}.${extension}`;

  await avatarStorageProvider.upload(newKey, file.buffer, mimeType);
  const publicUrl = avatarStorageProvider.getPublicUrl(newKey);

  let profile;
  try {
    profile = await prisma.user.update({
      where: { id: userId },
      data: {
        avatar_url: publicUrl,
        avatarKey: newKey,
      },
      select: USER_PROFILE_SELECT,
    });
  } catch (error) {
    await avatarStorageProvider.delete(newKey).catch((cleanupError) => {
      logger.warn(
        `Failed to roll back uploaded avatar ${newKey}: ${cleanupError.message}`,
      );
    });
    throw error;
  }

  if (existingUser.avatarKey && existingUser.avatarKey !== newKey) {
    await avatarStorageProvider
      .delete(existingUser.avatarKey)
      .catch((cleanupError) => {
        logger.warn(
          `Failed to delete previous avatar ${existingUser.avatarKey}: ${cleanupError.message}`,
        );
      });
  }

  const workspaceIds = await getActiveWorkspaceIdsForUser(userId);
  logger.info(`Updated avatar for user ${userId}`);

  return { profile, workspaceIds };
};

export const removeAvatarService = async (userId) => {
  const existingUser = await getActiveUserOrThrow(userId, {
    id: true,
    avatarKey: true,
  });

  const profile = await prisma.user.update({
    where: { id: userId },
    data: {
      avatar_url: null,
      avatarKey: null,
    },
    select: USER_PROFILE_SELECT,
  });

  if (existingUser.avatarKey) {
    await avatarStorageProvider
      .delete(existingUser.avatarKey)
      .catch((cleanupError) => {
        logger.warn(
          `Failed to delete removed avatar ${existingUser.avatarKey}: ${cleanupError.message}`,
        );
      });
  }

  const workspaceIds = await getActiveWorkspaceIdsForUser(userId);
  logger.info(`Removed avatar for user ${userId}`);

  return { profile, workspaceIds };
};

export const getUserPreferencesService = async (userId) => {
  await getActiveUserOrThrow(userId, { id: true });

  const existing = await prisma.userPreference.findUnique({
    where: { userId },
  });

  return existing ?? { userId, ...DEFAULT_USER_PREFERENCES };
};

export const updateUserPreferencesService = async (userId, updates) => {
  await getActiveUserOrThrow(userId, { id: true });

  const preferences = await prisma.userPreference.upsert({
    where: { userId },
    create: {
      userId,
      ...updates,
    },
    update: updates,
  });

  logger.info(`Updated UI preferences for user ${userId}`);

  return preferences;
};
