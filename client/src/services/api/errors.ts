import axios, { type AxiosError } from "axios";
import type { ApiFieldError, NormalizedApiError } from "@/types/api";

interface ServerErrorBody {
  success?: boolean;
  message?: string;
  errors?: ApiFieldError[] | string[];
}

export class AppApiError extends Error implements NormalizedApiError {
  status: number;
  errors: ApiFieldError[];
  isNetworkError: boolean;
  isUnauthorized: boolean;
  isForbidden: boolean;

  constructor(payload: NormalizedApiError) {
    super(payload.message);
    this.name = "AppApiError";
    this.status = payload.status;
    this.errors = payload.errors;
    this.isNetworkError = payload.isNetworkError;
    this.isUnauthorized = payload.isUnauthorized;
    this.isForbidden = payload.isForbidden;
  }
}

export function normalizeApiError(error: unknown): AppApiError {
  if (error instanceof AppApiError) {
    return error;
  }

  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<ServerErrorBody>;
    const status = axiosErr.response?.status ?? 0;
    const data = axiosErr.response?.data;
    const rawErrors = data?.errors ?? [];
    const normalizedErrors: ApiFieldError[] = rawErrors.map((entry) =>
      typeof entry === "string" ? { message: entry } : entry,
    );

    const message =
      data?.message ||
      (status === 0
        ? "Network error. Please check your connection."
        : axiosErr.message || "Request failed.");

    return new AppApiError({
      status,
      message,
      errors: normalizedErrors,
      isNetworkError: status === 0,
      isUnauthorized: status === 401,
      isForbidden: status === 403,
    });
  }

  if (error instanceof Error) {
    return new AppApiError({
      status: 0,
      message: error.message,
      errors: [],
      isNetworkError: false,
      isUnauthorized: false,
      isForbidden: false,
    });
  }

  return new AppApiError({
    status: 0,
    message: "An unexpected error occurred.",
    errors: [],
    isNetworkError: false,
    isUnauthorized: false,
    isForbidden: false,
  });
}
