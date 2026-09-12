# Loopr Finance — Code Review (CodeRabbit-style, manual)

Reviewed: `backend/src/**`, `backend/tests/**`, `frontend/src/**`, `e2e/**`, `docker-compose.yml`, `backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx.conf`, against `docs/API.md`, `docs/PLAN.md` §6 and the house rules (L/A/F/S/G).
Date: 2026-09-12 · Reviewer: qa-reviewer · Read-only review; no source modified.
Baseline: commit `e7164fc` plus the working tree as it stood when the read pass started. After the pass, uncommitted edits appeared in `backend/src/app.ts`, `config/env.ts`, `auth.routes.ts`, `auth.service.ts`, `scripts/seed.ts` (trust-proxy flag, placeholder-secret rejection, per-email login limiter, `SEED_ANALYST_PASSWORD`) — they overlap findings #2, #11, #13, #17 and were **not** re-reviewed here; re-run the analyzers and the reproductions for #2 once they land.

## Walkthrough

Single-tenant financial analytics app. **Backend**: Express 4 + Mongoose 8 + Zod, layered as `routes → controller → service → query builder → model`. Cross-cutting middleware order is `requestContext → pino-http → helmet → cors → json(100kb) → cookieParser → /api router → 404 → errorHandler`. Auth is JWT access (15 min, in memory on the client) + httpOnly refresh cookie scoped to `/api/auth`, rotated on every refresh with family revocation on reuse and a 10 s grace window. One shared `buildTransactionFilter`/`buildTransactionSort` feeds the list endpoint, all three analytics aggregations and the streamed CSV export, so table, cards and export agree by construction. Seed is idempotent (`bulkWrite` upserts) and can run at boot. **Frontend**: Vite + React 18 + TanStack Query + react-router; filters live in the URL (`parseFilters`/`filtersToSearchParams`), a module-level token store drives `useSyncExternalStore`, `api.ts` refreshes once on `AUTH_TOKEN_EXPIRED` with in-flight dedupe, and the export modal streams the CSV to a blob download. **Tests**: 49 backend (supertest + mongodb-memory-server against the real 300-row dataset), 65 frontend (RTL + MSW), 11 Playwright specs across desktop and Pixel-7 projects. **Deploy**: docker-compose `mongo:7` → `api` (NODE_ENV=production, seeds on start) → `web` (nginx serving the Vite build and proxying `/api/`).

Overall the backend is well shaped (precise Zod boundaries, regex escaping, whitelist sorts/columns, streaming export, atomic rotation). The problems found are concentrated in (a) the two production-deploy assumptions that the code makes but compose/nginx do not satisfy, (b) three unguarded date-formatting paths in the frontend that turn bad input into a blank page, and (c) one error-mapping gap that breaks the `DB_UNAVAILABLE` contract in the most common outage.

## Findings

