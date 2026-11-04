# Blockers: antasena-frontend

Status date: 2026-11-04.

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

No blocker file exists yet. State of the candidates from `../../DEPLOYMENT-BACKLOG.md` on 2026-11-04:

| Backlog item | One line | Blocks phase |
|---|---|---|
| BL-FE-4 | `next/font/google` needs internet at build (`src/app/layout.tsx`) | P-02 |
| BL-FE-8 | No CI in GitLab; base images tag-only and from Docker Hub; no OCI labels | P-02 |
| BL-FE-6 (rest) | `/login` page and redirect, 403 state; session shape of `GET /api/v1/me` and the `next` parameter are UNVERIFIED until the backend change lands | P-07 |
| BL-FE-3 (rest) | CSP still allows inline scripts; nonce policy and a report-only phase | P-08 |
| BL-FE-5, BL-FE-7 (rest) | Read-only-root run of the image; coverage gate and Playwright e2e | P-02, P-10 |

Closed on 2026-11-04: BL-FE-1 (same-origin base, empty build arg), BL-FE-2 (`/healthz`), BL-FE-9 (rule amended).
## Known external dependencies (not code blockers of this repo)

Tracked in `new-antasena-deployment` `docs/blocker/active/`: Harbor project and egress (PARENT), ingress host `antasena.cluster.local`,
GitLab mirror and runner, Google OAuth client, and the BFF release with Google SSO (`antasena-backend` BL-BE-6), which the UI login depends on.
