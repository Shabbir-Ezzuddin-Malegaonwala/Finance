export type ErrorCode =
  | 'AUTH_INVALID_CREDENTIALS'
  | 'AUTH_TOKEN_MISSING'
  | 'AUTH_TOKEN_EXPIRED'
  | 'AUTH_TOKEN_INVALID'
  | 'AUTH_REFRESH_INVALID'
  | 'VALIDATION_FAILED'
  | 'RATE_LIMITED'
  | 'TRANSACTION_NOT_FOUND'
  | 'ROUTE_NOT_FOUND'
  | 'EXPORT_NO_COLUMNS'
  | 'PASSWORD_INCORRECT'
  | 'EMAIL_ALREADY_EXISTS'
  | 'SESSION_NOT_FOUND'
  | 'NOTIFICATION_NOT_FOUND'
  | 'REPORT_NOT_FOUND'
  | 'REPORT_NOT_READY'
  | 'REPORT_TOO_LARGE'
  | 'DB_UNAVAILABLE'
  | 'INTERNAL_ERROR';

export type ValidationIssue = { path: string; message: string };

export class AppError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly status: number,
    readonly context?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const emailAlreadyExists = () =>
  new AppError('EMAIL_ALREADY_EXISTS', 'Email is already registered', 409);

export const invalidCredentials = () =>
  new AppError('AUTH_INVALID_CREDENTIALS', 'Email or password is incorrect', 401);

export const tokenMissing = () =>
  new AppError('AUTH_TOKEN_MISSING', 'Authorization bearer token is required', 401);

export const tokenExpired = () => new AppError('AUTH_TOKEN_EXPIRED', 'Access token expired', 401);

export const tokenInvalid = () =>
  new AppError('AUTH_TOKEN_INVALID', 'Access token is invalid', 401);

export const refreshInvalid = () =>
  new AppError('AUTH_REFRESH_INVALID', 'Refresh token is missing, revoked or reused', 401);

export const validationFailed = (issues: ValidationIssue[]) =>
  new AppError('VALIDATION_FAILED', issues[0]?.message ?? 'Validation failed', 400, { issues });

export const rateLimited = () =>
  new AppError('RATE_LIMITED', 'Too many requests, try again in a minute', 429);

export const transactionNotFound = (id: number) =>
  new AppError('TRANSACTION_NOT_FOUND', `Transaction ${id} not found`, 404, { id });

export const routeNotFound = (path: string) =>
  new AppError('ROUTE_NOT_FOUND', `Route ${path} not found`, 404, { path });

export const exportNoColumns = () =>
  new AppError('EXPORT_NO_COLUMNS', 'At least one column must be selected', 400);

export const passwordIncorrect = () =>
  new AppError('PASSWORD_INCORRECT', 'Current password is incorrect', 400);

export const sessionNotFound = () => new AppError('SESSION_NOT_FOUND', 'Session not found', 404);

export const notificationNotFound = (id: string) =>
  new AppError('NOTIFICATION_NOT_FOUND', `Notification ${id} not found`, 404, { id });

export const reportNotFound = (id: string) =>
  new AppError('REPORT_NOT_FOUND', `Report ${id} not found`, 404, { id });

export const reportNotReady = () =>
  new AppError('REPORT_NOT_READY', 'Report is not ready for download', 409);

export const reportTooLarge = () =>
  new AppError('REPORT_TOO_LARGE', 'Report exceeds the maximum stored size', 413);

export const dbUnavailable = () =>
  new AppError('DB_UNAVAILABLE', 'Service temporarily unavailable', 503);

export const internalError = () => new AppError('INTERNAL_ERROR', 'Something went wrong', 500);
