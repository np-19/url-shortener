import mongoose from "mongoose";
import { mongoUri } from "./constants.js";
import { attachDatabasePool } from "@vercel/functions";

let dbConnectPromise: Promise<void> | null = null;
let poolAttached = false;

export const connectDB = async (): Promise<void> => {
  if (mongoose.connection.readyState === 1) return;
  if (dbConnectPromise) return dbConnectPromise;

  dbConnectPromise = mongoose
    .connect(mongoUri, {
      serverSelectionTimeoutMS: 5000,
      maxPoolSize: process.env.VERCEL === "1" ? 5 : 10,
      minPoolSize: 0,
      socketTimeoutMS: 45000,
      maxIdleTimeMS: 5000,
    })
    .then(() => {
      if (!poolAttached) {
        attachDatabasePool(mongoose.connection.getClient());
        poolAttached = true;
      }
    })
    .catch((err) => {
      console.error("MongoDB connection error:", err);
      throw err;
    })
    .finally(() => {
      dbConnectPromise = null;
    });

  return dbConnectPromise;
};
