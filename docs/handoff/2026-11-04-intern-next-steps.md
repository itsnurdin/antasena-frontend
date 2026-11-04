# Handoff to the intern: next steps after the merge of PR #5

Date: 2026-11-04. Written by the hub session under the operator GO of 2026-11-04.

## What happened

- Your PR #5 (`feature/ontology-catalog-ui`, it contains #2 and #4) is merged on `main` as a merge commit that keeps your commits.
- PR #3 (OpenMetadata block) is NOT merged: its block is inside #5 and the two would conflict. Close it on GitHub (the operator pushes and closes, not this repo).
- We fixed, on top of your work, the points below. Read the commits: `git log --oneline origin/pr/5..main`.

| Fix | Why | Where |
|---|---|---|
| App no longer disappears when a background session poll fails | One 503 or network blip used to unmount the page and drop an unsaved draft | `src/components/operations/session-boundary.tsx`, `session-boundary.test.tsx` |
| A 401 from any call revalidates the session at once | Recovery used to wait up to 60 s | `src/lib/api.ts` (`setUnauthorizedHandler`), `src/lib/operations-api.ts` |
| Auth routes renamed to the planned names under `/api` | The Ingress routes only `/api` and `/`; the plan (P-07) names these routes | `src/lib/auth-routes.ts` |
| Same-origin API base by default; image builds with an empty `NEXT_PUBLIC_API_URL` | Decision A8: one image for all environments | `src/lib/api.ts`, `Dockerfile`, `.env.example` |
| Workflows are records only: no approve, reject or submit button | The real approval is the merge request in morax; access decisions are made in the rbac repository | `src/components/operations/workflows.tsx` |
| "Durin" instead of "OpenMetadata" in the UI | Durin is the catalog, OpenMetadata is only its engine (D-M5) | `src/components/catalog/table-detail.tsx` |
| Security headers with a CSP, and `/healthz` | Decision D-OPEN-16 (headers come from the app); BL-FE-2 | `src/lib/security-headers.ts`, `next.config.ts`, `src/app/healthz/route.ts` |
| `crypto.randomUUID` fallback | It is undefined on plain HTTP outside localhost, every save would throw | `newIdempotencyKey` in `src/lib/operations-api.ts` |

The auth route names are exactly those of the deployment guide phase-P-07:
`GET /api/v1/me` (session), `/api/auth/google/login`, `/api/auth/google/callback`, `/api/auth/refresh`, `POST /api/auth/logout`.
The backend is being changed to the same names in parallel; until it lands they are UNVERIFIED against a live backend.

## Rules to keep

1. Build and test on the CI/VM runner when the operator says so, not on a laptop that is short of memory.
2. Test first: write the failing test, see it fail, then write the code, small commits, conventional messages (`feat(scope): ...`), no Co-Authored-By.
3. Commit locally. Do not push unless the operator says so.
4. Never put a token in `localStorage`, `sessionStorage` or `NEXT_PUBLIC_*`. Never render server text as HTML.
5. The UI must never say "approved" for something that only a morax merge request can approve.

## Next work, in order

Each item has: confirm (what to read or ask first), check (what to look at in the code), validate (how to prove it), test (what test to add).

### 1. Login page and redirect (BL-FE-6, blocks P-07)

- Confirm: ask the backend owner for the final session shape of `GET /api/v1/me` and whether the login route reads `?next=`. Today the UI sends `?next=<internal path>` (UNVERIFIED).
- Check: `src/lib/auth-routes.ts` (`safeReturnPath`, `loginUrl`), `session-boundary.tsx`.
- Validate: with the real backend (or a scratch BFF), an expired cookie shows the sign-in screen, the link goes to `/api/auth/google/login?next=%2Fjobs`, and after login you return to `/jobs`. `next=//evil.example` must come back to `/catalog`.
- Test: add the 403 "no access" state test; a test that the login link never contains an absolute URL as `next`.

### 2. Nonce-based CSP (BL-FE-3)

- Confirm: that all pages may be rendered per request (a nonce needs it). This costs static prerendering.
- Check: `src/lib/security-headers.ts` and the comment about `'unsafe-inline'`.
- Validate: ship `Content-Security-Policy-Report-Only` first; load `/catalog`, a table with the lineage graph, `/ontology` in a browser and fail on any "Refused to" console message; only then enforce.
- Test: extend `security-headers.test.ts` so `script-src` has no `'unsafe-inline'` once a nonce exists.

### 3. Fonts without internet (BL-FE-4)

- Check: `src/app/layout.tsx` uses `next/font/google`.
- Change: commit the three woff2 families under `src/fonts/` and use `next/font/local` with the same CSS variables.
- Validate: build with Google blocked, then `grep -R "fonts.googleapis.com\|fonts.gstatic.com" .next | wc -l` is `0`.

### 4. Coverage and e2e (BL-FE-7)

- Add `@vitest/coverage-v8` with thresholds (80 % lines and statements, 70 % branches on `src/lib` and `src/components`).
- Missing tests: `catalog-view.tsx` (the `?table=` and `?tab=` URL state), `entity-graph.tsx`, `products-view.tsx`, `get()` error mapping edge cases.
- Add Playwright with 5 flows (list, filter, table detail, lineage graph, unauthenticated visit lands on sign-in). Mock the BFF at the network layer.
- Validate: `bun run test -- --coverage` meets the thresholds; Playwright prints `5 passed`.

### 5. Image: read-only root, pinned bases, labels (BL-FE-5, BL-FE-8, R-FE-10, R-FE-12)

- Validate on the runner: `docker build --build-arg NEXT_PUBLIC_API_URL= -t antasena-ui:local .` exits 0; `docker run --rm --read-only --tmpfs /tmp -p 13000:3000 antasena-ui:local` serves `/catalog` with no `EROFS` in the logs.
- Pin `FROM` images by digest through build args, add OCI labels, add the GitLab pipeline described in BL-FE-8.

### 6. Small cleanups found in review (LOW)

- Hard-coded colours `#526B43` and `#A8C795` in `jobs-view.tsx`, `job-detail-view.tsx`, `job-runs.tsx`: use design tokens and check contrast.
- `experimental.cpus: 1` in `next.config.ts` slows CI builds: make it an environment variable.
- `valid_for_days` can become NaN or 0 when the field is cleared (`workflows.tsx`): clamp it and add a test.
- The `placement` select can show a stale value after "Load authorized Morax job".
- Job drafts are free-text JSON; per-task-type typed forms (13 task types) are a later step.

## Not in your hands (do not change)

- Backend contracts beyond the auth paths, the BFF operations store, the Ingress, the OAuth redirect URIs: those belong to `antasena-backend` and `new-antasena-deployment`.
- The real approval of jobs (morax merge request, P-13) and access (rbac repository): the UI only keeps records and links to the right place when those exist.
- Durin: the UI never calls Durin or OpenMetadata directly; the Durin-backed, impersonated pages come with phase D-4.
