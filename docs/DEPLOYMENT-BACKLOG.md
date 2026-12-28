# Deployment backlog: antasena-frontend

Status date: 2026-11-04. Statuses are in the section "Status after the merge of PR #5" below; the item texts keep their 2026-11-03 wording as the record of why. Nothing is deployed.
These are the code and repo changes the UI must make before each deploy phase of
`new-antasena-deployment` (phases P-00..P-14). This file is a docs-only record written by the hub session
(decision A6). The repo owner decides, orders and implements; the hub session does not edit source.

Each item: why, change, acceptance test, blocking phase. File:line citations point at the code as of
2026-11-03 (HEAD `6094aac`). "UNVERIFIED" = reasoning from code, not a run.

## Summary table

| ID | Title | Blocks | Size |
|---|---|---|---|
| BL-FE-1 | Relative API URL, `NEXT_PUBLIC_API_URL` optional (decision A8) | P-02, P-08 | S |
| BL-FE-2 | `/healthz` route | P-02 (route exists, checklist P-02.6), P-06 (probes use it) | S |
| BL-FE-3 | Security headers and CSP in `next.config.ts` | P-08 | M |
| BL-FE-4 | Self-host fonts (air-gapped build) | P-02 | S |
| BL-FE-5 | `readOnlyRootFilesystem` compatibility (`/tmp`, `.next/cache`) | P-02 (read-only run of the UI image, checklist P-02.9), P-06 (cluster) | S |
| BL-FE-6 | Auth-aware fetch: credentials, 401 redirect to `/login`, login page | P-07 | M |
| BL-FE-7 | Component, API-client and e2e tests, coverage gate | P-02, P-10 | M |
| BL-FE-8 | CI pipeline, digest-pinned and mirrored base images, labels | P-02 | M |
| BL-FE-9 | Owner amends the "read-only for now" rule when writes start | P-13 | S (decision) |

Phase order for the code (aligned with `new-antasena-deployment` `docs/DEPLOYMENT-CHECKLIST.md`: P-02.5 relative URL, P-02.6 `/healthz`, P-02.9 read-only run, P-02.14 fonts): BL-FE-1, 2, 4, 5, 7, 8 (P-02; items 2 and 5 are re-checked live in P-06) then 6 (P-07) then 3 (P-08).
BL-FE-3 (CSP) is easiest to get right once BL-FE-4 (no external fonts) and BL-FE-6 (login page) exist, so schedule it last before P-08.


## Status after the merge of PR #5 (2026-11-04)

PR #5 (which contains #2 and #4; #3 is superseded) was merged on `main` with fixes. Gate on the VM: install, lint, check, typecheck, test (17 files, 128 tests), build, also with an empty `NEXT_PUBLIC_API_URL`.

