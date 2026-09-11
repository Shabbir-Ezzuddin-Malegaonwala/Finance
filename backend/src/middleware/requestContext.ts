import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';

declare global {
  namespace Express {
    // eslint-disable-next-line @typescript-eslint/consistent-type-definitions
    interface Request {
      requestId: string;
    }
  }
}

export const requestContext: RequestHandler = (req, res, next) => {
  const requestId = req.header('x-request-id')?.slice(0, 128) || `req_${randomUUID()}`;
  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
};
