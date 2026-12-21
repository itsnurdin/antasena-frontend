# antasena-frontend

Optional companion: [Lil Nurdin, the DCI hoodie hamster and local guide](docs/LIL-NURDIN.md).
Click the pet for built-in page help, catalog explanations and contextual navigation without
sign-in or AI credentials. AI chat is a separate, explicit choice; real AI stays disabled
until the backend is configured.

Next.js 16 + React 19 UI for Antasena, a self-service data platform. Catalog and job data come
from `antasena-backend`. Companion questions and record-only workflow calls also go through
the BFF; the UI does not execute platform actions or connect directly to model providers.

## Run with the whole stack (Docker only)

The full local stack (morax specs, ClickHouse, Airflow, backend, this UI) is driven from the backend repo. From `antasena-backend`:

    docker compose --profile ui up -d --build

Then open http://localhost:3000/catalog. See the `antasena-backend` README for the prerequisites (the morax repo cloned beside the app repos) and the other profiles.

Local Compose builds leave `NEXT_PUBLIC_API_URL` empty and explicitly set the build argument
`ANTASENA_LOCAL_API_PROXY=http://api:8000`. The standalone UI forwards `/api/*` through the
Compose network, so browser reads and POSTs use one origin. Release builds omit this argument.
Only loopback hosts and the Compose `api` host are accepted for this local proxy.
Google is unnecessary for the default read-only local preview; workflow saving and AI chat stay off.

For real local integration checks on Windows:

```powershell
$env:ANTASENA_E2E_BASE_URL='http://localhost:3000'
$env:ANTASENA_LOCAL_STACK_E2E='1'
bun.cmd run test:e2e -- e2e/local-stack.spec.ts
```

This suite reads real catalog/job data and existing Airflow history, exercises desktop/mobile
catalog navigation, and checks unavailable-feature messages. It never triggers a pipeline.
Unit tests use happy-dom in-memory storage, including under Node 26.

## Run it alone

Needs `antasena-backend` reachable (default `http://localhost:18000`).

    bun install
    cp .env.example .env.local
    bun run dev      # http://localhost:3000/catalog

## Scripts

| Command | What it does |
|---|---|
| `bun run dev` | Dev server with Turbopack on port 3000 |
| `bun run build` / `bun run start` | Production build / start (the Docker image uses the standalone output instead, see below) |
| `bun run test` | Vitest (happy-dom) |
| `bun run typecheck` | `tsc --noEmit` |
| `bun run check` | Biome lint + format check on `./src` |
| `bun run format` | Biome format write |

## Docker image

