import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MESSAGE_STATE,
  MESSAGE_PAGE_SIZE,
  messageStateToSearchParams,
  parseMessageState,
  toNotificationParams,
} from '@/features/messages/filters';

describe('message filters', () => {
  it('falls back to defaults for missing or unknown params', () => {
    expect(parseMessageState(new URLSearchParams())).toEqual(DEFAULT_MESSAGE_STATE);
    expect(parseMessageState(new URLSearchParams('filter=bogus&page=0'))).toEqual(
      DEFAULT_MESSAGE_STATE,
    );
    expect(parseMessageState(new URLSearchParams('page=2.5'))).toEqual(DEFAULT_MESSAGE_STATE);
  });

  it('round-trips filter and page through the URL, omitting defaults', () => {
    const state = { filter: 'unread' as const, page: 3 };
    const params = messageStateToSearchParams(state);
    expect(params.toString()).toBe('filter=unread&page=3');
    expect(parseMessageState(params)).toEqual(state);
    expect(messageStateToSearchParams(DEFAULT_MESSAGE_STATE).toString()).toBe('');
  });

  it('maps the filter onto the API query', () => {
    expect(toNotificationParams({ filter: 'all', page: 1 }, MESSAGE_PAGE_SIZE)).toEqual({
      page: 1,
      limit: MESSAGE_PAGE_SIZE,
    });
    expect(toNotificationParams({ filter: 'unread', page: 2 }, MESSAGE_PAGE_SIZE)).toEqual({
      page: 2,
      limit: MESSAGE_PAGE_SIZE,
      unread: true,
    });
    expect(toNotificationParams({ filter: 'large', page: 1 }, MESSAGE_PAGE_SIZE)).toEqual({
      page: 1,
      limit: MESSAGE_PAGE_SIZE,
      type: 'large',
    });
  });
});
