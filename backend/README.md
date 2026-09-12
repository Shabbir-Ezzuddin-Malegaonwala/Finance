# @loopr/backend

Express 4 + TypeScript + Mongoose API for the Loopr Finance dashboard. Contract: [`docs/API.md`](../docs/API.md) · OpenAPI: [`openapi.yaml`](./openapi.yaml).

## Scripts

| script | what |
|---|---|
| `npm run dev` | `tsx watch src/server.ts` (hot reload) |
| `npm run build` / `npm start` | compile to `dist/` / run `node dist/server.js` |
| `npm run seed` | idempotent seed (users, analyst login, 300 transactions, indexes) |
| `npm test` / `npm run test:watch` | vitest + supertest (spins up `mongodb-memory-server`) |
| `npm run lint` / `npm run typecheck` / `npm run format` | eslint · `tsc --noEmit` · prettier |

## Environment

Copy `.env.example` to `.env` (validated by Zod in `src/config/env.ts`; the process refuses to start on a bad config).

| var | default | notes |
|---|---|---|
| `NODE_ENV` | `development` | in `production` the refresh cookie is `Secure` when the request came over HTTPS (`req.secure`, honouring `X-Forwarded-Proto` with `TRUST_PROXY=true`) |
| `PORT` | `4000` | |
| `MONGODB_URI` | — | required |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` | — | required, ≥ 32 chars each, distinct, placeholders rejected (`openssl rand -hex 32`) |
| `ACCESS_TOKEN_TTL` | `15m` | `<n>s|m|h|d` |
| `REFRESH_TOKEN_TTL_DAYS` | `7` | |
| `CORS_ORIGIN` | `http://localhost:5173` | comma-separated allowlist |
| `LOG_LEVEL` | `info` | pino level (`fatal`…`trace`, `silent`) |
| `LOGIN_RATE_LIMIT_PER_MINUTE` | `10` | per IP, and per email counting failed attempts only |
| `REFRESH_RATE_LIMIT_PER_MINUTE` | `60` | per IP |
| `TRUST_PROXY` | `false` | set `true` behind nginx/any reverse proxy so `req.ip` / `req.secure` use `X-Forwarded-*` |
| `SEED_ANALYST_PASSWORD` | `Analyst@123` | only applied when the analyst user is first created |
| `SEED_ON_START` | `false` | `true` runs the seed before listening (used by docker-compose) |
| `MONGODB_URI_TEST` | `mongodb://localhost:27017/loopr_test` | tests only; used if `mongodb-memory-server` cannot start |

## Seed

```bash
npm run seed            # from backend/
npm run seed -w backend # from the repo root
```

Upserts by natural key (`userId` / transaction `id`), so it can run any number of times. Creates:

- users `user_001` Aarav Mehta, `user_002` Priya Nair, `user_003` Rohan Iyer, `user_004` Sara Khan (`user00N@loopr.finance`, avatar from the dataset)
- analyst login `analyst@loopr.finance` / `Analyst@123` (bcryptjs, cost 12)
- all 300 rows of `data/transactions.json` (`user_id`/`user_profile` → `userId`/`userProfile` happens only here)
- all indexes: `{id:1}` unique, `{date:-1}`, `{amount:1}`, `{category:1,status:1}`, `{userId:1,date:-1}`, refresh-token TTL

## Tests

```bash
npm test
```

Each test file boots its own `mongodb-memory-server` (first run downloads the Mongo binary, ~600 MB, cached afterwards). If the binary cannot start, the file falls back to `MONGODB_URI_TEST` with a per-run database suffix. Collections are wiped after every test and re-seeded through the same `seed()` the CLI uses, so analytics expectations are computed from `data/transactions.json` rather than hardcoded.

## Layout

```
src/app.ts            express app factory (no listen)
src/server.ts         connect → optional seed → listen → graceful shutdown
src/config            env (Zod) · db
src/lib               errors · logger · csv · pagination
src/middleware        requestContext · authenticate · validate · errorHandler
src/modules/*         routes → controller → service → model (+ schemas)
src/modules/transactions/transactions.query.ts   single filter/sort builder shared by list, analytics and export
src/scripts/seed.ts   idempotent seed, also imported by tests
tests/                vitest + supertest, one file per module area
```
