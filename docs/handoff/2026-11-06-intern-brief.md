# Intern brief, 2026-11-06: fix, pass every gate, then carry the deployment phases to the end

For: the intern team (author of Durin PRs #3-#7, antasena-backend #5-#9, antasena-frontend #6-#12).
From: the hub session (new-airflow-deployment), under authority A5-A8 (planning and SSOT docs only).
Canonical copy: `new-airflow-deployment/docs/deployment/fhj-100pct-program/intern-brief-2026-11-06.md`. The same file is in
`docs/handoff/2026-11-06-intern-brief.md` of new-durin-deployment, antasena-backend and antasena-frontend. If a copy
differs from the canonical one, the canonical one wins.

Evidence behind this brief: `intern-pr-review-2026-11-06.md` (same folder as the canonical copy): VM test matrix of every
PR head, review workflow `wf_b132782b-b5f`, alignment table with the deployment phases. Earlier handoffs still apply
(`docs/handoff/2026-11-04-*` in each repo); where this brief and a source disagree, the source wins and this brief
gets a fix (L-99).

Work in three parts, in order: Part 1 (fix) and Part 2 (gates) before any merge; Part 3 (phases) after.

---

## 0. Rules that apply to every part

1. Tests first (red, then green). Every new guard gets a mutant that a test kills; record it in a mutation table in
   `docs/test-reports/<name>-<date>.md` (columns: mutant, file:line, killing test, result).
2. Fail closed. No live call, no cluster action, no secret in code, fixtures, logs, test names or PR text.
3. Never edit another repo. Need something from morax, dvalin, PARENT, Keycloak or the hub: write a brief in
   `docs/blocker/active/<repo>-*-cross-repo-brief.md` and tell the hub.
4. Do not rewrite or force-push history that someone reviewed. Fix forward with new commits. Conventional commit
   subjects only (`fix(scope): ...`); three subjects in the current stacks are not conventional (Durin `8ec185e`,
   backend `9df022f`, frontend `7d6febb`): keep them, do not repeat it.
5. Every PR updates, in this order: test report, `docs/PROGRESS.md` (new entry directly BELOW the `# ...` title, not above
   it), the backlog/dev-guide row, known patterns if you found a gotcha, `CLAUDE.md` Status only if the state changed.
6. Test suites run on the cluster VM through the hub helper `scripts/dev/vm-ci.sh` (never a full suite on a laptop).
   If you have no VM access, push your branch and ask the hub to run the matrix of Part 2 for your SHA.
7. You never run a cluster phase step (`kubectl` write, `helm`, `make install-*`, `apply-infra CONFIRM=yes`, Vault). Those
   are TIER-B steps the operator or a hub session runs with a per-action GO. Your part of each phase is in Part 3.

---

## Part 1. Fixing (before any merge)

### 1.1 Red gates (must turn green)

| ID | Repo / PRs | Defect (verified on the VM) | Fix | Proof |
|---|---|---|---|---|
| F-1 | Durin #3-#7 | `scripts/validate/validate.sh` 5 PASS / 1 FAIL / 2 WARN (main 7/0/1): secret-scan reports `connectors/tests/test_inventory_cli_security.py:32` (the test sentinel token, not a real secret) | mark the line `# nosecret` as the scanner asks; check every other sentinel you added | `bash scripts/validate/secret-scan.sh` rc 0 and `validate.sh` `0 FAIL` |
| F-2 | backend #5-#9 | `tests/test_inventory_review.py::test_live_export_redacts_echoed_token` fails on every PR: the tool reads `DURIN_TOKEN_READ`, the test still sets `DURIN_READ_TOKEN` (lines 112, 116, 175) | finish the rename in the test, `deploy/development/metadata-enrichment.env.example:9`, `docs/phase2-operational-mvp.md:103`; no fallback to the old name | full pytest 0 failed |
| F-3 | frontend #6-#12 | your own coverage gate fails: lines 78.5-78.7 %, statements 77.9-78.2 % (need 80) | add tests for `src/components/jobs/jobs-view.tsx`, `src/components/jobs/job-detail-view.tsx`, `src/components/layout/app-shell.tsx` (all 0 %), `src/components/catalog/lineage-graph.tsx` (13 %); do not lower the threshold | `bun run test:coverage` exit 0 |

### 1.2 Durin findings

| ID | Finding | Fix |
|---|---|---|
| F-4 | The `catalog-plan` snippet in `docs/blocker/active/morax-data-live-catalog-publish-ci-cross-repo-brief.md` runs `durin-morax plan ... --api-url`; `plan` has no `--api-url` (`connectors/durin_connectors/morax/cli.py:38-42`), so the job always exits 2 and `allow_failure: true` hides it | use `publish --dry-run --tree . --changed-file changed.txt --api-url "$DURIN_API_URL"` with `DURIN_TOKEN` mapped from `DURIN_TOKEN_READ` (reads live, writes nothing), restrict `allow_failure` to exit code 3 (`allow_failure: {exit_codes: [3]}`), and add a test that parses every command of the snippet with the real CLI parser |
| F-5 | Mutation tables missing (W-1 only in prose; W-3, W-4, W-7, W-8 none) | add one table per item with the mutants the handoff lists (W-7: watermark not advanced, same `(run, try)` twice, failing row aborts the batch) |
| F-6 | W-5 and W-6 are unwired helpers (`morax/governance.py`) but the follow-up report says they exist | mark them PARTIAL in PROGRESS and the dev guide; then do the planned work: business terms, `proposals-<domain>` glossaries, archive rule, drift report (W-5); `DurinOwnership.Git` tag in the plan output for table, glossaryTerm, dataProduct, added with `/tags/-` and never duplicated, annotator tags survive (W-6a, K-16) |
| F-7 | W-8 real fixtures not copied: your morax checkout `0615888` is 8 commits behind `origin/main` `38d82df`, which has `operations/facility_silver/federated_pue_weekly/contract.yaml`, `federated_wue_weekly/{resource,contract}.yaml` and `platform/platform_silver/detail_check_result/resource.yaml` | ask the hub for a morax `38d82df` export if you cannot fetch it; copy the files verbatim, cite the SHA in the fixture README; propose the unknown-key rule in the PR |
| F-8 | One malformed quality row freezes the checkpoint forever (`quality_bridge/reader.py`: the cursor is kept whenever any error exists) | move the watermark past rows that are reported as errors, keep the error list (quarantine), test both a transient source error (cursor kept) and a permanent bad row (cursor moves, row reported once) |
| F-9 | The W-1 report says the backend already uses `DURIN_TOKEN_READ`; it did not, and no brief reached the hub; `ReadOnlyInventory` now refuses external http (stricter public behaviour, section 1.3 of the Durin handoff) | correct the report; brief to the hub naming the backend files and the stricter origin rule |
| F-10 | Real-morax job evidence (`python -m durin_connectors.morax.jobs --tree <morax 38d82df>`): rc 1, 27 jobs, 15 edges, 17 findings: 15 `missing_output_resource` (bronze landings) and 2 `undeclared_output` | the 15 landings have no `resource.yaml` by morax decision A (the ch-gsheet runner creates the raw table); support an explicit, narrow, declared landing list (exact job paths, warning not error) like the hub `LANDING_JOBS` pattern (K-AF-115); analyse the 2 `undeclared_output` and brief morax if they are real |
| F-11 | PRs #4, #6, #7 skip the docs (test report, PROGRESS, backlog row); PROGRESS entries sit above the file title; dev-guide backlog rows 2, 3, 4, 7, 8, 9 not updated | fix per rule 0.5 |
| F-12 | #4 mixes a pin-check script rewrite (Bash 3) with a lineage fix; #6/#7 add a report CLI that no W item asks for | say in the PR description why; the hub decides whether the CLI stays |

### 1.3 Backend findings

| ID | Finding | Fix |
|---|---|---|
| F-13 | BL-BE-5 (morax path from `/morax/repo`, symlink-safe) is described as done in `docs/phase4-hardening.md` but not delivered; BL-BE-4 (ClickHouse TLS CA) is partial | either deliver with tests or change the wording to open/partial |
| F-14 | #6 changed the pinned contract fixture `tests/fixtures/contract/job-schemas.json` without a note for the frontend | note it in PROGRESS and in the PR; the frontend resyncs after the merge (F-18) |
| F-15 | `GET /api/v1/metadata/products/{product_id}` (#8) and `GlossaryTerm.entity_id` (#9) are new public shapes with no pinned contract fixture | add them to `tests/test_api_contract.py` fixtures so the frontend can copy them |
| F-16 | One run WITHOUT PostgreSQL failed `test_the_access_token_lives_fifteen_minutes_then_refresh_renews_it[sqlite]` (401); five runs with PostgreSQL passed | run that test 20 times in a loop on the VM; if it ever fails, make the clock injectable instead of real time |
| F-17 | Hub PR hold (proposal, operator confirms): #7, #8, #9 build Durin-backed catalog features that belong to phase P-11 | keep them as draft, do not delete; rebase them when P-11 opens (Part 3) |

### 1.4 Frontend findings

| ID | Finding | Fix |
|---|---|---|
| F-18 | `src/test/contract/job-schemas.json` is a copy of backend `d3c8607` (unmerged backend PR #6) while `SOURCE.md` presents backend main | after the backend merge, resync from the MERGED backend SHA, update `SOURCE.md` (commit + sha256); add a CI check that the copies are byte-equal to the cited files |
| F-19 | BL-FE-3: the enforced CSP keeps `'unsafe-inline'`; the report-only policy has no report endpoint | keep as P-08 work (Part 3); state it as open in the backlog |
| F-20 | The container smoke (`container-review.yml`) checks `/healthz` and a CSP header, not the planned read-only serving of `/catalog` | add `curl /catalog` 200 under `--read-only --tmpfs /tmp` and no `EROFS` in the logs |
| F-21 | SSOT not updated: backlog statuses, `CLAUDE.md`, testing docs; only `docs/phase4-hardening.md` was added | update per rule 0.5 |
| F-22 | Hub PR hold (proposal, operator confirms): #9, #10, #11 (contract/SLA display, glossary and ontology links) are Durin D-4 / P-11 pages ("not in your hands" in the frontend handoff) | keep as draft until P-11 (Part 3) |
| F-23 | Mentor checklist (#12): "no confirmed functional defect" and the coverage statement are refuted (three red gates); README says the facility contracts and the quality result resource are missing (they exist on morax `38d82df`); "17 producer findings" are 15 landings by design + 2 to analyse; portable commands (no `~/Documents/GitHub`, no `.venv` from another repo, one package manager) | correct the checklist after Part 2, with the hub's VM numbers |

---

## Part 2. Continue and test until every gate passes

Run the whole matrix on the final head of each PR you want merged. A gate passes only with the exact expected result.
Re-baseline the numbers in your test report (never fewer tests than the reference).

### 2.1 How to run (VM helper)

```bash
# from Documents/, the repos side by side; VPN up
VCI=new-airflow-deployment/scripts/dev/vm-ci.sh
J=new-airflow-deployment/scripts/dev/vm-ci-jobs
M=10.2.220.127:30050/dockerhub-mirror/library
# Durin (D-1..D-3), then D-4/D-5 against morax, D-6 demo
(cd new-durin-deployment && bash ../$VCI . <sha> $M/python:3.13-slim ../$J/ci-durin.sh 1800)
(cd new-durin-deployment && VCI_EXTRA_REPO=../morax-data-live VCI_EXTRA_REF=origin/main bash ../$VCI . <sha> $M/python:3.13-slim ../$J/ci-durin-morax.sh 900)
# Backend (B-1..B-3): bundle = durin-connectors + morax, because vm-ci.sh mounts one extra repo
bash $J/make-be-bundle.sh /tmp/be-bundle-<sha> <durin-ref> origin/main
(cd antasena-backend && VCI_PG=1 VCI_EXTRA_REPO=/tmp/be-bundle-<sha> VCI_EXTRA_REF=HEAD bash ../$VCI . <sha> $M/python:3.13-bookworm ../$J/ci-be.sh 1800)
# Frontend (U-1, U-2, U-4 list; set BUILD=1 in a copy of ci-fe.sh for U-3)
(cd antasena-frontend && bash ../$VCI . <sha> $M/node:22-bookworm ../$J/ci-fe.sh 2400)
```

The job scripts and their table are in `new-airflow-deployment/scripts/dev/vm-ci-jobs/` (README there). If you have no
access to the hub repo or the VM, ask the hub to run them for your SHA. Each step prints `STEP <name> rc=<n>`; all must
be `rc=0`.

### 2.2 Gate list

Durin (reference 2026-11-06: head `609fb9b` 746 passed, 1 xfailed, cov 93 %):

| Gate | Command | Pass when |
|---|---|---|
| D-1 | `python -m pytest -q --cov=durin_connectors --cov-config=pyproject.toml` | 0 failed, at least 746 passed, the strict xfail is still the DUR-OPEN-1 case, coverage 93 % or more |
| D-2 | `bash scripts/validate/validate.sh` | `Results: ... 0 FAIL` (WARN for yamllint and the image pin placeholders is allowed) |
| D-3 | `bash scripts/validate/secret-scan.sh --selftest` and `bash scripts/validate/secret-scan.sh` | both rc 0 |
| D-4 | `python -m durin_connectors.morax.cli plan --tree <morax 38d82df>` | rc 0, `errors` empty |
| D-5 | `python -m durin_connectors.morax.jobs --tree <morax 38d82df>` | rc 0 with only the declared landing warnings (F-10), or every finding explained in a brief |
| D-6 | quality report demo (`quality_bridge.report --rows ... --limit 1`, then with `--checkpoint`) | output equals the saved JSON (passed on 2026-11-06) |
| D-7 | mutation tables | one per item, every mutant killed |
| D-8 | docs | test report, PROGRESS entry below the title, dev-guide rows |

Backend (reference: main `9e0f082` 446 passed; head `a5be98c` 474 passed, 1 failed, cov 92.2 %):

| Gate | Command | Pass when |
|---|---|---|
| B-1 | `ruff check .`, `ruff format --check .`, `mypy`, `lint-imports` | all exit 0 (they do today) |
| B-2 | `pytest -q -rfs --cov=src --cov-fail-under=80` with `CI_PG_DSN` (VM `VCI_PG=1`) and a morax checkout | 0 failed, 0 errors, only the facility pilot-branch skip, coverage 80 % or more |
| B-3 | same with durin-connectors from the newest Durin head instead of the pin | 0 failed (no import break between the stacks) |
| B-4 | F-16 loop (20 runs of the 15-minute token test, SQLite) | 20/20 pass |
| B-5 | GitHub `ci.yml` (`uv lock --check`, `uv sync --frozen`, the steps above, container build) | green. Needs the repo secret `DURIN_SOURCE_READ_TOKEN` (operator provisions it; ask, do not work around) |
| B-6 | read-only root run (P-02.9): `docker run --rm --read-only --tmpfs /tmp -u 10001:10001 -p 18000:8000 antasena-api:local` then `curl /healthz` | HTTP 200, no write error in the logs (hub runs it on the VM if you cannot) |
| B-7 | contract fixtures (F-15) | `tests/test_api_contract.py` pins every public shape the frontend reads |

Frontend (reference: head `38b5b10` 160 passed, 1 skipped, coverage 78.7 % FAIL, build PASS):

| Gate | Command | Pass when |
|---|---|---|
| U-1 | `bun install --frozen-lockfile`, `bun run check`, `bun run typecheck` | exit 0 (they do today) |
| U-2 | `bun run test:coverage` | exit 0: lines and statements 80 % or more, branches 70 % or more |
| U-3 | `NEXT_PUBLIC_API_URL= bun run build` | exit 0 (passes today) |
| U-4 | `playwright test --list` | at least 12 tests; then `bun run test:e2e` against the fixture UI origin the operator supplies (`ANTASENA_E2E_BASE_URL`): all pass, including the two glossary directions and the declared quality view |
| U-5 | contract byte-copy check (F-18) | the copies equal the merged backend fixtures; the skipped `cross-repository-contract.test.ts` runs and passes when the backend checkout is present |
| U-6 | container smoke (F-20) | `/healthz` and `/catalog` 200 under `--read-only --tmpfs /tmp`, user `10001:10001`, CSP header present |
| U-7 | GitLab `validate-ui` job | green on a digest-pinned CI image (BL-FE-8) |

Merge order after all gates pass (decision IP-3): Durin, then backend, then frontend, each as a merge commit (`--no-ff`).
The hub re-runs the full matrix on the exact heads before the operator merges.

---

## Part 3. Carry the deployment phases to the end

Status on 2026-11-06: every phase of both checklists is open. Durin waits at P-00 for the pin (B1), the capacity decision
(B2) and the scratch-spike GO (B3). Antasena waits at P-00/P-01. One phase per session (MOR-1). For each phase below:
"Your part" is what you do in the app or Durin repo; "Owner of the phase step" runs the cluster part; "Done when" is the
checklist evidence. A phase is done only when every box of that phase in the checklist is `[x]` with a date and a
re-runnable verify (L-96).

### 3.1 Antasena (`new-antasena-deployment/docs/DEPLOYMENT-CHECKLIST.md`)

| Phase | Your part | Owner of the phase step | Done when |
|---|---|---|---|
| P-00 Pre-gate and readiness audit | answer the audit findings the hub sends you | hub (read-only) | P-00 boxes `[x]` |
| P-01 Operator decisions, cross-repo prerequisites | list your open questions (rbac source D-OPEN-3, Redis D-OPEN-2, OAuth redirect host D-OPEN-13) in a brief; do not decide | operator + briefs | P-01 boxes `[x]` |
| P-02 Application release readiness | THIS IS YOUR MAIN PHASE NOW. P-02.3 backend CI green (B-1..B-5), P-02.4 frontend CI green (U-1..U-7), P-02.7 `/metrics` (done in #5, keep it default off), P-02.8 ClickHouse private CA (finish BL-BE-4), P-02.9 read-only root for both images (BL-BE-12, BL-FE-5), P-02.13 Trivy scan evidence in `docs/test-reports/`, P-02.14 fonts offline (done in frontend #6: prove with `grep -R "fonts.googleapis.com\|fonts.gstatic.com" .next \| wc -l` = 0), BL-BE-3 / BL-FE-8 air-gapped CI pipeline with labels and digest-pinned bases, P-02.16 a brief for every backlog item still open | images to Harbor via kaniko (P-02.10), git-sync mirror (P-02.11), digests into the chart (P-02.12, P-02.15): hub + operator | every P-02 box `[x]`; both CI pipelines green with a recorded pipeline id |
| P-03 Secrets and database bootstrap | prove `python -m src.cli.migrate` on an empty PostgreSQL (VM `VCI_PG=1`) and document the exact env it needs; readiness 503 before the migrate Job, 200 after | operator (TIER-B, Vault) | P-03 boxes `[x]` |
| P-04 Namespace and foundation, P-05 Network policies | give the exact egress list the BFF needs (PostgreSQL, ClickHouse 8443, GitLab, later Durin 8585) with file:line where the code connects | hub cluster session | P-04, P-05 boxes `[x]` |
| P-06 Helm install BFF and UI | BL-BE-5 morax path from the git-sync layout `/morax/repo` (symlink-safe, tested); confirm the chart env names match `docs/ENVIRONMENT.md` | hub cluster session (dump, migrate Job, then `helm upgrade`, never `--atomic/--wait`) | pods Ready, `/readyz` 200 |
| P-07 Google SSO and session hardening | BL-FE-6 login page and 403 state finished; the real pilot login once in a browser with the operator (backend handoff item 1); session key rotation drill steps written into the deployment runbook; `--proxy-headers` (BL-BE-12) | operator (OAuth client, pilot user import) | P-07 boxes `[x]`, a non-listed Google account gets 403 |
| P-08 Ingress and TLS | BL-FE-3 nonce CSP: report-only first with a report endpoint, load `/catalog`, a table with lineage and `/ontology` with no "Refused to" message, then enforce; `security-headers.test.ts` proves no `'unsafe-inline'` in `script-src` | hub cluster session | P-08 boxes `[x]` |
| P-09 Observability | the list of metric names and labels the backend exports, and proposed alerts with their expressions proven to exist (hub K-AF-93 method) | hub cluster session | P-09 boxes `[x]` |
| P-10 Post-deployment validation and soak | Playwright against the deployed UI origin (U-4), test reports for each drill you are asked to run | hub + operator | P-10 boxes `[x]` |
| P-11 Durin integration | rebase the held PRs (backend #7-#9, frontend #9-#11) onto main; BL-BE-8 impersonation, tests first with a stub Durin that fails when the `X-Impersonate-User` header is missing for a user call or comes from the request (value only from `users.person_id`), no bot fallback for a user request (P-11.11); BL-BE-13 rbac projection sync (removed person inactive within 5 minutes, empty source changes nothing) | hub + Durin session + operator; gates P-10, Durin P-09 G1-G5, S10 PASS | P-11 boxes `[x]` |
| P-12 dvalin integration | BL-BE-9 dvalin REST client, read first; validate that job ids equal the real dvalin DAG ids before the flag goes on; the write half (replay/backfill) only after P-11 | hub + dvalin owner | P-12 boxes `[x]` |
| P-13 Authoring via bot MR to morax | BL-BE-10 bot MR client against a scratch GitLab project: one request = one branch + one MR, same Idempotency-Key = none, foreign namespace refused before any GitLab call, the bot token never logged; a record never becomes "approved" locally | hub + operator; gates P-10, morax J-2, spike 8, P-11 | P-13 boxes `[x]` |
| P-14 GitOps adoption, backup and handover | runbook sections for your components; handover notes | hub + PARENT brief | P-14 boxes `[x]`, Final Gate |

### 3.2 Durin (`new-durin-deployment/docs/DEPLOYMENT-CHECKLIST.md`; detail in the 2026-11-04 handoff, items W and G)

| Phase | Your part | Owner of the phase step / gate | Done when |
|---|---|---|---|
| P-00 Spikes (D-0) | W-0 weekly pin check (until `rc=0`, then tell the hub the same day); evidence files for S2, S3, Snew-2, S5b, S10, S11 with questions, exact commands, expected results and empty result cells (G-1); DUR-OPEN-1 part A/B done, part C waits | operator GO `P-00.G1` naming who runs; scratch namespace `durin-spike` only | every P-00 box `[x]` or a recorded blocker |
| P-01 Operator decisions (D-0) | keep the decision list current; nothing to decide yourself | operator (Q4 capacity, ingestion runtime after S2, rbac owner, GitLab project, morax read access, Harbor visibility, Redis denylist) | P-01 boxes `[x]` |
| P-02 Prerequisites outside this repo (D-1) | keep the four briefs (postgres, PARENT, euis, Keycloak) accurate against D-M7/D-M8 | operator routes the briefs; owner repos act | P-02 boxes `[x]` |
| P-03 Namespace, P-04 OpenSearch, P-05 OpenMetadata server, P-06 Bot identities (D-1) | offline review of the phase guides and scripts; `PHASE=P-03 bash scripts/deploy/apply-infra.sh --plan` style checks; report defects as docs/script PRs | hub Durin session with operator GO per phase, pinned build only (B1), capacity (B2) | pods Ready, `durin-bots.sh check` exit 0 |
| P-07 Catalog content (D-2) | W-3, W-4, W-5, W-6, W-8, W-9 complete and merged (Part 1 F-4..F-10); wire adapters validated against the scratch server in the operator's session; connector image input kept buildable | operator (image digest, first publish), morax content B9, dvalin schema B8, S5b, S11, DUR-OPEN-1 closed before the reconcile leaves report-only | second publish `creates=0 updates=0 softDeletes=0`, empty drift report |
| P-08 Quality and runs (D-3) | W-7 reader merged (F-8 fixed); writer only after SPIKE-6 (TestCaseResult shape) with recorded payloads; runs mapper after a recorded dvalin run-status payload (SPIKE-7); bridge CronJobs drafted DRAFT and suspended | dvalin 0.1.5 live (B7, hub program P3 step 14 is pending), reader secrets, operator | a test-case result visible through the read-only bot; suspending the bridge never blocks a dvalin job |
| P-09 Consumers (D-4, D-5) | rbac connector after the rbac repo exists (B6; never invent its schema); S10 evidence with the five HTTP codes for the backend stubs; keep `INTEGRATION-CONTRACT.md` true | S10 PASS (hard gate), B6, B11, Antasena P-10 | `P-09.V1..V5` after Antasena P-11 |
| Final Gate (I-8) | test reports for the drills you are asked to run (Durin down never blocks morax, dvalin or Airflow; Antasena degrades to read-only; reconcile drift empty) | operator, quiet windows only (not 05/11/17/23 UTC) | FG.1-FG.9 `[x]`, 7-day soak on the pinned build |

### 3.3 What you never do, in any phase

Run a cluster write, Helm, Vault or a scratch spike without the operator's GO naming you; un-suspend the Durin reconcile
or drop `--report-only` before DUR-OPEN-1 is closed; let the browser call Durin; answer a user request with the shared
read-only bot after P-11; mark a workflow record approved locally; print a token; push to `main`; edit morax, dvalin,
PARENT, euis or Keycloak.

---

## 4. Checklist for the next review (copy into your PR descriptions)

- [ ] Part 1: F-1, F-2, F-3 fixed and proven; F-4..F-23 fixed or answered in the PR text
- [ ] Part 2: gates D-1..D-8, B-1..B-7, U-1..U-7 with the exact expected results, numbers in the test reports
- [ ] Held PRs (backend #7-#9, frontend #9-#11) left as draft until P-11, per the operator's decision
- [ ] Mentor checklist corrected (F-23)
- [ ] Next phase named (Antasena P-02 first) with the boxes you will close and who runs the cluster part
