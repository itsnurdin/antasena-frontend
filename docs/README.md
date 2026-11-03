# antasena-frontend docs

Status date: 2026-11-03. Nothing from this repo is deployed.

This repo is application code only. The deployment SSOT is the repo `new-antasena-deployment`
(namespace `antasena`, Helm chart, phases P-00..P-14). This `docs/` folder holds only what the UI owes that repo.

## Files

| File | What it is |
|---|---|
| `RELEASE-READINESS.md` | App-side checklist (R-FE-1..) that feeds phase P-02 of `new-antasena-deployment`. Exact commands, expected output, config contract. |
| `DEPLOYMENT-BACKLOG.md` | Code changes needed before each deploy phase (BL-FE-1..). Each has why, acceptance test, blocking phase. |
| `blocker/active/README.md` | How blockers are tracked here, and the open list. |

## How this relates to the other repos

| Repo | Role for the UI |
|---|---|
| `new-antasena-deployment` | Deploys `antasena-ui` (this repo's image) and `antasena-bff`. Owns phases, Helm chart, Ingress, network policies. |
| `antasena-backend` | The BFF. The UI calls it on the same origin: `/` is the UI, `/api` is the BFF (decision A8). |
| `new-airflow-deployment` (hub) | Design record: `docs/architecture/antasena-ui-mockup.html` and `docs/planning/platform/self-service-portal-catalog-qwen-design-2026-10-08.md`. |
| `new-durin-deployment` | Integration plan SSOT: `docs/planning/integration-plan-morax-antasena.md` (decision A7). |

## Rules that still hold here

From `CLAUDE.md:14-18`: the API base is `NEXT_PUBLIC_API_URL`, inlined at build time; UI text is English; the UI is read-only
against the API for now; commit locally, do not push unless the operator says so. The "read-only" rule changes when the write
phases start (P-07 login, P-13 authoring); the owner amends it then (BL-FE-6, BL-FE-9).

The hub session may write docs in this repo (decision A6). It never edits application source, never pushes, never touches the cluster.

## Facts verified when these docs were written (2026-11-03)

Read from the code, not run. Lint, tests and build were NOT executed by the author.

- Next.js 16.3.6, React 19.2.8, Node 22.20 runtime image, Bun 1.3.14 only installs (`package.json:20,22`, `Dockerfile:4,12,27`).
- One built page: `/catalog` (`src/app/page.tsx:3-5` redirects `/` to it). 20 nav items, only "Data catalog" is ready (`src/components/layout/nav-config.ts`).
- API client: plain GET `fetch` with only an `Accept` header, no credentials option, no auth handling (`src/lib/api.ts:27-30`).
- `API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:18000"` (`src/lib/api.ts:3`), inlined at build time.
- One test file with 6 tests (`src/lib/lineage-layout.test.ts`). No component, API-client or e2e tests, no coverage config.
- Fonts come from `next/font/google` (Figtree, DM Sans, JetBrains Mono) and are fetched at build time (`src/app/layout.tsx:2-13`).
- No CI file, no Makefile, no Kubernetes manifest, no `/healthz` route, no security headers (`next.config.ts:3-7`).
