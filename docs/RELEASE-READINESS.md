# Release readiness: antasena-frontend (UI)

Status date: 2026-11-03. Every box is `[ ]`: nothing here has been run for a release.
This list feeds phase **P-02** (application release readiness) of `new-antasena-deployment`.
P-02 is closed only when all R-FE items are `[x]` with a recorded value (digest, test counts).

Where to run: a developer machine or the GitLab CI job (kaniko build). Never on the cluster.
Commands run from the repo root. Bun 1.3.14 and Node 22 are expected (`Dockerfile:4,12`).

Legend: **UNVERIFIED** = expected output is derived from reading the code, not from a run.

## 1. Checklist

### Code quality gates (tier T0, offline)

- [ ] **R-FE-1** Locked install is reproducible — verify: `bun install --frozen-lockfile` → expect exit 0 and no "lockfile had changes" message. `bun.lock` is tracked.
- [ ] **R-FE-2** Lint and format clean — verify: `bunx biome check ./src` → expect `Checked N files` and `No fixes applied`, exit 0 (`package.json:11`, rules in `biome.json`: tabs, width 4, line 100).
- [ ] **R-FE-3** Types clean — verify: `bunx tsc --noEmit` → expect no output, exit 0 (`package.json:12`).
- [ ] **R-FE-4** Unit tests green — verify: `bun run test` → expect `Test Files  1 passed (1)` and `Tests  6 passed (6)` today (`src/lib/lineage-layout.test.ts`: 4 layout tests, 2 format tests). The count grows with BL-FE-7. UNVERIFIED (not run).
- [ ] **R-FE-5** Coverage at or above the target — verify: `bunx vitest run --coverage` → expect the coverage table and exit 0 with thresholds met. **Target: 80 % lines and statements on `src/lib` and `src/components`, 70 % branches.** Today there is no coverage provider installed (`@vitest/coverage-v8` is missing from `package.json:25-38`) and no threshold in `vitest.config.ts:8`, so this fails until BL-FE-7 is done.
- [ ] **R-FE-6** Component and e2e tests green — verify: unit/component: `bun run test` (RTL and happy-dom are already devDependencies, `package.json:28-29,34`); e2e: `bunx playwright test` → expect `N passed` and 0 failed. **Target: e2e covers 5 flows** (catalog list loads, filter and search, table detail with columns and drift, lineage graph renders, unauthenticated visit lands on `/login` once BL-FE-6 exists). Playwright is not installed today (BL-FE-7).
- [ ] **R-FE-7** No secrets in the tree or history — verify: `gitleaks detect --no-banner --redact --source=.` → expect `no leaks found`. `.env` and `.env.local` are git-ignored (`.gitignore:4-5`); Docker ignores `.env` and `.env.*` except `.env.example` (`.dockerignore:8-10`); `.env.example` holds only a URL.

### Build and image gates (tier T1)

- [ ] **R-FE-8** Production build succeeds with no network to Google — verify: `NEXT_PUBLIC_API_URL= bun run build` (or `npm run build`) on a runner with `fonts.googleapis.com` and `fonts.gstatic.com` blocked → expect `Compiled successfully` and a standalone output at `.next/standalone/server.js`. Today this FAILS offline because of `next/font/google` (`src/app/layout.tsx:2-13`); fixed by BL-FE-4.
- [ ] **R-FE-9** The bundle does not point at a developer's localhost — verify: `grep -R "localhost:18000" .next/static .next/server | wc -l` → expect `0`. UNVERIFIED. Today the fallback `http://localhost:18000` is compiled into `src/lib/api.ts:3` and would appear unless the build sets the variable; fixed by BL-FE-1.
- [ ] **R-FE-10** Image builds with the relative API URL — verify: `docker build -t antasena-ui:local --build-arg NEXT_PUBLIC_API_URL= .` → expect exit 0. Today this FAILS by design: `Dockerfile:22` runs `test -n "$NEXT_PUBLIC_API_URL"` and exits 1 on an empty value; fixed by BL-FE-1. (For a local smoke only, `--build-arg NEXT_PUBLIC_API_URL=http://localhost:18000` builds. That image is never released.)
- [ ] **R-FE-11** Image runs as numeric non-root — verify: `docker run --rm --entrypoint id antasena-ui:local` → expect `uid=10001(app) gid=10001(app)` (`Dockerfile:33-34,42`).
- [ ] **R-FE-12** Image serves with a read-only root filesystem — verify: `docker run --rm --read-only --tmpfs /tmp -d -p 13000:3000 --name ui-ro antasena-ui:local; sleep 5; curl -s -o /dev/null -w '%{http_code}\n' localhost:13000/catalog; docker logs ui-ro 2>&1 | grep -ci 'EROFS\|read-only'; docker rm -f ui-ro` → expect `200` and `0`. UNVERIFIED. A Next.js standalone server may write its cache under `.next/cache`; if so the chart mounts an emptyDir there (BL-FE-5).
- [ ] **R-FE-13** Health route answers — verify: `curl -s localhost:13000/healthz` → expect `{"status":"ok"}` with HTTP 200 and no redirect. Does NOT exist today (BL-FE-2); the Docker HEALTHCHECK uses `/` which redirects to `/catalog` (`Dockerfile:45-46`, `src/app/page.tsx:3-5`).
- [ ] **R-FE-14** Security headers present — verify: `curl -sI localhost:13000/catalog | grep -iE 'content-security-policy|x-content-type-options|x-frame-options|referrer-policy|permissions-policy'` → expect all five headers. Today none are set (`next.config.ts:3-7`; BL-FE-3).
- [ ] **R-FE-15** Vulnerability scan has no HIGH or CRITICAL with a fix — verify: `trivy image --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1 antasena-ui:local` → expect exit 0 and `Total: 0`; also `trivy fs --scanners vuln,secret,misconfig --severity HIGH,CRITICAL --exit-code 1 .` → exit 0. Accepted exceptions go in `.trivyignore` with a reason and an expiry date.
- [ ] **R-FE-16** SBOM produced and stored with the image — verify: `trivy image --format cyclonedx --output sbom-antasena-ui.cdx.json antasena-ui:local` → expect the file exists and `jq -r .bomFormat sbom-antasena-ui.cdx.json` prints `CycloneDX`.

