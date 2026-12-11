import jwt from "jsonwebtoken";
import logger from "./logger.js";
import apiError from "./apiError.js";
import { v4 as uuidv4 } from "uuid";

const getAccessTokenSecret = () => {
  const secret = process.env.JWT_ACCESS_TOKEN;
  if (!secret) {
    logger.error("JWT secrets are not defined in environment variables");
    throw new Error("JWT_ACCESS_TOKEN is not defined in environment variables");
  }
  return secret;
};

const getRefreshTokenSecret = () => {
  const secret = process.env.JWT_REFRESH_TOKEN;
  if (!secret) {
    logger.error("JWT secrets are not defined in environment variables");
    throw new Error("JWT_REFRESH_TOKEN is not defined in environment variables");
  }
  return secret;
};

export const validateJwtConfig = () => {
  getAccessTokenSecret();
  getRefreshTokenSecret();
};

export const generateAccessToken = (payload) => {
  const expiresIn = process.env.JWT_ACCESS_TOKEN_EXPIRATION || "15m";
  return jwt.sign(
    {
      userId: payload.userId,
      email: payload.email,
      username: payload.username,
    },
    getAccessTokenSecret(),
    {
      expiresIn,
    },
  );
};

export const generateRefreshToken = (payload) => {
  const tokenId = uuidv4();
  const expiresIn = process.env.JWT_REFRESH_TOKEN_EXPIRATION || "7d";
  const token = jwt.sign(
    {
      userId: payload.userId,
      tokenId,
    },
    getRefreshTokenSecret(),
    {
      expiresIn,
    },
  );
  return { token, tokenId };
};

export const verifyAccessToken = (token) => {
  const secret = getAccessTokenSecret();
  try {
    return jwt.verify(token, secret);
  } catch (error) {
    logger.warn(`Invalid access token: ${error.message}`);
    throw new apiError(401, "Invalid or expired access token");
  }
};

export const verifyRefreshToken = (token) => {
  const secret = getRefreshTokenSecret();
  try {
    return jwt.verify(token, secret);
  } catch (error) {
    logger.warn(`Invalid refresh token: ${error.message}`);
    throw new apiError(401, "Invalid or expired refresh token");
  }
};
