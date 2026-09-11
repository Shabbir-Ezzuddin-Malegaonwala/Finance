import type { RequestHandler } from 'express';
import type { ZodType, ZodTypeDef } from 'zod';
import { validationFailed } from '../lib/errors.js';

type RequestPart = 'body' | 'query' | 'params';

export const validate =
  <Output>(part: RequestPart, schema: ZodType<Output, ZodTypeDef, unknown>): RequestHandler =>
  (req, _res, next) => {
    const parsed = schema.safeParse(req[part]);
    if (!parsed.success) {
      return next(
        validationFailed(
          parsed.error.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        ),
      );
    }
    req[part] = parsed.data;
    next();
  };
