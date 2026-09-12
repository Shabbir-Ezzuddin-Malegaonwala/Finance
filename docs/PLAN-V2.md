# Loopr Finance — Plan v2: the complete platform (from the PDF, not the mock)

## 0. Re-reading the assignment from first principles

**What the PDF actually says** (verbatim structure): *"Develop a full-stack financial application … Financial analysts need to track and analyze company transactions with: interactive dashboard with visualizations · transaction listing with search/sort/filter · error handling via alert chips · configurable CSV export downloads."* User flow: **Authentication → Dashboard access → Data interaction → Report generation → File download.** Deliverables: login UI with JWT handling; interactive dashboard with charts and table; advanced filtering and search; CSV export configuration modal ("be creative"); REST API with auth; MongoDB with optimized queries; CSV generation with configurable columns; README + API docs.

**Assumptions I made in v1 that were wrong**
1. *"The Figma frame is the product."* — It is the **style** reference. The PDF is the **scope**. The Figma shows one screen of a product whose sidebar has seven destinations; a "full-stack financial application" means those destinations work.
2. *"Removing the category breakdown makes it match the mock."* — The PDF lists **category breakdowns** as a required visualization. It goes back.
3. *"Report generation = streaming a CSV."* — The flow says **"Download file directly once the report is generated"**: a report is a *thing that gets generated*, then downloaded. That implies a report record with a lifecycle and a history, not just a byte stream.

**Bedrock truths**
- One user role (analyst), one dataset (300 transactions, 4 people, 2 categories, 2 statuses, 12 months). Everything the platform shows must be *derived* from that data or from the analyst's own actions (login, preferences, reports). Nothing invented, no dummy pages.
- An analyst's jobs, in order of frequency: *see the state of the money* → *slice it* (time, people, category, status, amount) → *understand it* (trends, breakdowns, who/what is big or pending) → *produce a report someone else can open* → *get it again later* → *trust the tool* (clear errors, secure account).
- Every sidebar destination in the design maps cleanly onto one of those jobs. That is the product.

## 1. The seven destinations (each = a real job, real data, real API)

| Nav (Figma label) | Analyst job | Content (all from real data) | APIs |
|---|---|---|---|
| **Dashboard** | State of the money at a glance | Balance/Revenue/Expenses/Savings, Income-vs-Expenses trend (granularity), **Category & status breakdown** (restored, in the right column under Recent), Recent Transaction (3), Transactions section (search + date range + table) | existing |
| **Transactions** | Slice everything | Full filters (date, amount, category, status, user), search, sort, pagination, **Export → generates a Report** | existing + reports |
| **Wallet** | Cash position | Balance hero card; **Paid vs Pending** (cash in hand vs receivable/payable); monthly net cash-flow bars; **per-person wallets** (revenue, expenses, net, pending, count) with "view transactions" deep links | `/analytics/summary`, `/analytics/breakdown` (byUser extended), `/analytics/trends` |
| **Analytics** | Understand it | Global filter bar (date range, users); trend with granularity; category donut + status donut; per-user comparison bars; **top 5 largest revenue / expenses**; period-over-period deltas; "Export this view" (report with the same filters) | `/analytics/*` + new `/analytics/top` |
| **Personal** | Trust the account | Profile (photo, name, email, role, member since), **edit name/photo**, **change password**, **active sessions** (device, IP, last used, revoke one / sign out everywhere else) | new `/users/me`, `/auth/sessions` |
| **Message** | Don't miss anything | **Inbox** of derived notifications: pending items, large transactions, monthly summaries, **"report ready"** events; unread badge on the bell; mark read/unread, read-all, filter by type; each item deep-links (transaction, report) | new `/notifications` |
| **Setting** | Make it mine | Preferences persisted per user: page size, date format, number locale, default chart granularity, default export preset, email digest; live preview; applied app-wide | new `/users/me/preferences` |

