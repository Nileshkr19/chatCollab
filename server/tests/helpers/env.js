const LOCAL_HOSTNAMES = new Set([
  "localhost",
  "127.0.0.1",
  "::1",
  "postgres-test",
  "mongo-test",
  "redis-test",
]);

const FORBIDDEN_HOST_SUFFIXES = [
  ".neon.tech",
  ".supabase.co",
  ".mongodb.net",
  ".upstash.io",
  ".redislabs.com",
  ".amazonaws.com",
];

const assertLocalNonCloudHost = (parsed, label) => {
  const host = parsed.hostname.toLowerCase();
  if (
    !LOCAL_HOSTNAMES.has(host) ||
    FORBIDDEN_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))
  ) {
    throw new Error(
      `Refusing ${label} operation against non-test host "${parsed.hostname}". Dedicated local/container test host required.`,
    );
  }
};

const isTestDbName = (dbName) =>
  dbName === "test" || dbName.endsWith("_test") || dbName.endsWith("-test");

export const assertTestNodeEnv = () => {
  if (process.env.NODE_ENV !== "test") {
    throw new Error(
      `Refusing test database operation with NODE_ENV="${process.env.NODE_ENV}". Expected NODE_ENV="test".`,
    );
  }
};

export const assertSafeTestPostgresUrl = (
  url = process.env.DATABASE_URL,
) => {
  assertTestNodeEnv();
  if (!url) {
    throw new Error("DATABASE_URL is required for PostgreSQL test operations.");
  }

  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("Invalid PostgreSQL DATABASE_URL format.");
  }

  if (parsed.protocol !== "postgresql:" && parsed.protocol !== "postgres:") {
    throw new Error(`Unsupported PostgreSQL protocol: ${parsed.protocol}`);
  }

  assertLocalNonCloudHost(parsed, "PostgreSQL");

  const dbName = parsed.pathname.replace(/^\/+/, "");
  if (!isTestDbName(dbName)) {
    throw new Error(
      `Refusing PostgreSQL operation on database "${dbName}". Database name must equal "test" or end with "_test" / "-test".`,
    );
  }

  return url;
};

export const assertSafeTestMongoUri = (uri = process.env.MONGODB_URI) => {
  assertTestNodeEnv();
  if (!uri) {
    throw new Error("MONGODB_URI is required for MongoDB test operations.");
  }

  let parsed;
  try {
    parsed = new URL(uri);
  } catch {
    throw new Error("Invalid MongoDB MONGODB_URI format.");
  }

  if (parsed.protocol === "mongodb+srv:") {
    throw new Error(
      "Refusing MongoDB operation against mongodb+srv:// cluster URI.",
    );
  }
  if (parsed.protocol !== "mongodb:") {
    throw new Error(`Unsupported MongoDB protocol: ${parsed.protocol}`);
  }

  assertLocalNonCloudHost(parsed, "MongoDB");

  const dbName = parsed.pathname.replace(/^\/+/, "");
  if (!isTestDbName(dbName)) {
    throw new Error(
      `Refusing MongoDB operation on database "${dbName}". Database name must equal "test" or end with "_test" / "-test".`,
    );
  }

  return uri;
};

export const assertSafeTestRedisUrl = (url = process.env.REDIS_URL) => {
  assertTestNodeEnv();
  if (!url) {
    throw new Error("REDIS_URL is required for Redis test operations.");
  }

  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("Invalid Redis REDIS_URL format.");
  }

  if (parsed.protocol !== "redis:" && parsed.protocol !== "rediss:") {
    throw new Error(`Unsupported Redis protocol: ${parsed.protocol}`);
  }

  assertLocalNonCloudHost(parsed, "Redis");

  const dbIndexPath = parsed.pathname.replace(/^\/+/, "");
  const dbIndex = dbIndexPath === "" ? 0 : Number(dbIndexPath);
  const port = parsed.port ? Number(parsed.port) : 6379;

  if (port !== 6380 && (!Number.isInteger(dbIndex) || dbIndex < 1)) {
    throw new Error(
      "Refusing Redis operation on default port 6379 DB 0. Use dedicated test port 6380 or logical DB >= 1.",
    );
  }

  return url;
};

export const assertSafeTestEnvironment = ({
  postgres = true,
  mongo = true,
  redis = true,
} = {}) => {
  assertTestNodeEnv();
  if (postgres) assertSafeTestPostgresUrl();
  if (mongo) assertSafeTestMongoUri();
  if (redis) assertSafeTestRedisUrl();
};
