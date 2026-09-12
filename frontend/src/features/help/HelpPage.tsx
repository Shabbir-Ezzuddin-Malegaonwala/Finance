const PAGE_GUIDE: { page: string; description: string }[] = [
  { page: 'Dashboard', description: 'Your money at a glance' },
  { page: 'Transactions', description: 'Search, filter and export every transaction' },
  { page: 'Wallet', description: 'Cash position and who owes what' },
  { page: 'Analytics', description: 'Trends, breakdowns and the biggest items' },
  { page: 'Messages', description: 'What needs your attention' },
  { page: 'Personal', description: 'Your profile, password and devices' },
  { page: 'Setting', description: 'How Loopr shows dates, numbers and defaults' },
];

const GLOSSARY: { term: string; definition: string }[] = [
  { term: 'Paid', definition: 'The money has actually moved.' },
  { term: 'Pending', definition: 'Expected, but not yet moved.' },
  { term: 'Revenue', definition: 'Money the company earns.' },
  { term: 'Expense', definition: 'Money the company spends.' },
  {
    term: 'Balance',
    definition: 'Money received minus money paid, only counting transactions marked Paid.',
  },
  { term: 'Savings', definition: 'Revenue minus expenses, including what is still pending.' },
  { term: 'Report', definition: 'A CSV export of transactions, saved to History.' },
];

const FAQ: { question: string; answer: string }[] = [
  {
    question: 'How do I get my data into Excel?',
    answer:
      'Open Transactions or Analytics, click Export, pick your columns, then Generate. The file downloads automatically and stays in History for later.',
  },
  {
    question: 'Why is Balance different from Savings?',
    answer:
      "Balance only counts what's actually been paid. Savings includes revenue and expenses that are still pending.",
  },
  {
    question: 'What does Pending mean?',
    answer:
      "The transaction is expected but the money hasn't moved yet — pending revenue hasn't been paid to you, pending expenses haven't been paid out.",
  },
  {
    question: 'I changed my password — why was my phone signed out?',
    answer:
      'Changing your password immediately signs out every other device for security. Sign back in with the new password.',
  },
  {
    question: 'How do I get the tour back?',
    answer: 'Click the ? button in the top bar and choose Replay tour.',
  },
];

function HelpSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="animate-fade-up rounded-2xl bg-card p-6">
      <h2 className="text-lg font-semibold text-foreground">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function HelpPage() {
  return (
    <div className="space-y-6">
      <HelpSection title="What is Loopr?">
        <p className="text-sm text-muted-foreground">
          Loopr keeps track of money coming in and going out, so you always know where you stand —
          without needing to be an accountant.
        </p>
      </HelpSection>

      <HelpSection title="Getting started in 3 steps">
        <ol className="list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
          <li>Sign in and glance at your Dashboard for the current balance, revenue and expenses.</li>
          <li>Open Transactions to search, filter by date, or export everything to Excel.</li>
          <li>Adjust formats and defaults any time in Setting.</li>
        </ol>
      </HelpSection>

      <HelpSection title="What each page does">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">What each page in Loopr does</caption>
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
                <th scope="col" className="py-2 pr-4 font-medium">
                  Page
                </th>
                <th scope="col" className="py-2 font-medium">
                  What it's for
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {PAGE_GUIDE.map((row) => (
                <tr key={row.page}>
                  <td className="py-2 pr-4 font-medium text-foreground">{row.page}</td>
                  <td className="py-2 text-muted-foreground">{row.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </HelpSection>

      <HelpSection title="Glossary">
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {GLOSSARY.map((entry) => (
            <div key={entry.term}>
              <dt className="text-sm font-semibold text-foreground">{entry.term}</dt>
              <dd className="mt-0.5 text-sm text-muted-foreground">{entry.definition}</dd>
            </div>
          ))}
        </dl>
      </HelpSection>

      <HelpSection title="FAQ">
        <div className="divide-y divide-border">
          {FAQ.map((entry) => (
            <details key={entry.question} className="group py-3 first:pt-0 last:pb-0">
              <summary className="cursor-pointer list-none text-sm font-medium text-foreground marker:content-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {entry.question}
              </summary>
              <p className="mt-2 text-sm text-muted-foreground">{entry.answer}</p>
            </details>
          ))}
        </div>
      </HelpSection>
    </div>
  );
}
