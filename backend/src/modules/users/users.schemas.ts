import { z } from 'zod';
import {
  DATE_FORMATS,
  EXPORT_PRESETS,
  NUMBER_LOCALES,
  PREFERENCE_GRANULARITIES,
} from '../auth/user.model.js';

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  avatarUrl: z.string().url().startsWith('https://').max(300).optional(),
}).refine((body) => body.name !== undefined || body.avatarUrl !== undefined, {
  message: 'name or avatarUrl is required',
});

export type UpdateProfileBody = z.infer<typeof updateProfileSchema>;

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(8).max(72),
});

export type ChangePasswordBody = z.infer<typeof changePasswordSchema>;

export const preferencesBodySchema = z.object({
  pageSize: z.union([z.literal(10), z.literal(25), z.literal(50), z.literal(100)]),
  dateFormat: z.enum(DATE_FORMATS),
  numberLocale: z.enum(NUMBER_LOCALES),
  defaultGranularity: z.enum(PREFERENCE_GRANULARITIES),
  defaultExportPreset: z.enum(EXPORT_PRESETS),
});

export type PreferencesBody = z.infer<typeof preferencesBodySchema>;