### Registry and version gates

- [ ] **R-FE-17** Version and tag policy applied (section 2) — verify: `git describe --tags --exact-match` → expect `v0.1.0` (or the release being cut); `grep '"version"' package.json` shows the same number. Today `0.1.0` and no tag (`package.json:3`).
- [ ] **R-FE-18** Image pushed to Harbor and the digest recorded — verify: `skopeo inspect --format '{{.Digest}}' docker://harbor.cluster.local/antasena/antasena-ui:v0.1.0` → expect `sha256:<64 hex>`. Write it into `new-antasena-deployment` `apps/antasena/values.yaml` in place of `PINNED_IN_P02`. Never deploy by tag.
- [ ] **R-FE-19** Image labels carry the source commit — verify: `skopeo inspect docker://harbor.cluster.local/antasena/antasena-ui@sha256:<pin> | jq -r '.Labels["org.opencontainers.image.revision"]'` → expect the git SHA. UNVERIFIED: the Dockerfile sets no labels today (BL-FE-8 adds them).
- [ ] **R-FE-20** One image for all environments — verify: the same digest is used in staging and production values; `docker history` shows no environment-specific build arg other than the empty `NEXT_PUBLIC_API_URL`. This is the point of decision A8.

## 2. Version and tag policy (proposed, to be confirmed by the owner)

| Item | Rule |
|---|---|
| Version | SemVer in `package.json`. Stay on `0.x` until login works. |
| Git tag | `vMAJOR.MINOR.PATCH` on `main`, annotated, created by the operator (repo rule: commit locally, do not push unless told). |
| Image tag | `v0.1.0` and `v0.1.0-<7-char sha>`. No `latest`. |
| Deploy reference | Digest only: `harbor.cluster.local/antasena/antasena-ui@sha256:<pin>`. |
| Compatibility | The UI release lists the BFF versions it works with in the release note (types mirror the BFF schemas: `src/lib/types.ts:1`). |

## 3. Config contract

The UI has no server-side configuration of its own. Everything is fixed at build time except the port.

| # | Variable | When | Release value | Kubernetes source | Notes |
|---|---|---|---|---|---|
| 1 | `NEXT_PUBLIC_API_URL` | Build time (Docker build arg, inlined into client JS) | empty string (relative URLs, `/api/...`) | none: baked into the image, changing it needs a rebuild | Read at `src/lib/api.ts:3`. Setting it as a container env var at run time has no effect (README.md:39-43). Empty is allowed only after BL-FE-1. |
| 2 | `PORT` | Run time | `3000` | image `ENV` (`Dockerfile:30`); chart sets `containerPort: 3000` | Standalone server listens on it. |
| 3 | `HOSTNAME` | Run time | `0.0.0.0` | set by the image CMD, NOT by the chart | Kubernetes overrides a `HOSTNAME` image/env value with the pod name, so the CMD sets it itself (`Dockerfile:48-50`). Do not set it in the Deployment. |
| 4 | `NODE_ENV` | Run time | `production` | image `ENV` (`Dockerfile:28`) | |
| 5 | `NEXT_TELEMETRY_DISABLED` | Build and run | `1` | image `ENV` (`Dockerfile:19,29`) | |

No Secret is mounted into the UI pod. Session cookies, if any, are set by the BFF and are `HttpOnly`; the UI never holds a token (BL-FE-6).

Gate: before P-04, the chart values must not set any env var that is not in this table. An unknown variable in the Deployment is a release blocker.

## 4. Probe contract for the chart

| Probe | Path | Port | Expect | Source |
|---|---|---|---|---|
| liveness | `GET /healthz` | 3000 | 200 `{"status":"ok"}` | BL-FE-2 (not built) |
| readiness | `GET /healthz` | 3000 | 200 | BL-FE-2 |
| startup | `GET /healthz` | 3000 | allow 30 s | chart decision |

Until BL-FE-2 exists, the only working probe target is `/`, which answers a redirect to `/catalog`. A redirect counts as success for a kubelet HTTP probe but proves less than a dedicated route. P-06 does not start until BL-FE-2 is done.
The Docker `HEALTHCHECK` (`Dockerfile:45-46`) is ignored by Kubernetes.

## 5. Sign-off record (filled when P-02 closes)

| Field | Value |
|---|---|
| Release | `v____` |
| Git SHA | `________` |
| Image digest | `sha256:________` |
| Unit/component tests | `__ passed` |
| Coverage | `__ %` |
| e2e | `__ passed` |
| Trivy | `0 HIGH/CRITICAL with fix` |
| SBOM file | `sbom-antasena-ui.cdx.json` |
| Date and who | |
