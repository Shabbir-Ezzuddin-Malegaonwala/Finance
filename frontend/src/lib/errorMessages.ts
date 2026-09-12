import type { ApiError } from '@/lib/api';
import type { ApiErrorCode } from '@/types/api';

const CHIP_TEXT_BY_CODE: Record<
  Exclude<ApiErrorCode, 'VALIDATION_FAILED' | 'INTERNAL_ERROR'>,
  string
> = {
  AUTH_INVALID_CREDENTIALS: 'Email or password is incorrect',
  AUTH_TOKEN_MISSING: 'Please sign in to continue',
  AUTH_TOKEN_INVALID: 'Please sign in again',
  AUTH_TOKEN_EXPIRED: 'Session expired, please sign in again',
  AUTH_REFRESH_INVALID: 'Session expired, please sign in again',
  RATE_LIMITED: 'Too many attempts, wait a minute',
  ROUTE_NOT_FOUND: 'That page or resource does not exist',
  TRANSACTION_NOT_FOUND: 'Transaction not found',
  EXPORT_NO_COLUMNS: 'Pick at least one column to export',
  PASSWORD_INCORRECT: 'Current password is incorrect',
  SESSION_NOT_FOUND: 'Session not found',
  NOTIFICATION_NOT_FOUND: 'Notification not found',
  REPORT_NOT_FOUND: 'Report not found',
  REPORT_NOT_READY: "Report isn't ready yet",
  REPORT_TOO_LARGE: 'Report is too large to generate',
  DB_UNAVAILABLE: 'Service temporarily unavailable',
  NETWORK_ERROR: "Can't reach the server",
  REQUEST_ABORTED: 'Request cancelled',
  DOWNLOAD_FAILED: 'Download failed, try again',
};

export function getErrorChipText(error: ApiError): string {
  if (error.code === 'VALIDATION_FAILED') {
    return error.context?.issues?.[0]?.message ?? error.message;
  }
  if (error.code === 'INTERNAL_ERROR') {
    return `Something went wrong ref ${error.requestId ?? 'unknown'}`;
  }
  return CHIP_TEXT_BY_CODE[error.code] ?? error.message;
}