**Reports (the PDF's "Report generation → File download")**: `POST /reports` creates a report record `{ status: generating → ready | failed, columns, filters, filename, rowCount, bytes }`, generates the CSV server-side (same builder as today), stores it, emits a "report ready" notification, and the client auto-downloads via `GET /reports/:id/download`. History (re-download, delete) lives in the Export modal's **History** tab and on the Transactions page. The existing streaming `POST /exports/transactions` stays as the direct API path (documented; same CSV rules).

## 2. Backend additions (contract in `docs/API.md` v2 + reports section)
- `users` module: `GET/PATCH /users/me`, `PATCH /users/me/password`, `GET/PUT /users/me/preferences` (preferences sub-doc with defaults).
- `auth` sessions: `GET /auth/sessions`, `DELETE /auth/sessions/:familyId`, `DELETE /auth/sessions` (all others); tokens capture `userAgent`/`ip` at login.
- `notifications` module: derived at seed (pure `deriveNotifications`) + emitted on report ready; list/read/unread/read-all; `unreadCount`.
- `reports` module: create (validates like exports), generate synchronously into a stored CSV (Buffer, ≤16 MB guard; 300 rows ≈ 20 KB), list, download (attachment, `X-Row-Count`), delete. Status lifecycle recorded honestly (failed if generation throws).
- `analytics`: `byUser` gains paid/pending splits + net; `GET /analytics/top`.
- Error codes: `PASSWORD_INCORRECT`, `SESSION_NOT_FOUND`, `NOTIFICATION_NOT_FOUND`, `REPORT_NOT_FOUND`, `REPORT_NOT_READY`.
- Seed: preferences defaults, notifications (idempotent by key, read state preserved), indexes.

## 3. Frontend additions (feature-first, same conventions)
- `features/wallet`, `features/analytics`, `features/personal`, `features/messages`, `features/settings`, `features/reports` (history list + hook), routes `/wallet`, `/analytics`, `/personal`, `/messages`, `/settings`; sidebar: all seven live, active state per route, bell badge = unreadCount with a dropdown of the latest 5 → "View all".
- Preferences applied app-wide through a `PreferencesProvider`: `formatDate`/`formatCurrency` read the user's format/locale; tables default to the user's page size; Overview/Analytics default granularity; Export modal default preset.
- Export modal: **Configure** tab (as today) + **History** tab (reports list: name, when, rows, size, re-download, delete). Generate → "Generating…" → ready → auto-download → chip → notification.
- Dashboard: breakdown card restored under Recent Transaction (right column), matching the card style.
- States everywhere: loading skeleton / empty / error + retry; mobile layouts for every page; a11y (labels, roles, focus).

## 4. Tests
- Backend: users (validation, password lifecycle, session revocation on change), sessions (list/current/revoke/others), notifications (derivation counts vs fixture, read state, re-seed keeps state), reports (create→ready, download bytes = CSV rules, filters respected, not found/not ready, delete), analytics top/byUser sums.
- Frontend: preferences formatting (date/locale/page size), notification store + badge, reports hook, sessions list rendering, settings form validation.
- E2E (Playwright, one login per file): wallet numbers reconcile with dashboard; analytics filters change charts and "export this view" downloads; personal: change password → old fails/new works, revoke other session; messages: unread badge → mark read → badge decrements; settings: change date format → transactions table re-renders in that format; reports: generate → auto-download → appears in History → re-download.

## 5. Team & sequence (same discipline as v1)
1. Lead: contract (done for users/prefs/sessions/notifications/analytics; add reports), this plan, pattern sheet.
2. backend-builder-v2 (owns `backend/**`) ‖ frontend-builder-v2 (owns `frontend/**`) in parallel against the contract; each runs the package-script gates.
3. Lead: integrate, seed, E2E for every page, side-by-side screenshots (style must stay the Figma's), manual CodeRabbit-style review (QA + security agents), fix loop, docs (README "Using the app" per page, API.md, openapi.yaml), memory.

## 6. Out of scope (stated, so it is a decision not an omission)
Creating/editing/deleting transactions (the PDF is about tracking and analysing the provided dataset), multi-user admin/roles, real email sending (digest preference is stored only), file uploads for avatars (portrait picker instead), i18n.
