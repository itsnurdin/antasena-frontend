# BL-FE-8 — production build stops on the Next.js advisory check (next 16.4.1)

ID: BL-FE-8 (build half). Severity: HIGH, blocks the image build and the Sprint 1 exit line "Frontend production build and
required CI pass" (S1-F05). Detected: 2026-11-24, read-only audit from the Sprint 1 operator session (no code changed).
Who fixes: frontend owner. Blocks: every image build (CI and `Dockerfile` both run the build), so P-02 of
`new-antasena-deployment`.

## Symptom
At `b3bdbf2`, `NEXT_PUBLIC_API_URL= bun run build` compiled, printed the route table and wrote `.next/standalone/server.js`,
then exited rc 1 with `SecurityFatalError: Your version of Next.js is affected by a known security vulnerability` after
querying the npm advisory endpoint for `next` 16.4.1. Same run: `bun run check` 149 files clean, lint clean, typecheck rc 0,
`test:coverage` 358 passed / 1 skipped (91.8 % lines). Local toolchain was bun 1.4.2 / node 26 (repo expects bun 1.3.14 /
node 22): re-check on the pinned versions.

## Root cause (to confirm)
`package.json:22` pins `next` 16.4.1; npm lists patch releases 16.4.2 through 16.4.6 (`npm view next@">=16.4.1 <17" version`,
2026-11-24). The advisory that the check matched was not recorded in the run.

## Fix
1. Bump `next` (and `eslint-config-next` if pinned in lockstep) to the latest 16.4.x patch; update the lockfile.
2. Re-run `bun run check && bun run typecheck && bun run test:coverage && NEXT_PUBLIC_API_URL= bun run build` on bun 1.3.14 /
   node 22; expect build rc 0.
3. Re-run `container-review.yml` (read-only root smoke) on the new SHA and tick R-FE-12 on it.
4. Note for the runner (inference): a runner without npm egress may behave differently on this check; record what it does.

## Related gaps found by the same audit (not blockers of the build)
- 401/403 states: catalog list, governance, glossary and products have them with tests; **table detail**
  (`src/components/catalog/table-detail.tsx:245-256`), **lineage** (`src/components/catalog/lineage-tab.tsx:52`) and **ontology** (`src/components/ontology/ontology-view.tsx:66-70`) show
  a raw or generic error and have no 401/403 tests. The README open list (BL-FE-6) says "on every data page": correct it or
  close the gap.
- A BFF answer `auth_mode: "disabled"` shows the dev-preview banner instead of failing (`src/components/operations/session-boundary.tsx`): a backend
  misconfigured with auth off would not fail in the UI. Consider failing closed in production builds.
- PR refs #3 and #5 are superseded (`docs/DEPLOYMENT-BACKLOG.md:31`) and conflict with main: close them; hold #15 (cosmetic)
  until after Dec 2.

## Verification (closing)
`NEXT_PUBLIC_API_URL= bun run build; echo rc=$?` on bun 1.3.14 / node 22 -> `rc=0`, with the commit SHA recorded here.

## Resolution of the build half (2026-11-24)
- Fix: `next` 16.4.1 -> 16.4.6 (published 2026-11-09, latest 16.4.x), lockfile written by `oven/bun:1.3.14`, commit `21405f3`.
- Re-run on the pinned toolchain: `docker build --build-arg NEXT_PUBLIC_API_URL= .` (bun 1.3.14 deps stage,
  `node:22.23.5-slim` build + runtime; lint, types, tests + coverage and `next build` run inside the image build) -> rc 0.
- Image checks on the same build: trivy 0.57.1 `--severity HIGH,CRITICAL --ignore-unfixed` -> `Total: 0`; `--read-only --tmpfs /tmp`
  as `uid=10001(app)`: `/healthz /catalog /tables /glossary /login` 200, 5 security headers, `next` 16.4.6 in the image, npm absent,
  0 error lines in the log.
- Not done here: `container-review.yml` on GitHub for `21405f3` (R-FE-12 tick), and the runner note (step 4) waits for the
  first GitLab run. The file stays in `active/` for the related 401/403 and `auth_mode` gaps above.

## Resolution of the 401/403 gap (2026-11-24)
- Table detail, lineage and ontology now use `accessDeniedMessage` / `isRetryable` (`src/lib/access-error.ts`), the same
  wording as catalog and jobs: 403 = "Your current permissions do not allow access to ...", 401 = "Your session has expired.
  Sign in again to continue.", no retry button on either (raw server detail is not shown).
- Tests: two cases (401, 403) each in `table-detail.test.tsx`, `lineage-tab.test.tsx`, `ontology-view.test.tsx`.
- Re-run: `bun run check` 149 files clean, `bun run typecheck` rc 0, `bun run test:coverage` 364 passed / 1 skipped
  (was 358), lines 92.93 %.
- `auth_mode: "disabled"` fail-closed: resolved below.

## Resolution of the `auth_mode` gap (2026-11-24)
- Decision (Elaine Hsu, 2026-11-24): block unless the page host is local. One image still serves every environment, so the
  check is at runtime: `src/lib/local-host.ts` `isLocalHostname` (localhost, `*.localhost`, 127.0.0.0/8, ::1).
  `SessionBoundary` renders "Antasena is not available ... Sign-in is switched off on this server" and NO children when the
  session says `auth_mode: "disabled"` on any other host; local stack and e2e on localhost keep the dev-preview banner.
- Tests: `local-host.test.ts` (13 cases, including `localhost.example.com` and `127.0.0.1.example.com` refused) and two
  `session-boundary.test.tsx` cases (disabled on `antasena.cluster.local` = blocked, oidc there = normal).
- Re-run: check 151 files clean, typecheck rc 0, test:coverage 379 passed / 1 skipped, lines 92.89 %; image build rc 0,
  read-only container `/healthz /catalog /login` 200.

## Left in this file
- Run `container-review.yml` on GitHub for the current `main` and tick R-FE-12 on that SHA.
- Close superseded PRs #3 and #5 on GitHub; hold #15 until after 2 Dec (not done from here: no GitHub API use).
- Runner note (Fix step 4): record what the Next.js advisory check does on the GitLab runner at the first run.
