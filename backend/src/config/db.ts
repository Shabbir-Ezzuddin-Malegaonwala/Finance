import mongoose from 'mongoose';
import { env } from './env.js';

export const connectDb = () =>
  mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });

export const disconnectDb = () => mongoose.disconnect();

export const isDbConnected = () =>
  mongoose.connection.readyState === mongoose.ConnectionStates.connected;
