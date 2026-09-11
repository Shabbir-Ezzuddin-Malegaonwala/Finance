import { Schema, model } from 'mongoose';

export const USER_ROLES = ['analyst', 'member'] as const;

export type UserRole = (typeof USER_ROLES)[number];

export type UserRecord = {
  userId: string;
  name: string;
  email: string;
  passwordHash?: string;
  avatarUrl: string;
  role: UserRole;
};

const userSchema = new Schema<UserRecord>(
  {
    userId: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String },
    avatarUrl: { type: String, required: true },
    role: { type: String, enum: USER_ROLES, required: true },
  },
  { timestamps: true, versionKey: false },
);

export const UserModel = model<UserRecord>('User', userSchema);

export const findUserNames = async () => {
  const users = await UserModel.find({}, { userId: 1, name: 1 }).lean();
  return new Map(users.map((user) => [user.userId, user.name]));
};
