import express from "express";
import validate from "@middleware/validate.middleware.js";
import { getSearchRateLimiter } from "@middleware/rateLimitter.middleware.js";
import { checkWorkspaceMembership } from "@features/chat/chat.middleware.js";
import { globalSearchController } from "./search.controller.js";
import {
  globalSearchQuerySchema,
  searchWorkspaceParamsSchema,
} from "./search.validation.js";

const router = express.Router({ mergeParams: true });

const searchRateLimiterMiddleware = (req, res, next) =>
  getSearchRateLimiter()(req, res, next);

router.get(
  "/",
  searchRateLimiterMiddleware,
  validate({
    params: searchWorkspaceParamsSchema,
    query: globalSearchQuerySchema,
  }),
  checkWorkspaceMembership,
  globalSearchController,
);

export default router;