| ID | Status | What was delivered, what stays open |
|---|---|---|
| BL-FE-1 | DONE | `API_URL` defaults to `""` (`normalizeApiUrl`, tested); Dockerfile accepts an empty value; `.env.example`, README, CLAUDE.md and RELEASE-READINESS (R-FE-9, R-FE-10) updated together. Cookies: `same-origin` for the empty base, `include` only for an absolute dev URL. Open: the `docker build` itself with the empty argument (R-FE-10) was not run, the GitHub workflow does it. |
| BL-FE-2 | DONE | `src/app/healthz/route.ts` (200 `{"status":"ok"}`, no store), Docker HEALTHCHECK uses it, checked on a running standalone server (R-FE-13). |
| BL-FE-3 | OPEN (P-08) | Headers from the app via `next.config.ts` + `src/lib/security-headers.ts` (CSP, nosniff, frame DENY, referrer, permissions), unit-tested and curled on the standalone server (R-FE-14). OPEN: `script-src` AND `style-src` still have `'unsafe-inline'` (Next.js inline bootstrap scripts, inline styles); a nonce policy needs per-request rendering (proxy/middleware) and a report-only phase and a configured report receiver. The Playwright "Refused to" check exists since 2026-12-23 (`e2e/security-policy.spec.ts`). ACCEPTED for the 2026-12-02 gate only (Sprint 1 operator, 2026-11-25); re-decide before the 2026-12-14 release. |
| BL-FE-4 | DONE (2026-11-18) | Fonts load through `next/font/local` from files in the repo; `src/lib/offline-assets.test.ts` fails if `next/font/google` comes back. The air-gapped `docker build` itself is still not run here. |
| BL-FE-5 | OPEN | Remote review smoke now checks /catalog on a read-only root. Record the result on the final SHA. |
| BL-FE-6 | PARTLY DONE | Done: session boundary that never unmounts the app on a failed poll (draft kept); on a 401 ONE refresh (single flight, `POST /api/auth/refresh`) and one retry, then the sign-in banner; direct logout; the `Session` type is the real `/me` shape, pinned by a contract test on copies of the backend fixtures (backend 8174524); `/?auth_error=<code>` page with a message per code; sign-in link with an internal-only return path (max 512, never /api); route names of the guide phase-P-07 in one file (`src/lib/auth-routes.ts`); no token in storage. Done since: a dedicated `/login` page (`src/app/login/page.tsx`) and, on 2026-11-23, distinct 401/403 states on the catalog and jobs pages (`src/lib/access-error.ts`; governance and metadata pages already had them). OPEN: everything that needs the real backend (P-07): the shape of `GET /api/v1/me` and the `next` parameter are now confirmed by the backend contract (8174524) but not exercised against a live login. |
| BL-FE-7 | PARTLY DONE | 2026-11-18: 300 tests in 43 files. The coverage provider (v8) and thresholds (lines 80, statements 80, branches 70) are configured and pass: statements 90.27, branches 82.66, functions 86.21, lines 91.47 (`bun run test:coverage`). Playwright specs exist under `e2e/` (local-chat and stack specs) but are not part of CI here. `catalog-view.tsx` (88 % lines), `entity-graph.tsx` (100 %) are covered indirectly; they have no dedicated test file. OPEN: the e2e run on the cluster VM. |
| BL-FE-8 | OPEN | GitLab validate-ui and authorized mirror evidence remain open. The review Dockerfile has base digests and OCI labels. The GitHub workflow `container-review.yml` was adapted (empty API URL, probes `/healthz` and the CSP header, push on `main`). |
| BL-FE-9 | DONE | `CLAUDE.md` rule amended 2026-11-04 (GET plus record-only workflow calls and logout, always through the BFF; POSTs carry an Idempotency-Key, there is no CSRF token; no approve, reject, submit or edit in the UI). |

Decisions implemented with this merge: IP-4 (auth under `/api/auth/*`, names of the guide phase-P-07), A8 (relative base), IP-2 (workflows are records only: the real approval of a job or metadata change is the merge request in morax, access decisions are made in the rbac repository), D-M5 (the UI says Durin, not OpenMetadata), D-OPEN-16 (headers from the app). The next work for the intern is in `handoff/2026-11-04-intern-next-steps.md`.
---

## BL-FE-1 Relative API URL, `NEXT_PUBLIC_API_URL` optional

- **Why.** Decision A8: one origin behind the Ingress, `/` to the UI, `/api` to the BFF, one image for all environments, no CORS.
  Today the browser bundle calls `${API_URL}${path}` with `API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:18000"` (`src/lib/api.ts:3,28`).
  All request paths already start with `/api/v1/catalog/...` (`src/lib/api.ts:46,55,57`), so an empty base is enough. Three things stand in the way:
  1. The `??` fallback: when the variable is unset the build compiles in `http://localhost:18000`, which would make a production page call the visitor's own machine.
  2. The Dockerfile refuses an empty value: `RUN test -n "$NEXT_PUBLIC_API_URL" || (echo ... exit 1)` (`Dockerfile:22`), and the comment at `:14-16` says "No default on purpose".
  3. A value of `/` is a trap: `"/" + "/api/v1/..."` is `//api/v1/...`, a protocol-relative URL to host `api`. The base must be empty, with any trailing slash stripped.
- **Change.** In `src/lib/api.ts`: `export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "")`. Local development keeps working through `.env.local` (copy of `.env.example`, `NEXT_PUBLIC_API_URL=http://localhost:18000`)
  or the compose `--profile ui` build arg. In the Dockerfile replace the `test -n` guard with a guard that rejects only a value that contains a host without a scheme or ends with `/`, and allows empty; update the comment and README.md:39-48 and CLAUDE.md:16 to say "relative by default".
