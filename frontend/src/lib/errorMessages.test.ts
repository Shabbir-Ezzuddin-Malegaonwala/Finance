import { describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api';
import { getErrorChipText } from '@/lib/errorMessages';
import type { ApiErrorCode } from '@/types/api';

describe('getErrorChipText', () => {
  it.each<[ApiErrorCode, string]>([
    ['AUTH_INVALID_CREDENTIALS', 'Email or password is incorrect'],
    ['AUTH_TOKEN_MISSING', 'Please sign in to continue'],
    ['AUTH_TOKEN_INVALID', 'Please sign in again'],
    ['AUTH_TOKEN_EXPIRED', 'Session expired, please sign in again'],
    ['AUTH_REFRESH_INVALID', 'Session expired, please sign in again'],
    ['RATE_LIMITED', 'Too many attempts, wait a minute'],
    ['ROUTE_NOT_FOUND', 'That page or resource does not exist'],
    ['TRANSACTION_NOT_FOUND', 'Transaction not found'],
    ['EXPORT_NO_COLUMNS', 'Pick at least one column to export'],
    ['PASSWORD_INCORRECT', 'Current password is incorrect'],
    ['SESSION_NOT_FOUND', 'Session not found'],
    ['NOTIFICATION_NOT_FOUND', 'Notification not found'],
    ['REPORT_NOT_FOUND', 'Report not found'],
    ['REPORT_NOT_READY', "Report isn't ready yet"],
    ['REPORT_TOO_LARGE', 'Report is too large to generate'],
    ['DB_UNAVAILABLE', 'Service temporarily unavailable'],
    ['NETWORK_ERROR', "Can't reach the server"],
    ['DOWNLOAD_FAILED', 'Download failed, try again'],
  ])('%s -> "%s"', (code, expected) => {
    expect(getErrorChipText(new ApiError({ code, message: 'server text' }))).toBe(expected);
  });

  it('uses the first validation issue message', () => {
    const error = new ApiError({
      code: 'VALIDATION_FAILED',
      message: 'Validation failed',
      context: { issues: [{ path: 'amountMin', message: 'amountMin must be <= amountMax' }] },
    });
    expect(getErrorChipText(error)).toBe('amountMin must be <= amountMax');
  });

  it('falls back to the server message when validation issues are absent', () => {
    const error = new ApiError({ code: 'VALIDATION_FAILED', message: 'limit must be <= 100' });
    expect(getErrorChipText(error)).toBe('limit must be <= 100');
  });

  it('includes the request id for INTERNAL_ERROR', () => {
    const error = new ApiError({ code: 'INTERNAL_ERROR', message: 'oops', requestId: 'req_abc' });
    expect(getErrorChipText(error)).toBe('Something went wrong ref req_abc');
  });
});
