# CLAUDE.md - antasena-frontend

Next.js 16 + React 19 UI for Antasena (self-service data platform). Style follows mars-frontend: bun, biome (tabs, width 4, line 100), Tailwind 4, vitest + happy-dom, TanStack Query.

Design SSOT: hub repo `new-airflow-deployment`, `docs/architecture/antasena-ui-mockup.html` and `docs/planning/platform/self-service-portal-catalog-qwen-design-2026-10-08.md`.

## Commands
- `bun install`, `bun run dev` (port 3000), `bun run build`, `bun run test`
- `bunx biome check --write ./src`, `bunx tsc --noEmit`
- Docker: `docker build -t antasena-frontend .` (standalone output, non-root uid 10001, port 3000). The release build leaves `NEXT_PUBLIC_API_URL` empty (same origin); `--build-arg NEXT_PUBLIC_API_URL=http://localhost:18000` is for local development only. Full stack: `docker compose --profile ui up -d --build` in `antasena-backend`.

## Status
Built: Data catalog (list, columns, lineage graph, drift, governance), ontology, glossary, domains and products, Jobs (with Airflow runs), read-only Morax declaration pages (Table definitions `/tables`, Data contracts `/contracts`, Data quality `/quality` with declared rules only and no results, Data privacy `/privacy`; backend branch `feat/readonly-specs-pages`), a session boundary with sign-in and refresh, a `/?auth_error=` page, the catalog Quality tab lists the contract's declared rules (never results), Lil Nurdin AI chat with citations, starter questions, an "Ask Lil Nurdin about this table" button, streamed answers when the server enables them (text is provisional until the final reply), opt-in read-only lookups in the person's own catalog and jobs (`lookup`, off by default, backend branch `feat/assistant-lookups`), a warning for table names it never read (`unverified_names`), a work bubble over the pet (phase only: thinking, answering, done, with Stop) while a question runs, copy-answer-with-sources, a helpful/not-helpful rating with fixed reasons (no free text; backend `assistant.feedback`) and a "What was shared" context panel (sources, dataset context sections, context SHA-256; links are same-origin app paths only, `src/lib/citations.ts`, `src/components/companion/context-panel.tsx`; backend branch `feat/assistant-context-knowledge`), and RECORD-ONLY workflow pages (job, metadata change, access request: save and read records, no approve or reject). Global search (Ctrl+K, `src/components/layout/global-search.tsx`) covers pages, datasets, jobs, contracts and glossary terms from the same GET endpoints; it fetches only when opened and stores nothing that is typed. Security headers with CSP and `/healthz` come from the app. Settings is a read-only "Profile & session" page (identity, sign-in mode, token end, permissions explained in words, namespaces); it saves nothing because the BFF has no user settings or notification preferences. Streams and Create stream stay disabled on purpose: Morax declares no stream spec. Merged 2026-11-04: intern PR #5 (contains #2 and #4; #3 is superseded) plus the fixes of the operator GO. What is still open or depends on others: `docs/DEPLOYMENT-BACKLOG.md` and `docs/handoff/2026-11-04-intern-next-steps.md`.

## UI building blocks
- Lists: `DataTable`/`SortableTh` (`src/components/ui/data-table.tsx`), `SearchBox`/`FilterSelect`/`ExamplesToggle` (`ui/filters.tsx`), `LoadError` (`ui/load-error.tsx`). Filters, sort and the open catalog tab live in the address (the catalog `database` filter is applied in the browser; the API has no such parameter). Counts in the catalog filters appear only when the catalog is complete.
- Reads used by more than one page are defined once in `src/lib/queries.ts` (60 s fresh), so pages and the search share one cache entry.
- Record ids (`database.table`) use `RecordName` (`ui/record-name.tsx`): the database is muted, the table name leads. In lists the link has class `record`; a record page uses `PageTitle record`. `DatasetLink` (`catalog/dataset-link.tsx`) links a dataset only when the catalog lists it.
- A wide table or code block goes in `ScrollArea` (`ui/scroll-area.tsx`), which is a keyboard stop only while it overflows. A 404 on a record page is `MissingRecord`, any other failure is `LoadError`. Render errors: `src/app/error.tsx`, `(app)/error.tsx`, `global-error.tsx`.
- One look (`src/app/globals.css`): one typeface, DM Sans; monospace only for code (SQL, YAML, JSON, cron). Text sizes 24 page title, 16 section title, 14 text and tables, 12 secondary. Use `.card`, `.notice`, `.btn` (`.btn-primary` for the one main action), `.field`, `.chip`, `.link` and `Tag` instead of new class lists; page sections are 16px apart and the description goes inside `PageTitle`. Labels are sentence case, never all caps. The sidebar is green in both themes and gold marks the current page. Cards have a border and no shadow.
- Flow diagrams (lineage, ontology map) share their motion through `src/components/ui/flow.tsx` (`Flow`, `FlowLine`, `useFlowBox`; styles under `.flow` in `globals.css`): arrival by distance, light in the direction of the data, the path through a box on hover or keyboard focus. The reader can pause it, reduced motion gets plain lines, and the caption says it shows direction, not live runs.
- A list returns to where it was left (scroll, focus) after Back or a "Back to …" link through `src/lib/list-place.ts`; `DataTable` does this itself. Text links use the `.link` class. The ontology page says "Nobody has declared" only for what a complete response shows is missing; unresolved or withheld is worded differently. Its map is laid out in `src/lib/entity-layout.ts`.
- Link an id only when it is known to exist (`JobDetailView`). Cron text comes from `src/lib/cron.ts`: it states no timezone and returns null rather than guess.

