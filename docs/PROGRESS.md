# Progress log: antasena-frontend

## 2026-12-28: every page rebuilt after the shared design (branch feat/portal-layout)

Operator: make it a copy of the design, in English, with Inter, and show the parts without data as marked samples.
The design's stylesheet and icons are used directly (`src/app/portal.css`, `src/components/portal/`). New pages:
Streams, Create stream, New data contract, Roadmap, Coverage. Home is a chat on the page itself. Real data is used
wherever the API has it; everything else is example content marked Sample (`src/lib/sample/`), and its buttons send
nothing. Each page was measured against the design element by element. Known differences: English wording and number
format, "Not measured" where a real record has no value, Sample tags, search and filters the design does not have.
This entry replaces what the next one says about fonts and left-out parts. Reviewed for false claims, lost features,
bugs, looks (139 states) and accessibility. The optional Delta pointer (branch feat/octo-cursor, `three` 0.180.0) is
merged in, and on 2026-12-29 was rebuilt after its concept video: he parks beside things and an arm touches the exact
point. Not included: volume, the eight-jobs page, and anything over the browser's own right-click menu. Checked with example records only: no real backend, sign-in or assistant answer. No push.

## 2026-12-28: area menu, title box, records beside their list (branch feat/portal-layout)

Structure and look taken from a design mock the operator shared. An area menu with the pages of the area beside it;
search, account and theme moved into it and the desktop top bar is gone. Page titles are a box with the page icon.
Dataset tabs are a vertical rail. Jobs, table definitions and contracts show their list beside the open record.
Home is a question box on a moving background that opens Lil Nurdin with the text filled in; the cards moved to
`/overview`. Left out: everything the API has no data for (freshness and quality percentages, notifications,
streams, pause or backfill). The font stays DM Sans (the mock uses Inter). Checked with fixtures in both themes (axe
clean on seven pages, 25 mocked browser tests); the backend was not running, so not with real data. No push.

## 2026-12-28: name the Bifrost gateway (branch feat/assistant-bifrost)

The AI chat names "DCI AI gateway (Bifrost)" as provider and as the place a question goes to. No push.

## 2026-12-28: let Lil Nurdin look things up (branch feat/assistant-lookups)

An opt-in in the AI chat panel, the name of the running lookup, lookups as sources, and a warning for table names that
are in nothing it read. Needs backend branch `feat/assistant-lookups`. Details: `LIL-NURDIN.md`, "Lookups". No push.

## 2026-12-23: Home for finding data and for checking jobs (branch feat/home-followups)

Operator: people open Antasena for both. Home shows the catalog flow and, beside it, a Jobs panel with the latest
run of each job (failures first, then running or queued) from Airflow's newest 100 runs, above the job counts
(`src/components/workspace/recent-runs.tsx`). A failure that was followed by a good run is not listed as one.
Example jobs are left out until examples are included. Run history that the operator switched off (404) is said
plainly, not shown as an error. Database bars share one scale across the tiers. Failed, running and queued runs
were checked with sample data: the local Airflow has only successful runs of one example job. No push.

## 2026-12-23: a settled look, a database filter and safer request forms (branch feat/ui-hardening)

Look: green navigation, record names that lead with the table, sentence-case labels, fewer boxes. Home shows
the catalog from bronze to gold and every tier and database count links to those datasets. The catalog has a database filter and
its totals moved into the filters (`catalog-summary.tsx` is removed). Jobs have a tier column; quality rules and
privacy entries sort. A 404 on a job, contract or definition is a page with a heading instead of an alarm, and
render errors have their own pages. An Airflow sign-in failure (502) says that an operator has to fix it.

Request forms: an edit withdraws the old validation result, a second click cannot record the same draft twice,
a dataset of the previous namespace is no longer kept, invalid JSON names its box. Closing
the tab, following a link or signing out with unsaved input asks first (`src/lib/unsaved.ts`); the browser's Back
button and the search dialog do not ask.

The lineage graph is loaded only on its tab: script for `/catalog` 292.7 kB to 243.0 kB gzip (other pages grew
by about 5 kB). New `e2e/security-policy.spec.ts` fails on any message about the content security policy.
Accessibility (axe, both themes): no violations on 31 pages (dev server) and 42 states (production build). Runs, records,
audit and the request forms were checked with fixtures, not a live Airflow or OIDC session. No push.

## 2026-12-23: search, linked pages and one list style (branch feat/ui-revamp)

