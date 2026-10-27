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
