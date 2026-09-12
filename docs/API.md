# Loopr Finance API — Contract v1

Base URL: `http://localhost:4000/api` (dev) · all responses `application/json` unless stated · all timestamps ISO-8601 UTC.
Auth: `Authorization: Bearer <accessToken>` on every route except `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout` (cookie only), `GET /health`. The access token carries the session `familyId`, which is how "current session" is identified on routes outside `/api/auth` (the refresh cookie is path-scoped).

## Conventions

### Success envelope
List endpoints return `{ data: T[], meta: {...} }`; single resources return `{ data: T }`.

### Error envelope (every non-2xx)
```json
{ "code": "VALIDATION_FAILED", "message": "amountMin must be <= amountMax", "requestId": "req_7f3a…", "context": { "issues": [ { "path": "amountMin", "message": "…" } ] } }
```
`code` is UPPER_SNAKE and stable (systems branch on it); `message` is for humans; `context` is optional and never contains secrets.

| code | HTTP | when |
|---|---|---|
| `AUTH_INVALID_CREDENTIALS` | 401 | wrong email/password |
| `AUTH_TOKEN_MISSING` · `AUTH_TOKEN_EXPIRED` · `AUTH_TOKEN_INVALID` | 401 | bearer problems (client refreshes once on `AUTH_TOKEN_EXPIRED`) |
| `AUTH_REFRESH_INVALID` | 401 | refresh cookie missing / revoked / reused after rotation |
| `EMAIL_ALREADY_EXISTS` | 409 | sign-up with an email that already has an account |
| `VALIDATION_FAILED` | 400 | Zod failure; `context.issues[]` |
| `RATE_LIMITED` | 429 | login: >10 / minute / IP (`LOGIN_RATE_LIMIT_PER_MINUTE`); refresh: >60 / minute / IP (`REFRESH_RATE_LIMIT_PER_MINUTE`) |
| `ROUTE_NOT_FOUND` | 404 | unknown `/api/*` path (unauthenticated requests hit `AUTH_TOKEN_MISSING` first) |
| `TRANSACTION_NOT_FOUND` | 404 | |
| `EXPORT_NO_COLUMNS` | 400 | `columns` empty |
| `DB_UNAVAILABLE` | 503 | Mongo unreachable |
| `INTERNAL_ERROR` | 500 | anything else; stack only in server logs |

Every response carries `X-Request-Id`.

### Transaction resource
```ts
type Transaction = {
  id: number;                 // from dataset, unique
  date: string;               // ISO UTC, e.g. "2024-01-15T08:34:12.000Z"
  amount: number;             // > 0, 2 decimals
  category: 'Revenue' | 'Expense';
  status: 'Paid' | 'Pending';
  userId: string;             // "user_001".."user_004"
  userName: string;           // joined from users (e.g. "Aarav Mehta")
  userProfile: string;        // avatar URL
}
```
Dataset keys `user_id` / `user_profile` are mapped to `userId` / `userProfile` at the seed boundary and never leak past it.

## Auth

### `POST /auth/register`
Body `{ name: string(2..60), email: string, password: string(8..72) }` → `201` with the same payload + refresh cookie as login (role `analyst`). Duplicate email (case-insensitive) → `EMAIL_ALREADY_EXISTS` (409). Rate-limited like login. Every account sees the same company workspace; transactions are loaded by the administrator's import (the seed), Loopr is the analysis and reporting layer.

### `POST /auth/login`
Body `{ email: string, password: string }` → `200 { data: { accessToken: string, expiresIn: 900, user: { id, email, name, avatarUrl, role } } }` and sets cookie `refreshToken` (httpOnly, SameSite=Strict, Path=/api/auth, 7d).
Seeded credentials (see README): `analyst@loopr.finance` / `Analyst@123`.

