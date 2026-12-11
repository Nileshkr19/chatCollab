import mongoose from "mongoose";
import connectMongoDB from "@config/connectMongoDB.js";
import connectPostgres, { prisma } from "@config/connectPostgres.js";
import connectRedis, { getRedis } from "@config/connectRedis.js";
import {
  assertSafeTestMongoUri,
  assertSafeTestPostgresUrl,
  assertSafeTestRedisUrl,
} from "./env.js";

const quoteIdent = (ident) => `"${String(ident).replaceAll('"', '""')}"`;

export const connectTestPostgres = async () => {
  assertSafeTestPostgresUrl();
  await connectPostgres();
  return prisma;
};

export const cleanupTestPostgres = async () => {
  assertSafeTestPostgresUrl();

  const tables = await prisma.$queryRaw`
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename <> '_prisma_migrations'
  `;

  if (!Array.isArray(tables) || tables.length === 0) {
    return;
  }

  const tableList = tables.map((row) => quoteIdent(row.tablename)).join(", ");
  await prisma.$executeRawUnsafe(
    `TRUNCATE TABLE ${tableList} RESTART IDENTITY CASCADE`,
  );
};

export const disconnectTestPostgres = async () => {
  await prisma.$disconnect();
};

export const connectTestMongo = async () => {
  assertSafeTestMongoUri();
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }
  await connectMongoDB();
  return mongoose.connection;
};

export const cleanupTestMongo = async () => {
  assertSafeTestMongoUri();
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    throw new Error("MongoDB test connection is not active.");
  }

  const collections = await mongoose.connection.db.collections();
  for (const collection of collections) {
    if (collection.collectionName.startsWith("system.")) continue;
    await collection.deleteMany({});
  }
};

export const disconnectTestMongo = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
};

export const connectTestRedis = async () => {
  assertSafeTestRedisUrl();
  return connectRedis();
};

export const cleanupTestRedis = async () => {
  assertSafeTestRedisUrl();
  await getRedis().flushdb();
};

export const disconnectTestRedis = async () => {
  try {
    const client = getRedis();
    await client.quit();
  } catch {
    // Redis was not initialized in this test process.
  }
};

export const connectAllTestStores = async () => {
  await Promise.all([
    connectTestPostgres(),
    connectTestMongo(),
    connectTestRedis(),
  ]);
};

export const cleanupAllTestStores = async () => {
  await Promise.all([
    cleanupTestPostgres(),
    cleanupTestMongo(),
    cleanupTestRedis(),
  ]);
};

export const disconnectAllTestStores = async () => {
  await Promise.all([
    disconnectTestPostgres(),
    disconnectTestMongo(),
    disconnectTestRedis(),
  ]);
};