`next.config.ts` sets `output: "standalone"`. The multi-stage `Dockerfile` installs with `bun install --frozen-lockfile`, builds with Node (`next build`; Bun's runtime crashed with SIGILL in Docker Desktop), and runs `node server.js` on `node:22.23.5-slim` as the non-root uid 10001. It listens on `0.0.0.0:3000` and has a Node-based health check on `/healthz`. The command sets `HOSTNAME=0.0.0.0` itself, because Kubernetes overrides a `HOSTNAME` image variable with the pod name and the standalone server binds to it.

    docker build -t antasena-frontend .
    docker run --rm -p 3000:3000 antasena-frontend

The release image is built WITHOUT an API URL (empty `NEXT_PUBLIC_API_URL`): the browser calls the same origin. For a local image that must reach a backend on your machine, pass `--build-arg NEXT_PUBLIC_API_URL=http://localhost:18000`; that image is never released.

### NEXT_PUBLIC_API_URL is a build-time value, and empty by default

`NEXT_PUBLIC_API_URL` is read in `src/lib/api.ts` and Next.js inlines it into the client JavaScript during `next build`. Setting it as a container environment variable at run time has no effect on the browser code.

The default is EMPTY: the browser calls the same origin (`/api/v1/...`). That is decision A8: the UI and the BFF sit behind one Ingress host (`/` is the UI, `/api` is the BFF), there is no CORS, and ONE image serves every environment. The source has no `localhost` fallback, so an image built without the argument can never call the visitor's own machine. `NEXT_PUBLIC_API_URL=/` also means same origin. A non-empty absolute value (for example `http://localhost:18000`) is for local development; the browser then needs CORS on that backend and cookies are sent with `credentials: "include"`.
## Configuration

| Variable | When | Default |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | Build time (inlined) | empty = same origin (release); `http://localhost:18000` only for local dev |
| `PORT`, `HOSTNAME` | Run time (standalone server) | `3000`, `0.0.0.0` in the image |

## Ontology and enhanced catalog

Workspace navigation includes `/home` and `/guidelines`. Home (which absorbed the old
`/overview`, now a redirect) reads the
existing catalog and job APIs, excludes examples by default and preserves each source's
loading, empty, failure and retry states independently. Counts describe definitions visible
to the session; they are not quality scores, execution status or access grants.

`/runs` shows real Airflow history across known jobs the session can read, using the
backend's bounded `/api/v1/runs` endpoint. Empty filtered windows can still have a Next
page. New runs can shift offset pagination; at the browsing cap, open a job's own history.
The existing Airflow feature flag controls availability. The UI never triggers a run.

The catalog now has Overview, Columns, Lineage, ERD (Ontology), Quality, Drift, Governance,
Usage and Access tabs. Existing search, tier, PII, federated and example filters remain.
Tabs support arrow keys, Home and End. Ontology nodes are keyboard-selectable buttons;
wide graphs and tables scroll horizontally on small screens.

`/ontology?domain=facility&entity=facility.Site` selects a declared domain/entity.
Canonical and representation links open `/catalog?table=database.table`; the ERD links back
to the ontology. Business relationships remain distinct from transformation lineage.
Only Durin-validated edges are drawn; unresolved declarations stay visible in the table.

The UI consumes the backend's additive typed metadata endpoints through `metadataApi`.
There are no ontology definitions or compiler rules embedded in the application. Fixtures
exist only in tests. Missing definitions, compiler support, API errors and invalid metadata
have explicit states. Quality results, usage and access integrations remain not configured;
quality checks and freshness SLAs, when declared, describe intent rather than measurements.
The backend needs an ontology-capable Durin connector; see its `docs/ontology-api.md`.

Validation uses `bun run check`, `bun run typecheck` and `bun run test --maxWorkers=1`.
These commands do not start Docker or the full development stack.

`/glossary?term=business.incident` provides searchable declared terms, synonyms, definitions
and linked datasets. `/products` groups declared product assets and consumers with domain
ownership and stewardship. Both are read-only views over the same normalized metadata;
proposal workflows, approvals and product authoring are deferred.

### Durin connector and optional OpenMetadata enrichment

The paired backend now installs a commit-pinned Durin compiler dependency and accepts a
read-only Morax checkout without a PYTHONPATH override. Runtime pages use only backend APIs;
no mock data is loaded by application code. Current Morax has no approved ontology or glossary
declarations, so populated semantic views remain fixture-validated; the real checkout correctly
reports not configured. See the backend's `docs/ontology-api.md` for source and deployment setup.

The earlier OpenMetadata catalog UI is reconciled into Governance alongside Morax fields.
`openmetadata` is optional/nullable for compatibility with older API responses. Remote descriptions,
owners and tags are displayed separately and never replace Morax ontology definitions or joins.
The backend remote adapter is disabled by default, GET-only and independently failure-tolerant.

Production build verified with `node --max-old-space-size=1536 node_modules/next/dist/bin/next
build --webpack`; `experimental.cpus: 1` bounds build workers. This does not run Docker or the
application stack. A successful build does not establish live metadata-service connectivity or
mobile-browser validation.


### Coordinated Facility end-to-end verification

The actual Morax pilot declaration is now rendered through a running local FastAPI service and
this production-built Next application, rather than a mocked browser API. `review_status` is an
optional additive API field; current unapproved metadata is explicitly labeled draft. Missing
entity kind is labeled not declared, rather than assuming a concept/fact classification. Composite
keys wrap within graph nodes. `src/test/facility-metadata.json` is a test-only captured normalized
response from the real declaration; application pages never import it.

Use the paired backend runbook `docs/facility-read-only-demo.md` and current feature-branch lockfile.
The explicit demo factory disables catalog live enrichment; no ClickHouse/OpenMetadata/Docker
service is needed. It reads the actual Morax checkout. The local inventory service used to test
GET-only comparison is separately labeled fixture inventory, not a real OpenMetadata deployment.

Basic responsive checks used a 390px iframe and keyboard tab navigation; real devices and a full
accessibility audit remain outstanding. Domain-owner approval, real resource readiness and live
metadata-service version/identity/auth validation are still required. No joins, alternate
representations, terms or products are manufactured to make the demonstration look populated.

### Phase 2 operational records (record-only)

Routes `/jobs/new`, `/changes`, `/access/request`, `/metadata/change`, `/access/roles` and
`/access/audit` connect to authenticated APIs that keep RECORDS. Job schemas/task options are read from the
configured Morax checkout; complete JSON and text assets can be edited and YAML reviewed. The UI has
no approve, reject or submit button: the real approval of a job or metadata change is the merge request
in morax (a maintainer reviews and merges it), and access decisions are made in the rbac repository.
A saved record never deploys a job, grants access or publishes metadata. Missing datasets and sources stay unavailable.

### Sign-in, session and auth routes

The application shell checks the backend session, provides organizational sign-in and logout. It blocks
the app only while there is no session answer yet. After the first answer, a failed background poll (503,
network error, a real 401) keeps the page and any unsaved draft, and shows a banner; on a 401 the banner
offers "Sign in again" in a new tab. A 401 from any API call revalidates the session at once. The return
path sent to login is internal-only (`src/lib/auth-routes.ts`). Cookies are HTTP-only; requests use the
session cookie and an Idempotency-Key (there is no CSRF token: the backend accepts a POST only with `Sec-Fetch-Site: same-origin`), never a NEXT_PUBLIC bearer token and nothing in
`localStorage`. Namespace permissions are enforced by the backend; disabled UI buttons are an aid, not authorization.

Auth routes (the names of the deployment guide phase-P-07, all under `/api`): `GET /api/v1/me` (session),
`/api/auth/google/login` (browser navigation, `?next=<internal path, max 512 characters, never /api/...>`),
`/api/auth/google/callback` (BFF side), `POST /api/auth/refresh`, `POST /api/auth/logout`.

`GET /api/v1/me` returns `{person_id, email, display_name, permissions[], namespaces[], access_expires_at, auth_mode, workflows_enabled}`.
The UI types mirror it exactly and `src/lib/contract.test.ts` checks them against COPIES of the backend's
pinned fixtures (`src/test/contract/`, backend commit 8174524, see `SOURCE.md` there).

Refresh: the access cookie lives 15 minutes. On a 401 from ANY call the UI sends `POST /api/auth/refresh` ONCE
(concurrent 401s share that one request, because the refresh token rotates and a reuse revokes the session),
then retries the call once. If the refresh cannot renew the session the sign-in banner appears. Logout is one
direct `POST /api/auth/logout` (it works with an expired access token).

A failed browser login comes back as `/?auth_error=<not_permitted|cancelled|invalid|state|rate_limited|unavailable>`;
the home page shows a message for the code (with a wait hint for `rate_limited`) and a "Try signing in again" link.

Local development: the release topology is ONE origin. An absolute `NEXT_PUBLIC_API_URL` is a different origin and is
NOT supported for mutations or login (the backend refuses a cross-origin POST; the login callback redirects to the API
port). Leave it empty and set `ANTASENA_DEV_API_PROXY=http://localhost:18000` in `.env.local`: `next dev` then forwards
`/api/*` to the backend (UNVERIFIED with a real Google client; its redirect URI must be
`http://localhost:3000/api/auth/google/callback`).
Idempotency keys use `crypto.randomUUID`, with a `getRandomValues` fallback, because the former exists
only on HTTPS or localhost. Use HTTPS anyway for any real deployment.

### Release endpoints and headers

`GET /healthz` answers `{"status":"ok"}` (probe target, no session, no redirect). `next.config.ts` sends
`Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` and
`Permissions-Policy` for every route (`src/lib/security-headers.ts`, decision D-OPEN-16); HSTS is the
Ingress'. The CSP is same-origin only (`connect-src 'self'`); `script-src` AND `style-src` still allow `'unsafe-inline'`
because Next.js emits inline bootstrap scripts, a nonce-based policy is an open item (BL-FE-3).

Use an approved HTTPS frontend/API topology. See backend `docs/phase2-operational-mvp.md` for IdP
registration, policy import, private persistent storage and workflow enablement. No organization roles,
IdP URL, actual grants or runtime metrics are invented. Provider/metadata validation currently uses
explicitly labeled fixtures or source preview. The remote image build runs check, typecheck and tests
before production compilation.
