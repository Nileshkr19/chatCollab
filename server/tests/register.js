import fs from "node:fs";
import { register } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, "..");

register(
  pathToFileURL(path.join(serverRoot, "src/path-alias-loader.js")).href,
  pathToFileURL(serverRoot + path.sep).href,
);

if (!process.env.NODE_ENV) {
  process.env.NODE_ENV = "test";
}

// Load dedicated .env.test when present; never fall back to development .env.
const envTestPath = path.join(serverRoot, ".env.test");
if (fs.existsSync(envTestPath)) {
  dotenv.config({ path: envTestPath, override: false });
}

// Populate synthetic test-only defaults for stubbed unit/integration suites so
// legacy dotenv/config imports cannot pull real dev credentials from .env.
if (process.env.CHATCOLLAB_REAL_DB_TEST !== "true") {
  const unitDefaults = {
    DATABASE_URL:
      "postgresql://postgres:postgres@127.0.0.1:5433/chatcollab_test?schema=public",
    DIRECT_URL:
      "postgresql://postgres:postgres@127.0.0.1:5433/chatcollab_test?schema=public",
    MONGODB_URI: "mongodb://127.0.0.1:27018/chatcollab_test?replicaSet=rs0",
    REDIS_URL: "redis://127.0.0.1:6380/1",
    JWT_ACCESS_TOKEN: "chatcollab-unit-test-access-secret",
    JWT_REFRESH_TOKEN: "chatcollab-unit-test-refresh-secret",
    JWT_ACCESS_TOKEN_EXPIRATION: "15m",
    JWT_REFRESH_TOKEN_EXPIRATION: "7d",
    RESEND_API_KEY: "re_test_placeholder",
    EMAIL_FROM: "noreply@test.local",
    SUPABASE_URL: "https://test-project.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY: "test-service-role-key",
  };

  for (const [key, value] of Object.entries(unitDefaults)) {
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}
