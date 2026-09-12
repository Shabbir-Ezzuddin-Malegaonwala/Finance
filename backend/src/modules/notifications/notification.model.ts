import { Schema, model } from 'mongoose';

export const NOTIFICATION_TYPES = ['pending', 'large', 'summary', 'report'] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export type NotificationRecord = {
  key: string;
  type: NotificationType;
  title: string;
  body: string;
  amount: number | null;
  transactionId: number | null;
  reportId: string | null;
  userId: string | null;
  createdAt: Date;
  readBy: string[];
};

const notificationSchema = new Schema<NotificationRecord>(
  {
    key: { type: String, required: true, unique: true },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    title: { type: String, required: true },
    body: { type: String, required: true },
    amount: { type: Number, default: null },
    transactionId: { type: Number, default: null },
    reportId: { type: String, default: null },
    userId: { type: String, default: null },
    createdAt: { type: Date, required: true },
    readBy: { type: [String], default: [] },
  },
  { versionKey: false },
);

notificationSchema.index({ createdAt: -1 });
notificationSchema.index({ type: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, createdAt: -1 });
notificationSchema.index({ readBy: 1 });

export const NotificationModel = model<NotificationRecord>('Notification', notificationSchema);
