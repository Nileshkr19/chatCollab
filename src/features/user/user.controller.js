import asyncHandler from "@utils/asyncHandler.js";
import apiError from "@utils/apiError.js";
import apiResponse from "@utils/apiResponse.js";
import logger from "@utils/logger.js";
import {
  emitToUser,
  emitToWorkspace,
  SOCKET_EVENTS,
} from "../../realtime/websocket.events.js";
import {
  changePasswordService,
  getMyProfileService,
  getPublicUserProfileService,
  getUserPreferencesService,
  removeAvatarService,
  updateMyProfileService,
  updateUserPreferencesService,
  uploadAvatarService,
} from "./user.service.js";

const REFRESH_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict",
  path: "/api/auth/refresh-token",
};

const safeEmitToUser = (userId, event, data) => {
  try {
    emitToUser(userId, event, data);
  } catch (error) {
    logger.warn(`Failed to emit ${event} to user ${userId}: ${error.message}`);
  }
};

const broadcastProfileUpdate = (userId, profile, workspaceIds) => {
  safeEmitToUser(userId, SOCKET_EVENTS.USER_PROFILE_UPDATED, {
    user: profile,
  });

  const publicUser = {
    id: profile.id,
    firstName: profile.firstName,
    lastName: profile.lastName,
    username: profile.username,
    avatar_url: profile.avatar_url,
    bio: profile.bio,
    title: profile.title,
    customStatus: profile.customStatus,
    statusEmoji: profile.statusEmoji,
    last_seen: profile.last_seen,
  };

  for (const workspaceId of workspaceIds) {
    try {
      emitToWorkspace(workspaceId, SOCKET_EVENTS.USER_PROFILE_UPDATED, {
        user: publicUser,
      });
    } catch (error) {
      logger.warn(
        `Failed to emit USER_PROFILE_UPDATED to workspace ${workspaceId}: ${error.message}`,
      );
    }
  }
};

export const getMyProfileController = asyncHandler(async (req, res) => {
  const userId = req.user.userId;
  const profile = await getMyProfileService(userId);

  res
    .status(200)
    .json(new apiResponse(200, profile, "User profile retrieved successfully"));
});

export const getPublicUserProfileController = asyncHandler(async (req, res) => {
  const requesterId = req.user.userId;
  const { userId } = req.params;

  const profile = await getPublicUserProfileService(requesterId, userId);

  res
    .status(200)
    .json(new apiResponse(200, profile, "User profile retrieved successfully"));
});

export const updateMyProfileController = asyncHandler(async (req, res) => {
  const userId = req.user.userId;
  const { profile, workspaceIds } = await updateMyProfileService(
    userId,
    req.body,
  );

  broadcastProfileUpdate(userId, profile, workspaceIds);

  res
    .status(200)
    .json(new apiResponse(200, profile, "User profile updated successfully"));
});

export const changePasswordController = asyncHandler(async (req, res) => {
  const userId = req.user.userId;
  const result = await changePasswordService(userId, req.body);

  res.clearCookie("refreshToken", REFRESH_COOKIE_OPTIONS);

  res.status(200).json(new apiResponse(200, null, result.message));
});

export const uploadAvatarController = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new apiError(400, "Avatar file is required");
  }

  const userId = req.user.userId;
  const { profile, workspaceIds } = await uploadAvatarService(userId, req.file);

  broadcastProfileUpdate(userId, profile, workspaceIds);

  res
    .status(200)
    .json(new apiResponse(200, profile, "Avatar uploaded successfully"));
});

export const removeAvatarController = asyncHandler(async (req, res) => {
  const userId = req.user.userId;
  const { profile, workspaceIds } = await removeAvatarService(userId);

  broadcastProfileUpdate(userId, profile, workspaceIds);

  res
    .status(200)
    .json(new apiResponse(200, profile, "Avatar removed successfully"));
});

export const getUserPreferencesController = asyncHandler(async (req, res) => {
  const userId = req.user.userId;
  const preferences = await getUserPreferencesService(userId);

  res
    .status(200)
    .json(
      new apiResponse(
        200,
        preferences,
        "UI preferences retrieved successfully",
      ),
    );
});

export const updateUserPreferencesController = asyncHandler(
  async (req, res) => {
    const userId = req.user.userId;
    const preferences = await updateUserPreferencesService(userId, req.body);

    safeEmitToUser(userId, SOCKET_EVENTS.USER_PREFERENCES_UPDATED, {
      preferences,
    });

    res
      .status(200)
      .json(
        new apiResponse(
          200,
          preferences,
          "UI preferences updated successfully",
        ),
      );
  },
);
