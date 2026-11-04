# Phase 3: provider evidence and review preparation

Quality/Usage/Access tabs read dedicated backend observation APIs and show source, time, availability and limitations. Missing source data remains unavailable. Grant rows are explicitly partial evidence, not effective-access decisions. Declared quality contracts remain distinct from measured results. Backend service failure never silently selects Morax preview.

Approved job requests can prepare/download a source-bound YAML/assets/diff review bundle and observe an existing matching Git PR when an approved GitHub App is configured. This UI cannot create a real branch/commit/PR, merge, execute a job or provision access. Status refresh is read-only.

The Notifications page reads durable, policy-filtered submission/decision notifications and supports idempotent read acknowledgements and request deeplinks. It displays a bounded first page; older retained activity is available through API cursors. Audit export downloads the first page of namespace-authorized NDJSON; use backend cursor headers to export subsequent pages. Neither feature is an external delivery or immutable archive service.

Validation: 58 Vitest tests, Biome, TypeScript and Next production build pass. Provider observations/Git authentication use realistic fixtures; no approved actual metadata or Git bot configuration was supplied. Existing Ontology, Catalog, Jobs, Runs, drafting and approvals remain intact. Organization authentication, live service validation, effective-access evaluation and actual MR creation remain separate approval/integration gates.

Backend administrator steps, exact environment variables and current completion matrix are in backend `docs/phase3-live-integration.md` and `docs/review/phase3-completion-matrix.md`. No credentials belong in public frontend environment variables. Build the browser bundle with the approved API origin and use approved HTTPS/cookie routing.
