import dns from "dns";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pkg from "pg";
import logger from "../utils/logger.js";

dns.setDefaultResultOrder("ipv4first");

const { Pool } = pkg;

export const validatePostgresConfig = () => {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not defined in environment variables");
  }
  return process.env.DATABASE_URL;
};

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false,
  },
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 15000,
});

const originalPoolConnect = pool.connect.bind(pool);
pool.connect = (...args) => {
  validatePostgresConfig();
  return originalPoolConnect(...args);
};

const originalPoolQuery = pool.query.bind(pool);
pool.query = (...args) => {
  validatePostgresConfig();
  return originalPoolQuery(...args);
};

const adapter = new PrismaPg(pool);

const prisma = new PrismaClient({
  adapter,
});

prisma.$on("error", (err) => {
  logger.error(`Prisma error: ${err.message}`);
});

prisma.$on("warn", (warn) => {
  logger.warn(`Prisma warning: ${warn.message}`);
});

const connectPostgres = async () => {
  try {
    validatePostgresConfig();
    await prisma.$connect();
    // Test the actual connection with a real query
    await prisma.$queryRaw`SELECT 1`;
    logger.info("Connected to PostgreSQL database successfully");
  } catch (err) {
    logger.error("Error connecting to PostgreSQL database", err);
    throw err;
  }
};

export { prisma };
export default connectPostgres;
