import type { NotificationListParams, NotificationType } from '@/types/api';

const NOTIFICATION_TYPES: NotificationType[] = ['pending', 'large', 'summary', 'report'];

export type MessageFilter = 'all' | 'unread' | NotificationType;

export const MESSAGE_FILTERS: MessageFilter[] = ['all', 'unread', ...NOTIFICATION_TYPES];

export const MESSAGE_FILTER_LABELS: Record<MessageFilter, string> = {
  all: 'All',
  unread: 'Unread',
  pending: 'Pending',
  large: 'Large',
  summary: 'Summary',
  report: 'Report',
};

export type MessageListState = { filter: MessageFilter; page: number };

export const DEFAULT_MESSAGE_STATE: MessageListState = { filter: 'all', page: 1 };

export const MESSAGE_PAGE_SIZE = 20;

function isMessageFilter(value: string | null): value is MessageFilter {
  return value !== null && (MESSAGE_FILTERS as string[]).includes(value);
}

export function parseMessageState(params: URLSearchParams): MessageListState {
  const filter = params.get('filter');
  const page = Number(params.get('page'));
  return {
    filter: isMessageFilter(filter) ? filter : DEFAULT_MESSAGE_STATE.filter,
    page: Number.isInteger(page) && page >= 1 ? page : DEFAULT_MESSAGE_STATE.page,
  };
}

export function messageStateToSearchParams(state: MessageListState): URLSearchParams {
  const params = new URLSearchParams();
  if (state.filter !== DEFAULT_MESSAGE_STATE.filter) params.set('filter', state.filter);
  if (state.page !== DEFAULT_MESSAGE_STATE.page) params.set('page', String(state.page));
  return params;
}

export function toNotificationParams(state: MessageListState, pageSize: number): NotificationListParams {
  const params: NotificationListParams = { page: state.page, limit: pageSize };
  if (state.filter === 'unread') params.unread = true;
  else if (state.filter !== 'all') params.type = state.filter;
  return params;
}
