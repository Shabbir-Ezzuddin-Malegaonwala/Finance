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

const LARGE_MULTIPLIER = 2;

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
  const months = new Map<
    string,
    {
      revenue: number;
      expenses: number;
      pendingIn: number;
      pendingOut: number;
      pendingCount: number;
    }
  >();
  const average =
    transactions.reduce((sum, transaction) => sum + transaction.amount, 0) /
    Math.max(transactions.length, 1);
  const largeThreshold = average * LARGE_MULTIPLIER;

  for (const transaction of transactions) {
    const key = monthKey(transaction.date);
    const month = months.get(key) ?? {
      revenue: 0,
      expenses: 0,
      pendingIn: 0,
      pendingOut: 0,
      pendingCount: 0,
    };
    if (transaction.category === 'Revenue') month.revenue += transaction.amount;
    else month.expenses += transaction.amount;
    if (transaction.status === 'Pending') {
      month.pendingCount += 1;
      if (transaction.category === 'Revenue') month.pendingIn += transaction.amount;
      else month.pendingOut += transaction.amount;
    }
    months.set(key, month);

    if (transaction.amount >= largeThreshold) {
      const userName = userNames.get(transaction.userId) ?? transaction.userId;
      notifications.push({
        key: `large-${transaction.id}`,
        type: 'large',
        title:
          transaction.category === 'Revenue'
            ? `Unusually large revenue · ${userName}`
            : `Unusually large expense · ${userName}`,
        body: `$${transaction.amount.toFixed(2)} on ${dayLabel(transaction.date)} · ${Math.round(transaction.amount / average)}× the average transaction`,
        amount: transaction.amount,
        transactionId: transaction.id,
        createdAt: transaction.date,
      });
    }
  }

  for (const [key, month] of months) {
    const [year, monthIndex] = key.split('-').map(Number);
    const label = `${MONTH_NAMES[monthIndex! - 1]} ${year}`;
    if (month.pendingCount > 0) {
      notifications.push({
        key: `pending-${key}`,
        type: 'pending',
        title: `${label}: ${month.pendingCount} pending transaction${month.pendingCount === 1 ? '' : 's'}`,
        body: `$${month.pendingIn.toFixed(2)} receivable · $${month.pendingOut.toFixed(2)} payable`,
        amount: month.pendingIn + month.pendingOut,
        transactionId: null,
        createdAt: monthEnd(key),
      });
    }
    const net = month.revenue - month.expenses;
    notifications.push({
      key: `monthly-${key}`,
      type: 'summary',
      title: `${label} summary`,
      body: `Revenue $${month.revenue.toFixed(2)} · Expenses $${month.expenses.toFixed(2)} · Net $${net.toFixed(2)}`,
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
