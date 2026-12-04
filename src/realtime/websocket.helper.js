import Channel from "@features/chat/channel/channel.models.js";
import ChannelMember from "@features/chat/member/channelMember.models.js";
import { getActiveWorkspaceMembership } from "@features/workspace/workspace-access.service.js";

export const canAccessChannel = async (userId, channelId) => {
  const channel = await Channel.findOne({
    _id: channelId,
    isRemoved: false,
    isArchived: false,
  })
    .select("_id workspaceId isPrivate type")
    .lean();

  if (!channel) {
    return false;
  }

  const workspaceMembership = await getActiveWorkspaceMembership(
    channel.workspaceId,
    userId,
  );

  if (!workspaceMembership) {
    return false;
  }

  if (channel.type === "DM") {
    return Boolean(
      await ChannelMember.exists({
        channelId,
        userId,
        isRemoved: false,
      }),
    );
  }

  if (workspaceMembership.role === "OWNER") {
    return true;
  }

  const channelMembership = await ChannelMember.exists({
    channelId,
    userId,
    isRemoved: false,
  });

  if (channelMembership) {
    return true;
  }

  // Private channels always require explicit channel membership.
  if (channel.isPrivate) {
    return false;
  }

  // Workspace managers can access public channels.
  return workspaceMembership.role === "MANAGER";
};
