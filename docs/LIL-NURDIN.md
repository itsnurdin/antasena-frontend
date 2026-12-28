# Lil Nurdin companion

The optional hamster appears in the authenticated Antasena shell. Click **Lil Nurdin** in the
header to hide/show him. Click the hamster to ask a question. Drag to move him; keyboard arrows
move him and Home resets his position. Pause stops animation; reduced-motion preferences and
hidden tabs also stop it. The companion remains usable when AI is disabled/unconfigured.

Lil Nurdin uses the original transparent 8×11 sprite atlas from the user-provided hamster ZIP
and the exact supplied DCI logo as a pose-positioned hoodie patch. No remote font, image,
animation library or CDN is added. Source checksums and frame geometry are in
[the artwork README](../public/companions/lil-nurdin/README.md).

## Chat and configuration

The question panel uses `GET /api/v1/assistant/capabilities` and
`POST /api/v1/assistant/messages` through the existing BFF cookie/refresh request core. It
requires backend branch `feat/lil-nurdin-assistant` or its eventual merged equivalent. On an
older BFF, chat shows a connection error; the visual companion still works.

OpenAI is implemented server-side behind a replaceable provider interface. The operator must
choose an approved model, configure `ANTASENA_ASSISTANT_MODEL` and
`ANTASENA_ASSISTANT_API_KEY` on the backend, and opt in with
`ANTASENA_ASSISTANT_ENABLED=true`. The backend's `docs/LIL-NURDIN.md` is the connection contract.
The feature defaults to disabled and requires an actual organizational session and audit
store; `auth_mode=disabled` preview cannot make model calls. No browser key/model setting is
needed. Keep `NEXT_PUBLIC_API_URL` empty and use the existing same-origin development proxy
for local UI/BFF operation. This work does not configure an account or invoke the paid API.

The panel supports suggestions, explicit questions, recent context, plain-text answers,
truncation/refusal messages, error/retry states, rate limits, stop waiting and clearing chat.
It does not automatically inspect the current page/catalog or perform actions. A response is AI advice, not
a verified catalog observation, approval, job execution or access grant.

Only the explicit conversation, the backend's static app guide and selected metadata after
opt-in reach the provider. Prompts
and answers are kept in React memory, with at most 20 displayed turns and six bounded context
turns sent back. Closing, hiding, account change or session revocation clears/cancels chat.
The question remains after a transient provider failure for deliberate retry. A stopped request
may already have reached the provider and incurred usage. No automatic provider retry occurs.
The existing one-time authentication refresh happens only on a BFF 401.

`localStorage` contains only `visible`, `paused`, `right`, `bottom`, `size`, `quiet` and
`reduceMotion` under `antasena:lil-nurdin:preferences:v1`. No chat, key or auth token is persisted. Model output is
rendered as text, not HTML. Unsupported response shapes/execution modes are refused.

## Providers, waiting and errors (2026-11-17)

