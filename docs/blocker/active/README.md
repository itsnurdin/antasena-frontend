# Blockers: antasena-frontend

Status date: 2026-11-03.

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

No blocker file exists yet. These items from `../../DEPLOYMENT-BACKLOG.md` are the candidates, in the order they block deployment.
Open a file here when an item is started or when it blocks a phase that is otherwise ready.

| Backlog item | One line | Blocks phase |
|---|---|---|
| BL-FE-1 | Dockerfile rejects an empty `NEXT_PUBLIC_API_URL` (`Dockerfile:22`) and `src/lib/api.ts:3` falls back to `http://localhost:18000`: the one-origin design (A8) cannot be built | P-02, P-08 |
| BL-FE-4 | `next/font/google` needs internet at build (`src/app/layout.tsx:2-13`) | P-02 |
| BL-FE-8 | No CI; base images tag-only and from Docker Hub | P-02 |
| BL-FE-2 | No `/healthz` route (probe target) | P-06 |
| BL-FE-6 | No auth-aware fetch and no `/login` page | P-07 |

## Known external dependencies (not code blockers of this repo)

Tracked in `new-antasena-deployment` `docs/blocker/active/`: Harbor project and egress (PARENT), ingress host `antasena.cluster.local`,
GitLab mirror and runner, Google OAuth client, and the BFF release with Google SSO (`antasena-backend` BL-BE-6), which the UI login depends on.
