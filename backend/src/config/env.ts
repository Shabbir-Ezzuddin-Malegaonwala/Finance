import 'dotenv/config';
import { z } from 'zod';

const ttlUnitSeconds = { s: 1, m: 60, h: 3600, d: 86_400 } as const;

const secretSchema = z
  .string()
  .min(32)
  .refine(
    (secret) => !/change-me|placeholder|secret-value/i.test(secret),
    'placeholder secret is not allowed',
  );

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGODB_URI: z.string().min(1),
  JWT_ACCESS_SECRET: secretSchema,
  JWT_REFRESH_SECRET: secretSchema,
  ACCESS_TOKEN_TTL: z
    .string()
    .regex(/^\d+[smhd]$/)
    .default('15m')
    .transform(
      (ttl) =>
        Number(ttl.slice(0, -1)) * ttlUnitSeconds[ttl.slice(-1) as keyof typeof ttlUnitSeconds],
    ),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(7),
  CORS_ORIGIN: z
    .string()
    .default('http://localhost:5173')
    .transform((origins) =>
      origins
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
  LOGIN_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(10),
  REFRESH_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(60),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  TRUST_PROXY: z
    .enum(['true', 'false'])
    .default('false')
    .transform((flag) => flag === 'true'),
  SEED_ANALYST_PASSWORD: z.string().min(8).default('Analyst@123'),
  SEED_ON_START: z
    .enum(['true', 'false'])
    .default('false')
    .transform((flag) => flag === 'true'),
});

export const env = envSchema
  .refine((values) => values.JWT_ACCESS_SECRET !== values.JWT_REFRESH_SECRET, {
    message: 'JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must differ',
    path: ['JWT_REFRESH_SECRET'],
  })
  .parse(process.env);
