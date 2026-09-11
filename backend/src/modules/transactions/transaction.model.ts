import { Schema, model } from 'mongoose';

export const TRANSACTION_CATEGORIES = ['Revenue', 'Expense'] as const;
export const TRANSACTION_STATUSES = ['Paid', 'Pending'] as const;

export type TransactionCategory = (typeof TRANSACTION_CATEGORIES)[number];
export type TransactionStatus = (typeof TRANSACTION_STATUSES)[number];

export type TransactionRecord = {
  id: number;
  date: Date;
  amount: number;
  category: TransactionCategory;
  status: TransactionStatus;
  userId: string;
  userProfile: string;
};

const transactionSchema = new Schema<TransactionRecord>(
  {
    id: { type: Number, required: true, unique: true },
    date: { type: Date, required: true },
    amount: { type: Number, required: true, min: 0 },
    category: { type: String, enum: TRANSACTION_CATEGORIES, required: true },
    status: { type: String, enum: TRANSACTION_STATUSES, required: true },
    userId: { type: String, required: true },
    userProfile: { type: String, required: true },
  },
  { versionKey: false },
);

transactionSchema.index({ date: -1 });
transactionSchema.index({ amount: 1 });
transactionSchema.index({ category: 1, status: 1 });
transactionSchema.index({ userId: 1, date: -1 });

export const TransactionModel = model<TransactionRecord>('Transaction', transactionSchema);
