import asyncHandler from "@utils/asyncHandler.js";
import apiResponse from "@utils/apiResponse.js";
import { globalSearchService } from "./search.service.js";

export const globalSearchController = asyncHandler(async (req, res) => {
  const { workspaceId } = req.params;
  const userId = req.user.userId;
  const workspaceRole = req.membership.role;

  const searchResults = await globalSearchService(
    workspaceId,
    userId,
    workspaceRole,
    req.query,
  );

  res
    .status(200)
    .json(new apiResponse(200, searchResults, "Search completed successfully"));
});
