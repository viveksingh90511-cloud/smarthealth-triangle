import mongoose from "mongoose";
import { env } from "./env.js";

const READY_STATES = {
  0: "disconnected",
  1: "connected",
  2: "connecting",
  3: "disconnecting",
};

export async function connectDatabase(uri = env.mongodbUri) {
  if (!uri) {
    throw new Error("MONGODB_URI is required to connect to MongoDB.");
  }
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
  });

  return mongoose.connection;
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export function getDatabaseStatus() {
  const stateCode = mongoose.connection.readyState;
  return {
    status: READY_STATES[stateCode] || "unknown",
    host: mongoose.connection.host || null,
    name: mongoose.connection.name || null,
  };
}
