import { Schema, model } from 'mongoose';

export type RefreshTokenRecord = {
  jti: string;
  familyId: string;
  userId: string;
  revoked: boolean;
  expiresAt: Date;
  rotatedAt?: Date;
  replacedByJti?: string;
  userAgent: string | null;
  ip: string | null;
  createdAt: Date;
};

const refreshTokenSchema = new Schema<RefreshTokenRecord>(
  {
    jti: { type: String, required: true, unique: true },
    familyId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    revoked: { type: Boolean, required: true, default: false },
    expiresAt: { type: Date, required: true, expires: 0 },
    rotatedAt: { type: Date },
    replacedByJti: { type: String },
    userAgent: { type: String, default: null },
    ip: { type: String, default: null },
  },
  { timestamps: true, versionKey: false },
);

export const RefreshTokenModel = model<RefreshTokenRecord>('RefreshToken', refreshTokenSchema);
