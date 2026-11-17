# Workspace pages — 2026-11-17

Home, Overview and Guidelines are now enabled in desktop and mobile navigation.
The existing root redirect to Catalog is preserved.

Home links to the catalog, jobs, overview and usage guidelines. Overview reads the
existing catalog/job APIs through the authenticated client. Examples are excluded by
default and can be included explicitly. Counts describe definitions visible to the
current session. They never imply successful runs, data quality or access grants.
Each source has its own loading, empty, error and retry state, so one source failing
does not hide the other. Guidelines explain declaration versus live evidence, local
preview, record-only requests and the handling of credentials and companion questions.

Five overview regression tests cover loading, returned counts, example opt-in, partial
failures, retry and real empty results. The real-stack browser suite also visits all
three pages and checks the counts against the running local inventory.

Validation: lint and TypeScript passed; 202 unit/component tests passed with one
existing opt-in test skipped, on both the host and the Docker build. The frontend
coverage gate and production compilation passed; the overview component's measured
statement/branch/line coverage is 100%.
The existing 16 browser checks passed. The new workspace check initially exceeded
a five-second inventory wait; after switching to API-derived counts and a bounded
60-second wait, its targeted rerun passed against the real local stack.

Workspace-wide Runs is now implemented at `/runs`, using one bounded backend Airflow
read per history window, permission filtering, Previous/Next, refresh, unavailable/empty
states and a browsing-cap notice. Existing job-specific history remains available.
Validation: 208 frontend tests passed with one existing opt-in skip, including six new
Runs component cases; lint, types, coverage gates and production compilation passed.
All 18 browser checks passed, including the real Runs page, workspace inventory and
desktop/mobile catalog navigation.

## Remaining gaps

- Table authoring, stream authoring and contract changes require source schemas, reviewed
  ownership and a proposal/review contract. Morax remains read-only from this application.
- Quality results, privacy evidence and usage need actual read-only evidence sources.
  Declared rules are not execution results.
- Settings editing has no approved management API. Credentials must stay server-side.
- Real Google login and workflow saving require an OAuth client and reviewed users.
- AI requires authenticated sessions and configured provider credentials.
- Ontology, glossary and products need reviewed declarations in Morax; current absence
  remains visible rather than replaced by invented business metadata.

These items remain disabled or explicitly unavailable in local preview. Nothing in
this change introduces production connections or execution/approval capabilities.
