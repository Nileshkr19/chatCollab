import { apiClient } from "@/services/api/client";
import type {
  AuthService,
  AuthSession,
  LoginInput,
  RegisterInput,
} from "@/services/contracts";
import type { ApiResponse } from "@/types/api";
import type { User } from "@/types/domain";

export interface RegisterResponsePayload {
  message: string;
}

export interface ForgotPasswordResponsePayload {
  message: string;
}

class HttpAuthService implements AuthService {
  async login(input: LoginInput): Promise<AuthSession> {
    const res = await apiClient.post<ApiResponse<AuthSession>>(
      "/auth/login",
      input,
    );
    return res.data.data;
  }

  async register(input: RegisterInput): Promise<RegisterResponsePayload> {
    const res = await apiClient.post<
      ApiResponse<{ user: RegisterResponsePayload }>
    >("/auth/register", input);
    return res.data.data.user;
  }

  async verifyEmail(input: {
    token: string;
    email: string;
  }): Promise<AuthSession> {
    const res = await apiClient.post<ApiResponse<AuthSession>>(
      "/auth/verify-email",
      input,
    );
    return res.data.data;
  }

  async forgotPassword(email: string): Promise<ForgotPasswordResponsePayload> {
    const res = await apiClient.post<ApiResponse<ForgotPasswordResponsePayload>>(
      "/auth/forgot-password",
      { email },
    );
    return res.data.data;
  }

  async resendForgotPasswordEmail(
    email: string,
  ): Promise<ForgotPasswordResponsePayload> {
    const res = await apiClient.post<ApiResponse<ForgotPasswordResponsePayload>>(
      "/auth/resend-forgot-password-email",
      null,
      { params: { email } },
    );
    return res.data.data;
  }

  async resetPassword(input: {
    token: string;
    email: string;
    password: string;
  }): Promise<{ message: string }> {
    const res = await apiClient.post<ApiResponse<{ message: string }>>(
      "/auth/reset-password",
      input,
    );
    return res.data.data;
  }

  async refreshSession(): Promise<{ accessToken: string }> {
    const res = await apiClient.post<ApiResponse<{ accessToken: string }>>(
      "/auth/refresh-token",
    );
    return res.data.data;
  }

  async logout(): Promise<void> {
    await apiClient.post("/auth/logout");
  }

  async logoutAll(): Promise<void> {
    await apiClient.post("/auth/logout-all");
  }

  async getMe(): Promise<User> {
    const res = await apiClient.get<ApiResponse<{ user: User }>>("/auth/me");
    return res.data.data.user;
  }
}

export const authService = new HttpAuthService();
