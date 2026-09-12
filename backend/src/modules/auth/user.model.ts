import { Schema, model } from 'mongoose';

export const USER_ROLES = ['analyst', 'member'] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const PAGE_SIZES = [10, 25, 50, 100] as const;
export const DATE_FORMATS = ['EEE,d MMM yyyy', 'dd/MM/yyyy', 'yyyy-MM-dd', 'MMM d, yyyy'] as const;
export const NUMBER_LOCALES = ['en-US', 'en-IN', 'en-GB', 'de-DE'] as const;
export const PREFERENCE_GRANULARITIES = ['month', 'week', 'day'] as const;
export const EXPORT_PRESETS = ['finance-summary', 'audit-trail', 'everything'] as const;
export const EMAIL_DIGESTS = ['off', 'weekly', 'monthly'] as const;

export type Preferences = {
  pageSize: (typeof PAGE_SIZES)[number];
  dateFormat: (typeof DATE_FORMATS)[number];
  numberLocale: (typeof NUMBER_LOCALES)[number];
  defaultGranularity: (typeof PREFERENCE_GRANULARITIES)[number];
  defaultExportPreset: (typeof EXPORT_PRESETS)[number];
  emailDigest: (typeof EMAIL_DIGESTS)[number];
};

export const DEFAULT_PREFERENCES: Preferences = {
  pageSize: 10,
  dateFormat: 'EEE,d MMM yyyy',
  numberLocale: 'en-US',
  defaultGranularity: 'month',
  defaultExportPreset: 'finance-summary',
  emailDigest: 'off',
};

const preferencesSchema = new Schema<Preferences>(
  {
    pageSize: { type: Number, enum: PAGE_SIZES, default: DEFAULT_PREFERENCES.pageSize },
    dateFormat: { type: String, enum: DATE_FORMATS, default: DEFAULT_PREFERENCES.dateFormat },
    numberLocale: {
      type: String,
      enum: NUMBER_LOCALES,
      default: DEFAULT_PREFERENCES.numberLocale,
    },
    defaultGranularity: {
      type: String,
      enum: PREFERENCE_GRANULARITIES,
      default: DEFAULT_PREFERENCES.defaultGranularity,
    },
    defaultExportPreset: {
      type: String,
      enum: EXPORT_PRESETS,
      default: DEFAULT_PREFERENCES.defaultExportPreset,
    },
    emailDigest: {
      type: String,
      enum: EMAIL_DIGESTS,
      default: DEFAULT_PREFERENCES.emailDigest,
    },
  },
  { _id: false },
);

export type UserRecord = {
  userId: string;
  name: string;
  email: string;
  passwordHash?: string;
  avatarUrl: string;
  role: UserRole;
  preferences: Preferences;
  createdAt: Date;
};

const userSchema = new Schema<UserRecord>(
  {
    userId: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String },
    avatarUrl: { type: String, required: true },
    role: { type: String, enum: USER_ROLES, required: true },
    preferences: { type: preferencesSchema, default: () => ({}) },
  },
  { timestamps: true, versionKey: false },
);

export const UserModel = model<UserRecord>('User', userSchema);

export const findUserNames = async () => {
  const users = await UserModel.find({}, { userId: 1, name: 1 }).lean();
  return new Map(users.map((user) => [user.userId, user.name]));
};
