import { randomUUID } from 'node:crypto';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { afterAll, afterEach, beforeAll } from 'vitest';

const FALLBACK_URI = 'mongodb://localhost:27017/loopr_test';

export const useTestDb = () => {
  let memoryServer: MongoMemoryServer | undefined;

  beforeAll(async () => {
    memoryServer = await MongoMemoryServer.create().catch((error: Error) => {
      console.warn(`mongodb-memory-server unavailable (${error.message}); using ${FALLBACK_URI}`);
      return undefined;
    });
    const fallbackUri = `${process.env.MONGODB_URI_TEST ?? FALLBACK_URI}_${randomUUID().slice(0, 8)}`;
    await mongoose.connect(memoryServer?.getUri() ?? fallbackUri);
  });

  afterEach(async () => {
    await Promise.all(
      Object.values(mongoose.connection.collections).map((collection) => collection.deleteMany({})),
    );
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    await memoryServer?.stop();
  });
};
