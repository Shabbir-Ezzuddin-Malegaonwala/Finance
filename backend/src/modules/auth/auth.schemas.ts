import { z } from 'zod';

export const loginBodySchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(128),
});

export type LoginBody = z.infer<typeof loginBodySchema>;

export const registerBodySchema = z.object({
  name: z.string().trim().min(2).max(60),
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(8).max(72),
});

export type RegisterBody = z.infer<typeof registerBodySchema>;

export const sessionIdParamsSchema = z.object({ familyId: z.string().min(1) });

export type SessionIdParams = z.infer<typeof sessionIdParamsSchema>;