### `POST /auth/refresh`
Uses the cookie. Rotates it. → `200 { data: { accessToken, expiresIn, user } }`. Reuse of an already-rotated token within a **10-second grace window** (two tabs refreshing together) is idempotent and returns the current token; reuse after that window is treated as theft and revokes the whole token family → `AUTH_REFRESH_INVALID`.

### `POST /auth/logout`
Revokes the refresh token family, clears the cookie → `204`.

### `GET /auth/me` → `200 { data: user }`

## Transactions

### `GET /transactions`
Query (all optional, all validated):
| param | type | rule |
|---|---|---|
| `page` | int ≥1 | default 1; clamped to last page (meta tells you) |
| `limit` | int 1..100 | default 10 |
| `sort` | `date\|amount\|category\|status\|userId\|id` | default `date` |
| `order` | `asc\|desc` | default `desc` |
| `q` | string ≤100 | case-insensitive match on `userId`, `userName`, `category`, `status`; exact match on `id`/`amount` when numeric; regex-escaped server-side |
| `dateFrom`,`dateTo` | ISO date | inclusive, UTC day boundaries; `dateFrom ≤ dateTo` |
| `amountMin`,`amountMax` | number ≥0 | `amountMin ≤ amountMax` |
| `category` | `Revenue\|Expense` | comma-separated allowed → `$in` |
| `status` | `Paid\|Pending` | comma-separated allowed |
| `userId` | string | comma-separated allowed |

→ `200 { data: Transaction[], meta: { page, limit, total, totalPages, sort, order, filters: {…echo of applied filters…} } }`

### `GET /transactions/:id` → `200 { data: Transaction }` | 404
### `GET /transactions/users` → `200 { data: { userId, name, avatarUrl }[] }` (for the User filter)

## Analytics (all accept the same filter params as `/transactions` except page/limit/sort/order)

### `GET /analytics/summary`
```json
{ "data": {
  "balance": 12345.67,           // paid revenue − paid expenses
  "revenue": 273204.13,          // all revenue (paid + pending)
  "expenses": 273204.12,
  "savings": 12345.67,           // revenue − expenses (all statuses)
  "pendingRevenue": 1000, "pendingExpenses": 500,
  "transactionCount": 300,
  "previousPeriod": { "balance": …, "revenue": …, "expenses": …, "savings": … } // same window length immediately before dateFrom; null when no date filter
} }
```

### `GET /analytics/trends?granularity=month|week|day`
```json
{ "data": [ { "period": "2024-01", "revenue": 12000.5, "expenses": 8000.25, "net": 4000.25 }, … ] }
```
Periods are contiguous (missing periods filled with zeros) from first to last transaction in range.

### `GET /analytics/breakdown`
```json
{ "data": {
  "byCategory": [ { "category": "Revenue", "total": 273204.13, "count": 150 }, … ],
  "byStatus":   [ { "status": "Paid", "total": …, "count": 186 }, … ],
  "byUser":     [ { "userId": "user_001", "userName": "…", "revenue": …, "expenses": …, "count": 77 }, … ]
} }
```

## Exports

### `POST /exports/transactions`
Body:
```json
{ "columns": ["id","date","amount","category","status","userId","userName"],   // 1..7, order preserved, whitelist
  "filters": { "q": "", "dateFrom": "…", "dateTo": "…", "amountMin": 0, "amountMax": 5000, "category": "Revenue", "status": "Paid", "userId": "user_001", "sort": "date", "order": "desc" },
  "filename": "transactions-2024" }                                              // optional, sanitised to [A-Za-z0-9_-]
```
→ `200` streamed `text/csv; charset=utf-8`, `Content-Disposition: attachment; filename="transactions-2024.csv"`, `X-Row-Count: <n>`.
CSV format: UTF-8 with BOM, CRLF line endings, header row = human labels in the chosen order (`ID, Date, Amount, Category, Status, User ID, User Name`), RFC-4180 quoting, dates ISO-8601 UTC, amounts with 2 decimals, cells beginning with `= + - @` prefixed with `'` (CSV-injection guard). Zero matching rows → header only, `X-Row-Count: 0`.

