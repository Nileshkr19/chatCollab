import {
  registerService,
  loginService,
  refreshTokenService,
  logoutService,
  logoutAllService,
  getMeService,
  forgotPasswordService,
  resetPasswordService,
  verifyEmailService,
  resendForgotPasswordEmailService,
} from "./auth.service.js";

import logger from "../../utils/logger.js";
import asyncHandler from "../../utils/asyncHandler.js";
import apiResponse from "../../utils/apiResponse.js";
import apiError from "../../utils/apiError.js";

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict",
  path: "/api/auth/refresh-token",
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
};

export const register = asyncHandler(async (req, res) => {
  try {
    const user = await registerService(req.body);

    return res
      .status(201)
      .json(new apiResponse(201,{ user }, "User registered successfully"));
  } catch (err) {
    logger.error("Error occurred while registering user", err);
    throw err instanceof apiError
      ? err
      : new apiError(500, "Failed to register user");
  }
});

export const login = asyncHandler(async (req, res) => {
  try {
    const { user, accessToken, refreshToken } = await loginService(req.body);

    res.cookie("refreshToken", refreshToken, COOKIE_OPTIONS);

    return res.status(200).json(
      new apiResponse(
        200,
        {
          user,
          accessToken,
        },
        "User logged in successfully",
      ),
    );
  } catch (err) {
    logger.error("Error occurred while logging in user", err);
    throw err instanceof apiError
      ? err
      : new apiError(500, "Failed to log in user");
  }
});

export const refreshToken = asyncHandler(async (req, res) => {
  try {
    const incomingRefreshToken =
      req.cookies?.refreshToken || req.body?.refreshToken;
    if (!incomingRefreshToken) {
      throw new apiError(401, "No refresh token provided");
    }

    const { accessToken, refreshToken: newRefreshToken } =
      await refreshTokenService(incomingRefreshToken);

    res.cookie("refreshToken", newRefreshToken, COOKIE_OPTIONS);

    return res.status(200).json(
      new apiResponse(
        200,
        {
          accessToken,
        },
        "Token refreshed successfully",
      ),
    );
  } catch (err) {
    logger.error("Error occurred while refreshing token", err);
    throw err instanceof apiError
      ? err
      : new apiError(500, "Failed to refresh token");
  }
});

export const logout = asyncHandler(async (req, res) => {
  try {
    const incomingRefreshToken =
      req.cookies?.refreshToken || req.body?.refreshToken;
    if (!incomingRefreshToken) {
      throw new apiError(401, "No refresh token provided");
    }

    await logoutService(incomingRefreshToken);

    res.clearCookie("refreshToken", COOKIE_OPTIONS);

    return res
      .status(200)
      .json(new apiResponse(200, null, "Logged out successfully"));
  } catch (err) {
    logger.error("Error occurred while logging out user", err);
    throw err instanceof apiError
      ? err
      : new apiError(500, "Failed to log out user");
  }
});

export const logoutAll = asyncHandler(async (req, res) => {
  try {
    await logoutAllService(req.user.userId);

    res.clearCookie("refreshToken", COOKIE_OPTIONS);

    return res
      .status(200)
      .json(
        new apiResponse(200, null, "Logged out from all devices successfully"),
      );
  } catch (err) {
    logger.error("Error occurred while logging out user from all devices", err);
    throw err instanceof apiError
      ? err
      : new apiError(500, "Failed to log out user from all devices");
  }
});

export const getMe = asyncHandler(async (req, res) => {
  try {
    const user = await getMeService(req.user.userId);
    return res
      .status(200)
      .json(
        new apiResponse(200, { user }, "User details retrieved successfully"),
      );
  } catch (err) {
    logger.error("Error occurred while retrieving user details", err);
    throw err instanceof apiError
      ? err
      : new apiError(500, "Failed to retrieve user details");
  }
});

export const forgotPassword = asyncHandler(async (req, res) => {
  try {
    const { email } = req.body;
    const result = await forgotPasswordService(email);

    return res
      .status(200)
      .json(
        new apiResponse(200, result, "Password reset email sent successfully"),
      );
  } catch (err) {
    logger.error("Error occurred while sending password reset email", err);
    throw err instanceof apiError
      ? err
      : new apiError(500, "Failed to send password reset email");
  }
});

export const resetPassword = asyncHandler(async (req, res) => {
  try {
    const { token, email, password } = req.body;
    const result = await resetPasswordService({ token, email, password });

    return res
      .status(200)
      .json(new apiResponse(200, result, "Password reset successfully"));
  } catch (err) {
    logger.error("Error occurred while resetting password", err);
    throw err instanceof apiError
      ? err
      : new apiError(500, "Failed to reset password");
  }
});

export const verifyEmail = asyncHandler(async (req, res) => {
  try {
    const { token, email } = req.body;
    const { user, accessToken, refreshToken: newRefreshToken, message } =
      await verifyEmailService(token, email);

    res.cookie("refreshToken", newRefreshToken, COOKIE_OPTIONS);

    return res
      .status(200)
      .json(new apiResponse(200, { user, accessToken }, message));
  } catch (err) {
    logger.error("Error occurred while verifying email", err);
    throw err instanceof apiError
      ? err
      : new apiError(500, "Failed to verify email");
  }
});

export const resendForgotPasswordEmail = asyncHandler(async (req, res) => {
  try {
    const { email } = req.query;
    const result = await resendForgotPasswordEmailService(email);
    return res
      .status(200)
      .json(
        new apiResponse(
          200,
          result,
          "Password reset email resent successfully",
        ),
      );
  } catch (err) {
    logger.error("Error occurred while resending password reset email", err);
    throw err instanceof apiError
      ? err
      : new apiError(500, "Failed to resend password reset email");
  }
});
