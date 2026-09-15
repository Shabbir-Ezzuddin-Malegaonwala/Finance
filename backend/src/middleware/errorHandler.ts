import type { ErrorRequestHandler, Request, RequestHandler, Response } from 'express';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { AppError, dbUnavailable, internalError, validationFailed } from '../lib/errors.js';

type AsyncRoute<Query, Body, Params> = (
  req: Request<Params, unknown, Body, Query>,
  res: Response,
) => Promise<void>;

export const asyncHandler =
  <Query = Request['query'], Body = unknown, Params = Request['params']>(
    route: AsyncRoute<Query, Body, Params>,
  ): RequestHandler =>
  (req, res, next) => {
    route(req as Request<Params, unknown, Body, Query>, res).catch(next);
  };

export const isDbOutage = (error: unknown) =>
  error instanceof mongoose.Error.MongooseServerSelectionError ||
  error instanceof mongoose.mongo.MongoServerSelectionError ||
  error instanceof mongoose.mongo.MongoNetworkError ||
  error instanceof mongoose.mongo.MongoTopologyClosedError ||
  (error instanceof mongoose.Error && /buffering timed out|not connected/i.test(error.message));

const toAppError = (error: unknown): AppError => {
  if (error instanceof AppError) return error;
  if (error instanceof ZodError) {
    return validationFailed(
      error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
    );
  }
  if (error instanceof SyntaxError && 'type' in error && error.type === 'entity.parse.failed') {
    return validationFailed([{ path: 'body', message: 'Malformed JSON body' }]);
  }
  if (error instanceof mongoose.Error.CastError) {
    return validationFailed([{ path: error.path, message: `Invalid value for ${error.path}` }]);
  }
  if (isDbOutage(error)) return dbUnavailable();
  return internalError();
};

export const errorHandler: ErrorRequestHandler = (error: unknown, req, res, next) => {
  if (res.headersSent) return next(error);
  const appError = toAppError(error);
  const logContext = { err: error, code: appError.code, path: req.originalUrl };
  if (appError.status >= 500) req.log.error(logContext, appError.message);
  else req.log.warn(logContext, appError.message);
  res.status(appError.status).json({
    code: appError.code,
    message: appError.message,
    requestId: req.requestId,
    ...(appError.context && { context: appError.context }),
  });
};
