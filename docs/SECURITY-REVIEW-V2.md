# Loopr Finance — Security Review, platform v2

Date: 2026-09-12 · Range: `9395e6e..ed44439` (commits `8265736`, `38513df`, `1dd7bd3`, `eee2a7d`, `cabefad`, `ed44439`) · Scope: `backend/src/modules/{auth,users,notifications,reports,analytics}/**`, `backend/src/middleware/authenticate.ts`, `backend/src/lib/errors.ts`, `backend/src/routes.ts`, `backend/src/scripts/seed.ts`, `frontend/src/features/{personal,messages,reports,preferences,settings}/**`, `frontend/src/components/layout/NotificationsMenu.tsx`, `frontend/src/lib/{api,download,storage}.ts` · Baseline: `docs/API.md` "Contract v2" + "Reports", `docs/PLAN-V2.md`, prior audit `docs/SECURITY-REVIEW.md`.
Method: line-by-line read of the files above; 60 live probes against the running dev API on `:4000` as `analyst@loopr.finance` (script and transcript in the appendix — every mutation was reverted: password restored, profile restored, notification read-state restored, the probe's report deleted and its orphaned notification removed directly in Mongo); a Mongoose cast check run offline; `npm audit --omit=dev` at the repo root. No source files were modified. Cross-user (second principal) checks are by code and test evidence only — `member` users have no password and I did not read the JWT secret to mint one.

## Overall risk rating

**MEDIUM (low end).** The v2 surface is well built: every new route sits behind `authenticate`, every id-addressed query is scoped by `userId`, the session `familyId` rides inside the HS256-signed access token, all inputs are Zod-typed with bounded limits, `CastError` maps to 400, and the React side has no HTML sink. The rating is set by one Medium: `PATCH /users/me/password` is the only credential-verifying endpoint with **no rate limiter**, so a stolen 15-minute access token can be turned into a permanent takeover by brute-forcing the current password at bcrypt speed, and the same loop pins the API's CPU (25 parallel attempts = 8.4 s of bcrypt work, all answered 400). One limiter (≈6 lines) brings the rating to **LOW**.

Counts: **High 0 · Medium 1 · Low 6 · Info 6** (13 findings).

## Findings

| # | Severity | File:line | Issue | Evidence | Fix |
|---|---|---|---|---|---|
| 1 | **Medium** | `backend/src/modules/users/users.routes.ts:20`, `backend/src/modules/users/users.service.ts:23-28`, `backend/src/modules/auth/auth.routes.ts:41-54` (limiters exist only for `/auth/login` and `/auth/refresh`), `backend/src/routes.ts:26-30` | No rate limit on `PATCH /users/me/password`. The route verifies a credential (`bcrypt.compare` cost 12 at `users.service.ts:24`) but is covered by neither the per-IP nor the per-email login limiter, and there is no per-user limiter. Holder of one valid access token (15 min, stateless) can (a) brute-force the current password online with no lockout and then set their own password + `DELETE /auth/sessions` the victim out — converting a transient token theft into persistent account takeover; (b) burn server CPU: bcryptjs runs on the JS thread, so N concurrent attempts serialise into N × ~330 ms of event-loop work. | Live: 25 parallel `PATCH /users/me/password` with wrong `currentPassword` → **25 × 400 `PASSWORD_INCORRECT`, 0 × 429, 8 423 ms**, no `RateLimit*` headers on any response. Code: `users.routes.ts:20` mounts `validate` + handler only; `authRateLimitStores` (`auth.routes.ts:18-22`) has no entry for password change. | Add a limiter keyed on `req.user.id` (e.g. 5 attempts / 15 min, `skipSuccessfulRequests: true`) in front of `changePasswordHandler`; optionally also key on IP. Consider revoking *all* families (including the caller's) after N failures. |
| 2 | Low | `backend/src/modules/reports/reports.service.ts:132-135`, `backend/src/modules/notifications/notifications.service.ts:176-192` | `DELETE /reports/:id` removes the report but not its `report-<id>` notification. The feed keeps a row whose `reportId` points at nothing and whose title still carries the (user-chosen) filename; orphans accumulate forever (no TTL, no admin delete on notifications). | Live: created report `6aa506d9…` → `GET /notifications?type=report` shows `"Report etcpasswdxyX-Injected1moji.csv is ready"`; `DELETE /reports/6aa506d9…` → 204; the notification is **still listed** afterwards (`reportId` = deleted id); `GET /reports/6aa506d9…/download` → 404. Read-only Mongo census: 35 `report` notifications, 34 reports, 1 pre-existing orphan (plus the one I created and removed). | In `deleteReport`, after `deleteOne`: `await NotificationModel.deleteOne({ key: \`report-${id}\` })`. Alternatively add `{ reportId: 1 }` and clean up in one place. |
| 3 | Low | `backend/src/modules/notifications/notification.model.ts:7-17,19-32` (no `userId`), `notifications.service.ts:135-139` (list filter has no owner clause), `:176-192` (report notification created with no owner) | Report notifications are **broadcast**. Reports are per-user (`reports.service.ts:97,112,125,133`) but their "ready" notifications are inserted into the shared feed that every principal reads, leaking the filename, row count and `reportId` of one user's report to all others. Today only `analyst` can log in (members have no `passwordHash`), so there is no live cross-user exposure — this is a latent design gap that becomes a real one the moment a second login exists. `docs/API.md:145-149` documents the derived (`pending/large/summary`) rows as shared by design; the `report` type is not. | Model has `readBy: string[]` only; `createReportNotification(reportId, filename, rowCount)` has no `userId` parameter; `listNotifications` filter = `{type?, readBy?}`. | Add `userId: string | null` (`null` = broadcast) to the model, set it in `createReportNotification`, filter with `{ $or: [{ userId: null }, { userId }] }` in `listNotifications`, `setReadState` and `markAllRead`, and index `{ userId: 1, createdAt: -1 }`. |
| 4 | Low | `backend/src/modules/auth/auth.service.ts:254-258`, `backend/src/modules/users/users.service.ts:36`, `backend/src/middleware/authenticate.ts:20-21` | `revokeOtherFamilies(userId, currentFamilyId)` is typed `string | undefined`. When the access token has **no `familyId` claim** (tokens minted before `eee2a7d`, or any future claim-shape drift), Mongoose casts `{ familyId: { $ne: undefined } }` to `{ familyId: {} }`, which matches no string field — so a password change **revokes nothing** and `DELETE /auth/sessions` is a silent no-op, while both return 204. Fail-open. Window today is ≤15 min after deploy (access TTL), so exploitability is nil; robustness matters because this is the "sign out everywhere else" guarantee. `verifyAccessToken` (`auth.service.ts:147-155`) does not validate the claim shape. | Offline cast check with the repo's mongoose: `find({ userId, familyId: { $ne: undefined }, revoked: false }).getFilter()` → `{"userId":"analyst","familyId":{},"revoked":false}` (same for `updateMany`). Live with a v2 token the path works: after the change, other family E `POST /auth/refresh` → 401, caller family C → 200. | In `revokeOtherFamilies`: `if (!currentFamilyId) return revokeFamily-all-for-user` (fail closed), and in `verifyAccessToken` reject payloads where `typeof familyId !== 'string'` with `tokenInvalid()`. Also align `docs/API.md:121` ("from the refresh cookie") with `:100` (from the access token). |
| 5 | Low | `backend/src/modules/reports/reports.service.ts:96-104` (`find(...).lean()` with no projection), `:111-113` (`findOne` idem), `report.model.ts:32` (`csv: Buffer` on the same document), `:11` (cap 16 MiB) | List/get load the stored CSV `Buffer` for every row and then drop it in `toPublicReport` (`:28-39`). Per `GET /reports?limit=50` that is up to 50 × 16 MiB = 800 MiB read from Mongo and allocated in the API process, for zero bytes sent to the client. Also, nothing bounds the number of stored reports per user or their age (no TTL, no "keep last N"), so storage grows without limit at up to 16 MiB per `POST /reports`. With the 300-row dataset a report is ~20 KB, so this is a latent cost, not a live one (34 reports stored). | Code paths above; live `GET /reports?limit=1` response rows carry `id,filename,status,columns,filters,rowCount,sizeBytes,createdAt,completedAt,error` (csv correctly absent from the wire, but not from the DB read). | `.select('-csv')` in `listReports` and `getReport` (keep it only in `getReportForDownload`); add a per-user cap (delete oldest beyond N=50) or a TTL index on `createdAt`; longer term move the blob to GridFS/object storage. |
| 6 | Low | `backend/src/modules/reports/reports.service.ts:70-75,86` and `:232-236`→`toPublicReport` `error` field; `docs/API.md:176` | A generation failure stores `caught.message` verbatim and returns it to the client on every list/get (`PublicReport.error`). Errors on the cursor path are driver errors whose messages carry internal detail (e.g. `connect ECONNREFUSED 127.0.0.1:27017`, topology descriptions). Not user-triggerable on demand; requires a mid-stream DB failure. | `error = caught instanceof Error ? caught.message : 'CSV generation failed'` at `:74`; frontend renders it at `frontend/src/features/reports/ReportHistory.tsx:39`. | Store a generic message (`'CSV generation failed'`) for the client and log the real error with `requestId`. |
| 7 | Low | `backend/src/modules/auth/auth.service.ts:246-252` (`revokeFamilyForUser`), `users.service.ts:36`, `authenticate.ts:17-23` | Access tokens are stateless, so **"Revoke session", "Sign out everywhere else" and "Change password" do not invalidate other devices' access tokens** — they keep working for up to `ACCESS_TOKEN_TTL` (15 min). Same class as prior audit #13 but now attached to user-facing security actions whose copy says "will be signed out immediately" (`SessionsList.tsx:152`). Documenting as accepted-by-design with a recommendation. | Live: family B revoked by A → B `POST /auth/refresh` 401 but B's bearer on `GET /users/me` → **200**; after password change, other family E `GET /users/me` → **200**. | Cheapest: add a `passwordChangedAt`/`tokenVersion` on the user, embed it in the access payload and compare in `authenticate` (one indexed `findOne`, or an in-memory LRU keyed by userId). Or shorten `ACCESS_TOKEN_TTL` to 5 min. Adjust the UI copy meanwhile ("within 15 minutes"). |
| 8 | Info | `backend/src/modules/auth/auth.controller.ts:40`, `refreshToken.model.ts:25` | `User-Agent` is stored unbounded (Node caps the whole header block at 16 KB) on every login's first token. Not an injection risk: it is JSON in pino and never rendered raw — `SessionsList.tsx:35-40` maps it through regexes to a fixed label ("Chrome on Windows"), and React would escape it anyway. Storage hygiene only. | Live: logged in with UA `Mozilla/5.0 <script>alert(1)</script> "quoted" é` → stored verbatim and returned by `GET /auth/sessions`; Mongo census: max stored UA 123 bytes over 832 token docs. | `userAgent: (req.get('user-agent') ?? '').slice(0, 512) || null`. |
| 9 | Info | `backend/src/modules/auth/refreshToken.model.ts:18-22` (indexes: `jti`, `familyId`, `expiresAt` only), `auth.service.ts:214-218` | `listSessions` queries `{ userId, revoked: false, expiresAt }` with no `userId` index → collection scan of the refresh-token collection on every Personal-page load. 832 docs today (TTL-pruned), so milliseconds; grows with login volume. | Mongo `refreshtokens.indexes()` → `_id, jti, familyId, expiresAt`. | `refreshTokenSchema.index({ userId: 1, revoked: 1, expiresAt: 1 })`. |
| 10 | Info | `backend/src/modules/notifications/notifications.service.ts:141-144`, `notification.model.ts:34-35`, `frontend/src/features/messages/useNotifications.ts:27-35` | Every list call runs two `countDocuments` (filtered total + global unread `{ readBy: { $ne: userId } }`) and the bell polls with `limit=1` every 60 s per open tab; `readBy` is unindexed. 162 docs today so negligible; worth a multikey index if the feed grows (report notifications are appended without bound — see #2). | Live `GET /notifications?limit=1` → `meta.unreadCount` present; poll interval `refetchInterval: 60_000`. | Add `notificationSchema.index({ readBy: 1, createdAt: -1 })`; skip the unread count when `page > 1`. |
| 11 | Info | `backend/src/modules/reports/reports.service.ts:11,68,77-88` | `MAX_REPORT_BYTES` equals the BSON document limit (16 MiB), so a CSV between ~16 MiB − 1 KB and 16 MiB passes the app check and fails at `ReportModel.create` with a driver "document too large" error → 500 `INTERNAL_ERROR` instead of 413 `REPORT_TOO_LARGE`. Also the check runs after the whole buffer is built, so it caps storage, not work. Unreachable with 300 rows (~20 KB). | Code only. | Cap at e.g. 15 MiB, or count bytes in the `Writable` and abort the pipeline once the cap is crossed. |
| 12 | Info | `backend/src/routes.ts:26-32`, `backend/src/modules/auth/auth.routes.ts:58-61` (only `/auth/*` sets `no-store`) | Prior audit #15 still open and now covers PII: `GET /users/me` (email, name, avatar), `/users/me/preferences`, `/notifications`, `/reports` carry no `Cache-Control`; `/auth/sessions` does (it lives under the auth router). | Live: `/users/me` → `cache-control: null`; `/auth/sessions` → `no-store`; `/notifications`, `/reports` → null. | One middleware after `apiRouter.use(authenticate)`: `res.setHeader('Cache-Control', 'no-store')`. |
| 13 | Info | `backend/tests/reports.test.ts:68-84`, `backend/tests/notifications.test.ts`, `backend/tests/auth.test.ts:238-280` | Owner scoping is enforced in code (`{ _id: id, userId }` at `reports.service.ts:112,125,133`; `{ userId, familyId }` at `auth.service.ts:247-250`) but **no test exercises a second principal**: the test named "scoped to the caller" creates both reports with the same token. A regression that drops `userId` from one of those filters would pass the suite. | Test bodies cited. | Add a second user with a `passwordHash` in the test seed and assert 404 on `GET/DELETE /reports/:id`, `/reports/:id/download` and `DELETE /auth/sessions/:familyId` across users. |

## Verified controls (pass)

Sessions (`GET/DELETE /auth/sessions`)
- **`familyId` is tamper-proof** — it is a claim inside the HS256 access token (`auth.service.ts:43,76`), verified with `algorithms: ['HS256']` (`:147-151`). Live: payload with `familyId` swapped to another family, signature kept → `401 AUTH_TOKEN_INVALID`; `alg: none` → 401; `sub` swapped to `user_001` → 401.
- **No IDOR on revoke** — `revokeFamilyForUser` updates `{ userId, familyId, revoked: false }` and 404s on `matchedCount === 0` (`auth.service.ts:246-252`). Live: fabricated UUID → `404 SESSION_NOT_FOUND`; `familyId` = `{"$ne":null}` → 404 (Express params are strings; the value is an equality match). Test `auth.test.ts:238` covers the unknown-id path; cross-user is by code (see #13).
- **Revocation works and current family clears the cookie** — A revoking B → 204, B `POST /auth/refresh` → `401 AUTH_REFRESH_INVALID`; A revoking its own family → 204 with `Set-Cookie: refreshToken=; Path=/api/auth; Expires=Thu, 01 Jan 1970 …; HttpOnly; SameSite=Strict` (same options as the set path, `auth.controller.ts:19-24,66`), A refresh → 401.
- **Listing scoped to caller** — `listSessions` filters both queries by `userId` (`:214-220`); `current` = `familyId === req.user.familyId` (`:240`), confirmed live (`current: true` exactly on the calling family).
- **UA/IP not an XSS vector** — never rendered raw (`SessionsList.tsx:35-40,63,67`); JSON-encoded by pino; React text nodes. `ip` comes from `req.ip` with `trust proxy 1` (`app.ts:16`), live `::1`.
- **No CSRF** on the new mutating routes: bearer-only (`routes.ts:26`), no cookie auth outside `/api/auth`.

Password change (`PATCH /users/me/password`)
- **Current password required and constant-time-ish** — `bcrypt.compare` always runs against the real hash or a dummy (`users.service.ts:24-28`); wrong current → `400 PASSWORD_INCORRECT` (not 401, so the SPA does not log the user out); same password → `400 VALIDATION_FAILED "newPassword must differ"`; `newPassword` 8..72 (`users.schemas.ts:19`, inside bcrypt's 72-byte input), `currentPassword` ≤128.
- **Other families revoked, caller kept** — `revokeOtherFamilies` after the hash update (`:35-36`). Live: family E refresh → 401, caller family C refresh → 200, old password login → `401 AUTH_INVALID_CREDENTIALS`, new password login → 200. (Access-token residue is #7; missing limiter is #1; legacy-token fail-open is #4.)
- **New hash cost 12** (`users.service.ts:7,34`). Password never logged (pino redaction of `password`/`*.password`/`passwordHash` unchanged, `lib/logger.ts`).

Profile / preferences
- **`avatarUrl`**: `z.string().url().startsWith('https://').max(300)` (`users.schemas.ts:12`). Live: `javascript:`, `data:text/html,…`, `http://`, bare `https://`, 306-char → all `400`; `https://example.com/a.png?x=<script>` → 200 (harmless: only ever an `<img src>` attribute — `Topbar.tsx:84`, `ProfileCard.tsx:128-129` — React attribute-escaped, and nginx CSP `img-src 'self' data: https:` / `script-src 'self'` at `frontend/nginx.conf:12,32`). **No SSRF**: the server never fetches the URL (`grep fetch|axios|http.get backend/src` → none).
- **`name`**: trimmed, 2..60 (`:11`). Live: `a` → 400, 61 chars → 400, `"  \tRohan\n\r  "` → `"Rohan"`, `Zoë 😀` → 200, `<img src=x onerror=…>` → stored as text and rendered by React text nodes only (`grep dangerouslySetInnerHTML|innerHTML frontend/src` → none). `=1+1` → stored; if it ever reaches a CSV cell (`userName` column via `findUserNames`, `exports.service.ts:21,27`) the formula guard prefixes it with `'` (`lib/csv.ts:19-21`) — Zod `trim()` also removes the `\t`/`\r` prefixes the guard misses (prior #12). Today the analyst has no transactions, so no user-editable value reaches a CSV.
- **Mass assignment blocked** — `z.object` strips unknown keys; live `{ name, role:'admin', userId:'user_001', passwordHash:'x', email:'evil@x.com' }` → 200 with `role analyst`, `email analyst@loopr.finance`, `id analyst` unchanged. Empty `{}` → 200 no-op.
- **Preferences** are a closed enum set (`users.schemas.ts:24-31`, mirrored by Mongoose enums `user.model.ts:32-58`); live invalid enum → 400. Full-replace `PUT` cannot introduce extra keys.

Notifications
- **Read state is caller-scoped** — `$addToSet`/`$pull` of `req.user.id` on `readBy` (`notifications.service.ts:162`), `markAllRead` filters `{ readBy: { $ne: userId } }` (`:169-172`); a user cannot change another user's read flag (there is no parameter for it). Live: mark read → `read: true`, mark unread → `false`.
- **Id validation → 400, not 500** — `notificationIdParamsSchema` is `string.min(1)`; a non-ObjectId reaches `findByIdAndUpdate` (`:163`), throws `CastError`, and `errorHandler.ts:36-38` maps it to `400 VALIDATION_FAILED "Invalid value for _id"` (live). Unknown but well-formed id → `404 NOTIFICATION_NOT_FOUND`.
- **Bounded queries** — `limit` 1..50, `page` ≥ 1, `unread` enum, `type` comma-list of the enum (`notifications.schemas.ts:15-23`); live `limit=51|0|1e2`, `page=0`, `type=bogus`, `unread=maybe`, `type[$ne]=x` → all 400; `page=99999` clamps to the last page (`clampPage`, `lib/pagination.ts:5-9`).
- Derived notification text is built only from seeded dataset fields and the seed-time user names (`deriveNotifications`, `:42-104`; runs in `seed.ts` only) — no request input reaches title/body except the report filename, which is sanitised to `[A-Za-z0-9_-]` (`exports.service.ts:35`).

Reports
- **Owner scoping on get/download/delete** — `findOne({ _id: id, userId })` / `deleteOne({ _id: id, userId })` (`reports.service.ts:112,125,133`); list `{ userId }` (`:97`). Live: unknown ObjectId → `404 REPORT_NOT_FOUND` on get and download; second delete → 404; `zzz` and `{"$ne":null}` ids → `400 VALIDATION_FAILED` (CastError path). Cross-user by code (#13).
- **Download requires `ready`** — `report.status !== 'ready' || !csv` → `409 REPORT_NOT_READY` (`:128`); `csv` is never in the JSON envelope (`toPublicReport` omits it; live list keys confirm).
- **`Content-Disposition` cannot be broken** — filename is `${safeName}.csv` with `safeName` = input stripped to `[A-Za-z0-9_-]` (`exports.service.ts:35`; `reports.controller.ts:27` quotes it). Live: `../../etc/passwd"; x=y\r\nX-Injected: 1 émoji 名前` → `etcpasswdxyX-Injected1moji.csv`; header `attachment; filename="etcpasswdxyX-Injected1moji.csv"`; `Content-Type: text/csv; charset=utf-8`; `X-Row-Count` is `String(number)`.
- **Size cap enforced** — `csv.byteLength > 16 MiB` → `413 REPORT_TOO_LARGE`, and the `catch` re-throws that error so nothing is stored (`:68-71`). `columns: []` → `400 EXPORT_NO_COLUMNS`; `limit=51` on list → 400. Body limit `100kb` (`app.ts:33`) still applies; the CSV formula guard and RFC-4180 quoting are the same stream as `/exports` (`lib/csv.ts`).
- Stored `filters` are the Zod-parsed export filters (whitelisted keys, typed values) so `Schema.Types.Mixed` (`report.model.ts:29`) cannot receive `$`-operators.

Analytics
- **`/analytics/top` bounded** — `limit` int 1..10 default 5 (`analytics.schemas.ts:17-19`); live `11`, `0`, `abc` → 400; `10` → 10+10 rows. Cost is two `find().sort({ amount: -1, id: 1 }).limit(n)` over the same whitelisted filter (`analytics.service.ts:230-238`) with an `{ amount: 1 }` index (`transaction.model.ts:33`); the per-user split in `getBreakdown` is one `$facet` with three `$group`s over the filtered set (`:176-199`) — bounded by the 300-row collection, no user-supplied group keys.

Frontend
- **Notification rendering** — `title`/`body` are JSX text children (`NotificationRow.tsx:74,78,83`; `NotificationsMenu.tsx:97`); link targets are built from a numeric `transactionId` or the literal `/transactions` (`NotificationRow.tsx:17-21`; `NotificationsMenu.tsx:37-38`), so the open react-router advisory (backslash open-redirect, needs attacker-controlled `to`) stays unreachable; other dynamic targets are `encodeURIComponent`-ed literals (`Topbar.tsx:58`, `UserWalletCard.tsx:16`).
- **Report download has no token in the URL** — bearer `GET` via `getForResponse` → `response.blob()` → object URL → `<a download>` → revoke (`useReports.ts:36-44`, `download.ts:5-18`); filename taken from the server-sanitised `Content-Disposition` with a client fallback.
- **No new browser storage** — `localStorage` is touched only through `lib/storage.ts`, used by `AuthProvider.tsx:42,66` (`loopr.session=1` flag) and `exportConfig.ts:33,48` (column list, re-validated) — unchanged from v1; preferences are server-side (`PreferencesProvider.tsx`). No `sessionStorage`, `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function`, `window.open`.
- Password form: `PASSWORD_INCORRECT` shown inline, other errors via chip; confirm-mismatch checked client-side (`ChangePasswordForm.tsx:48-70,160-163`).
- Prior finding #17 (per-email limiter key not trimmed) is **fixed** at `auth.routes.ts:47` (`email.trim().toLowerCase()`).

## Top priorities

1. **#1** — per-user limiter on `PATCH /users/me/password` (and consider revoking all families after repeated failures). Six lines; moves the rating to LOW.
2. **#4 + #7** — fail closed when `familyId` is absent (revoke all, and reject claim-less tokens); add `passwordChangedAt`/`tokenVersion` to make "sign out everywhere" and password change take effect on access tokens immediately, or fix the UI copy.
3. **#2 + #3** — delete the `report-<id>` notification with the report, and give report notifications an owner so the feed stops being a broadcast channel for per-user data.
4. **#5 + #6 + #11** — `.select('-csv')` on list/get, a per-user cap or TTL on stored reports, generic stored error text, cap below 16 MiB.
5. **#8–#10, #12, #13** — UA length cap, two indexes, `Cache-Control: no-store` on data routes, a second-principal test.

## Appendix A — `npm audit --omit=dev` (repo root, 2026-09-12)

```
react-router  6.0.0 - 7.17.0   Severity: moderate
  Open redirect via backslash in <Link> and useNavigate (CVE-2025-68470 bypass)  GHSA-wrjc-x8rr-h8h6
  Arbitrary Constructor Injection via deserializeErrors() in React Router SSR Hydration  GHSA-337j-9hxr-rhxg
  fix available via `npm audit fix --force` (react-router-dom@7.18.3, breaking)
2 moderate severity vulnerabilities
```
Change since the prior audit: the two `qs` advisories are **gone** (backend `qs` was bumped). The only new production dependency in the range is `@radix-ui/react-tabs@^1.1.21` (`frontend/package.json`), no advisories. Reachability of the react-router items is unchanged: every `to`/`navigate` target in the new code is a literal or an encoded numeric id (see Frontend controls); no SSR.

## Appendix B — live probe transcript (dev API :4000, HEAD `ed44439`)

Script: `probe-v2.mjs` (scratchpad). Abridged output; every mutation reverted.

```
## 1. Sessions
access token claims: {"sub":"analyst","role":"analyst","familyId":"af78c50d-…","iat":…,"exp":…}
tampered familyId (sig kept) -> 401 AUTH_TOKEN_INVALID
alg=none -> 401 AUTH_TOKEN_INVALID
sub swapped to user_001 (sig kept) -> 401 AUTH_TOKEN_INVALID
GET /auth/sessions as A -> 200 rows 7 current rows [true]
stored userAgent for A: "Mozilla/5.0 <script>alert(1)</script> \"quoted\" é" ip: ::1
DELETE fabricated familyId -> 404 SESSION_NOT_FOUND
DELETE familyId={"$ne":null} -> 404 SESSION_NOT_FOUND
A revokes B family -> 204
B refresh after revoke -> 401 AUTH_REFRESH_INVALID
B access token after family revoke (stateless, documented) -> 200
A revokes own (current) family -> 204 set-cookie: refreshToken=; Path=/api/auth; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; SameSite=Strict
A refresh after self-revoke -> 401 AUTH_REFRESH_INVALID

## 2. Password change
wrong current -> 400 PASSWORD_INCORRECT
25 parallel wrong-current attempts in 8423 ms -> statuses {"400":25} ratelimit headers: none
same password -> 400 VALIDATION_FAILED newPassword must differ from the current password
newPassword too short -> 400 VALIDATION_FAILED
change to temp -> 204
other family E refresh after change -> 401 AUTH_REFRESH_INVALID
other family E access token after change (until expiry) -> 200
caller family C refresh after change -> 200
login with old password -> 401 AUTH_INVALID_CREDENTIALS
restore password -> 204
login with restored password -> 200

## 3. Profile
avatarUrl "javascript:alert(1)" -> 400 · "data:text/html,<script>…" -> 400 · "http://example.com/a.png" -> 400 · "https://" -> 400 (Invalid url)
avatarUrl "https://example.com/a.png?x=<script>" -> 200 · 306 chars -> 400
name "=1+1" -> 200 "=1+1" · "<img src=x onerror=alert(1)>" -> 200 (stored as text) · "a" -> 400 · 61 chars -> 400 · "  \tRohan\n\r  " -> "Rohan" · "Zoë 😀" -> 200
empty patch {} -> 200 ok
mass-assignment keys -> 200 role analyst email analyst@loopr.finance id analyst
restore profile -> 200 true
preferences invalid enum -> 400 VALIDATION_FAILED

## 4. Notifications
?limit=51 / ?limit=0 / ?page=0 / ?type=bogus / ?unread=maybe / ?limit=1e2 / ?type[$ne]=x -> 400 VALIDATION_FAILED
?page=99999&limit=50 -> 200 page=4 total=162 unread=1
PATCH /notifications/zzz/read -> 400 VALIDATION_FAILED Invalid value for _id
PATCH unknown ObjectId -> 404 NOTIFICATION_NOT_FOUND
mark read -> 200 true · mark unread (restore) -> 200 false

## 5. Reports
columns [] -> 400 EXPORT_NO_COLUMNS
POST /reports hostile filename -> 201 filename "etcpasswdxyX-Injected1moji.csv" status ready rows 0 bytes 24 csv in response: false
GET /reports/:id -> 200 · GET /reports/zzz -> 400 · GET unknown ObjectId -> 404 · GET /reports/{"$ne":null} -> 400 · download unknown -> 404
download -> 200 text/csv; charset=utf-8 · attachment; filename="etcpasswdxyX-Injected1moji.csv" · x-row-count 0 · cache-control null
GET /reports?limit=51 -> 400 · list row keys: id,filename,status,columns,filters,rowCount,sizeBytes,createdAt,completedAt,error
report notification before delete: 1 {"title":"Report etcpasswdxyX-Injected1moji.csv is ready","body":"0 rows"}
DELETE report -> 204 · DELETE again -> 404 REPORT_NOT_FOUND
report notification AFTER delete still listed: 1 (total report notifications in feed: 36)
download deleted -> 404 REPORT_NOT_FOUND

## 6. Analytics top
?limit=11 -> 400 · ?limit=0 -> 400 · ?limit=abc -> 400 · ?limit=10 -> 200 rev=10 exp=10 · (default) -> 200 rev=5 exp=5

## 7. Headers
GET /users/me cache-control: null · /auth/sessions: no-store · /notifications: null · /reports: null
```

Offline Mongoose cast check (finding #4): `find({ userId:'analyst', familyId:{ $ne: undefined }, revoked:false }).cast(Model).getFilter()` → `{"userId":"analyst","familyId":{},"revoked":false}`.

Cleanup performed: password restored to the documented value; name/avatar restored; the one notification toggled read was toggled back; the probe's report deleted via the API and its orphaned `report-6aa506d9bebac306be57412d` notification deleted directly in Mongo (verified the report no longer existed first). Refresh-token rows created by the probe's logins were revoked via `/auth/logout` and expire by TTL like any other login.