- **Acceptance test.** (1) Unit test of `API_URL`: unset gives `""`, `http://x/` gives `http://x`. (2) `docker build --build-arg NEXT_PUBLIC_API_URL= .` exits 0. (3) `grep -R "localhost:18000" .next/static | wc -l` → `0` on a release build. (4) In the browser (or a Playwright test) with the BFF behind the same origin, the network tab shows requests to `/api/v1/catalog/tables` with no CORS preflight.
- **Blocks.** P-02 (R-FE-9, R-FE-10, R-FE-20) and P-08 (single-origin routing).

## BL-FE-2 `/healthz` route

- **Why.** There is no dedicated health route. The Docker HEALTHCHECK hits `/` (`Dockerfile:45-46`), which redirects to `/catalog` (`src/app/page.tsx:3-5`). Kubernetes probes should hit a route that does no redirect and no rendering.
- **Change.** Add `src/app/healthz/route.ts` returning `Response.json({ status: "ok" })`, always dynamic, no auth, no BFF call (a BFF outage must not restart the UI pod). Point the Docker HEALTHCHECK at it. The Ingress must not need to expose it; probes use the pod IP.
- **Acceptance test.** `curl -s -i localhost:3000/healthz` → `HTTP/1.1 200` with body `{"status":"ok"}`; a vitest test imports the route handler and asserts status 200 and the body; `docker inspect --format '{{json .State.Health.Status}}' <container>` → `"healthy"`.
- **Blocks.** P-02 (checklist P-02.6: the route exists in the released image) and P-06 (probes use it).

## BL-FE-3 Security headers and CSP in `next.config.ts`

- **Why.** `next.config.ts:3-7` sets only `reactStrictMode` and `output: "standalone"`; no headers. Before the Ingress is created (P-08) the UI must send `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` (or CSP `frame-ancestors 'none'`),
  `Referrer-Policy: strict-origin-when-cross-origin` and a `Permissions-Policy`. HSTS is set at the Ingress (P-08), not here. With A8 the API is same-origin, so `connect-src 'self'` is enough; no external font host once BL-FE-4 is done.
  Pitfalls (UNVERIFIED, must be tested): `next-themes` injects an inline script (`src/providers/providers.tsx:17-22`), which needs a nonce or hash under a strict `script-src`; `@xyflow/react` (lineage graph) applies inline styles, which may need `style-src 'unsafe-inline'`.
- **Change.** `async headers()` in `next.config.ts` for the static headers; a nonce-based CSP in middleware (or hashes) for scripts if the inline theme script is kept. Keep the CSP in one place and document each directive. Ship it in report-only mode first (`Content-Security-Policy-Report-Only`) and switch to enforcing after a clean e2e run.
- **Acceptance test.** `curl -sI localhost:3000/catalog | grep -iE 'content-security-policy|x-content-type-options|x-frame-options|referrer-policy|permissions-policy'` → 5 lines. A Playwright test loads `/catalog`, opens a table and the lineage graph and fails on any console message matching "Refused to".
  `curl -s localhost:3000/catalog | grep -c 'fonts.googleapis.com'` → `0`.
- **Blocks.** P-08 (also R-FE-14).

## BL-FE-4 Self-host fonts (air-gapped build)