Column labels: `id→ID`, `date→Date`, `amount→Amount`, `category→Category`, `status→Status`, `userId→User ID`, `userName→User Name`.

## Health
`GET /health` → `200 { status: "ok", db: "up", uptime: 123 }` | `503 { status: "degraded", db: "down" }` — runs a live `admin.ping()` against MongoDB with a 1.5 s timeout on every call.

## Seed
`npm run seed` (backend): upserts 4 users (`user_001` Aarav Mehta, `user_002` Priya Nair, `user_003` Rohan Iyer, `user_004` Sara Khan), the analyst login, and all 300 transactions by `id`; creates indexes. Idempotent. The dataset's `user_profile` host (`thispersondoesnotexist.com`) serves no image, so avatars are mapped at the seed boundary to a deterministic portrait per user (`https://i.pravatar.cc/96?img=<n>`); the UI falls back to initials if an image fails to load.

---

# Contract v2 — platform pages (Analytics · Wallet · Personal · Message · Setting)

All routes below require the bearer token (they sit behind `authenticate`). Envelopes and error codes as in v1. New error codes: `PASSWORD_INCORRECT` (400, current password wrong — distinct from login so the UI can show it inline), `SESSION_NOT_FOUND` (404), `NOTIFICATION_NOT_FOUND` (404).

## Users (self)

### `GET /users/me` → `200 { data: User }` where `User = { id, email, name, avatarUrl, role, preferences: Preferences, createdAt }` (same shape now also returned by `/auth/me`, `/auth/login`, `/auth/refresh`).

### `PATCH /users/me`  body `{ name?: string(2..60), avatarUrl?: string(https URL, ≤300) }` → `200 { data: User }`. Zod-validated; unknown keys stripped.

### `PATCH /users/me/password`  body `{ currentPassword: string, newPassword: string(8..72) }` → `204`. Wrong current → `PASSWORD_INCORRECT`; five failed attempts per user in 15 minutes → `RATE_LIMITED`. Same value → `VALIDATION_FAILED` ("new password must differ"). On success every refresh-token family of the user **except the caller's current family** (the `familyId` in the access token) is revoked, and their access tokens stop working immediately.

### Preferences
```ts
type Preferences = {
  pageSize: 10 | 25 | 50 | 100;                       // default 10
  dateFormat: 'EEE,d MMM yyyy' | 'dd/MM/yyyy' | 'yyyy-MM-dd' | 'MMM d, yyyy';  // default 'EEE,d MMM yyyy'
  numberLocale: 'en-US' | 'en-IN' | 'en-GB' | 'de-DE'; // default 'en-US' (currency stays USD)
  defaultGranularity: 'month' | 'week' | 'day';        // default 'month'
  defaultExportPreset: 'finance-summary' | 'audit-trail' | 'everything'; // default 'finance-summary'
}
```
`GET /users/me/preferences` → `200 { data: Preferences }` · `PUT /users/me/preferences` body = full `Preferences` (all keys, validated enums) → `200 { data: Preferences }`. Stored on the user document (`preferences` sub-document, defaults applied when absent).

## Sessions (Personal page)

### `GET /auth/sessions` → `200 { data: Session[] }`
`Session = { familyId, createdAt, lastUsedAt, expiresAt, userAgent: string | null, ip: string | null, current: boolean }` — one row per active (non-revoked, unexpired) refresh-token family of the caller. `current` = the `familyId` carried in the access token. Revoking a family invalidates its access tokens immediately (every authenticated request checks the family is still active). `userAgent`/`ip` are captured at login (`req.get('user-agent')`, `req.ip`) and stored on the family's first token; `lastUsedAt` = latest `rotatedAt`/`createdAt` in the family.
### `DELETE /auth/sessions/:familyId` → `204` (revokes that family; `SESSION_NOT_FOUND` if not the caller's). Revoking the current family also clears the cookie.
### `DELETE /auth/sessions` → `204` — revokes every family except the current one ("sign out everywhere else").

