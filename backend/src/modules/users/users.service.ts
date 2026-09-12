import bcrypt from 'bcryptjs';
import { revokeOtherFamilies, toPublicUser, type PublicUser } from '../auth/auth.service.js';
import { UserModel, type Preferences, DEFAULT_PREFERENCES } from '../auth/user.model.js';
import { passwordIncorrect, tokenInvalid, validationFailed } from '../../lib/errors.js';
import type { ChangePasswordBody, UpdateProfileBody } from './users.schemas.js';

const BCRYPT_COST = 12;

export const updateProfile = async (
  userId: string,
  patch: UpdateProfileBody,
): Promise<PublicUser> => {
  const user = await UserModel.findOneAndUpdate({ userId }, { $set: patch }, { new: true }).lean();
  if (!user) throw tokenInvalid();
  return toPublicUser(user);
};

export const changePassword = async (
  userId: string,
  body: ChangePasswordBody,
  currentFamilyId: string | undefined,
): Promise<void> => {
  const user = await UserModel.findOne({ userId }).lean();
  const currentMatches = await bcrypt.compare(
    body.currentPassword,
    user?.passwordHash ?? bcrypt.hashSync('no-such-user', BCRYPT_COST),
  );
  if (!user?.passwordHash || !currentMatches) throw passwordIncorrect();
  if (await bcrypt.compare(body.newPassword, user.passwordHash)) {
    throw validationFailed([
      { path: 'newPassword', message: 'newPassword must differ from the current password' },
    ]);
  }
  const passwordHash = await bcrypt.hash(body.newPassword, BCRYPT_COST);
  await UserModel.updateOne({ userId }, { $set: { passwordHash } });
  await revokeOtherFamilies(userId, currentFamilyId);
};

export const getPreferences = async (userId: string): Promise<Preferences> => {
  const user = await UserModel.findOne({ userId }).lean();
  if (!user) throw tokenInvalid();
  return { ...DEFAULT_PREFERENCES, ...user.preferences };
};

export const updatePreferences = async (
  userId: string,
  preferences: Preferences,
): Promise<Preferences> => {
  const user = await UserModel.findOneAndUpdate(
    { userId },
    { $set: { preferences } },
    { new: true },
  ).lean();
  if (!user) throw tokenInvalid();
  return user.preferences;
};
