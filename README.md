# Loopr Finance — Your Financial Command Center

> **Stop wrestling with spreadsheets. Start understanding your money.**

Welcome to **Loopr Finance**, a modern, real-time financial analytics platform built for analysts, teams, and individuals who need complete clarity over their transactions, cash flow, and financial health.

## 🌟 Why Loopr Finance?

If you've ever dealt with messy bank exports, struggled to figure out who spent what, or spent hours compiling monthly reports, Loopr Finance was built for you. 

We solve the chaos of financial tracking by giving you a **single, secure dashboard** where you can:
- **See the big picture instantly:** Live balances, revenue, expenses, and savings at a glance.
- **Find any transaction in seconds:** Lightning-fast, real-time search across thousands of records.
- **Generate beautiful reports:** Create custom CSV exports with drag-and-drop columns and active filters baked in.
- **Never miss an update:** A smart notification inbox alerts you to large transactions and monthly summaries automatically.

Whether you're an analyst reviewing company spend, or just managing complex personal finances, Loopr turns raw data into actionable insights without the headache.

---

## 🛠️ Built for Scale (Tech Stack)
**Stack:** React 18 + TypeScript + Vite + Tailwind + shadcn/ui + Recharts + TanStack Query/Table · Node 22 + TypeScript + Express + Mongoose + Zod · MongoDB · JWT (access + rotating refresh cookie) · streamed CSV.

| | |
|---|---|
| Frontend | `frontend/` — feature-first React app, design matched to the Figma "Penta" dashboard |
| Backend | `backend/` — layered Express API (`routes → controller → service → model`) |
| E2E | `e2e/` — Playwright suite: login, every page, filters/sort/search, report generation + download, notifications, settings, password change, mobile |
| Docs | `docs/API.md` (contract v1 + v2) · `backend/openapi.yaml` (OpenAPI 3.1) · `docs/PLAN.md` + `docs/PLAN-V2.md` (architecture, reviews) · `docs/design/` (Figma references) · `docs/verification/` (screenshots) |

## Quick start (Docker, everything included)

```bash
cp .env.example .env                    # then put two random 32+ char secrets in it:
#   openssl rand -hex 32  → JWT_ACCESS_SECRET
#   openssl rand -hex 32  → JWT_REFRESH_SECRET
docker compose up --build
```
Then open **http://localhost:8080** and sign in with **`analyst@loopr.finance` / `Analyst@123`** (override with `SEED_ANALYST_PASSWORD`). The API seeds the 300 sample transactions on first start; MongoDB and the API are bound to `127.0.0.1` only, the browser talks to the API through nginx.

## Local development

Prerequisites: Node ≥ 20, npm ≥ 10, Docker (for MongoDB) — or any MongoDB 7 on `mongodb://localhost:27017`.

```bash
npm install                      # installs all workspaces
npm run db:up                    # MongoDB in Docker (localhost:27017)
cp backend/.env.example backend/.env   # set the two JWT secrets (openssl rand -hex 32; placeholders are rejected)
npm run seed                     # idempotent: 4 users + analyst login + 300 transactions + indexes
npm run dev                      # API on :4000, web on :5173 (Vite proxies /api)
```
Open http://localhost:5173 → sign in with the credentials above.

### Scripts (root)
| script | what |
|---|---|
| `npm run dev` | backend + frontend with hot reload |
| `npm run build` | production builds for both |
| `npm run test` | backend (vitest + supertest, in-memory MongoDB) + frontend (vitest + Testing Library) |
| `npm run e2e` | Playwright end-to-end against running dev servers (`npx -w e2e playwright install chromium` once) |
| `npm run lint` / `npm run typecheck` | ESLint + `tsc --noEmit` for both apps |
| `npm run seed` | load / refresh sample data |

## Using the app

1. **Login** — JWT access token (15 min, kept in memory) + httpOnly refresh cookie (7 days, rotated on every refresh; reuse after rotation revokes the session family). Logout revokes server-side.
2. **Dashboard** — laid out like the Figma: Balance / Revenue / Expenses / Savings cards, Income-vs-Expenses trend (monthly / weekly / daily), the three most recent transactions, and a Transactions section (search + date range + sortable, paginated table).
3. **Transactions page** — everything on the dashboard table plus the full filter set and export: server-side pagination (10/25/50), column sorting with `aria-sort` indicators, debounced real-time search across id, amount, user, category and status, and filters for date range, amount range, category, status and user. Filters live in the URL, so any view is shareable. Press `/` to focus search, `Esc` to clear.
4. **Export CSV** — pick and reorder columns (drag the chips), use a preset (Finance summary · Audit trail · Everything), preview the first rows, name the file, and generate. The CSV honours the current filters and sort, streams from the API and downloads automatically; the last configuration is remembered.
5. **Wallet** — cash position: balance, cash in hand vs pending (receivable / payable), projected balance, monthly net cash-flow, and a wallet card per person with a deep link into their transactions.
6. **Analytics** — filter by date range and people; KPI row with period-over-period deltas, revenue-vs-expenses trend, category and status donuts, per-person comparison, top-5 largest revenue and expenses, and **Export this view** (a report with the same filters).
7. **Reports** — Export opens a modal: pick/reorder columns (presets: Finance summary · Audit trail · Everything), preview, name the file, **Generate**. The report is generated and stored server-side, downloads automatically, appears under **History** (re-download, delete) and raises a "report ready" notification.
8. **Message** — inbox of notifications derived from the data (pending items, large transactions, monthly summaries) plus report events; unread badge on the bell, mark read/unread, mark all, filter by type, pagination.
9. **Personal** — profile (edit name / portrait), change password (other devices are signed out), active sessions with device, IP and last-used, revoke one or sign out everywhere else.
10. **Setting** — preferences saved to your account and applied everywhere: rows per page, date format, number locale, default chart granularity, default export preset, email digest.
11. **Errors** — every API error carries a stable `code`; the UI shows them as dismissible alert chips ("Email or password is incorrect", "Session expired", "Can't reach the server", …).

