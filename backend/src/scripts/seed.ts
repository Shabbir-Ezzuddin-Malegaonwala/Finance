import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { z } from 'zod';
import { connectDb, disconnectDb } from '../config/db.js';
import { logger } from '../lib/logger.js';
import { RefreshTokenModel } from '../modules/auth/refreshToken.model.js';
import { UserModel, type UserRecord } from '../modules/auth/user.model.js';
import { NotificationModel } from '../modules/notifications/notification.model.js';
import { deriveNotifications } from '../modules/notifications/notifications.service.js';
import {
  TRANSACTION_CATEGORIES,
  TRANSACTION_STATUSES,
  TransactionModel,
  type TransactionRecord,
} from '../modules/transactions/transaction.model.js';

const DATASET_URL = new URL('../../data/transactions.json', import.meta.url);
const BCRYPT_COST = 12;
const avatarFor = (seedIndex: number) => `https://i.pravatar.cc/96?img=${seedIndex}`;
const AVATAR_SEED_BY_USER: Record<string, number> = {
  user_001: 12,
  user_002: 47,
  user_003: 33,
  user_004: 5,
  analyst: 68,
};

const SEED_MEMBERS = [
  { userId: 'user_001', name: 'Aarav Mehta' },
  { userId: 'user_002', name: 'Priya Nair' },
  { userId: 'user_003', name: 'Rohan Iyer' },
  { userId: 'user_004', name: 'Sara Khan' },
];

const datasetRowSchema = z.object({
  id: z.number().int().positive(),
  date: z.string().datetime(),
  amount: z.number().positive(),
  category: z.enum(TRANSACTION_CATEGORIES),
  status: z.enum(TRANSACTION_STATUSES),
  user_id: z.string().min(1),
  user_profile: z.string().url(),
});

type DatasetRow = z.infer<typeof datasetRowSchema>;

const toTransactionRecord = (row: DatasetRow): TransactionRecord => ({
  id: row.id,
  date: new Date(row.date),
  amount: row.amount,
  category: row.category,
  status: row.status,
  userId: row.user_id,
  userProfile: avatarFor(AVATAR_SEED_BY_USER[row.user_id] ?? 1),
});

type SeedUser = Omit<UserRecord, 'preferences' | 'createdAt'>;

export const seed = async () => {
  const dataset = z.array(datasetRowSchema).parse(JSON.parse(await readFile(DATASET_URL, 'utf8')));
  const transactions = dataset.map(toTransactionRecord);
  const members: SeedUser[] = SEED_MEMBERS.map(({ userId, name }) => ({
    userId,
    name,
    email: `${userId.replace('_', '')}@loopr.finance`,
    avatarUrl: avatarFor(AVATAR_SEED_BY_USER[userId] ?? 1),
    role: 'member',
  }));
  const analyst: SeedUser = {
    userId: 'analyst',
    name: 'Loopr Analyst',
    email: 'analyst@loopr.finance',
    passwordHash: await bcrypt.hash(env.SEED_ANALYST_PASSWORD, BCRYPT_COST),
    avatarUrl: avatarFor(AVATAR_SEED_BY_USER.analyst ?? 1),
    role: 'analyst',
  };
  const userNames = new Map([...members, analyst].map((user) => [user.userId, user.name]));
  await UserModel.bulkWrite(
    [...members, analyst].map(({ passwordHash, ...profile }) => ({
      updateOne: {
        filter: { userId: profile.userId },
        update: { $set: profile, ...(passwordHash ? { $setOnInsert: { passwordHash } } : {}) },
        upsert: true,
        setDefaultsOnInsert: true,
      },
    })),
  );
  await TransactionModel.bulkWrite(
    transactions.map((transaction) => ({
      updateOne: { filter: { id: transaction.id }, update: { $set: transaction }, upsert: true },
    })),
  );
  const notifications = deriveNotifications(transactions, userNames);
  await NotificationModel.bulkWrite(
    notifications.map((notification) => ({
      updateOne: {
        filter: { key: notification.key },
        update: {
          $set: {
            type: notification.type,
            title: notification.title,
            body: notification.body,
            amount: notification.amount,
            transactionId: notification.transactionId,
            reportId: null,
            createdAt: notification.createdAt,
          },
          $setOnInsert: { readBy: [] },
        },
        upsert: true,
      },
    })),
  );
  await NotificationModel.deleteMany({
    type: { $ne: 'report' },
    key: { $nin: notifications.map((n) => n.key) },
  });
  await Promise.all([
    UserModel.createIndexes(),
    TransactionModel.createIndexes(),
    RefreshTokenModel.createIndexes(),
    NotificationModel.createIndexes(),
  ]);
  return {
    users: members.length + 1,
    transactions: transactions.length,
    notifications: notifications.length,
  };
};

const runFromCli = process.argv[1] === fileURLToPath(import.meta.url);

if (runFromCli) {
  connectDb()
    .then(seed)
    .then((counts) => {
      logger.info(counts, 'seed complete');
      return disconnectDb();
    })
    .catch((error: unknown) => {
      logger.fatal({ err: error }, 'seed failed');
      process.exit(1);
    });
}