- **Why.** `src/app/layout.tsx:2-13` imports Figtree, DM Sans and JetBrains Mono from `next/font/google`. `next build` downloads them from Google at build time, so a build runner without internet fails (the in-cluster GitLab runner's egress is owned by PARENT and is not assumed). Runtime is unaffected because Next self-hosts the downloaded files, but the build is not reproducible offline.
- **Change.** Commit the woff2 files (all three families are SIL OFL) under `src/fonts/` and use `next/font/local` with the same CSS variables (`--font-figtree`, `--font-dm-sans`, `--font-jetbrains`) so no stylesheet changes. Add a `src/fonts/LICENSE.md`.
- **Acceptance test.** `docker build --network none --build-arg NEXT_PUBLIC_API_URL= .` after dependencies are installed in a prior stage (or on a runner with Google blocked) → exit 0; `grep -R "fonts.gstatic.com\|fonts.googleapis.com" .next | wc -l` → `0`; the catalog page renders with the same fonts (visual check or a Playwright screenshot diff).
- **Status.** Fonts are committed under `src/fonts/` (now Inter and JetBrains Mono, see `SOURCES.json`).
- **Blocks.** P-02 (R-FE-8).

## BL-FE-5 `readOnlyRootFilesystem` compatibility

- **Why.** The chart runs the pod with `readOnlyRootFilesystem: true`, drop ALL, seccomp RuntimeDefault, non-root uid 10001 (the image already uses uid 10001, `Dockerfile:33-34,42`). A Next.js standalone server can write to `.next/cache` (data cache, image optimization) under the app directory, which is owned by uid 10001 but would be read-only. The app has no `next/image` use and no ISR (`src/` has no `revalidate`, no `<Image>`); whether the server still tries to write is UNVERIFIED.
- **Change.** Prove it with R-FE-12 and, if a write happens, set `images: { unoptimized: true }` and/or tell the chart to mount an emptyDir at `/app/.next/cache` and `/tmp`. Document the exact writable paths in `RELEASE-READINESS.md` section 3 so the chart and the image agree.
- **Acceptance test.** `docker run --rm --read-only --tmpfs /tmp -p 13000:3000 antasena-ui:local`, then exercise `/catalog`, a table detail and the lineage graph (a Playwright run pointed at the container) → HTTP 200 everywhere and no `EROFS` in `docker logs`. In P-06: `kubectl get pod -n antasena -l app.kubernetes.io/name=antasena-ui -o jsonpath='{.items[0].spec.containers[0].securityContext.readOnlyRootFilesystem}'` → `true` and the pod is Ready.
- **Blocks.** P-02 (checklist P-02.9: the `docker run --read-only` test of the UI image) and P-06 (cluster).

## BL-FE-6 Auth-aware fetch: credentials, 401 redirect to `/login`, login page

- **Why.** Today `fetch` sends only `Accept` and handles every non-2xx as a generic `ApiError` (`src/lib/api.ts:27-42`); the catalog screen shows "Could not reach the Antasena API" for any error (`src/components/catalog/catalog-view.tsx:126-128`). When the BFF enforces Google SSO (backend BL-BE-6, phase P-07) a missing or expired session returns 401 and the user must be sent to log in, not shown a network error.
  The session cookie is set by the BFF and is `HttpOnly`; the UI never reads or stores a token (no `localStorage`; a search of `src/` found none). With a single origin the browser sends the cookie on same-origin calls, but an explicit `credentials: "same-origin"` documents the intent and survives a later change.
- **Change.** In `src/lib/api.ts`: set `credentials: "same-origin"`; on `401` redirect to `/login?return=<current path>` (the BFF validates the return URL as same-site only; the UI sends only a relative path); on `403` show a clear "no access" state, not the generic error; for any non-GET call (none today) send the CSRF token the BFF provides in the header it defines.
  Add `src/app/login/page.tsx` (a button that navigates the browser to the BFF login URL, never a form that posts credentials), a `useMe()` query for the user menu, and a logout action. Add a distinct error state for 401 and 403 in `catalog-view.tsx`. Backend contract paths are PROPOSED until BL-BE-6 pins them.
- **Acceptance test.** Unit tests for `get()` with a mocked `fetch`: 401 triggers a redirect to `/login?return=%2Fcatalog`; 403 throws an `ApiError` with status 403 and is rendered as "no access"; the request init includes `credentials: "same-origin"`. Playwright (with the BFF mocked or a scratch BFF): an unauthenticated visit to `/catalog` ends on `/login`; after login the user returns to `/catalog`; logout returns to `/login`; the return value `//evil.example` is ignored.
- **Blocks.** P-07.

## BL-FE-7 Component, API-client and e2e tests, coverage gate

- **Why.** One test file exists (`src/lib/lineage-layout.test.ts`, 6 tests). No component tests, no API-client tests, no e2e, no coverage provider or threshold (`vitest.config.ts:8`, `package.json:25-38`). `@testing-library/react`, `jest-dom` and `happy-dom` are installed but unused. P-02 and P-10 need numbers.
- **Change.** Add `@vitest/coverage-v8` and thresholds in `vitest.config.ts` (80 % lines and statements, 70 % branches on `src/lib` and `src/components`). Add tests for: `buildQuery` and `get()` error mapping (`src/lib/api.ts:17-42`), `ApiError`, the catalog list and filter behaviour, table detail rendering (drift states, PII badge), `format.ts`. Add Playwright (`@playwright/test`), a `playwright.config.ts` that starts the standalone server, and 5 flows (list, filter/search, detail, lineage graph, unauthenticated redirect once BL-FE-6 exists) with the BFF mocked at the network layer.
- **Acceptance test.** `bunx vitest run --coverage` exits 0 and prints coverage above the thresholds; `bunx playwright test` prints `5 passed` (or more); both run in CI (BL-FE-8). Mutation sanity: deleting the 401 branch from `api.ts` makes at least one test fail.
- **Blocks.** P-02 (R-FE-4, R-FE-5, R-FE-6) and P-10 (T4 e2e).

## BL-FE-8 CI pipeline, digest-pinned and mirrored base images, labels

- **Why.** No CI exists (no `.gitlab-ci.yml`, no `.github/`). The image is built by kaniko in the in-cluster GitLab from a mirror (today the remote is GitHub `nurdins-dci/antasena-frontend`).
  Build-time inputs in the Dockerfile: `FROM oven/bun:1.3.14` (`:4`), `FROM node:22.20-slim` twice (`:12,27`), all tag-only and pulled from Docker Hub, which the runner may not reach; `bun install --frozen-lockfile` (`:7`) downloads packages from the npm registry (runner egress or a Harbor/npm proxy is UNVERIFIED); no OCI labels.
- **Change.** `ARG BUN_IMAGE`, `ARG NODE_IMAGE` with defaults (the Harbor proxy-cache paths and digests are passed by CI). OCI labels (`revision`, `version`, `source`). `.gitlab-ci.yml` stages: install and check (biome, tsc), test (vitest with coverage, Playwright), secret-scan (gitleaks), build (kaniko with `--digest-file`, `NEXT_PUBLIC_API_URL` empty), scan (Trivy plus SBOM artifact). No deploy stage: deploy lives in `new-antasena-deployment`.
- **Acceptance test.** A pipeline on a branch is green; artifacts hold `digest.txt` and `sbom-antasena-ui.cdx.json`; `skopeo inspect docker://harbor.cluster.local/antasena/antasena-ui@sha256:<digest> | jq -r '.Labels["org.opencontainers.image.revision"]'` equals the commit SHA; the build works with the base images pulled only from Harbor.
- **Blocks.** P-02 (R-FE-16, R-FE-18, R-FE-19).

## BL-FE-9 Owner amends the "read-only for now" rule when writes start

- **Why.** `CLAUDE.md:17` says "Read-only against the API for now." Login (P-07) and authoring (P-13: Create job, Table definitions, Change requests) add POST calls. A rule that contradicts the code is a second source of truth.
- **Change (owner decision, then a small `CLAUDE.md` edit).** Replace it with: "GET only until P-07; after that, writes go only through the BFF endpoints listed in the deployment repo, always with the CSRF header." Also update `CLAUDE.md:16` for the relative API URL (BL-FE-1).
- **Acceptance test.** `CLAUDE.md` rules match `src/lib/api.ts`; a test asserts that no call other than GET is made before login exists.
- **Blocks.** P-13 (and the wording for P-07).

---

## Definition of done for the backlog

An item is done when its acceptance test passes in CI, the matching R-FE box in `RELEASE-READINESS.md` is `[x]`, and `new-antasena-deployment` records the digest of the release that contains it.
The owner commits locally and decides when to push (`CLAUDE.md:18`).

### P-02 follow-up (2026-11-06)

See [release evidence](test-reports/p02-release-evidence-2026-11-06.md). The GitHub checks do not establish mirrored GitLab or air-gapped build readiness.
