# Release readiness: antasena-frontend (UI)

Status date: 2026-11-04. Boxes marked `[x]` were run on the VM runner (kube-master-1, node:22-bookworm, bun 1.3.14) on main after the merge of PR #5 and the fixes of the operator GO, except R-FE-12 (laptop Docker, accepted for the 2026-12-02 gate by Elaine Hsu, 2026-11-25); the others are still open. Nothing is released or deployed.
This list feeds phase **P-02** (application release readiness) of `new-antasena-deployment`.
P-02 is closed only when all R-FE items are `[x]` with a recorded value (digest, test counts).

Where to run: a developer machine or the GitLab CI job (kaniko build). Never on the cluster.
Commands run from the repo root. Bun 1.3.14 and Node 22 are expected (`Dockerfile:4,12`).

Legend: **UNVERIFIED** = expected output is derived from reading the code, not from a run.

## 1. Checklist

### Code quality gates (tier T0, offline)

- [x] **R-FE-1** (2026-11-04, VM: `150 packages installed`, exit 0) Locked install is reproducible — verify: `bun install --frozen-lockfile` → expect exit 0 and no "lockfile had changes" message. `bun.lock` is tracked.
- [x] **R-FE-2** (2026-11-04, VM: `Checked 58 files`, `No fixes applied`) Lint and format clean — verify: `bunx biome check ./src` → expect `Checked N files` and `No fixes applied`, exit 0 (`package.json:11`, rules in `biome.json`: tabs, width 4, line 100).
- [x] **R-FE-3** (2026-11-04, VM: `tsc --noEmit` exit 0) Types clean — verify: `bunx tsc --noEmit` → expect no output, exit 0 (`package.json:12`).
- [x] **R-FE-4** (2026-11-04, VM) Unit and component tests green — verify: `bun run test` → expect `Test Files  17 passed (17)` and `Tests  128 passed (128)`. The count grows with BL-FE-7.
- [ ] **R-FE-5** Coverage at or above the target — verify: `bunx vitest run --coverage` → expect the coverage table and exit 0 with thresholds met. **Target: 80 % lines and statements on `src/lib` and `src/components`, 70 % branches.** The v8 provider and the thresholds are configured (BL-FE-7, 2026-11-18). Laptop run 2026-11-23 on `f65702b`: statements 91.77, branches 84.58, functions 88.52, lines 92.9, thresholds met. Tick this on the VM/CI run.
- [ ] **R-FE-6** Component and e2e tests green — verify: unit/component: `bun run test` (RTL and happy-dom are already devDependencies, `package.json:28-29,34`); e2e: `bunx playwright test` → expect `N passed` and 0 failed. **Target: e2e covers 5 flows** (catalog list loads, filter and search, table detail with columns and drift, lineage graph renders, unauthenticated visit lands on `/login` once BL-FE-6 exists). `@playwright/test` is installed and 8 specs exist under `e2e/`; most skip without an authorized base URL or `ANTASENA_LOCAL_STACK_E2E=1`, so the run belongs on the VM (BL-FE-7).
- [ ] **R-FE-7** No secrets in the tree or history — verify: `gitleaks detect --no-banner --redact --source=.` → expect `no leaks found`. `.env` and `.env.local` are git-ignored (`.gitignore:4-5`); Docker ignores `.env` and `.env.*` except `.env.example` (`.dockerignore:8-10`); `.env.example` holds only a URL.

### Build and image gates (tier T1)

