export interface RuntimeConfig {
  mode: string;
  isProduction: boolean;
  apiBaseUrl: string;
  socketUrl: string;
}

export interface EnvSource {
  MODE?: string;
  PROD?: boolean;
  DEV?: boolean;
  VITE_API_BASE_URL?: string;
  VITE_SOCKET_URL?: string;
}

export class RuntimeConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RuntimeConfigError";
  }
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function resolveRuntimeConfig(env: EnvSource = import.meta.env): RuntimeConfig {
  const isProduction = Boolean(env.PROD);
  const apiBaseUrl = (env.VITE_API_BASE_URL ?? "").trim();
  const socketUrl = (env.VITE_SOCKET_URL ?? "").trim();

  if (!apiBaseUrl || !isValidHttpUrl(apiBaseUrl)) {
    throw new RuntimeConfigError(
      "Missing or invalid VITE_API_BASE_URL. Please configure a valid backend API URL.",
    );
  }
  if (!socketUrl || !isValidHttpUrl(socketUrl)) {
    throw new RuntimeConfigError(
      "Missing or invalid VITE_SOCKET_URL. Please configure a valid backend Socket.IO URL.",
    );
  }

  return {
    mode: env.MODE ?? (isProduction ? "production" : "development"),
    isProduction,
    apiBaseUrl,
    socketUrl,
  };
}

let cachedConfig: RuntimeConfig | null = null;

export function getRuntimeConfig(): RuntimeConfig {
  if (!cachedConfig) {
    cachedConfig = resolveRuntimeConfig(import.meta.env);
  }
  return cachedConfig;
}
