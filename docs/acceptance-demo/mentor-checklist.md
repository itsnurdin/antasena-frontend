# Mentor checklist — fixture-backed acceptance

> **Hub review, 2026-11-06:** This is fixture evidence. P-02 is open. The reviewed heads failed Durin validation, backend inventory pytest and frontend coverage (78.7% lines). Fix-forward evidence requires a new hub run on the exact heads. P-11 drafts remain held.

Review these heads together: [Durin #7](https://github.com/nurdins-dci/new-durin-deployment/pull/7) `609fb9b`, [backend #9](https://github.com/nurdins-dci/antasena-backend/pull/9) `a5be98c`, and [frontend #11](https://github.com/nurdins-dci/antasena-frontend/pull/11) `2f2c640`. All three local worktrees were clean. The [full walkthrough](README.md) lists the routes and expected responses.

## Three local demo checks

Run each block from the named checkout with the existing dependencies installed. Set REPO_ROOT to the directory containing the three checkouts. Activate each Python checkout’s own prepared environment before its commands. The commands reproduce the checked fixture paths. The backend test injects a dummy `ANTASENA_METADATA_TOKEN` into mock transport internally. No credential or service URL is needed for the local demo.

1. **Backend journey.** Verify session expiry and recovery, catalog and product reads, validated glossary references, SLA and quality declarations, authorized job drafting, foreign namespace refusal, and record retrieval with `applied=false` and `execution=disabled`.

   ```sh
   cd "$REPO_ROOT"/antasena-backend
   PYTHONPATH=.:../new-durin-deployment/connectors python -m pytest -q \
     tests/test_remote_metadata.py -k 'fixture_session_metadata_and_record_journey or native_projection_preserves'
   ```

2. **Frontend journey.** Verify catalog detail and product links, reciprocal glossary and ontology links, error recovery, and the Quality tab's declared SLA and guarantees. These are React component tests.

   ```sh
   cd "$REPO_ROOT"/antasena-frontend
   bun run test -- src/components/ontology/ontology-view.test.tsx \
     src/components/metadata/reference-pages.test.tsx src/components/catalog/table-detail.test.tsx
   ```

3. **Durin quality continuation.** Set `DEMO` to the absolute directory containing this checklist. Compare the first and resumed reports. Each reads one synthetic row. The second skips the previously seen equal-time row and retains both keys.

   ```sh
   cd "$REPO_ROOT"/new-durin-deployment
   export PYTHONPATH=connectors
   python -m durin_connectors.quality_bridge.report \
     --rows "$DEMO/synthetic-quality-rows.json" --limit 1
   python -m durin_connectors.quality_bridge.report \
     --rows "$DEMO/synthetic-quality-rows.json" --limit 1 \
     --checkpoint "$DEMO/quality-first-checkpoint.json"
   ```

Recheck results: backend **2 passed, 1 PostgreSQL variant skipped**, frontend **29 passed**, and both Durin reports plus the derived checkpoint matched the saved JSON exactly. The broader recorded targeted runs were 121 Durin, 63 backend and 74 frontend passes. Playwright discovered 12 definitions. Browser execution and screenshots remain pending.

## Acceptance matrix

| Capability | Review classification | Evidence or remaining requirement |
|---|---|---|
| Quality export and checkpoint continuation | Implemented offline | CLI output reproduced exactly. Input observations are synthetic. |
| Conservative lineage, inventory and reconciliation preview | Implemented offline | Targeted suites cover evidence limits, GET-only comparison and retirement safeguards. |
| Session, catalog, product, ontology, glossary, declared SLA and quality | Fixture-tested application | Real backend handlers ran in-process. Frontend navigation ran in components. Live provider and browser validation are separate. |
| Job drafting and workflow records | Fixture-tested application | Namespace authorization and record-only status passed. PostgreSQL verification remains pending. |
| Observed quality, native lineage, usage and effective access | Externally gated | Approved read contracts and a development metadata service are needed. |
| Authoritative content, identity and workflows | Externally gated | the approved Morax export, ontology/glossary and two producer dispositions (15 intentional bronze landings), IdP and membership inputs, and authoritative workflow decisions remain open. |

## Commands for the approved runner

**Backend PostgreSQL, full suite and coverage.** The operator must first provision the backend Actions secret `DURIN_SOURCE_READ_TOKEN` with Contents read access to private Durin. The existing workflow supplies its PostgreSQL test service. Rerun backend P-02 #10 at ff28e9e from the backend checkout. The hub must also validate the dependent final heads:

```sh
gh run rerun 42186049357
gh run watch 42186049357 --exit-status
```

On an approved standalone runner with dependencies already installed from the lockfile and the approved PostgreSQL test DSN injected:

```sh
: "${CI_PG_DSN:?Approved PostgreSQL test DSN required}"
uv run --no-sync pytest -q -rfs --cov=src --cov-fail-under=80
```

**Frontend coverage and Playwright.** On the approved frontend runner at P-02 candidate `1fc2bab`, inject `ANTASENA_E2E_BASE_URL` with the authorized fixture UI origin. The runner must have Playwright Chromium and its system dependencies.

```sh
bun install --frozen-lockfile
bun run test:coverage
: "${ANTASENA_E2E_BASE_URL:?Approved fixture UI origin required}"
bun run test:e2e
```

Coverage gates are 80% lines and statements and 70% branches. P-02 candidate 1fc2bab discovers five browser cases. The held stack discovers 12. The hub must resolve the 12-case U-4 requirement against P-02 scope before sign-off. Do not use the held P-11 stack to claim a P-02 pass. Existing Playwright definitions use mocked API traffic. Reciprocal glossary navigation and declared quality still need browser coverage. The remote production image build and runtime smoke have already passed.

**Durin full suite, coverage and offline checks.** The hub operator must provide the approved `vm-ci.sh` path and approved Python image reference. The hub brief identifies the helper on hub origin/master; this workspace lacks the approved hub checkout. Set `DURIN_VM_CI`, `DURIN_RUNNER_IMAGE`, `APPROVED_MORAX_CHECKOUT` and `APPROVED_MORAX_REF` using operator-supplied values. Run from the Durin checkout using the provided [suite script](durin-checks.sh) and [read-only Morax script](durin-morax-evidence.sh):

```sh
: "${DURIN_VM_CI:?Approved VM helper required}"
: "${DURIN_RUNNER_IMAGE:?Approved runner image required}"
bash "$DURIN_VM_CI" . 779f589 "$DURIN_RUNNER_IMAGE" "$DEMO/durin-checks.sh"

: "${APPROVED_MORAX_CHECKOUT:?Approved Morax checkout required}"
: "${APPROVED_MORAX_REF:?Reviewed Morax ref required}"
VCI_EXTRA_REPO="$APPROVED_MORAX_CHECKOUT" VCI_EXTRA_REF="$APPROVED_MORAX_REF" \
  bash "$DURIN_VM_CI" . 779f589 "$DURIN_RUNNER_IMAGE" "$DEMO/durin-morax-evidence.sh"
```

## Minimum actions for live integration acceptance

1. Provision approved runner access, backend private-dependency read access, the PostgreSQL test service and the approved browser origin. Run the checks above.
2. Supply an authorized development metadata endpoint and scoped read identity. Confirm the required OpenMetadata release gate and provider read contracts. Verify catalog and inventory with GET-only requests using the approved identity.
3. Obtain the Morax owner's reviewed declarations or written dispositions. Verify organizational login, membership and revocation with the approved IdP/RBAC owners.
4. Keep authoritative workflow approval and execution gated pending owner decisions. Review record-only behavior separately.

The three hub findings require fixes and retesting on the existing stacks. All reviewed draft histories are preserved.

### Fix-forward evidence

Frontend P-02 review container at `895e93b` passed [GitHub Actions](https://github.com/nurdins-dci/antasena-frontend/actions/runs/42183352178): 155 tests passed, one cross-repository check skipped, 88.70% lines, 88.11% statements, and 79.66% branches. The non-root read-only runtime served /catalog and /healthz with no EROFS detected by the probe. The later P-02 candidate `1fc2bab` also passed [GitHub Actions](https://github.com/nurdins-dci/antasena-frontend/actions/runs/42186048507), with zero Google Fonts host references in the production output. This is review evidence. Hub and GitLab validation remain required. Exact-ref local byte parity passed for all 10 copied fixtures in P-02 pair `1fc2bab` / `ff28e9e` and held pair `439434b` / `915ca3e`. Resync to the merged backend SHA remains pending.

| Mutant | File:line | Killing focused test | Result |
|---|---|---|---|
| Ignore selected namespace | src/components/jobs/jobs-view.tsx:27 | filters jobs by namespace and search | Killed |
| Request wrong job detail identity | src/components/jobs/job-detail-view.tsx:32 | loads the requested job after retry | Killed |
| Clear active desktop navigation | src/components/layout/app-shell.tsx:77 | marks navigation active | Killed |
| Enable an external lineage node | src/components/catalog/lineage-graph.tsx:31 | opens only an internal non-root dataset | Killed |

The two weekly Python outputs remain genuine findings. The revised Durin job evidence CLI reports the 15 known runner-owned bronze landings separately as warnings. The approved Morax revision and hub scripts remain required for D-4/D-5.
