# Loopr Finance API — Contract v1

Base URL: `http://localhost:4000/api` (dev) · all responses `application/json` unless stated · all timestamps ISO-8601 UTC.
Auth: `Authorization: Bearer <accessToken>` on every route except `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout` (cookie only), `GET /health`.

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