## API

Full contract in [`docs/API.md`](docs/API.md); machine-readable spec in [`backend/openapi.yaml`](backend/openapi.yaml). Summary:

| method | path | purpose |
|---|---|---|
| POST | `/api/auth/login` · `/refresh` · `/logout` | JWT session lifecycle (refresh via httpOnly cookie) |
| GET | `/api/auth/me` | current user |
| GET | `/api/transactions` | paginated list — `page, limit, sort, order, q, dateFrom, dateTo, amountMin, amountMax, category, status, userId` |
| GET | `/api/transactions/:id` · `/users` | single transaction · users for the filter |
| GET | `/api/analytics/summary` · `/trends` · `/breakdown` | aggregations (same filter params) |
| POST | `/api/exports/transactions` | `{ columns[], filters, filename }` → `text/csv` stream (direct API path) |
| POST/GET/DELETE | `/api/reports`, `/api/reports/:id`, `/api/reports/:id/download` | report generation, history, download |
| GET/PATCH | `/api/users/me`, `/api/users/me/password`, `/api/users/me/preferences` | profile, password, preferences |
| GET/DELETE | `/api/auth/sessions`, `/api/auth/sessions/:familyId` | active sessions, revoke one / all others |
| GET/PATCH/POST | `/api/notifications`, `/:id/read`, `/:id/unread`, `/read-all` | inbox + read state |
| GET | `/api/analytics/top` | largest revenue / expenses in a filter |
| GET | `/api/health` | live DB ping |

Error envelope: `{ code, message, requestId, context? }` — e.g. `VALIDATION_FAILED`, `AUTH_TOKEN_EXPIRED`, `RATE_LIMITED`, `EXPORT_NO_COLUMNS`, `DB_UNAVAILABLE`.

### CSV format
UTF-8 with BOM (Excel-safe) · CRLF line endings · header row of human labels in the chosen order (`ID, Date, Amount, Category, Status, User ID, User Name`) · RFC-4180 quoting · ISO-8601 UTC dates · amounts with two decimals · cells starting with `= + - @` are prefixed with `'` to block CSV-formula injection · `X-Row-Count` header reports the row count (header-only file when nothing matches).

## Data model & queries

`Transaction { id, date, amount, category: Revenue|Expense, status: Paid|Pending, userId, userProfile }` (dataset keys `user_id` / `user_profile` are mapped once, at the seed boundary). Indexes: `{date:-1}`, `{amount:1}`, `{category:1,status:1}`, `{userId:1,date:-1}`, unique `{id:1}`. One query builder (`transactions.query.ts`) turns validated filters into the Mongo filter + sort used by the list, the analytics pipelines and the export, so what you export is exactly what you see. Reads use `lean()`; count and page run in parallel; analytics use aggregation pipelines with zero-filled periods.

## Security notes
bcrypt (cost 12) · secrets validated ≥ 32 chars at boot · refresh cookie `httpOnly; SameSite=Strict; Path=/api/auth` (`Secure` when the request arrived over HTTPS in production — `X-Forwarded-Proto` via `trust proxy`) · refresh-token rotation with family revocation on reuse (10 s grace for concurrent tabs; successor issued before the predecessor is retired) · login rate-limited per IP (10/min) and per email (10 failed attempts/min — successful logins never lock an account; `trust proxy` behind nginx) · timing-padded credential check · JWT algorithm pinned to HS256 · placeholder secrets rejected at boot · helmet, CORS allowlist, 100 kB body limit · search input regex-escaped · export columns whitelisted · pino logs redact authorization headers, cookies and passwords.

## Tests
- Backend: 95 requirement-driven tests (auth lifecycle, every filter/sort/search rule, analytics vs hand-computed fixture, CSV bytes, error envelope).
- Frontend: 194 component + pure-function tests (URL ↔ filters, preferences formatting, export presets, reports, notifications, sessions, settings, alert chips, …).
- E2E: 20 Playwright scenarios at 1440 px + Pixel 7 — every page, a real report download with BOM / header / row-count assertions, notifications, settings persistence, password change.

## Project layout
```
backend/src/{app,server,routes}.ts · config/ · lib/ · middleware/ · modules/{auth,users,transactions,analytics,exports,reports,notifications}/ · scripts/seed.ts
frontend/src/{app,lib,types}/ · components/{ui,layout,feedback,charts,common}/ · features/{auth,dashboard,transactions,export,reports,wallet,analytics,personal,messages,settings,preferences}/
e2e/tests/*.spec.ts · docs/{API.md,PLAN.md,design/} · docker-compose.yml
```
