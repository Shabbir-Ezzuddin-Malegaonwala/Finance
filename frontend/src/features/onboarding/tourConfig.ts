export type TourId = 'dashboard' | 'transactions';

export type TourStepPlacement = 'top' | 'bottom' | 'left' | 'right';

export type TourStep = {
  target: string;
  title: string;
  body: string;
  placement: TourStepPlacement;
};

export type TourDialogCopy = { title: string; body: string };

export type TourDefinition = {
  welcome: TourDialogCopy | null;
  finish: TourDialogCopy | null;
  steps: TourStep[];
};

export const TOURS: Record<TourId, TourDefinition> = {
  dashboard: {
    welcome: { title: 'Welcome to Loopr', body: 'Want a 60-second tour?' },
    finish: {
      title: "You're set",
      body: 'Replay this any time from the ? button.',
    },
    steps: [
      {
        target: 'stat-cards',
        placement: 'bottom',
        title: 'Your money at a glance',
        body: 'Balance is what you actually have: money received minus money paid, only counting transactions marked Paid.',
      },
      {
        target: 'overview',
        placement: 'top',
        title: 'Overview',
        body: 'Income vs expenses over time; hover a point for the exact amount; change Monthly/Weekly/Daily here.',
      },
      {
        target: 'recent',
        placement: 'left',
        title: 'Recent Transaction',
        body: 'The three latest movements.',
      },
      {
        target: 'breakdown',
        placement: 'left',
        title: 'Breakdown',
        body: 'How money splits between revenue and expenses, paid and pending.',
      },
      {
        target: 'transactions',
        placement: 'top',
        title: 'Transactions',
        body: 'Search anything, pick a date range, click a column title to sort.',
      },
      {
        target: 'sidebar',
        placement: 'right',
        title: 'Sidebar',
        body: 'One job per item: Transactions to dig in, Wallet for cash position, Analytics for charts, Message for things needing attention, Personal for your account, Setting for formats.',
      },
      {
        target: 'bell',
        placement: 'bottom',
        title: 'Notifications',
        body: 'Alerts appear here — pending items, big amounts, monthly summaries, and when a report is ready.',
      },
    ],
  },
  transactions: {
    welcome: null,
    finish: null,
    steps: [
      {
        target: 'filters',
        placement: 'bottom',
        title: 'Filters',
        body: 'Search, filter by date range, category, status or person.',
      },
      {
        target: 'export',
        placement: 'left',
        title: 'Export',
        body: 'Pick the columns you want in Excel, then Generate — the file downloads by itself and stays in History.',
      },
    ],
  },
};