Global search on Ctrl+K. One top bar (search, account, theme) replaces the session strip and the workspace
bar. The catalog list uses the full width until a dataset is open; the open tab and the sort order are in the
address. Jobs, datasets, contracts and definitions link to each other, only for ids that exist. Schedules are
shown in words beside the cron text, runs show their duration, records and audit events are tables. Contracts,
quality and privacy have a search box. Home and the list pages share one cached read. Two e2e specs that had
gone stale (catalog endpoint, hidden pet at 390 px) are fixed and `e2e/global-search.spec.ts` is new.
Populated runs, records, audit and the request forms were checked with fixtures, not a live Airflow or OIDC
session (Docker was not running). No push.

## 2026-11-17: chat panel polish for local providers (branch feat/assistant-local-providers)

Shows which provider/model answered (header, intro, per answer), the pending question with a
typing indicator and elapsed time, explicit Try again for retryable failures (5xx, 429, network),
Ctrl+Enter, wrapping of long answers, a full-screen layout below 640 px, a clearer dataset
consent box (shared / never shared / sent to) and fixes the undefined `text-mute` colour.
Dev proxy timeout raised to 190 s for slow local models. Vitest 235 passed, 1 skipped; biome,
tsc and build pass. Playwright `e2e/lil-nurdin-local-chat.spec.ts`: fake scenarios at 1280/390 px
and one real Ollama (qwen2.5:3b) reply passed against the loopback launcher on 18011/3012.
Pairs with the backend branch of the same name. No push.

## 2026-11-12: Lil Nurdin companion (local feature branch)

Original hamster sprites with the exact supplied DCI logo on a pose-positioned hoodie patch;
drag/keyboard positioning, pause/reduced motion, hide/show and memory-only question panel.
Uses the BFF session/refresh core and new question-only assistant API, with explicit unavailable,
denied/expired, retry/cancel and safe plain-text response states. 29 focused companion/API/shell
tests passed in Happy DOM. No live AI, browser E2E, production build, Docker or push. Setup and
runner requirements: [LIL-NURDIN.md](LIL-NURDIN.md). P-02 OPEN; P-11 HOLD.

## Hub integration session 2026-11-07 (A12)

Hub merged #6, #13 (Antasena P-02 lane) and #7, #8 (P-07) with `--no-ff`; main `d1bc163` pushed. VM gates on the merge commit: check, typecheck PASS; 163 passed, 1 skipped; lines 88.58 %, branches 80.09 %; build PASS; Playwright list 11; real Dockerfile built on the VM and run `--read-only --tmpfs /tmp --cap-drop ALL`: `/healthz` 200, `/catalog` 200, CSP header present, 0 EROFS, 0 Google font references. The 10 contract fixtures are byte-equal to backend main. Held: #9-#11 (P-11). #12 must not merge as is (N-2: it carries the held stack, not #13): rebase it docs-only. Open: R3-G (`/api#frag` return path), stale rows BL-FE-4/BL-FE-7, F-18 parity not a CI gate. Close superseded #3 and #5 in the GitHub UI.

## P-02 evidence follow-up — 2026-11-06

See [release evidence](test-reports/p02-release-evidence-2026-11-06.md). Hub gates remain open.

## Hub remediation — 2026-11-06

P-02 work adds meaningful job, shell and lineage coverage and the read-only catalog runtime probe. See [targeted evidence](test-reports/hub-remediation-2026-11-06.md). P-11 integration remains in draft.


## Branch consolidation — 2026-11-17

See [branch disposition and verification](branch-consolidation-2026-11-17.md). Active uncommitted work is excluded. No deployment or production gate changed.

## Access states and doc refresh — 2026-11-23

Catalog and jobs pages now say "no access" on a 403 and "session expired" on a 401 instead of a generic
error, and hide Retry for both (`src/lib/access-error.ts`, same wording as the metadata pages). Docs brought
in line with the code: R-FE-5/6/8/19 descriptions, the open-blocker list (BL-FE-4 closed 2026-11-18, BL-FE-8
digests and labels done), BL-FE-6, test counts. Also recorded here: the 2026-11-18 local fonts and coverage work
(BL-FE-4, BL-FE-7) and the newest-first audit paging (`f65702b`, backend `2aaf522`). Laptop: biome, tsc, vitest
359 tests (358 passed, 1 skipped), coverage thresholds met; contract parity with backend `2aaf522` passed. No VM run, no push.