## Notifications (Message page + bell)

Notifications are **derived from the transactions dataset** by the seed (pure function, deterministic `key`, idempotent upsert), so the feed reflects real data:
- `pending-<id>` — every Pending transaction: type `pending`, title "Pending expense to Sara Khan" / "Pending revenue from …", body with amount + date.
- `large-<id>` — every transaction with amount ≥ 4000: type `large`, title "Large revenue received" / "Large expense recorded".
- `monthly-<yyyy-mm>` — one per month: type `summary`, title "January 2024 summary", body "Revenue $X · Expenses $Y · Net $Z".
`createdAt` = the transaction date (or month end for summaries). Read state is per user: `readBy: string[]` of userIds.

```ts
type Notification = { id: string; key: string; type: 'pending' | 'large' | 'summary' | 'report'; title: string; body: string; amount: number | null; transactionId: number | null; reportId: string | null; createdAt: string; read: boolean }
```
Data-derived notifications are shared; `report` notifications belong to the user who generated the report and are deleted with it. Malformed ids → `NOTIFICATION_NOT_FOUND` / `REPORT_NOT_FOUND` (404).
### `GET /notifications?page&limit(≤50)&unread=true|false&type=pending,large,summary` → `200 { data: Notification[], meta: { page, limit, total, totalPages, unreadCount } }` newest first.
### `PATCH /notifications/:id/read` → `200 { data: Notification }` (idempotent) · `PATCH /notifications/:id/unread` → same.
### `POST /notifications/read-all` → `200 { data: { updated: number } }`.

## Analytics additions
- `GET /analytics/breakdown` → `byUser[]` rows gain `pendingRevenue`, `pendingExpenses`, `paidRevenue`, `paidExpenses`, `net` (= revenue − expenses).
- `GET /analytics/top?limit(≤10, default 5)&…filters` → `200 { data: { largestRevenue: Transaction[], largestExpenses: Transaction[] } }` (sorted by amount desc within the filter).

## Seed changes
Users get `preferences` defaults and `createdAt`. Notifications collection generated as above (idempotent by `key`; `readBy` preserved on re-seed via `$setOnInsert`). Indexes: `notifications { createdAt: -1 }`, `{ key: 1 } unique`, `{ type: 1, createdAt: -1 }`.

## Reports (Report generation → File download)

```ts
type Report = {
  id: string; filename: string;            // sanitised, ends with .csv
  status: 'generating' | 'ready' | 'failed';
  columns: ExportColumn[]; filters: ExportFilters;
  rowCount: number | null; sizeBytes: number | null;
  createdAt: string; completedAt: string | null; error: string | null;
}
```
### `POST /reports`  body = same as `POST /exports/transactions` (`columns` 1..7 whitelist, `filters`, `filename`) → `201 { data: Report }` with `status: 'ready'` (generation is synchronous and stored; an unexpected generation error is saved as `status: 'failed'` and still returns `201` so the history shows it). Generating a report also creates a `report` notification ("Report <filename> is ready · N rows"). A CSV over 16 MB is rejected up front with `REPORT_TOO_LARGE` (413) and nothing is stored.
### `GET /reports?page&limit(≤50)` → `200 { data: Report[], meta: { page, limit, total, totalPages } }` newest first (caller's reports only).
### `GET /reports/:id` → `200 { data: Report }` | `REPORT_NOT_FOUND` (404)
### `GET /reports/:id/download` → the stored CSV: `text/csv; charset=utf-8`, `Content-Disposition: attachment; filename="<filename>"`, `X-Row-Count`; `REPORT_NOT_READY` (409) unless `status = ready`.
### `DELETE /reports/:id` → `204`.
Notification type union becomes `'pending' | 'large' | 'summary' | 'report'`; every notification row carries `reportId` (`null` unless type is `report`).
Indexes: `reports { userId: 1, createdAt: -1 }`.
