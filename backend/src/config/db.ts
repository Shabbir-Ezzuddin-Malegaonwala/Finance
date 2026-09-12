import mongoose from 'mongoose';
import { env } from './env.js';

export const connectDb = () =>
  mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 3000, bufferCommands: false });

export const disconnectDb = () => mongoose.disconnect();

const PING_TIMEOUT_MS = 1_500;

export const pingDb = async (): Promise<boolean> => {
  if (mongoose.connection.readyState !== mongoose.ConnectionStates.connected) return false;
  const admin = mongoose.connection.db?.admin();
  if (!admin) return false;
  let timer: NodeJS.Timeout;
  try {
    await Promise.race([
      admin.ping(),
      new Promise((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error('ping timeout')), PING_TIMEOUT_MS);
      }),
    ]);
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer!);
  }
};
