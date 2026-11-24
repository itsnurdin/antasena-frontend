# Blockers: antasena-frontend

Status date: 2026-11-23.

This folder holds open blockers for the UI. The path is singular (`docs/blocker/active/` and `docs/blocker/done/`),
the same convention as `new-antasena-deployment`. The deployment repo tracks cross-repo blockers; this folder tracks only
what the UI code itself must fix.

## Rules

- One file per blocker: `BL-FE-<n>-<slug>.md` for a backlog item that became a hard blocker, or `<repo>-<topic>-cross-repo-brief.md` for a text brief to another repo.
- Fields: ID, severity, detected date, symptom, root cause, who fixes, verification command with expected output, which phase of `new-antasena-deployment` it blocks.
- Closing: `git mv docs/blocker/active/<file> docs/blocker/done/<file>` and add a `## Resolution` section with the date, the command that was re-run, its output, and the commit SHA.
  Never move a file to `done/` without a re-runnable PASS.
- The hub session only writes docs here (decision A6). The owner implements code and commits locally; pushes only when the operator says so.

## Open list

| File | To | Status |
|---|---|---|
| [BL-FE-8-next-build-advisory-gate.md](BL-FE-8-next-build-advisory-gate.md) | frontend owner | build half RESOLVED 2026-11-24 (`next` 16.4.6, `21405f3`, image build rc 0); 401/403 on 3 views and `auth_mode` fail-closed RESOLVED 2026-11-24; open: `container-review.yml` run, close PRs #3/#5 |
| [operator-gitlab-ui-pipeline-cross-repo-brief.md](operator-gitlab-ui-pipeline-cross-repo-brief.md) | Nurdiansyah (GitLab, runner, Harbor) | open, SENT 2026-11-24 (BL-FE-8 rest; repo side done in `b5ae150`) |

State of the candidates from `../../DEPLOYMENT-BACKLOG.md` on 2026-11-23:

| Backlog item | One line | Blocks phase |
|---|---|---|
| BL-FE-8 (rest) | No CI in GitLab yet (`.gitlab-ci.yml` is a draft waiting for the project and mirror). Base images are pinned by digest and OCI labels are set (`Dockerfile:3-4,40-43`) | P-02 |
| BL-FE-6 (rest) | `/login` page exists and 401/403 states are shown on every data page; still open: a live Google SSO login end to end (P-07) | P-07 |
| BL-FE-3 (rest) | CSP still allows inline scripts; nonce policy and a report-only phase | P-08 |
| BL-FE-5, BL-FE-7 (rest) | Read-only-root run of the image; coverage gate and Playwright e2e | P-02, P-10 |

Closed on 2026-11-04: BL-FE-1 (same-origin base, empty build arg), BL-FE-2 (`/healthz`), BL-FE-9 (rule amended). Closed on 2026-11-18: BL-FE-4 (local fonts).
## Known external dependencies (not code blockers of this repo)

Tracked in `new-antasena-deployment` `docs/blocker/active/`: Harbor project and egress (PARENT), ingress host `antasena.cluster.local`,
GitLab mirror and runner, Google OAuth client, and the BFF release with Google SSO (`antasena-backend` BL-BE-6), which the UI login depends on.
