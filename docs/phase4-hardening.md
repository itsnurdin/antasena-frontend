# Phase 4 offline hardening — 2026-11-05

Based on fetched main `c5f2914`, preserving the supervisor's Google session and record-only
contracts. No Phase 2/3 approval execution or Git writer was restored. Commit locally only.

## Implemented

- Dedicated `/login?return=` route with internal-only `next`; distinct initial/background 403
  states; background failure/expiry continues to keep unsaved draft components mounted.
  No automatic navigation was added: that decision remains with the operator.
- Missing operational DTO keys/fixtures copied byte-exact from backend `9e0f082`, with hashes:
  validation, job schemas/source/record, audit cursor and both 422 forms. Backend responses were
  not changed to fit the UI. Catalog/Products/EntityGraph tests use generated backend GET
  responses over its repository-owned Morax fixture, explicitly labeled draft preview.
- Three local Latin variable WOFF2 families, original SIL OFL copyright/licenses and exact
  source/hash provenance. `next/font/local` retains the existing CSS variables. Other scripts
  use system fallbacks. Asset-integrity checks pass; Google-blocked production build is pending.
- Report-only `script-src-attr 'none'` candidate preserves enforced CSP and bootstrap behavior.
  This is NOT a nonce implementation or a claim that unsafe-inline is removed. Nonces require
  operator approval for per-request rendering and browser report-only proof before enforcement.
- Keyboard-focusable scroll region for wide ontology graphs, wrapping product cards, Jobs
  colors use theme tokens. Real-device contrast/accessibility/browser proof remains pending.
- Coverage-v8 and 80% lines/statements / 70% branches gate for library/component source;
  five network-mocked Playwright journeys collect. No full coverage/E2E/browser run occurred.
- Existing base image tags pinned to verified Docker Registry manifest digests, configurable
  BUN_IMAGE/NODE_IMAGE arguments and OCI revision metadata. Remote runtime job now requests
  read-only root, /tmp tmpfs, dropped capabilities and no-new-privileges. No container ran here.
- GitLab validate/manual-E2E pipeline prepared. Operator must provide a digest-pinned approved
  `ANTASENA_UI_CI_IMAGE` (Node/Bun and compatible browser dependencies for E2E), project runner
  permissions and approved UI process. No image push or deployment job exists.

## Targeted local evidence and runner commands

Targeted Vitest checks: session boundary 15, extended contract 3, login/report-only headers 2,
asset integrity 1, Catalog/EntityGraph/Products 5; six existing security-header checks also pass (32 total). A separate fixture comparison against the local reviewed backend also passes. Full combined acceptance remains pending. TypeScript passes after regenerating stale
local Next route types (`next typegen`); old Phase 3 generated types were preserved under /tmp.
Biome checks cover changed source. These are not full-suite or combined acceptance results.

On the approved runner: `bun install --frozen-lockfile`; `bun run check`; `bun run typecheck`;
`bun run test:coverage`; `NEXT_PUBLIC_API_URL= bun run build`. Confirm no Google font URLs
remain in build output. Start the reviewed UI through authorized runner instructions, set
`ANTASENA_E2E_BASE_URL` to its approved credential-free origin, then `bun run test:e2e`.
No server or build is started implicitly by Playwright. Without a supplied base, flows skip;
listing five tests is not five passing browser journeys. Collect console/CSP reports and mobile
viewport evidence there, then perform the read-only container runtime proof. Do not commit traces.

## Still gated

VM/helper access and exact permissions, actual Google pilot/callback configuration, nonce/dynamic
rendering decision, live Durin per-user gates S10/P-11 and real record-to-Morax GitLab integration.
No backend contract assumption substitutes for those approvals. Full-suite coverage thresholds,
production build, remote container/registry proof and cross-repo acceptance are pending, not passed.