| # | Severity | File:line | Rule / category | Finding | Suggested fix |
|---|---|---|---|---|---|
| 1 | **Critical** | `frontend/src/lib/format.ts:18-28`, `frontend/src/features/dashboard/OverviewChart.tsx:17-21,66` | Correctness / crash | The Overview select offers `week`, but `periodToDate('2024-W05')` does `period.split('-')` → 2 segments → `new Date(2024, NaN, 1)` → Invalid Date → date-fns `format` throws `RangeError: Invalid time value` inside render. There is no error boundary, so React 18 unmounts the root: **selecting "Weekly" blanks the whole app**. Verified by direct call. `format.test.ts:27` claims "week or day" but only tests a day label. | Parse the three shapes explicitly: `if (/^\d{4}-W\d{2}$/.test(period)) return isoWeekStart(year, week)` (date-fns: `setISOWeek(setISOWeekYear(new Date(0), y), w)` then `startOfISOWeek`), `YYYY-MM` → `new Date(y, m-1, 1)`, else `parseISO`. Add a `formatTrendPeriod('2024-W05')` test and wrap `DashboardPage` charts in an error boundary. |
| 2 | **High** | `backend/src/app.ts:14` (no `trust proxy`), `backend/src/modules/auth/auth.routes.ts:12-20`, `frontend/nginx.conf:14` | Security / rate limit (S4) | nginx sends `X-Forwarded-For`, Express `trust proxy` is unset, so `req.ip` is always the nginx container IP. express-rate-limit 7.5.1 keys on `req.ip` and logs `ERR_ERL_UNEXPECTED_X_FORWARDED_FOR` on the first proxied request. Result in the compose deployment: **one global bucket of 10 logins/min for every user** — any client (or attacker) making 10 requests locks everyone out; the documented "per IP" limit does not hold. | `app.set('trust proxy', env.TRUST_PROXY)` with `TRUST_PROXY` (int hops, default `0`) in `env.ts` + `.env.example`, set `TRUST_PROXY: 1` in compose. Add a test that sends `X-Forwarded-For: 1.1.1.1` / `2.2.2.2` and asserts separate buckets. |
| 3 | **High** | `backend/src/modules/auth/auth.controller.ts:19`, `docker-compose.yml:19` | Security / auth flow | Compose sets `NODE_ENV=production`, which sets `Secure` on the refresh cookie, but `web` is served over plain `http://…:8080`. Chrome/Firefox tolerate Secure cookies on `http://localhost` only; Safari does not, and any non-localhost host (VM IP, LAN, a bare domain without TLS) drops the cookie in all browsers. Symptom: login works, **every reload or token expiry lands on the login page** (`AUTH_REFRESH_INVALID`). The e2e/verification runs went through Vite (`NODE_ENV=development`), so this is untested. | Derive the flag from an explicit env (`COOKIE_SECURE=true|false`, default `NODE_ENV === 'production'`) and set `COOKIE_SECURE: "false"` in compose, or terminate TLS in nginx and keep `Secure`. Document in `backend/README.md`. |
| 4 | **High** | `backend/src/middleware/errorHandler.ts:29-35` | Contract drift / error handling (L6) | Only `CastError`, `MongooseServerSelectionError`, `MongoServerSelectionError` map to `DB_UNAVAILABLE`. When Mongo goes down **after** boot, Mongoose 8 flips `readyState` to `disconnected` on `serverDescriptionChanged` (`mongoose/lib/drivers/node-mongodb-native/connection.js:479-493`) and re-enables buffering (`connection.js:833`), so every query hangs 10 s and rejects with `MongooseError: Operation … buffering timed out`, which is none of those classes → **500 `INTERNAL_ERROR`, "Something went wrong ref …"** instead of 503 `DB_UNAVAILABLE`. `/health` correctly reports 503 in the same state, so the two disagree. | In `toAppError`: `if (error instanceof mongoose.mongo.MongoNetworkError \|\| error instanceof mongoose.mongo.MongoServerSelectionError \|\| (error instanceof mongoose.Error && /buffering timed out/.test(error.message)) \|\| mongoose.connection.readyState !== 1) return dbUnavailable();`. Consider `mongoose.set('bufferCommands', false)` so the failure is immediate instead of a 10 s hang. Add a test that disconnects and asserts 503. |
| 5 | **High** | `frontend/src/features/transactions/FiltersBar.tsx:26-33`, `frontend/src/features/transactions/filters.ts:57-58` | Correctness / crash on shared URL | `parseFilters` passes `dateFrom`/`dateTo` through unvalidated; `DateRangeFilter` does `format(new Date(filters.dateFrom), 'd MMM')`. `format(Invalid Date)` throws `RangeError` (verified). **`/transactions?dateFrom=foo&dateTo=bar` blanks the app**; the same happens for a typo in a "shareable filtered URL" (PLAN §6 expansion #8). | Validate in `parseFilters`: `const isoDay = (v) => v && /^\d{4}-\d{2}-\d{2}$/.test(v) && isValid(parseISO(v)) ? v : null`. Add a test for `parseFilters(new URLSearchParams({ dateFrom: 'foo' }))`. |
| 6 | Medium | `backend/src/modules/auth/auth.service.ts:137-152, 86-104` | Concurrency / auth | Two tabs refreshing the same cookie at once: the loser of `findOneAndUpdate` goes to `reuseWithinGrace`, which requires the winner's new token document to exist (`findOne({ jti: replacedByJti, revoked:false })`). The winner creates it only after `UserModel.findOne` (`issueSession` → `create`). If the loser's lookup runs first it returns `null` → `revokeFamily` → loser gets 401 and the winner's fresh token is revoked too, i.e. the exact "two tabs" scenario the grace window exists for logs both out. Not reproduced in 6 local `Promise.all` runs (ops serialise on one pool in-process), but nothing orders them under real load. | Make grace independent of the new record: when `consumedToken.rotatedAt` is within grace, sign from `consumedToken.userId`/`familyId`/`replacedByJti` and `consumedToken.expiresAt` without requiring the replacement row; or create the new token row **before** the atomic rotate and delete it if the rotate matched nothing. |
| 7 | Medium | `frontend/src/lib/api.ts:63-73`, `frontend/src/features/export/useExport.ts:12`, `frontend/src/features/export/ExportModal.tsx:57-59` | Error handling (L6) | `sendWithBearer` catches **every** fetch rejection, including `AbortError`, and rethrows `NETWORK_ERROR`. `useExport` aborts on unmount, so navigating away mid-export shows the chip **"Can't reach the server"** for a deliberate cancel. | In the catch: `if (spec.signal?.aborted) throw error;` (or `error instanceof DOMException && error.name === 'AbortError'`), and in `handleGenerate` ignore aborts. |
| 8 | Medium | `frontend/src/lib/api.ts:89-96` | Error handling / UX | `requestRefresh` turns any fetch failure (offline, DNS blip, proxy restart) into `AUTH_REFRESH_INVALID`, clears the token and redirects to login with "Session expired". A transient network error should not destroy a valid session. | Only treat HTTP 401 as invalid; for network failures rethrow `NETWORK_ERROR` and keep the token so the query layer can retry. |
| 9 | Medium | `frontend/src/features/transactions/FiltersBar.tsx:27,32` | Timezone | `new Date('2024-03-01')` parses a date-only string as **UTC midnight**; `format` then renders in local time. West of UTC the label and the calendar selection show the previous day (e.g. "29 Feb – 30 Mar" for `dateFrom=2024-03-01&dateTo=2024-03-31`). Presets use `toIsoDay` (local) so the round trip is inconsistent. | Use `parseISO(filters.dateFrom)` (date-fns parses date-only as local) for both the label and `range`. |
| 10 | Medium | `frontend/Dockerfile:3-4` | Build reproducibility (F5) | `COPY package.json` + `npm install` — no lockfile is copied (the lock lives at the workspace root), so every image build resolves fresh semver ranges. The backend image correctly uses `npm ci`. | Build from the workspace root with the root `package-lock.json` (`COPY package.json package-lock.json ./` + `COPY frontend/package.json frontend/` + `npm ci -w frontend`) or generate a per-package lock. |
| 11 | Medium | `docker-compose.yml:22-23` | Security (S4) | `${JWT_ACCESS_SECRET:-change-me-…}` means `docker compose up` with no env yields a `NODE_ENV=production` API signing tokens with **publicly known secrets**; the ≥32-char env check passes because the placeholder is 39 chars. | Use `${JWT_ACCESS_SECRET:?JWT_ACCESS_SECRET is required}` so compose fails fast, and reject the literal `change-me` prefix in `env.ts` when `NODE_ENV=production`. |
| 12 | Low | `backend/src/middleware/errorHandler.ts:30` | Error mapping (L6) | `mongoose.Error.CastError` (a value that cannot be cast to the schema type) is reported as 503 `DB_UNAVAILABLE`. It is a bad-input class, not an outage; mapping it to 503 would mislead uptime monitors. Unreachable today thanks to Zod, so low. | Map `CastError` to `validationFailed([{ path: error.path, message: 'Invalid value' }])`. |
| 13 | Low | `backend/src/config/env.ts:10-11`, `backend/src/modules/auth/auth.service.ts:117-123` | Security / config (L4) | Nothing forbids `JWT_ACCESS_SECRET === JWT_REFRESH_SECRET`. With equal secrets a 7-day refresh JWT verifies as an access token (verified with `jsonwebtoken`), `payload.role` is `undefined`, and the long-lived cookie value becomes a long-lived bearer. | `envSchema.refine(e => e.JWT_ACCESS_SECRET !== e.JWT_REFRESH_SECRET)` and add `aud`/`typ` claims (`jwt.sign(payload, secret, { audience: 'access' })`, verify with `{ audience: 'access' }`). |
| 14 | Low | `backend/src/modules/transactions/transactions.schemas.ts:35-36` | Edge case / validation | `z.coerce.number()` turns `''` and `' '` into `0` (verified). `GET /transactions?amountMax=` silently returns 0 rows, `?amountMin=` becomes `0`. The SPA never sends empty strings, so only direct/hand-edited calls hit it, but the contract says "number ≥ 0", not "blank = 0". | `z.preprocess(v => (typeof v === 'string' && v.trim() === '' ? undefined : v), z.coerce.number()…)`. |
| 15 | Low | `backend/src/modules/transactions/transactions.query.ts:34-36` | Contract / search semantics | "Exact match on id/amount when numeric" uses `Number(q)`, which accepts `0x10` (→ 16), `1e2` (→ 100), `Infinity` is excluded but `-5` matches id -5 (never present). A search for `1e2` returns transaction 100, which no user expects. | Use `/^\d+(\.\d{1,2})?$/.test(q)` before `Number(q)`. |
| 16 | Low | `backend/src/modules/auth/auth.service.ts:125-131` | Security (timing) | Unknown email skips `bcrypt.compare` (~250 ms at cost 12) → user enumeration by response time. Single seeded user, so low. | Compare against a static dummy hash when the user is missing. |
| 17 | Low | `backend/src/scripts/seed.ts:19` | S4 secrets in code | `ANALYST_PASSWORD = 'Analyst@123'` is hard-coded in source and README. Fine for a demo dataset, but it also means the compose stack (`SEED_ON_START=true`, `NODE_ENV=production`) ships a known credential. | `SEED_ANALYST_PASSWORD` env with the current default, documented in `.env.example`. |
| 18 | Low | `frontend/src/features/transactions/filters.ts:52-53,66-67` | Validation at boundary (A2) | `limit` is not clamped to 1..100 and `page`/`limit` accept non-integers, so `?limit=500` or `?page=1.5` produce a `VALIDATION_FAILED` error state ("Couldn't load transactions") with no hint. | Clamp: `limit = Number.isInteger(limit) && limit >= 1 ? Math.min(limit, 100) : 10`; same integer check for `page`. |
| 19 | Low | `frontend/src/features/transactions/TransactionsTable.tsx:15,169-183` | UX / L4 | `PAGE_SIZE_OPTIONS = [10, 25, 50]` but the API allows 100 and the URL can carry any value; the `Select` shows an empty trigger for `?limit=100`. | Add 100 to the options or clamp the URL to the option set. |
| 20 | Low | `frontend/src/features/transactions/TransactionsTable.tsx:18` | Naming vs behaviour (L2) | The header labelled **Name** sorts by `userId`. It only looks alphabetical because `user_001..004` happen to be seeded in name order. | Either label it "User" or add `userName` as a sortable field on the API (contract change). |
| 21 | Low | `frontend/src/lib/download.ts:15-17` | Browser compat | `URL.revokeObjectURL` runs synchronously after `anchor.click()`. Firefox has cancelled downloads when the blob URL is revoked before the navigation starts. | `setTimeout(() => URL.revokeObjectURL(objectUrl), 0)` (or after `load`). |
| 22 | Low | `frontend/src/features/auth/AuthProvider.tsx:78-89` | State hygiene | On `sessionLost` (refresh failed mid-session) the `loopr.session` flag stays `'1'` and the query cache is not cleared; the next load fires a doomed refresh and stale data can flash for the next login. | In the `refreshInFlight` failure path (or a `useEffect` on `sessionLost`) call `removeStorage(SESSION_FLAG)` and `queryClient.clear()`. |
| 23 | Low | `frontend/src/lib/errorMessages.ts:29` | Types (A1/L4) | `CHIP_TEXT_BY_CODE[error.code]` is typed `string` but returns `undefined` for a code the server adds later (or a proxy JSON body with no `code`), rendering an empty chip. | `?? error.message ?? GENERIC_ERROR_TEXT`. |
| 24 | Low | `frontend/src/features/dashboard/OverviewChart.tsx:88` | UX / perf | `XAxis interval={0}` forces every tick label; with `day` granularity over the dataset's year that is ~365 overlapping labels. | `interval="preserveStartEnd"` or `minTickGap={24}`. |
| 25 | Low | `frontend/src/lib/format.test.ts:17` | Test flakiness | `formatDate('2024-04-20T08:34:12.000Z')` → `'Sat, 20 Apr 2024'` is timezone-dependent (fails for TZ ≤ UTC−9). | Pin `TZ=UTC` in `vitest.config`/`test` script or assert with `format(parseISO(...))` computed in-test. |
| 26 | Low | `docker-compose.yml:5`, `frontend/nginx.conf` | Security hardening | Mongo is published on host `27017` with no auth; nginx serves the SPA without `X-Frame-Options`/`X-Content-Type-Options`/CSP (helmet only covers `/api`). | Drop the `mongo` port mapping (or bind `127.0.0.1:`), add `add_header` lines for the SPA. |
| 27 | Low | `backend/src/middleware/errorHandler.ts:40`, `backend/src/modules/exports/exports.controller.ts:12` | Logging | A client aborting mid-download makes `pipeline` reject with `ERR_STREAM_PREMATURE_CLOSE`; `headersSent` → `next(error)` → Express finalhandler `console.error`s the stack (non-production) outside pino. Noise, not a leak. | Catch `ERR_STREAM_PREMATURE_CLOSE` in the handler and `req.log.info` it. |
| 28 | Low | `backend/src/middleware/authenticate.ts:18-19` | Spec compliance | `scheme !== 'Bearer'` is case-sensitive; RFC 7235 auth schemes are case-insensitive (`bearer x` → `AUTH_TOKEN_MISSING`). | `scheme?.toLowerCase() !== 'bearer'`. |
| 29 | Low | `frontend/src/types/api.ts:18-27,41` | Types / contract drift | `TransactionFilters.category?: TransactionCategory` (single) but the server echoes `meta.filters.category` as `['Revenue']` (see `transactions.test.ts:82`) and the client sends comma lists. `ListMeta.filters` is therefore mistyped. | Type the echo as `Partial<{ category: TransactionCategory[]; status: TransactionStatus[]; userId: string[]; dateFrom: string; … }>` and the request params separately. |
| 30 | Low | `backend/src/config/env.ts:32`, `backend/src/server.ts:28` | Ops | `LOG_LEVEL` is a free string (pino throws at boot on a typo with an unhelpful stack); no `unhandledRejection` handler, so a stray rejection exits without a pino line. | `z.enum(['fatal','error','warn','info','debug','trace','silent'])`; `process.on('unhandledRejection', err => { logger.fatal({ err }); process.exit(1); })`. |
| 31 | Nit | `frontend/src/features/transactions/FiltersBar.tsx:96-124` | React hooks | `eslint-disable-next-line react-hooks/exhaustive-deps` on the debounce effect; the keydown effect has no dependency array so it re-subscribes every render. Works, but hides intent. | Derive the applied search from a ref of `filters` and pass `[]` to the keydown effect. |
| 32 | Nit | `frontend/src/components/feedback/AlertChips.tsx:44`, `frontend/src/features/auth/LoginPage.tsx:91` | a11y (S6) | Error chips and the invalid-credentials message use `role="status"` (polite). Errors should be `role="alert"` so screen readers announce them immediately. | `role={chip.variant === 'error' ? 'alert' : 'status'}`; `role="alert"` on the login error. |
| 33 | Nit | `frontend/src/features/transactions/MultiSelectFilter.tsx:47-56` | a11y (S6) | `role="listbox"` → `li` (no role) → `button role="option"`: options are not owned by the listbox; no arrow-key navigation. | `role="presentation"` on `li` (or drop the `ul`) and handle ArrowUp/Down, or use shadcn `Command`/`DropdownMenuCheckboxItem`. |
| 34 | Nit | `frontend/src/lib/storage.ts:13,21` | A8 comments | Explanatory comments inside empty catch blocks. | Remove; the empty catch is the label. |
| 35 | Nit | `backend/tests/helpers/db.ts:12` | A7 in tests | `MongoMemoryServer.create().catch(() => undefined)` silently falls back to a live localhost Mongo, masking a broken binary download and making the suite implicitly depend on Docker. | Log the fallback (`console.warn`) or require the memory server. |
| 36 | Nit | `e2e/playwright.config.ts`, `e2e/tests/transactions.spec.ts:35` | Test hygiene | No `webServer` block, so `npm run e2e` fails unless the stack is started by hand; line 35 `await header.getByRole('button').getAttribute('aria-sort') ?? …` is dead (the button never carries `aria-sort`). | Add `webServer: [{ command: 'npm run dev', url: 'http://localhost:5173', reuseExistingServer: true }]`; read `aria-sort` from the header only. |
| 37 | Nit | `backend/src/modules/exports/exports.service.ts:29-34` | Consistency | `X-Row-Count` comes from a separate `countDocuments` before the streaming `find`; under concurrent writes the header and the body can disagree. Acceptable for a static dataset. | Count rows in the cursor `map` and expose the count via a trailer, or document the caveat. |
| 38 | Nit | `frontend/src/features/export/ExportModal.tsx:58,114` | UX | On failure both an inline "Export failed, try again." and an error chip appear. | Keep one (the chip already carries the specific text). |
| 39 | Nit | `frontend/src/features/transactions/TransactionsPage.tsx:18` | React Query | `useGrandTotal` `queryFn` ignores `signal`. | `queryFn: ({ signal }) => get(..., { signal })`. |
| 40 | Nit | `frontend/src/components/layout/Topbar.tsx:73-84` | UX | The Notifications bell with a live dot is a button that does nothing. | Remove the dot / `aria-hidden` the control, or mark "Coming soon" like the sidebar items. |
| 41 | Nit | `docs/API.md:4` | Docs drift | "Auth: Bearer on every route except login/refresh/health" — `POST /auth/logout` also takes no bearer (cookie only). | Add `/auth/logout` to the exception list. |
| 42 | Nit | `e2e/tests/dashboard.spec.ts`, `e2e/tests/transactions.spec.ts` | G-hygiene | `git diff --check` warns both working-copy files carry CRLF and will be normalised (`.gitattributes` = `eol=lf`). | Save with LF before committing. |

### Reproductions (Critical / High)

- **#1** — Log in, open `/`, change the Overview select from *Monthly* to *Weekly*. Backend returns `period: "2024-W03"` etc.; `formatTrendPeriod('2024-W03')` throws `RangeError: Invalid time value`; the page goes blank. Unit repro: `expect(() => formatTrendPeriod('2024-W05')).not.toThrow()` fails today.
- **#2** — `docker compose up`, then from one machine run `for i in $(seq 11); do curl -s -o /dev/null -w '%{http_code}\n' -X POST http://localhost:8080/api/auth/login -H 'content-type: application/json' -d '{"email":"x@y.z","password":"p"}'; done`. The 11th is 429 for **every** client behind that nginx, and the api log shows `ValidationError: ERR_ERL_UNEXPECTED_X_FORWARDED_FOR`.
- **#3** — `docker compose up`, open `http://<lan-ip-or-hostname>:8080` (anything but `localhost`) in Chrome, or `http://localhost:8080` in Safari. Log in, press reload → redirected to `/login`; DevTools → Application → Cookies shows no `refreshToken` (Set-Cookie with `Secure` rejected over HTTP).
- **#4** — Start the API against a live Mongo, log in, then `docker stop loopr-mongo`. `GET /api/transactions` hangs ~10 s and returns `500 {"code":"INTERNAL_ERROR"}`; `GET /api/health` returns `503 {"status":"degraded"}` at the same moment. Contract says `DB_UNAVAILABLE` 503.
- **#5** — Log in, navigate to `/transactions?dateFrom=foo&dateTo=bar`. Blank page; console: `RangeError: Invalid time value` from `DateRangeFilter`.

## Analyzer outputs

| Command | Result |
|---|---|
| `backend: npx tsc --noEmit` | exit 0, no diagnostics |
| `backend: npx eslint .` | exit 0, 0 problems |
| `backend: npx vitest run` | 6 files, **49/49 passed** (56.7 s; mongodb-memory-server 10.4.3, Mongo 7 binary) |
| `frontend: npx tsc --noEmit -p tsconfig.json` and `npx tsc -b --noEmit` | exit 0 |
| `frontend: npx eslint .` | exit 0, 0 problems |
| `frontend: npx vitest run` | 13 files, **65/65 passed** (37.2 s) |
| `git diff --check` (repo root) | exit 0; two warnings: `e2e/tests/dashboard.spec.ts` and `e2e/tests/transactions.spec.ts` "CRLF will be replaced by LF" |
| `git status` | modified: the two e2e specs above; untracked: `package-lock.json` (root), `compose.override.tmp.yml` (listed at review start, gone by the end — another agent's scratch file) |

Versions in play: express 4.22.2, mongoose 8.24.4, express-rate-limit 7.5.1, zod 3.25.76.

## Contract drift (docs/API.md vs implementation)

| Contract statement | Implementation | Verdict |
|---|---|---|
| `DB_UNAVAILABLE` 503 when "Mongo unreachable" | Only pre-boot / server-selection errors map; post-boot disconnect → 500 `INTERNAL_ERROR` after a 10 s buffering timeout (#4) | **Drift** |
| `RATE_LIMITED` "per IP" | Per `req.ip`, which is the proxy IP in the compose deployment (#2) | **Drift in deploy** |
| Bearer required on every route except login/refresh/health | `/auth/logout` also cookie-only (by design) | Doc omission (#41) |
| `q`: "exact match on id/amount when numeric" | `Number(q)`: `1e2`, `0x10` also count as numeric (#15) | Minor |
| `previousPeriod` "null when no date filter" | `null` when `dateFrom` is absent even if `dateTo` is set; window end defaults to today when `dateTo` absent | Ambiguous; document |
| `amountMin`/`amountMax` "number ≥ 0" | Blank string coerces to 0 (#14) | Minor |
| `GET /transactions` meta `filters: {…echo…}` | Echo is arrays for category/status/userId; frontend types it as scalars (#29) | FE type drift |
| Refresh cookie `httpOnly, SameSite=Strict, Path=/api/auth, 7d` | Matches; `Secure` only in production (#3 is a deploy mismatch, not a contract one) | OK |
| CSV: BOM, CRLF, labels, RFC-4180, `= + - @` guard, `X-Row-Count`, header-only on 0 rows | All verified by tests and code (`csv-stringify` `cast.string`) | OK |
| Error envelope `code/message/requestId/context?` with `X-Request-Id` on every response | Matches (`errors.test.ts`) | OK |
| `/transactions/users` → `{ userId, name, avatarUrl }[]` | Matches, filtered to `role: 'member'`, sorted by `userId` | OK |
| Summary/trends/breakdown shapes and formulas | Match; verified against hand-computed fixture sums | OK |
| Export `columns` 1..7 whitelist, order preserved, `EXPORT_NO_COLUMNS` on empty | Zod whitelist + no-repeat refine; empty → service throws `EXPORT_NO_COLUMNS` | OK |

## Test gaps (requirement scenarios without an asserting test)

**Backend**
- Sort by `category`, `status`, `userId`, `id` (only `date`/`amount` covered; PLAN §6 says "each field").
- `AUTH_TOKEN_INVALID` (garbage/foreign-secret bearer); refresh with **no** cookie → `AUTH_REFRESH_INVALID`; refresh limiter (60/min) itself.
- `DB_UNAVAILABLE` on any route and `/health` 503 branch (would have caught #4); `INTERNAL_ERROR` envelope (stack not returned).
- `ROUTE_NOT_FOUND` for an **authenticated** unknown `/api/*` path.
- Trends `week` and `day` granularity, ISO-week labels (`YYYY-Www`), zero-fill across a year boundary.
- `previousPeriod` with `dateFrom` only; date range spanning DST/year end.
- Search: empty/whitespace `q` = no filter; `q` with `+`/`@` prefixes; comma-list `category=Revenue,Expense`.
- Validation boundaries: `limit=100` accepted, `page=0`, negative `amountMin`, `1e309`, `dateFrom=2024-02-30`, blank `amountMax` (#14).
- Export: duplicate columns rejected, default filename when sanitised to empty, filters `q`/date range applied, CSV-injection guard for `+ - @` (only `=` tested), `Content-Disposition` header injection attempt.
- Concurrent refresh (`Promise.all` of two refreshes) (#6); proxy-aware rate limiting (#2).
- `Cache-Control: no-store` on `/auth/*`; CORS `exposedHeaders`.

**Frontend**
- `OverviewChart`/`formatTrendPeriod` with week periods (#1); `StatCards` delta and reduced-motion branch (`matchMedia` is unmocked in jsdom — the App test never reaches a rendered card).
- `FiltersBar`: 300 ms debounce → URL, external `q` change → input sync, `/` focus and `Esc` clear, amount inputs, date presets/`DateRangeFilter` (#5, #9).
- `parseFilters` with invalid dates / `limit>100` / non-integer page (#5, #18).
- `useExport` success path (`X-Row-Count` → chip, `saveLastColumns`), abort on unmount (#7), server error → chip.
- `api.ts`: network failure during refresh keeps the session (#8); `AbortError` passthrough (#7); 204 handling; non-JSON error body.
- `LoginPage` inline invalid-credentials error + `aria-invalid`; `Topbar` logout error path; `AuthProvider` `sessionLost` transition.
- `TransactionsPage` integration (URL ↔ query ↔ table), `MobileTransactionCard`, `BreakdownDonut`, `RecentTransactions` empty state, `ExportPreview` cell formatting.

**E2E**
- Export with zero matching rows ("Exported 0 rows"); weekly/daily chart; date-range and amount filters; page > last page clamping; logout actually revokes the cookie (only the redirect is asserted); `/` and `Esc` shortcuts; mobile export modal.

## Verdict

**REQUEST CHANGES** — 1 Critical, 4 High, 6 Medium, 19 Low, 12 Nit. Analyzers and both unit suites are green, but #1 and #5 blank the app from a standard control / URL, and #2–#4 mean the shipped `docker compose` stack does not behave as the contract and README describe.

## Verification (HEAD 63016e5)

Re-checked every finding against the tree at `63016e5` (working tree clean). Fixes were also exercised where a reading alone would not prove them: live Mongo-outage probe, `docker build` + smoke run of the API image, TZ pin probe, `npm run build` of the frontend.

### Per-finding status

| # | Status | Evidence at HEAD |
|---|---|---|
| 1 | FIXED | `frontend/src/lib/format.ts:20-33` parses `YYYY-Www` via ISO-week arithmetic (Jan 4 anchor), `YYYY-MM`, `YYYY-MM-DD`; unknown shapes echo the label instead of throwing. Tests `format.test.ts` W01/W05/W52 + garbage. `RouteErrorBoundary` wraps both pages (`router.tsx:34-45`). |
| 2 | FIXED | `backend/src/app.ts:16` `app.set('trust proxy', 1)` behind `TRUST_PROXY` (`env.ts:41-44`); compose sets `TRUST_PROXY: "true"`. Smoke run with `X-Forwarded-For` accepted without the ERL validation error. Gap: no test with two forwarded IPs proving separate buckets. |
| 3 | FIXED | `auth.controller.ts:19` `secure: NODE_ENV==='production' && req.secure`. Verified in the built image: plain HTTP login → `HttpOnly; SameSite=Strict` (no `Secure`); `X-Forwarded-Proto: https` → `Secure` added. Docs not updated (see N4). |
| 4 | FIXED | `errorHandler.ts:19-24` `isDbOutage` (+`MongoNetworkError`, `MongoTopologyClosedError`, buffering/not-connected messages); `db.ts:5` `bufferCommands:false`, `serverSelectionTimeoutMS:3000`. Live probe (memory server stopped after login): 4/4 requests → `503 DB_UNAVAILABLE` in ~3.0 s, `/health` → 503 `degraded`. |
| 5 | FIXED | `filters.ts:59-61,79-80` `parseIsoDayParam` drops anything that is not a valid `yyyy-MM-dd`; `FiltersBar.tsx:35-38` formats only parsed dates. Test `filters.test.ts:16-21` (`dateFrom=foo&dateTo=2024-13-45`). |
| 6 | FIXED | `auth.service.ts:141-152` issues the successor row first, then atomically retires the predecessor; on a lost race the orphan successor is deleted and the grace path resolves to the winner's token, which now always exists. |
| 7 | FIXED | `api.ts:72-74` maps `AbortError` → `REQUEST_ABORTED`; `AlertChips.tsx:77` drops it; test `api.test.ts` "deliberate abort". |
| 8 | FIXED | `api.ts:92-99` only a 401 clears the token; other failures propagate as their own code. Test "keeps the session when the refresh call fails on the network". |
| 9 | FIXED | `FiltersBar.tsx:35-36` uses `parseIsoDay` (date-fns `parse`, local) for label and `DateRange`. |
| 10 | FIXED (blocked) | `frontend/Dockerfile:1-12` / `backend/Dockerfile` build from the repo root with the root `package-lock.json` and `npm ci --workspace …`; compose contexts updated. API image: `docker build` OK, container seeded 300 rows, `/api/health` 200, login OK. **Web image cannot build until N1 is fixed** (`tsc -b` fails). |
| 11 | FIXED | `docker-compose.yml:24-25` `${JWT_*:?…}`; `env.ts:6-12` rejects `change-me`/`placeholder`/`secret-value`; root `.env.example` added. |
| 12 | FIXED | `errorHandler.ts:36-38` `CastError` → `VALIDATION_FAILED` with the offending path. |
| 13 | FIXED | `env.ts:52-56` refine `JWT_ACCESS_SECRET !== JWT_REFRESH_SECRET`; `auth.service.ts:110,123` `algorithms: ['HS256']`. |
| 14 | FIXED | `transactions.schemas.ts:31-34` empty string → `undefined`; test "treats empty amount params as absent". Nit: a whitespace-only value still coerces to `0` (trim before the check). |
| 15 | FIXED | `transactions.query.ts:34` plain-decimal regex; test `q=1e2` → 0 rows. |
| 16 | FIXED | `auth.service.ts:37,132` compares against a dummy hash when the user is missing. |
| 17 | FIXED | `seed.ts:65` reads `env.SEED_ANALYST_PASSWORD`; `seed.ts:73` `$setOnInsert` keeps a changed hash (test at `auth.test.ts:162`). |
| 18 | FIXED (see N1) | `filters.ts:91-92` integer page, limit restricted to the option set — but line 92 does not type-check. |
| 19 | FIXED | `filters.ts:69` `PAGE_SIZE_OPTIONS = [10, 25, 50, 100]`, shared with `TransactionsTable`. |
| 20 | ACCEPTED | Rationale holds: sorting by `userName` needs the name denormalised onto transactions (schema + seed change) and for this dataset id order equals name order. Zero-risk alternative if wanted later: relabel the header "User". |
| 21 | FIXED | `download.ts:17` revoke deferred with `setTimeout(…, 0)`; test updated. |
| 22 | FIXED | `AuthProvider.tsx:80-84` clears the session flag and the query cache on `sessionLost`. |
| 23 | FIXED | `errorMessages.ts:30` falls back to `error.message`. |
| 24 | FIXED | `OverviewChart.tsx:100-101` `preserveStartEnd` above 31 points + `minTickGap`. |
| 25 | FIXED | `vite.config.ts:26` `test.env.TZ='UTC'`; probe inside vitest: `TZ=UTC offset=0`. |
| 26 | FIXED | compose binds mongo/api to `127.0.0.1`; `nginx.conf:6-12` `server_tokens off`, nosniff, DENY, Referrer-Policy, Permissions-Policy, CSP. |
| 27 | FIXED | `exports.controller.ts:12-17` swallows only `ERR_STREAM_PREMATURE_CLOSE` and logs at info. |
| 28 | FIXED | `authenticate.ts:19` case-insensitive scheme; test "accepts a lowercase bearer scheme". |
| 29 | STILL OPEN | `frontend/src/types/api.ts:41` `ListMeta.filters: TransactionFilters` still types the echoed `category/status/userId` as scalars while the server returns arrays. Type-only, nothing reads `meta.filters` today — Low; fix or accept explicitly. |
| 30 | FIXED | `env.ts:40` `LOG_LEVEL` enum; `server.ts:24-27` `unhandledRejection` handler. |
| 31 | ACCEPTED | Agreed: the disabled dep is intentional (apply the debounced value against the latest filters); a ref-based rewrite adds code for identical behaviour. |
| 32 | FIXED | `AlertChips.tsx:44` error chips `role="alert"`; `LoginPage.tsx:91` `role="alert"`; e2e/unit tests updated. |
| 33 | ACCEPTED (partial push-back) | Arrow-key navigation can stay deferred. The structural half is a one-attribute change that axe flags as `aria-required-children`: add `role="presentation"` to the `li` in `MultiSelectFilter.tsx`. Not blocking. |
| 34 | FIXED | `storage.ts:13,21` comments replaced by `return;`. |
| 35 | FIXED | `tests/helpers/db.ts:12-15` warns on fallback. |
| 36 | FIXED | `playwright.config.ts:18-35` `webServer` for API + web (skipped when `E2E_BASE_URL` is set); `transactions.spec.ts:44` dead fallback removed. |
| 37 | ACCEPTED | Agreed: `X-Row-Count` is advisory and the dataset is static; a mismatch needs a concurrent write during a stream. |
| 38 | FIXED | `ExportModal.tsx` inline "Export failed" removed; chip is the single channel. |
| 39 | FIXED | `TransactionsPage.tsx:18-19` passes `signal`. |
| 40 | FIXED | `Topbar.tsx:76-77` bell disabled and labelled "coming soon". |
| 41 | FIXED | `docs/API.md:4` lists `/auth/logout` (cookie only). |
| 42 | FIXED | `git diff --check` clean for the working tree and for `e7164fc..HEAD`. |

Totals: 36 FIXED (one blocked by N1), 4 ACCEPTED, 1 STILL OPEN (#29, Low).

### New findings from the hunk review of `e7164fc..HEAD`

| # | Severity | File:line | Category | Finding | Suggested fix |
|---|---|---|---|---|---|
| N1 | **Critical** | `frontend/src/features/transactions/filters.ts:92` | Build regression (introduced in 63016e5) | `PAGE_SIZE_OPTIONS.includes(limit)` on an `as const` tuple: `TS2345: Argument of type 'number' is not assignable to parameter of type '100 \| 10 \| 25 \| 50'`. `npx tsc --noEmit`, `tsc -b` and therefore `npm run build` (`tsc -b && vite build`) fail, so the `web` image and `docker compose up --build` fail. ESLint and vitest are green because esbuild does not type-check, which is how it slipped through. | `(PAGE_SIZE_OPTIONS as readonly number[]).includes(limit)` or declare `export const PAGE_SIZE_OPTIONS: readonly number[] = [10, 25, 50, 100]`. Add `npm run typecheck` (both workspaces) to the pre-push gate. |
| N2 | Medium | `backend/src/modules/auth/auth.routes.ts:28-36,47-53` | Security / availability | The new per-email limiter counts every attempt, successful or not, keyed only on the (unvalidated) email. Any anonymous client can send 10 bad passwords a minute for `analyst@loopr.finance` and keep the only account locked out indefinitely, from any IP — a cheaper lockout than the proxy bug this replaced. | `skipSuccessfulRequests: true` and a failure-only budget (e.g. 20 per 15 min) with `Retry-After`; or drop the email limiter and rely on the now-correct per-IP limit + timing-padded bcrypt. Document the chosen trade-off in `SECURITY-REVIEW.md`. |
| N3 | Low | `backend/tests/auth.test.ts:170-180` | Test proves the wrong thing | The 10 warm-up logins also fill the per-IP bucket (same `req.ip`), so the asserted 429 comes from `loginRateLimiter`, which runs first. The email limiter is never shown to fire. | Reset `authRateLimitStores.login` before the 11th call, or send the 10 attempts with distinct `X-Forwarded-For` values under `TRUST_PROXY=true`. |
| N4 | Low | `README.md:79`, `backend/README.md:21`, `README.md:82` | Docs drift | "`Secure` in production" is no longer the rule — it is production **and** an HTTPS request as seen by Express (`TRUST_PROXY=true` + `X-Forwarded-Proto: https`); a TLS-terminating proxy without `TRUST_PROXY` silently drops `Secure`. Test count says 51; the suite has 54. | Reword both README lines; update the count. |
| N5 | Nit | `e2e/playwright.config.ts`, `e2e/tests/transactions.spec.ts` | Style consistency (F5) | Both files were reformatted to double quotes; `auth.spec.ts`, `dashboard.spec.ts`, `helpers.ts` and both apps use single quotes. `e2e/` has no prettier config, so nothing enforces either. | Add `e2e/.prettierrc` (copy the backend one) and re-run `prettier --write e2e`. |
| N6 | Nit | `backend/src/modules/auth/auth.service.ts:37` | Startup cost | `bcrypt.hashSync(..., 12)` runs ~250 ms synchronously at module import (every boot and every vitest worker that imports the service). | Ship the precomputed hash as a string constant, or compute it lazily once. |
| N7 | Nit | `frontend/src/components/feedback/RouteErrorBoundary.tsx:10-12` | Observability | The boundary renders a fallback but never logs the error (`componentDidCatch` absent), so the crash cause is invisible in the console. | Add `componentDidCatch(error) { console.error(error); }`. |
| N8 | Nit | `frontend/src/lib/errorMessages.ts:30` | Dead code | Second fallback `?? 'Something went wrong'` is unreachable (`Error.message` is always a string). | Drop it. |

### Analyzer results (HEAD 63016e5)

| Command | Result |
|---|---|
| `backend: npx tsc --noEmit` | exit 0 |
| `backend: npx eslint .` | exit 0 |
| `backend: npx vitest run` | 6 files, **54/54 passed** (36.2 s) |
| `frontend: npx tsc --noEmit -p tsconfig.json` / `npx tsc -b --noEmit` / `npm run build` | **FAIL** — `src/features/transactions/filters.ts(92,48): error TS2345` (N1) |
| `frontend: npx eslint .` | exit 0 |
| `frontend: npx vitest run` | 13 files, **71/71 passed** (17.2 s) |
| `git diff --check` (working tree) and `git diff e7164fc..HEAD --check` | clean |
| `docker build -f backend/Dockerfile .` + run against local Mongo | image builds; `seed complete`, `/api/health` → `{"status":"ok","db":"up"}`, login 200, cookie `Secure` only with `X-Forwarded-Proto: https` |
| `docker build -f frontend/Dockerfile .` | not attempted — would fail at `tsc -b` (N1) |

### Verdict

**REQUEST CHANGES** — blocking on N1 only: the frontend does not type-check or build at HEAD, so the compose deliverable cannot be brought up. It is a one-line fix. Everything else from the original 42 is closed (36 fixed, 4 accepted with sound rationale, #29 open as a Low type-only item). Once N1 lands and `npm run typecheck && npm run build` are green in both workspaces, this becomes APPROVE WITH FIXES for N2–N4 (non-blocking).

## Verification (HEAD 6695962)

Scope: hunk review of `63016e5..6695962` (commits `3f666a8`, `6695962`), the full package-script gate in both workspaces, both Docker images built from the root context and smoke-run together through nginx. Working tree clean at HEAD.

### Items from the previous round

| # | Status | Evidence at HEAD |
|---|---|---|
| N1 | FIXED | `frontend/src/features/transactions/filters.ts:92-95` `(PAGE_SIZE_OPTIONS as readonly number[]).includes(limit)`. `npm run typecheck` (`tsc -b --noEmit`) and `npm run build` green; web image builds. |
| N2 | FIXED | `backend/src/modules/auth/auth.routes.ts:16-31,34-42` per-email limiter is `skipSuccessfulRequests: true` on a trimmed, lower-cased key; the IP limiter is unchanged. Live through nginx: login 200 with `RateLimit: limit=10, remaining=9`. |
| N3 | FIXED | `backend/tests/auth.test.ts:170-189` — "locks an email after 10 failed attempts even when the IP budget is fresh" resets the IP store before every attempt (so the 429 can only come from the email bucket, and the padded/upper-cased email proves the key normalisation), and "does not count successful logins against the per-email budget" runs 12 successful logins. Auth suite run 3× at HEAD: 13/13 each time, no flake from the post-`finish` decrement. |
| N4 | FIXED | `README.md:79` cookie wording and per-email semantics; `README.md:82` 55 backend tests (matches the run); `backend/README.md:21-32` env table now documents `LOGIN_RATE_LIMIT_PER_MINUTE`, `REFRESH_RATE_LIMIT_PER_MINUTE`, `TRUST_PROXY`, `SEED_ANALYST_PASSWORD`, distinct/non-placeholder secrets. |
| #29 | FIXED | `frontend/src/types/api.ts:41` `filters: Partial<Record<keyof TransactionFilters, string \| number \| string[]>>` — matches the wire echo (arrays for the comma lists, ISO strings for dates). |
| #33 | FIXED | `frontend/src/features/transactions/MultiSelectFilter.tsx:53` `role="presentation"` on the `li`; listbox → option ownership is now valid. Arrow-key navigation remains deferred (accepted). |
| Security follow-ups | FIXED | `frontend/nginx.conf:26-33` repeats the five security headers inside `location /assets/` (verified live: `X-Content-Type-Options: nosniff` on the JS bundle); `package.json` `overrides.qs: ^6.16.0`, lockfile resolves `qs@6.16.0`, `express@^4.22.2`. |
| #14 nit, N5, N6, N7, N8 | OPEN (Nit) | Unchanged and unmentioned: whitespace-only amount params still coerce to `0`; e2e double-quote style; `bcrypt.hashSync` at import; `RouteErrorBoundary` logs nothing; dead `??` fallback in `errorMessages.ts:30`. None affects behaviour users see. |

### New observations in `63016e5..6695962`

| # | Severity | File:line | Finding | Suggested fix |
|---|---|---|---|---|
| N9 | Nit | `frontend/nginx.conf:27-28` | `expires 1y` already emits `Cache-Control: max-age=31536000`; the explicit `add_header Cache-Control "public, immutable"` produces two `Cache-Control` headers on every asset (seen live). Browsers merge them, so harmless, but it predates this commit and is now more visible. | Drop `expires` and use one `add_header Cache-Control "public, max-age=31536000, immutable" always;`. |
| N10 | Nit | `package.json:5` | npm rewrote the file when adding `overrides`: the description now carries `—`/`·` escapes and the one-line objects were expanded. JSON-equivalent, cosmetic only. | Restore the literal characters if the diff noise bothers anyone. |

Nothing else in the diff is behaviour-affecting; `docs/SECURITY-REVIEW.md` changes are documentation.

### Gate results (HEAD 6695962)

| Command | Result |
|---|---|
| `backend: npm run typecheck` / `build` / `lint` | exit 0 / 0 / 0 |
| `backend: npm test` | 6 files, **55/55 passed** |
| `frontend: npm run typecheck` / `build` / `lint` | exit 0 / `✓ built in 13.9 s` (only the usual recharts chunk-size warning) / 0 |
| `frontend: npm test` | 13 files, **71/71 passed** |
| `git diff --check` (working tree) and `git diff 63016e5..HEAD --check` | clean |
| `docker build -f backend/Dockerfile .` and `docker build -f frontend/Dockerfile .` | both build |
| Smoke of both images on one network (web → api → local Mongo) | `/api/health` via nginx → `{"status":"ok","db":"up"}`; `/` and `/transactions` → 200 (SPA fallback); security headers present on `/` and on the JS bundle; login → 200, `Set-Cookie: refreshToken=…; Path=/api/auth; HttpOnly; SameSite=Strict` (no `Secure` over plain HTTP, as designed) |

### Final verdict

**APPROVE.** The Critical build regression and all High/Medium items are closed and verified live; the compose deliverable builds and serves end to end. What remains open is seven Nits (#14 whitespace coercion, N5–N10) with no user-visible effect — fine to ship as-is or sweep in a follow-up.
