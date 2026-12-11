import { generateAccessToken } from "@utils/jwt.js";

export const TEST_IDS = {
  WORKSPACE_A: "11111111-1111-4111-8111-111111111111",
  WORKSPACE_B: "99999999-9999-4999-8999-999999999999",
  USER_OWNER: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
  USER_MANAGER: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2",
  USER_MEMBER: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3",
  USER_GUEST: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4",
  USER_OUTSIDER: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa5",
  CHANNEL_GROUP: "507f1f77bcf86cd799439011",
  CHANNEL_PRIVATE: "507f1f77bcf86cd799439012",
  CHANNEL_DM: "507f1f77bcf86cd799439013",
  MESSAGE_A: "607f1f77bcf86cd799439021",
};

export const createTestToken = ({
  userId = TEST_IDS.USER_OWNER,
  email = "owner@test.local",
  username = "owner_test",
} = {}) => generateAccessToken({ userId, email, username });

export const authHeaderFor = (userOverrides) => ({
  Authorization: `Bearer ${createTestToken(userOverrides)}`,
});