- [ ] **R-FE-8** Production build succeeds with no network to Google — verify: `NEXT_PUBLIC_API_URL= bun run build` (or `npm run build`) on a runner with `fonts.googleapis.com` and `fonts.gstatic.com` blocked → expect `Compiled successfully` and a standalone output at `.next/standalone/server.js`. BL-FE-4 is done (2026-11-18): `src/app/layout.tsx` uses `next/font/local`, guarded by `src/lib/offline-assets.test.ts`. Still to run: the build itself with Google blocked.
- [x] **R-FE-9** (2026-11-04, VM: `NEXT_PUBLIC_API_URL= npm run build`, count `0`) The bundle does not point at a developer's localhost — verify: `grep -R "localhost:18000" .next/static .next/server | wc -l` → expect `0`. There is no localhost fallback in `src/lib/api.ts` any more (BL-FE-1 done); a build with an absolute URL still inlines it (count 1 in `.next/static`), as intended for local development only.
- [ ] **R-FE-10** Image builds with the relative API URL — verify: `docker build -t antasena-ui:local --build-arg NEXT_PUBLIC_API_URL= .` → expect exit 0. The Dockerfile no longer rejects an empty value (`ARG NEXT_PUBLIC_API_URL=""`, the `test -n` guard is gone) and the same `npm run check/typecheck/test/build` sequence passes on the VM with an empty value. The `docker build` itself was NOT run; the GitHub workflow `container-review.yml` now runs it with the empty argument. (For a local smoke only, `--build-arg NEXT_PUBLIC_API_URL=http://localhost:18000` builds. That image is never released.)
- [ ] **R-FE-11** Image runs as numeric non-root — verify: `docker run --rm --entrypoint id antasena-ui:local` → expect `uid=10001(app) gid=10001(app)` (`Dockerfile:33-34,42`).
- [x] **R-FE-12** (2026-11-25, laptop Docker, `266fb79`: `/catalog` 200, count `0`) Image serves with a read-only root filesystem — verify: `docker run --rm --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges -d -p 127.0.0.1:13000:3000 --name ui-ro antasena-ui:local; sleep 8; curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:13000/catalog; curl -s -o /dev/null 'http://127.0.0.1:13000/_next/image?url=%2Ffavicon.ico&w=64&q=75'; sleep 1; docker logs ui-ro 2>&1 | grep -ciE 'EROFS|read-only|ENOENT|EACCES|EPERM|unhandled'; docker rm -f ui-ro` → expect `200` and `0`. The old grep (`EROFS|read-only`) missed the image optimizer: `be24860` gives `2` with this command, fixed in `266fb79`. `container-review.yml` on GitHub for this commit is still open (BL-FE-8 step 3).
- [x] **R-FE-13** (2026-11-04, VM: standalone `node server.js`, `curl -i /healthz` → `HTTP/1.1 200 OK`, `{"status":"ok"}`, `cache-control: no-store`) Health route answers — verify: `curl -s localhost:13000/healthz` → expect `{"status":"ok"}` with HTTP 200 and no redirect. The Docker HEALTHCHECK now uses `/healthz`.
- [x] **R-FE-14** (2026-11-04, VM: standalone server, `curl -sI /ontology` shows all five) Security headers present — verify: `curl -sI localhost:13000/catalog | grep -iE 'content-security-policy|x-content-type-options|x-frame-options|referrer-policy|permissions-policy'` → expect all five headers. Sent by `next.config.ts` (`src/lib/security-headers.ts`, decision D-OPEN-16). HSTS is not set here (Ingress). Open: the CSP still allows `'unsafe-inline'` scripts (BL-FE-3, nonce policy).
- [ ] **R-FE-15** Vulnerability scan has no HIGH or CRITICAL with a fix — verify: `trivy image --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1 antasena-ui:local` → expect exit 0 and `Total: 0`; also `trivy fs --scanners vuln,secret,misconfig --severity HIGH,CRITICAL --exit-code 1 .` → exit 0. Accepted exceptions go in `.trivyignore` with a reason and an expiry date. Laptop run 2026-11-25 on the image of `266fb79` (trivy 0.57.1, image from `docker save`, `--scanners vuln`): exit 0, Total 0 (22 npm, 88 Debian packages); `trivy fs` exit 0, but it read 0 language files (no `bun.lock`), so dev-only packages are not scanned; image secret scan not run.
- [ ] **R-FE-16** SBOM produced and stored with the image — verify: `trivy image --format cyclonedx --output sbom-antasena-ui.cdx.json antasena-ui:local` → expect the file exists and `jq -r .bomFormat sbom-antasena-ui.cdx.json` prints `CycloneDX`. Laptop run 2026-11-25 on `266fb79`: CycloneDX 1.6, 111 components; not stored with an image yet.

### Registry and version gates

- [ ] **R-FE-17** Version and tag policy applied (section 2) — verify: `git describe --tags --exact-match` → expect `v0.1.0` (or the release being cut); `grep '"version"' package.json` shows the same number. Today `0.1.0` and no tag (`package.json:3`).
- [ ] **R-FE-18** Image pushed to Harbor and the digest recorded — verify: `skopeo inspect --format '{{.Digest}}' docker://harbor.cluster.local/antasena/antasena-ui:v0.1.0` → expect `sha256:<64 hex>`. Write it into `new-antasena-deployment` `apps/antasena/values.yaml` in place of `PINNED_IN_P02`. Never deploy by tag.
- [ ] **R-FE-19** Image labels carry the source commit — verify: `skopeo inspect docker://harbor.cluster.local/antasena/antasena-ui@sha256:<pin> | jq -r '.Labels["org.opencontainers.image.revision"]'` → expect the git SHA. The Dockerfile now sets the OCI labels, including `org.opencontainers.image.revision` (`Dockerfile:40-43`). UNVERIFIED until an image is pushed to Harbor (P-01/P-02).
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
| 1 | `NEXT_PUBLIC_API_URL` | Build time (Docker build arg, inlined into client JS) | empty string (relative URLs, `/api/...`) | none: baked into the image, changing it needs a rebuild | Read in `src/lib/api.ts` (`normalizeApiUrl`). Setting it as a container env var at run time has no effect (README). Empty is the default and the release value (BL-FE-1 done). |
| 2 | `PORT` | Run time | `3000` | image `ENV` (`Dockerfile:30`); chart sets `containerPort: 3000` | Standalone server listens on it. |
| 3 | `HOSTNAME` | Run time | `0.0.0.0` | set by the image CMD, NOT by the chart | Kubernetes overrides a `HOSTNAME` image/env value with the pod name, so the CMD sets it itself (`Dockerfile:48-50`). Do not set it in the Deployment. |
| 4 | `NODE_ENV` | Run time | `production` | image `ENV` (`Dockerfile:28`) | |
| 5 | `NEXT_TELEMETRY_DISABLED` | Build and run | `1` | image `ENV` (`Dockerfile:19,29`) | |

No Secret is mounted into the UI pod. Session cookies, if any, are set by the BFF and are `HttpOnly`; the UI never holds a token (BL-FE-6, partly done: see DEPLOYMENT-BACKLOG).

Gate: before P-04, the chart values must not set any env var that is not in this table. An unknown variable in the Deployment is a release blocker.

## 4. Probe contract for the chart

| Probe | Path | Port | Expect | Source |
|---|---|---|---|---|
| liveness | `GET /healthz` | 3000 | 200 `{"status":"ok"}` | BL-FE-2 (done 2026-11-04) |
| readiness | `GET /healthz` | 3000 | 200 | BL-FE-2 (done) |
| startup | `GET /healthz` | 3000 | allow 30 s | chart decision |

`/healthz` is served by the UI itself (no session, no BFF call, no redirect). The Ingress does not route it to the BFF; probes use the pod IP. The Docker `HEALTHCHECK` also uses it and is ignored by Kubernetes.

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
