# CLAUDE.md - antasena-frontend

Next.js 16 + React 19 UI for Antasena (self-service data platform). Style follows mars-frontend: bun, biome (tabs, width 4, line 100), Tailwind 4, vitest + happy-dom, TanStack Query.

Design SSOT: hub repo `new-airflow-deployment`, `docs/architecture/antasena-ui-mockup.html` and `docs/planning/platform/self-service-portal-catalog-qwen-design-2026-10-08.md`.

## Commands
- `bun install`, `bun run dev` (port 3000), `bun run build`, `bun run test`
- `bunx biome check --write ./src`, `bunx tsc --noEmit`
- Docker: `docker build -t antasena-frontend --build-arg NEXT_PUBLIC_API_URL=<url> .` (standalone output, non-root uid 10001, port 3000). Full stack: `docker compose --profile ui up -d --build` in `antasena-backend`.

## Status
Built: Data catalog (list, columns, lineage graph, drift, governance). Other nav items are disabled on purpose (designed in the mockup, not built).

## Rules
- API base: `NEXT_PUBLIC_API_URL` (default `http://localhost:18000`, antasena-backend). It is inlined at BUILD time (Docker build arg), not read at run time.
- English UI text. Read-only against the API for now.
- Commit locally only; do not push unless the operator says so.

## Deployment

The deployment SSOT for this app is the repo `new-antasena-deployment` (namespace `antasena`, Helm chart,
phases P-00..P-14, one repo for the BFF and the UI). This repo stays application-only: no manifests here.
What the UI owes that repo is in `docs/`: `RELEASE-READINESS.md` (checklist for phase P-02, config contract)
and `DEPLOYMENT-BACKLOG.md` (code changes before each phase, BL-FE-1..9). Blockers: `docs/blocker/active/`.

- The UI is reached on one origin behind the Ingress: `/` is the UI, `/api` is the BFF, relative API URL, no CORS (decision A8).
  Until BL-FE-1 is done the build still needs `NEXT_PUBLIC_API_URL`; the rule above about it is replaced when that item lands.
- Images are deployed by digest from `harbor.cluster.local/antasena/antasena-ui`, never by tag.
- The rule "read-only against the API for now" changes when login (P-07) and authoring (P-13) start; the owner amends it (BL-FE-9).
- Authority A6 (operator decision, 2026-11-03): the hub session (`new-airflow-deployment`) may write planning and SSOT
  docs in this repo. It does not edit application source, does not commit or push, and does not touch the cluster.
- Integration plan with morax, Durin and the BFF: `new-durin-deployment` `docs/planning/integration-plan-morax-antasena.md` (decision A7).