# @loopr/frontend

Dark-themed financial analytics dashboard for Loopr Finance. Vite + React 18 + TypeScript, Tailwind CSS, shadcn/ui, TanStack Query, React Router.

## Run in development

```bash
npm install            # from the repo root (npm workspaces)
npm run dev -w frontend
```

Serves on http://localhost:5173 and proxies `/api` to the backend on http://localhost:4000 (see `vite.config.ts`). Sign in with the seeded analyst account from `docs/API.md`.

## Checks

```bash
npm run typecheck -w frontend   # tsc -b --noEmit (app + config projects)
npm run lint -w frontend        # eslint 9 flat config
npm run test -w frontend        # vitest + Testing Library + msw
npm run build -w frontend       # tsc -b && vite build -> dist/
```

## Docker

`Dockerfile` builds the app and serves `dist/` with nginx; `nginx.conf` proxies `/api` to the `api` service and falls back to `index.html` for client routes. Wired up in the root `docker-compose.yml` as `web`.

## Layout

- `src/app` – providers, router, `ProtectedRoute`
- `src/lib` – `api.ts` (bearer + single-flight refresh), `download.ts`, `format.ts`, `queryKeys.ts`, `errorMessages.ts`
- `src/types/api.ts` – mirrors `docs/API.md`
- `src/components/ui` – vendored shadcn/ui; `layout` (Sidebar, Topbar, AppShell); `feedback` (AlertChips, StatusChip, EmptyState, ErrorState); `charts`
- `src/features/auth` – `AuthProvider`, `useAuth`, `LoginPage`
