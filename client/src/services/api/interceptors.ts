import type { AxiosInstance, InternalAxiosRequestConfig } from "axios";
import { normalizeApiError } from "./errors";

interface RetriableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

export interface InterceptorAuthBridge {
  getAccessToken: () => string | null;
  refreshAccessToken: () => Promise<string | null>;
  onSessionExpired: () => void;
}

let isConfigured = false;
let refreshInFlight: Promise<string | null> | null = null;

/**
 * Installs request auth header injection and single-flight 401 refresh handling
 * to prevent concurrent 401 storms or infinite refresh loops.
 */
export function setupApiInterceptors(
  client: AxiosInstance,
  bridge: InterceptorAuthBridge,
): void {
  if (isConfigured) return;
  isConfigured = true;

  client.interceptors.request.use((config) => {
    const token = bridge.getAccessToken();
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  });

  client.interceptors.response.use(
    (response) => response,
    async (error: unknown) => {
      const normalized = normalizeApiError(error);
      const originalRequest = (error as { config?: RetriableRequestConfig })?.config;

      const isAuthRefreshCall = originalRequest?.url?.includes("/auth/refresh-token");
      const isAuthLoginCall = originalRequest?.url?.includes("/auth/login");

      if (
        normalized.isUnauthorized &&
        originalRequest &&
        !originalRequest._retry &&
        !isAuthRefreshCall &&
        !isAuthLoginCall
      ) {
        originalRequest._retry = true;

        try {
          if (!refreshInFlight) {
            refreshInFlight = bridge.refreshAccessToken().finally(() => {
              refreshInFlight = null;
            });
          }

          const newToken = await refreshInFlight;
          if (newToken) {
            originalRequest.headers.Authorization = `Bearer ${newToken}`;
            return client(originalRequest);
          }
        } catch {
          bridge.onSessionExpired();
          return Promise.reject(normalized);
        }

        bridge.onSessionExpired();
      }

      return Promise.reject(normalized);
    },
  );
}
