import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import cors from "cors";
import cookieParser from "cookie-parser";
import multer from "multer";
import rateLimit from "express-rate-limit";
import logger from "./utils/logger.js";
import { protect } from "./features/auth/auth.middleware.js";
import authRoutes from "./features/auth/auth.routes.js";
import workspaceRoutes from "./features/workspace/workspace.routes.js";
import chatRoutes from "./features/chat/index.js";
import notificationRoutes from "./features/notification/notification.routes.js";
import userRoutes from "./features/user/user.routes.js";
import searchRoutes from "./features/search/search.routes.js";

const app = express();

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === "development",
});

// Middleware
app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true,
  }),
);
app.use(
  morgan("dev", {
    stream: { write: (message) => logger.http(message.trim()) },
  }),
);

app.use(express.json());
app.use(cookieParser());

app.use("/api/auth", authRoutes);
app.use("/api/workspaces", apiLimiter, protect, workspaceRoutes);
app.use("/api/workspaces/:workspaceId/chat", chatRoutes);
app.use("/api/workspaces/:workspaceId/search", apiLimiter, protect, searchRoutes);
app.use("/api/notifications", apiLimiter, protect, notificationRoutes);
app.use("/api/users", apiLimiter, protect, userRoutes);
app.get("/health", (req, res) => {
  res.status(200).json({ status: "ok" });
});

app.use((req, res) => {
  res.status(404).json({ success: false, message: "Route not found" });
});

// Global error handler
app.use((err, req, res, next) => {
  const isMulterError = err instanceof multer.MulterError;
  const statusCode = isMulterError ? 400 : err.statusCode || err.status || 500;
  const message =
    statusCode >= 500 ? "Internal server error" : err.message || "Request failed";

  if (statusCode >= 500) {
    logger.error("Unhandled error occurred", err);
  } else {
    logger.warn(`Request error (${statusCode}): ${err.message}`);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(Array.isArray(err.errors) && err.errors.length > 0
      ? { errors: err.errors }
      : {}),
  });
});

export default app;
