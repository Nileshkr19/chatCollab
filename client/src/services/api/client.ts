import axios from "axios";
import { getRuntimeConfig } from "@/lib/env";

const config = getRuntimeConfig();

/**
 * Shared Axios instance configured for credentialed HTTP requests
 * (required for httpOnly refreshToken cookie on /api/auth/refresh-token).
 */
export const apiClient = axios.create({
  baseURL: config.apiBaseUrl,
  withCredentials: true,
  timeout: 15_000,
  headers: {
    "Content-Type": "application/json",
  },
});