## Rules
- API base: `NEXT_PUBLIC_API_URL`, default EMPTY = same origin (`/api/...` behind the Ingress, decision A8). An absolute URL such as `http://localhost:18000` is for local development only. It is inlined at BUILD time (Docker build arg), not read at run time. Cookies: `same-origin` for the empty base, `include` for an absolute one.
- English UI text.
- Writes (BL-FE-9, amended 2026-11-04): GET for everything except the record-only workflow calls and logout, which go only through the BFF (`/api/v1/workflows/*`, `/api/auth/logout`), always with an Idempotency-Key (no CSRF token exists: the backend relies on `Sec-Fetch-Site: same-origin`). The UI never approves, rejects or applies anything: the real approval of a job or metadata change is the merge request in morax, access decisions are made in the rbac repository (IP-2). Workflows are RECORDS.
- Auth: the BFF sets an HttpOnly session cookie. No token in `localStorage`, `sessionStorage` or `NEXT_PUBLIC_*`. Auth route names live in one file, `src/lib/auth-routes.ts`, and are the names of the deployment guide phase-P-07 (`/api/auth/google/login`, `/api/auth/refresh`, `/api/auth/logout`, `/api/v1/me`). A 401 from any call triggers ONE refresh (single flight) and one retry, then revalidates the session; a failed background poll never unmounts the app or drops an unsaved draft. Logout is one direct POST.
- Contract: the `Session` and record types mirror the backend exactly (`/me` has `person_id`, `auth_mode`, `permissions`, `namespaces`; no `subject`, `grants`, `csrf`, `mode`). `src/lib/contract.test.ts` checks them against byte-exact copies of the backend fixtures in `src/test/contract/` (backend commit 8174524). A draft is sent with only the accepted keys (`DRAFT_KEYS`); records have no edit, expiry, history or validity.
- Local dev is same-origin only: `NEXT_PUBLIC_API_URL` empty plus `ANTASENA_DEV_API_PROXY` (see README). An absolute API URL is unsupported for mutations and login.
- The catalog engine is called **Durin** in the UI (D-M5), never "OpenMetadata". The API field name `openmetadata` is a backend contract and stays.
- Commit locally only; do not push unless the operator says so.

## Deployment

The deployment SSOT for this app is the repo `new-antasena-deployment` (namespace `antasena`, Helm chart,
phases P-00..P-14, one repo for the BFF and the UI). This repo stays application-only: no manifests here.
What the UI owes that repo is in `docs/`: `RELEASE-READINESS.md` (checklist for phase P-02, config contract)
and `DEPLOYMENT-BACKLOG.md` (code changes before each phase, BL-FE-1..9). Blockers: `docs/blocker/active/`.

- The UI is reached on one origin behind the Ingress: `/` is the UI, `/api` is the BFF, relative API URL, no CORS (decision A8). BL-FE-1 is done: the image builds with an empty `NEXT_PUBLIC_API_URL`.
- Security headers (CSP, nosniff, frame deny, referrer policy, permissions policy) are sent by `next.config.ts` through `src/lib/security-headers.ts` (decision D-OPEN-16). HSTS belongs to the Ingress. `/healthz` is the probe route (BL-FE-2).
- Images are deployed by digest from `harbor.cluster.local/antasena/antasena-ui`, never by tag.
- The rule "read-only against the API for now" was amended on 2026-11-04 (BL-FE-9, see Rules).
- Authority A6 (operator decision, 2026-11-03): the hub session (`new-airflow-deployment`) may write planning and SSOT
  docs in this repo. It does not edit application source, does not commit or push, and does not touch the cluster.
- Integration plan with morax, Durin and the BFF: `new-durin-deployment` `docs/planning/integration-plan-morax-antasena.md` (decision A7).