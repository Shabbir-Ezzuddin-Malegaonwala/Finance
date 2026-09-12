import mongoose from 'mongoose';
import { notificationNotFound } from '../../lib/errors.js';
import { clampPage } from '../../lib/pagination.js';
import type { TransactionRecord } from '../transactions/transaction.model.js';
import {
  NotificationModel,
  type NotificationRecord,
  type NotificationType,
} from './notification.model.js';
import type { NotificationListQuery } from './notifications.schemas.js';

const LARGE_AMOUNT_THRESHOLD = 4000;

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export type DerivedNotification = Pick<
  NotificationRecord,
  'key' | 'type' | 'title' | 'body' | 'amount' | 'transactionId' | 'createdAt'
>;

const monthKey = (date: Date) => date.toISOString().slice(0, 7);

const monthEnd = (key: string) => {
  const [year, month] = key.split('-').map(Number);
  return new Date(Date.UTC(year!, month, 0, 23, 59, 59, 999));
};

const dayLabel = (date: Date) => date.toISOString().slice(0, 10);

export const deriveNotifications = (
  transactions: TransactionRecord[],
  userNames: Map<string, string>,
): DerivedNotification[] => {
  const notifications: DerivedNotification[] = [];
  const monthlyTotals = new Map<string, { revenue: number; expenses: number }>();

  for (const transaction of transactions) {
    const userName = userNames.get(transaction.userId) ?? transaction.userId;
    const amountLabel = `$${transaction.amount.toFixed(2)} · ${dayLabel(transaction.date)}`;

    if (transaction.status === 'Pending') {
      const title =
        transaction.category === 'Expense'
          ? `Pending expense to ${userName}`
          : `Pending revenue from ${userName}`;
      notifications.push({
        key: `pending-${transaction.id}`,
        type: 'pending',
        title,
        body: amountLabel,
        amount: transaction.amount,
        transactionId: transaction.id,
        createdAt: transaction.date,
      });
    }

    if (transaction.amount >= LARGE_AMOUNT_THRESHOLD) {
      notifications.push({
        key: `large-${transaction.id}`,
        type: 'large',
        title:
          transaction.category === 'Revenue' ? 'Large revenue received' : 'Large expense recorded',
        body: amountLabel,
        amount: transaction.amount,
        transactionId: transaction.id,
        createdAt: transaction.date,
      });
    }

    const key = monthKey(transaction.date);
    const totals = monthlyTotals.get(key) ?? { revenue: 0, expenses: 0 };
    if (transaction.category === 'Revenue') totals.revenue += transaction.amount;
    else totals.expenses += transaction.amount;
    monthlyTotals.set(key, totals);
  }

  for (const [key, totals] of monthlyTotals) {
    const [year, month] = key.split('-').map(Number);
    const net = totals.revenue - totals.expenses;
    notifications.push({
      key: `monthly-${key}`,
      type: 'summary',
      title: `${MONTH_NAMES[month! - 1]} ${year} summary`,
      body: `Revenue $${totals.revenue.toFixed(2)} · Expenses $${totals.expenses.toFixed(2)} · Net $${net.toFixed(2)}`,
      amount: null,
      transactionId: null,
      createdAt: monthEnd(key),
    });
  }

  return notifications;
};

export type PublicNotification = {
  id: string;
  key: string;
  type: NotificationType;
  title: string;
  body: string;
  amount: number | null;
  transactionId: number | null;
  reportId: string | null;
  createdAt: Date;
  read: boolean;
};

const toPublicNotification = (
  notification: NotificationRecord & { _id: unknown },
  userId: string,
): PublicNotification => ({
  id: String(notification._id),
  key: notification.key,
  type: notification.type,
  title: notification.title,
  body: notification.body,
  amount: notification.amount,
  transactionId: notification.transactionId,
  reportId: notification.reportId,
  createdAt: notification.createdAt,
  read: notification.readBy.includes(userId),
});

export const listNotifications = async (userId: string, query: NotificationListQuery) => {
  const { page, limit, unread, type } = query;
  const filter: Record<string, unknown> = { userId: { $in: [null, userId] } };
  if (type) filter.type = { $in: type };
  if (unread !== undefined) filter.readBy = unread ? { $ne: userId } : userId;

  const [total, unreadCount] = await Promise.all([
    NotificationModel.countDocuments(filter),
    NotificationModel.countDocuments({ userId: { $in: [null, userId] }, readBy: { $ne: userId } }),
  ]);
  const window = clampPage(page, limit, total);
  const rows = await NotificationModel.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .skip(window.skip)
    .limit(limit)
    .lean();
  return {
    data: rows.map((row) => toPublicNotification(row, userId)),
    meta: { page: window.page, limit, total, totalPages: window.totalPages, unreadCount },
  };
};

export const setReadState = async (
  userId: string,
  id: string,
  read: boolean,
): Promise<PublicNotification> => {
  if (!mongoose.isValidObjectId(id)) throw notificationNotFound(id);
  const update = read ? { $addToSet: { readBy: userId } } : { $pull: { readBy: userId } };
  const notification = await NotificationModel.findOneAndUpdate(
    { _id: id, userId: { $in: [null, userId] } },
    update,
    { new: true },
  ).lean();
  if (!notification) throw notificationNotFound(id);
  return toPublicNotification(notification, userId);
};

export const markAllRead = async (userId: string): Promise<number> => {
  const result = await NotificationModel.updateMany(
    { userId: { $in: [null, userId] }, readBy: { $ne: userId } },
    { $addToSet: { readBy: userId } },
  );
  return result.modifiedCount;
};

export const createReportNotification = async (
  userId: string,
  reportId: string,
  filename: string,
  rowCount: number,
): Promise<void> => {
  await NotificationModel.create({
    key: `report-${reportId}`,
    type: 'report',
    title: `Report ${filename} is ready`,
    body: `${rowCount} rows`,
    amount: null,
    transactionId: null,
    reportId,
    userId,
    createdAt: new Date(),
    readBy: [],
  });
};

export const deleteReportNotification = (reportId: string) =>
  NotificationModel.deleteOne({ key: `report-${reportId}` });
