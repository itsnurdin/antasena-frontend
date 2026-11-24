# Brief: GitLab pipeline and Harbor push for the Antasena UI (BL-FE-8)

ID: BL-FE-8 (rest). Severity: blocks the first release (recovery-plan item 5, delivery gate 2 Dec "pipelines passing").
Detected: 2026-11-24. Status: **OPEN, SENT 2026-11-24** to Nurdiansyah. Repo-side fixes already in `b5ae150`; waiting for asks 4, 6, 9 (and 1-3, 5, 7, 8 confirmed).
From: `antasena-frontend` (Elaine Hsu, release owner). To: **Nurdiansyah** (infrastructure: GitLab, runner, Harbor, PARENT egress).
Blocks: `new-antasena-deployment` P-02 (R-FE-18 Harbor digest, R-FE-19 OCI label, R-FE-20 one image), then P-06 (deploy).

## Why
The UI passes every gate that can run on a laptop (2026-11-24): lint, types, 358 tests with coverage 91.8 % (`c35410c`,
re-run with the coverage gate inside the image build of `acf19b0`), build with an empty API URL, image as uid 10001 on a read-only root, five security headers, gitleaks clean,
CycloneDX SBOM, and **trivy 0 HIGH/CRITICAL** (was 65 before `acf19b0`). What is missing is the in-cluster pipeline that
builds the same image from Harbor-only inputs, pushes it to Harbor and records the digest that `new-antasena-deployment`
pins. The draft `.gitlab-ci.yml` (2026-11-09, never run) is the starting point; the items below are what it needs from the
platform side, plus the repo-side fixes the UI owner will make once the answers are in.

## Asks to Nurdiansyah

| # | Ask | Answer needed / done when |
|---|---|---|
| 1 | GitLab project for the UI: mirror of `github.com/nurdins-dci/antasena-frontend` (pull mirror of `main`) or primary | project path; a pipeline appears for a push to `main` |
| 2 | Runner for this project: which runner/namespace (shared, or a dedicated one like the morax decision `gitlab-runner-morax`), Kubernetes executor, and whether kaniko may run there (kaniko builds as root inside the job pod; PSS/Kyverno of that namespace must allow it) | runner name + tag; a test job prints `id` |
| 3 | Harbor project `antasena` and a robot account with push on it only; set `HARBOR_USER` / `HARBOR_PASSWORD` as **masked + protected** CI variables (protected = only `main` sees them) | variables present (names only); robot can push |
| 4 | How the runner reaches Harbor: canonical `harbor.cluster.local` over TLS with which CA, or plain HTTP (kaniko then needs `--insecure-registry`); note K-24: from the master shell `harbor.cluster.local` does not resolve, so test from a job pod | one line: scheme + CA |
| 5 | Base images through Harbor. `public-mirror` proxies **ghcr.io only**; Docker Hub images come through `dockerhub-mirror` (new-durin-deployment K-27). Harbor caches only the platform manifest a node pulled, so pin the **linux/amd64 manifest digest**, not the index (K-28), and re-check the cache before the first run (K-40: cached artifacts disappeared after ~4 days). Please make these pullable: see table below | each `harbor.cluster.local/dockerhub-mirror/<repo>@<amd64 digest>` answers 200 |
| 6 | kaniko image: it lives on `gcr.io` (no proxy project in Harbor, K-27). Pick the source you allow (a `gcr.io` proxy project, or a copy in a Harbor project) | the image path + digest the pipeline may use |
| 7 | npm packages: the build runs `bun install --frozen-lockfile` twice (CI validate job and the Dockerfile `deps` stage). Runner egress to `registry.npmjs.org`, or an npm proxy URL (Harbor has none) | egress allowed, or a proxy URL to put in `bunfig.toml` |
| 8 | trivy vulnerability DB: `ghcr.io/aquasecurity/trivy-db` (and `trivy-java-db`, not needed here) can come through `public-mirror` because it proxies ghcr.io: `--db-repository harbor.cluster.local/public-mirror/aquasecurity/trivy-db` | the DB pull works from a job pod |
| 9 | CI job image `ANTASENA_UI_CI_IMAGE` (Node 22 + Bun 1.3.14 + git; Playwright browsers only for the manual e2e job): build it, or approve one; the pipeline refuses a tag without `@sha256:` | image path + digest |