The BFF chooses the provider (`bifrost`, `openai`, self-hosted `ollama`, or the local-only `fake` with
canned replies); the browser cannot. The panel header and the intro text name it, e.g.
"Ollama (self-hosted) · qwen2.5:3b", and every answer ends with "Answered by <provider · model>"
from the reply. The consent text says where questions go (OpenAI outside Antasena, the
operator's Ollama server, or the canned stub).

While waiting, the question is shown in the transcript as "You · sending", with a typing
indicator, an elapsed-seconds counter after 3 s and, after 15 s, a note that self-hosted
models can be slow for the first question. On failure the question goes back into the box;
503/5xx, 429 and network failures offer **Try again** (one explicit resend, never automatic),
401/403/422 do not. Ctrl+Enter sends; Enter adds a line. Long answers wrap anywhere and the
panel scrolls to the start of a new answer. Below 640 px the panel fills the screen, inputs use
16 px text (no iOS zoom) and the form respects the safe-area inset. The dev proxy timeout is
190 s (`experimental.proxyTimeout`, used only by the local `/api` rewrites) so a slow local
model is not cut off by Next's 30 s default.

Local UI development without any model: start the backend launcher with the fake provider
(backend `docs/local-hosted-chat.md`) and type `#long`, `#slow`, `#error`, `#ratelimit`,
`#truncated` or `#context` in a question. `e2e/lil-nurdin-local-chat.spec.ts` drives these at
1280 px and 390 px (`ANTASENA_LOCAL_CHAT_E2E=fake`) or checks one real Ollama reply
(`ANTASENA_LOCAL_CHAT_E2E=ollama`), with `ANTASENA_E2E_BASE_URL=http://localhost:<ui port>`.

## Lookups (2026-12-28)

When `/capabilities` reports `lookup: true`, the panel offers **Let Lil Nurdin look things up for this chat**. It is off
until chosen, and says what is read and where it goes. The question then carries `lookup: true`. While it works, the
waiting line names the lookup ("searching the catalog"); an unknown tool name is never shown. Every lookup that found
something is a source under the answer. A table name that is in nothing Lil Nurdin read is listed in a warning. What
may be read, and the limits, are decided by the backend: its `docs/LIL-NURDIN.md`, "Lookups".

## Selected ClickHouse context

Enable **Share one dataset’s metadata with the AI** (under *Dataset context (optional)*) to load the datasets declared in Morax, present in
ClickHouse and authorized for your `metadata:read` namespaces. The selector calls
`GET /api/v1/assistant/datasets`; sending a question adds only `dataset_id`, never SQL or
browser-authored evidence. The backend reads bounded system table/column metadata.

The disclosure precedes selection and lists what is shared (table name, column names and
types, engine, estimated row count), what is never shared and where it is sent. Once a dataset
is chosen, a line above **Send question** repeats which dataset the question will include. No row values, comments or DDL are sent. Answers show the ClickHouse
source, observation timestamp, estimated count (or unavailable), truncation and catalog link.
Missing, denied or disconnected context fails without silently asking a general question.
Changing datasets, disabling context, closing chat or losing the session clears conversation;
dataset choices stay in memory and are cleared on close/session loss.

## Windows fixture demonstration

Reuse the already running, local-only ClickHouse; do not run seed or Airflow startup again.
Backend terminal (locked development dependencies required):

```powershell
.venv/Scripts/python -m tests.lil_nurdin_demo --fixture-demo
```

Frontend terminal:

```powershell
$env:NEXT_PUBLIC_API_URL=''
$env:ANTASENA_DEV_API_PROXY='http://localhost:18001'
node node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port 3002
```

Open http://localhost:18001/__fixture__/signin to enter the UI on localhost:3002. This is
fixture identity and model transport with real local ClickHouse metadata; answers visibly
say **[Fixture model]**. No paid API or real Google login is used. Both processes bind only
to loopback and are separate from the regular Compose UI/BFF. Stop them with Ctrl+C.
For real answers, approved organizational SSO, audit store, model ID and server key remain
required. Disabled authentication is never allowed to call a paid model.

Mentor walkthrough: open the hamster, opt into metadata, select
`example_gold.summary_widget__daily`, ask about columns and estimated size, inspect the
source/timestamp/catalog link, then change datasets or turn metadata off and check that
the conversation clears. Close/reopen to confirm memory-only chat.

On 2026-11-16, Chromium passed this flow at 1280px and 390px against the actual BFF routes
and live ClickHouse, using fixture OIDC/model responses. It also checked close/reopen and
that no question or dataset choice entered browser storage. Screenshots are in ignored
`test-results`. All 35 focused component/API/shell tests, Biome and type checking passed. For this
Windows Node version, set `$env:NODE_OPTIONS='--no-experimental-webstorage'` before Vitest.

To repeat the browser checks with both fixture servers running:

```powershell
$env:ANTASENA_E2E_BASE_URL='http://localhost:3002'
$env:ANTASENA_LIL_NURDIN_FIXTURE_E2E='1'
bunx playwright test e2e/lil-nurdin-clickhouse.spec.ts
```

These results do not prove real SSO or a live model answer. Full suites, PostgreSQL and
release/container acceptance for this change remain outstanding. **P-02 OPEN; P-11 HOLD.**

## Original companion validation

```sh
bunx vitest run src/components/companion/lil-nurdin.test.tsx src/lib/assistant-api.test.ts src/components/release-readiness.test.tsx --maxWorkers=1
bunx biome check src/components/companion src/lib/assistant-api.ts src/lib/assistant-api.test.ts src/components/layout/app-shell.tsx src/components/release-readiness.test.tsx
bun run typecheck
```

**29 tests passed** across the focused companion/API/shell regression files. Tests use Happy
DOM and a mocked BFF adapter; backend tests separately exercise real FastAPI routes with
SQLite, test OIDC and isolated OpenAI mock transport. No live OpenAI request or browser E2E was
executed. The existing catalog/jobs/metadata fixtures are unchanged.

Approved-runner follow-up: full frontend/backend suites and coverage, production build,
Playwright on desktop/mobile, logo placement across poses, touch dragging, keyboard/screen-reader
review, and image/runtime checks. Live provider testing additionally needs an approved account,
model, key, identity configuration, billing/data-policy decision and deployment owner wiring.
No Docker, build or browser was run on the laptop. P-02 remains OPEN and P-11 remains HOLD.

## Suggested review

1. Open an authenticated Antasena page and move/pause/hide/show Lil Nurdin. Verify the DCI patch.
2. Open chat. Disabled/unconfigured/preview sessions explain why chat cannot send questions.
3. On an isolated test transport, ask about workflow records, then ask a follow-up. Check that
   both answers are plain text and that only `role`/`content` conversation fields reach the BFF.
4. Exercise an unavailable provider, session expiry/revocation, Stop waiting and Close. Chat
   must recover safely and must not leak into another account or browser storage.

Steps 1–4 describe the original review; the destination demonstration above adds browser and
live local ClickHouse checks with fixture identity/model transport.

## Built-in local guide — 2026-11-17

Opening Lil Nurdin now starts with **Built-in local help** for every session, including
the unsigned local preview. It provides authored guidance for catalog fields, run states,
Bronze/Silver/Gold tiers and unconfigured features. Native disclosure controls make the
topics keyboard-accessible. This mode performs no assistant request or capability check.

Page guidance follows client navigation. A selected catalog URL offers Columns and Lineage
links; a valid job URL offers an execution-history anchor. Dataset/job identifiers are
bounded, validated and encoded into internal links. No dataset-to-job mapping is guessed.
Semantic pages and general workspace pages explain their available navigation and evidence.

**AI chat** is a separate explicit button. Entering it retains the existing session/provider
requirements and opt-in dataset sharing. Route context, help text and selected URL identifiers
are never added to its prompt, conversation or dataset consent state. Returning to Local help
unmounts AI chat, aborts pending work and discards its draft/history. Reopening the pet starts
in local mode. Only existing position/visibility/pause preferences are stored.

Pause, hide, drag, reduced-motion behavior and Escape/focus return are preserved. Local help
gets focus on opening, and its content scrolls within the panel on small screens.

The companion regression suite includes 40 tests covering the original AI behavior, local
guidance, route changes, malformed identifiers, sessionless access and AI cancellation.
Desktop/mobile browser checks also verify local-help navigation makes no assistant requests.
The full frontend gate passed 224 tests with one existing opt-in skip, plus lint, types,
coverage and production compilation. All 20 browser checks passed against the rebuilt
local stack. No live AI provider was called. Catalog tab deep links now also update an
already-open dataset detail, and job details provide an execution-history anchor.

## Additional sprites and hosted-chat test

The floating idle pet now follows the mouse using all sixteen supplied look poses.
The local-help header plays the existing wave, extra six-frame curious row, and a brief
happy response to shortcuts. Blank cells are excluded. Pause/reduced-motion/background
and touch behavior remain respected; there is no automatic walking over page controls.

For a real hosted answer without finishing Google setup, the paired backend provides
`tools/start_local_chat.ps1` and `docs/local-hosted-chat.md`. It starts a separate localhost
UI/BFF with a temporary development identity and the existing server-side OpenAI adapter.
The key belongs only in the backend's ignored `.local/assistant.env`. This is separate
from the ordinary local preview and organizational sign-in; no metadata sharing or workflow
saving is authorized for that temporary identity. A real API key is required for real replies.

Validation: 227 frontend tests passed with one existing opt-in skip, including 43 companion
tests. Lint, types, coverage and production build passed. All 21 browser checks passed,
including directional poses, curious reactions, pause and reduced motion. The original
sprite atlas SHA-256 is unchanged. The hosted-chat key file was empty at validation time;
no real paid provider request was made.

## Settings menu and reactions — 2026-11-17

The **Lil Nurdin ⚙** button under the pet opens a small, non-modal settings dialog built from
native controls (radio group, checkboxes, buttons):

- **Size**: Small (0.75×), Medium (default) or Large (1.25×). Position is re-clamped so the
  pet stays on screen.
- **Quiet mode**: no unsolicited reactions (hover, idle variations, mouse following). Clicks,
  drags and keyboard moves still get their reactions.
- **Reduce motion**: manual toggle on top of `prefers-reduced-motion`. When the system asks
  for reduced motion the box shows checked and disabled. Either source shows still poses
  and skips all reactions; open panels also receive the still state (their Pause button then
  only toggles the stored pause flag).
- **Pause animations**, **Reset position** (same as Home on the pet) and **Hide pet**. A
  hidden pet comes back through the **Lil Nurdin** header button, which receives focus.

Focus moves to the selected size on opening; Escape closes and returns focus to the settings
button; moving focus elsewhere closes it. The dialog flips left/right and above/below so it
fits at phone width (checked at 390px).

Preferences are validated on load (unknown size, non-boolean flags, non-finite positions and
non-object JSON fall back to defaults). Every storage read and write is wrapped, so blocked or
empty storage still gives a working pet with in-memory settings.

The atlas has no unused populated cells (all 7+8+8+4+5+8+6+6+6 pose frames and 16 look tiles
are already played), so the floating pet reuses existing poses for new reactions:
curious on mouse hover (8 s cool-down, not for touch), an idle cycle of happy, thinking and
curious every 30 s, a happy landing after a drag and a short run on left/right arrow moves.
Hover, idle and mouse following are unsolicited; paused, reduced motion, hidden documents and
open panels suppress every reaction.

Validation: 235 frontend tests passed with one existing opt-in skip (51 companion tests, 8
new in `pet-controls.test.tsx`), Biome, types and production build passed. The route-mocked
`e2e/lil-nurdin-controls.spec.ts` passed at 1280px and 390px against `next start` on a
local port:

```powershell
$env:ANTASENA_E2E_BASE_URL='http://127.0.0.1:3022'
bunx playwright test e2e/lil-nurdin-controls.spec.ts
```

`assistant-panel.tsx` is unchanged; it still receives `paused`, `mood` and `setMood` only.
