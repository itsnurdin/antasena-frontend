# antasena-frontend

Next.js 16 + React 19 UI for Antasena, a self-service data platform. Today it ships the Data catalog (table list, columns, lineage graph, drift, governance). It only reads from `antasena-backend`; it has no server-side logic of its own.

## Run with the whole stack (Docker only)

The full local stack (morax specs, ClickHouse, Airflow, backend, this UI) is driven from the backend repo. From `antasena-backend`:

    docker compose --profile ui up -d --build

Then open http://localhost:3000/catalog. See the `antasena-backend` README for the prerequisites (the morax repo cloned beside the app repos) and the other profiles.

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

`next.config.ts` sets `output: "standalone"`. The multi-stage `Dockerfile` installs with `bun install --frozen-lockfile`, builds with Node (`next build`; Bun's runtime crashed with SIGILL in Docker Desktop), and runs `node server.js` on `node:22.20-slim` as the non-root uid 10001. It listens on `0.0.0.0:3000` and has a Node-based health check on `/`. The command sets `HOSTNAME=0.0.0.0` itself, because Kubernetes overrides a `HOSTNAME` image variable with the pod name and the standalone server binds to it.

    docker build -t antasena-frontend --build-arg NEXT_PUBLIC_API_URL=http://localhost:18000 .
    docker run --rm -p 3000:3000 antasena-frontend

### NEXT_PUBLIC_API_URL is a build-time value

`NEXT_PUBLIC_API_URL` is read in `src/lib/api.ts` and Next.js inlines it into the client JavaScript during `next build`. Setting it as a container environment variable at run time has no effect on the browser code. The image therefore carries one fixed API URL, chosen with the `NEXT_PUBLIC_API_URL` build argument. The argument is required: the build fails without it, so an image can never silently call the visitor's own localhost.

The URL is also called from the user's browser, not from the container, so it must be an address the browser can reach.

What this means for Kubernetes is a decision for the deployment phase. Nothing below is implemented:

- One image per environment: build with that environment's public API URL. Simple, but the image is not promotable unchanged from staging to production.
- One origin: serve the frontend and the API behind the same ingress host (for example the API under `/api`), make the URL relative or empty, and build one image for all environments. This needs a small change in `src/lib/api.ts` and an ingress route, and it avoids CORS.

## Configuration

| Variable | When | Default |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | Build time (inlined) | `http://localhost:18000` |
| `PORT`, `HOSTNAME` | Run time (standalone server) | `3000`, `0.0.0.0` in the image |

## Ontology and enhanced catalog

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

### Phase 2 operational records

Routes `/jobs/new`, `/changes`, `/access/request`, `/metadata/change`, `/access/roles` and
`/access/audit` connect to authenticated record-only APIs. Job schemas/task options are read from the
configured Morax checkout; complete JSON and text assets can be edited and YAML reviewed. Approval
never deploys a job, grants access or publishes metadata. Missing datasets and sources stay unavailable.

The application shell checks the backend session, provides organizational sign-in and local logout,
and hides protected children on missing/expired/unavailable identity. Cookies are HTTP-only; requests
use browser credentials and a server session CSRF token, never a NEXT_PUBLIC bearer token. Namespace
permissions are enforced by the backend; disabled UI buttons are an aid, not authorization.

Use an approved HTTPS frontend/API topology. `NEXT_PUBLIC_API_URL=/` explicitly selects a same-origin
reverse proxy (`/api/*` and `/auth/*` to backend); an absolute approved API origin is also supported.
See backend `docs/phase2-operational-mvp.md` for IdP registration, policy import, private persistent
storage and workflow enablement. No organization roles, IdP URL, actual grants or runtime metrics are
invented. Provider/metadata validation currently uses explicitly labeled fixtures or source preview.
The remote image build runs check, typecheck and tests before production compilation.