### Images to make pullable (resolved 2026-11-24 from Docker Hub with `docker buildx imagetools inspect`)

| Purpose | Docker Hub reference (index digest) | linux/amd64 manifest digest to pin |
|---|---|---|
| Dockerfile `NODE_IMAGE` (build + runtime) | `library/node:22.23.5-slim@sha256:e9f565d32859f0cbfb52125eafe8be39390f24dac302dc3cdf566e8ba3ab21ee` | `sha256:47725aca53d3295ec2d3be8f62726599b3033cc262edc2c7e429909b3ac599fc` |
| Dockerfile `BUN_IMAGE` (deps stage) | `oven/bun:1.3.14@sha256:e10577f0db68676a7024391c6e5cb4b879ebd17188ab750cf10024a6d700e5c4` | `sha256:50317d83cd5a5ae1d8b35b3379c69f57ce1a0dbf4def91f0965653d767851834` |
| secret-scan job | `zricethezav/gitleaks:v8.21.2@sha256:0e99e8821643ea5b235718642b93bb32486af9c8162c8b8731f7cbdc951a7f46` | `sha256:e5fa09c73ff086ea57f3731a4e1fb372969fb73314cc932020472eb23a5dfc7e` |
| scan + SBOM jobs | `aquasec/trivy:0.57.1@sha256:5c59e08f980b5d4d503329773480fcea2c9bdad7e381d846fbf9f2ecb8050f6b` | `sha256:1e38a70ab0eb572048713e88214aa27e8639747a60bcda4774fc9a31e219c65f` |

gitleaks v8.21.2 and trivy 0.57.1 are the versions that produced the clean local results on 2026-11-24; the draft names
gitleaks v8.18.4 and trivy 0.58.0 and will be aligned to whatever you cache.

## Repo-side fixes (UI owner, after the answers above)
Found while reviewing the draft against the platform facts; not for Nurdiansyah to do.
- `build-image` does not pass `BUN_IMAGE` / `NODE_IMAGE`, so kaniko would pull the Dockerfile defaults from Docker Hub.
  Pass the `dockerhub-mirror` paths with the amd64 digests from the table.
- Mirror paths in `variables:` say `public-mirror/...` for Docker Hub images: change to `dockerhub-mirror/...` (K-27).
- Add the missing SBOM job (R-FE-16): `trivy image --format cyclonedx` on the pushed digest, artifact
  `sbom-antasena-ui.cdx.json`.
- Add the read-only-root smoke of the GitHub `container-review.yml` (uid 10001, `/healthz`, `/catalog` 200, CSP header)
  if the runner allows running the built image; otherwise keep it in GitHub CI and say so in RELEASE-READINESS.
- Fill every `PINNED_IN_P02` digest; add the Harbor flag from Ask 4.

## Verification (closing condition)
- [ ] a pipeline on `main` is green end to end: validate-ui, secret-scan, build-image (manual), trivy-image, SBOM
- [ ] `image-digest.txt` holds `sha256:<64 hex>`; `skopeo inspect docker://harbor.cluster.local/antasena/antasena-ui@<digest>`
      answers, and `.Labels["org.opencontainers.image.revision"]` equals the commit SHA
- [ ] trivy on that digest: `Total: 0` HIGH/CRITICAL
- [ ] the build pulled nothing from Docker Hub (job log shows only `harbor.cluster.local` image pulls)
- [ ] digest written into `new-antasena-deployment` values (R-FE-18) and RELEASE-READINESS R-FE-15..20 ticked
- [ ] brief moved to `docs/blocker/done/` with a `## Resolution` block

## Evidence links
- Local evidence and owners: Antasena Release Evidence Board (Artifact, 2026-11-24) and
  `ANTASENA_CORE_RELEASE_RECOVERY_PLAN.md` section 7a.
- Harbor behaviour: `new-durin-deployment/.claude/rules/known-patterns.md` K-24, K-27, K-28, K-40.
