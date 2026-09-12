import { refreshCookie } from '../auth/auth.controller.js';
import { getCurrentUser, parseRefreshToken } from '../auth/auth.service.js';
import { asyncHandler } from '../../middleware/errorHandler.js';
import type { ChangePasswordBody, PreferencesBody, UpdateProfileBody } from './users.schemas.js';
import {
  changePassword,
  getPreferences,
  updatePreferences,
  updateProfile,
} from './users.service.js';

export const meHandler = asyncHandler(async (req, res) => {
  res.json({ data: await getCurrentUser(req.user.id) });
});

export const updateMeHandler = asyncHandler<never, UpdateProfileBody>(async (req, res) => {
  res.json({ data: await updateProfile(req.user.id, req.body) });
});

export const changePasswordHandler = asyncHandler<never, ChangePasswordBody>(async (req, res) => {
  const currentFamilyId = parseRefreshToken(refreshCookie(req))?.familyId;
  await changePassword(req.user.id, req.body, currentFamilyId);
  res.status(204).end();
});

export const getPreferencesHandler = asyncHandler(async (req, res) => {
  res.json({ data: await getPreferences(req.user.id) });
});

export const putPreferencesHandler = asyncHandler<never, PreferencesBody>(async (req, res) => {
  res.json({ data: await updatePreferences(req.user.id, req.body) });
});
