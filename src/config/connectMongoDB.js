import mongoose from "mongoose";
import logger from "../utils/logger.js";

const connectMongoDB = async () => {
  if (!process.env.MONGODB_URI) {
    logger.error("MONGODB_URI is not defined in environment variables");
    throw new Error("MONGODB_URI is not defined in environment variables");
  }
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI);
    // Test the connection with a real query
    await mongoose.connection.db.admin().ping();
    logger.info(`MongoDB Connected: ${conn.connection.host}`);

    mongoose.connection.on("error", (err) => {
      logger.error(`MongoDB connection error: ${err.message}`);
    });

    mongoose.connection.on("disconnected", () => {
      logger.warn("MongoDB connection lost. Attempting to reconnect...");
    });

    return conn;
  } catch (error) {
    console.error(`Failed to connect to MongoDB: ${error.message}`);
    logger.error(`Failed to connect to MongoDB: ${error.message}`);
    throw error;
  }
};
export default connectMongoDB;
