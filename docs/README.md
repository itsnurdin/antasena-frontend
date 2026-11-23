# antasena-frontend docs

Status date: 2026-11-04. Nothing from this repo is deployed. Intern PR #5 is merged on `main` with fixes (see DEPLOYMENT-BACKLOG, "Status after the merge of PR #5").

This repo is application code only. The deployment SSOT is the repo `new-antasena-deployment`
(namespace `antasena`, Helm chart, phases P-00..P-14). This `docs/` folder holds only what the UI owes that repo.

## Files

| File | What it is |
|---|---|
| `RELEASE-READINESS.md` | App-side checklist (R-FE-1..) that feeds phase P-02 of `new-antasena-deployment`. Exact commands, expected output, config contract. |
| `DEPLOYMENT-BACKLOG.md` | Code changes needed before each deploy phase (BL-FE-1..). Each has why, acceptance test, blocking phase. |
| `blocker/active/README.md` | How blockers are tracked here, and the open list. |
| `handoff/2026-11-04-intern-next-steps.md` | What the intern does next, with confirm, check, validate and test steps. |

## How this relates to the other repos

| Repo | Role for the UI |
|---|---|
| `new-antasena-deployment` | Deploys `antasena-ui` (this repo's image) and `antasena-bff`. Owns phases, Helm chart, Ingress, network policies. |
| `antasena-backend` | The BFF. The UI calls it on the same origin: `/` is the UI, `/api` is the BFF (decision A8). |
| `new-airflow-deployment` (hub) | Design record: `docs/architecture/antasena-ui-mockup.html` and `docs/planning/platform/self-service-portal-catalog-qwen-design-2026-10-08.md`. |
| `new-durin-deployment` | Integration plan SSOT: `docs/planning/integration-plan-morax-antasena.md` (decision A7). |

## Rules that still hold here

From `CLAUDE.md` (Rules): the API base is `NEXT_PUBLIC_API_URL`, EMPTY by default (same origin, decision A8), inlined at build time; UI text is English; writes are only the record-only workflow calls and logout, through the BFF with an Idempotency-Key and no CSRF token: the backend relies on Fetch Metadata and Origin (BL-FE-9, amended 2026-11-04); the UI says Durin, not OpenMetadata; commit locally, do not push unless the operator says so.

The hub session may write docs in this repo (decision A6). It never edits application source, never pushes, never touches the cluster. The 2026-11-04 merge of PR #5 and its fixes were done under an explicit operator GO.
## Facts verified on 2026-11-04 (VM runner, main after the merge)

Run on kube-master-1 in `node:22-bookworm` with bun 1.3.14, not on a laptop.

- install (frozen lockfile), `biome lint`, `biome check` (58 files), `tsc --noEmit`, `vitest run` (17 files, 128 tests on 2026-11-04; 51 files, 359 tests on 2026-11-23), `next build` all pass, also with `NEXT_PUBLIC_API_URL` empty (no `localhost:18000` in the bundle).
- Standalone server: `/healthz` returns 200 `{"status":"ok"}`; `/ontology` carries CSP, nosniff, frame DENY, referrer policy and permissions policy.
- Routes built: `/`, `/catalog`, `/ontology`, `/glossary`, `/products`, `/jobs`, `/jobs/[jobId]`, `/jobs/new`, `/changes`, `/metadata/change`, `/access/request`, `/access/roles`, `/access/audit`, `/healthz`.
- Not run: `docker build`, a read-only-root run, Trivy, a browser/e2e test, anything against a live backend. Fonts still need internet at build (BL-FE-4).