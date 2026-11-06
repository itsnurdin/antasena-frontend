# Durin and Antasena mentor acceptance demo

> **Hub review, 2026-11-06:** This is fixture evidence. P-02 is open. The reviewed heads failed Durin validation, backend inventory pytest and frontend coverage (78.7% lines). Fix-forward evidence requires a new hub run on the exact heads. P-11 drafts remain held.

Start with the [mentor checklist](mentor-checklist.md) for the short demo and approved-runner commands.

**Scope:** Fixture-backed feature review at Durin [#7](https://github.com/nurdins-dci/new-durin-deployment/pull/7) `609fb9b`, backend [#9](https://github.com/nurdins-dci/antasena-backend/pull/9) `a5be98c`, and frontend [#11](https://github.com/nurdins-dci/antasena-frontend/pull/11) `2f2c640`. The application ran in an in-process FastAPI test harness and React component tests. Browser routes below are walkthrough targets for an approved fixture environment. No browser or live metadata service was used for this review.

## Walkthrough and acceptance matrix

| Step | Reviewer action and expected behavior | Acceptance evidence |
|---|---|---|
| 1. Session recovery and access restrictions | Enter via `/login` or request `/catalog` with an expired session. Protected backend requests return 401 before making any metadata call. The fixture refresh returns 200 and restores access. A provider-side refusal is surfaced separately from a browser-session failure. | Actual FastAPI middleware, cookies, session refresh and status mapping ran. Google and metadata transports were mocked. |
| 2. Catalog and dataset detail | Open `/catalog` and inspect the fixture dataset. The API fixture uses `facility_silver.federated_pue_weekly`. Confirm the dataset identity and the declared metadata. Service lineage returns no inferred edges. | Real catalog list, dataset metadata and lineage handlers ran in-process. React tests exercised detail views and fallback states. |
| 3. Domains and products | In `/ontology?domain=facility`, follow a product link to `/products` and then a dataset reference back to Catalog. The API fixture uses `fixture_product`; the existing browser fixture uses `facility_energy`. | Actual product API and dataset association ran. Missing product returned 404 on complete inventory and 503 after provider refusal. Product navigation passed component tests. |
| 4. Ontology and glossary | Open `/glossary?term=business.pue` with the API fixture data. Follow the verified link to `facility.PueWeekly`, then use **Linked glossary terms** to return. A term with a mismatched domain keeps its label without an entity link. | The backend asserted resolved and unresolved entity IDs. Separate React tests verified each link direction and the empty, unavailable and retry states. |
| 5. Contracts, SLA and guarantees | In dataset detail, compare Overview and **Quality**. The API fixture declares contract version `1.0.0`, a 192-hour freshness SLA and a `building` non-null rule. Existing compiled fixtures and component tests exercise guarantees and consumers. Quality execution results remain unavailable. | The real dataset metadata API retained declarations and the UI rendered them. No check ran against an actual dataset. |
| 6. Local read-only quality evidence | Review the [first batch](quality-first-batch.json) and [resumed batch](quality-resumed-batch.json). Both rows have the same timestamp. A limit of one returned one synthetic success, then the prior checkpoint returned one synthetic failure and retained both keys. | The actual Durin report CLI ran locally. Both outputs set `readOnly=true` and `writesEnabled=false`. The [input rows](synthetic-quality-rows.json) are synthetic and separate from Antasena's provider-backed results. |
| 7. Namespace-authorized drafting | Open `/jobs/new`. The fixture user sees only `operations`. Validate the schema-compatible draft and inspect the YAML preview. An attempt to validate it in `business` returns 403. | Real workflow APIs and Morax fixture schema validation ran. Frontend tests exercised the authorized namespace and stale selection handling. |
| 8. Recorded workflow | Save the fixture draft and inspect `/changes`. Creation returns 201 and the subsequent GET reports `status=recorded`, `applied=false` and `execution=disabled`. | The local test store and record APIs ran. React tests verified the status wording and lack of execution controls. |

## Reproduce the evidence

Run these targeted checks from the corresponding checkout. The backend test sets the dummy `ANTASENA_METADATA_TOKEN` internally and confines it to an injected mock transport on a reserved invalid origin. It uses the normal session middleware and fixture OIDC exchange.

```sh
# Backend, representative joined journey and Durin-compiled projection
PYTHONPATH=.:../new-durin-deployment/connectors python -m pytest -q \
  tests/test_remote_metadata.py -k 'fixture_session_metadata_and_record_journey or native_projection_preserves'

# Durin, local synthetic export and checkpoint continuation
# Set DEMO to the absolute path of this report directory.
PYTHONPATH=connectors python \
  -m durin_connectors.quality_bridge.report --rows "$DEMO/synthetic-quality-rows.json" --limit 1
PYTHONPATH=connectors python \
  -m durin_connectors.quality_bridge.report --rows "$DEMO/synthetic-quality-rows.json" \
  --limit 1 --checkpoint "$DEMO/quality-first-checkpoint.json"

# Frontend, fixture-backed navigation and detail components
bun run test -- src/components/ontology/ontology-view.test.tsx \
  src/components/metadata/reference-pages.test.tsx src/components/catalog/table-detail.test.tsx
```

**Recorded results:** Durin 121 targeted passes. Backend 63 passes and 16 PostgreSQL variants skipped because `CI_PG_DSN` was unset. The existing Starlette TestClient deprecation warning remains. Frontend 74 targeted passes across seven files. Playwright discovery listed 12 cases. The [remote frontend image build and runtime smoke](https://github.com/nurdins-dci/antasena-frontend/actions/runs/42158002226) passed.

**Browser evidence:** No screenshots were produced. On the approved runner, set `ANTASENA_E2E_BASE_URL` to the authorized fixture UI origin and run `bun run test:e2e` from the frontend checkout. Existing definitions cover catalog, refresh, product navigation, namespace drafting and record status. Browser verification of both glossary directions and declared quality presentation is still a coverage gap. Component tests cover those paths today.

## Remaining work by dependency

| Dependency | Exact remaining work |
|---|---|
| Application behavior under existing contracts | No confirmed missing functionality in the demonstrated slice. Browser coverage remains validation work. |
| Provider contracts | Approve native reads for observed quality, usage, transformation lineage and effective access. Native contract publishing and glossary proposal lifecycle still depend on approved wire behavior. |
| Morax owner | Supply or disposition the authoritative ontology and glossary, an export of hub-reviewed Morax 38d82df, which already contains the weekly contracts and quality resource. Of the 17 historical findings, 15 are intentional bronze landings and two producer outputs need disposition. The inspected Morax checkout is `0615888`. |
| Organizational identity and RBAC | Supply the approved IdP and authoritative membership feed, then verify revocation and per-user Durin identity against the approved release. |
| Authoritative workflows | Decide the review, MR and approval integrations. Git merge, job execution, access provisioning and metadata writes remain gated separately from record status. |
| Deployment and runners | Provide the approved Durin runner and frontend browser origin. Provision backend Actions `DURIN_SOURCE_READ_TOKEN` with private Durin Contents read and supply the PostgreSQL test service. The existing OpenMetadata release gate remains in effect. |

The demo evidence is historical. The 16 feature drafts are preserved while hub remediation proceeds.
