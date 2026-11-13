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
It does not inspect the current page/catalog or perform actions. A response is AI advice, not
a verified catalog observation, approval, job execution or access grant.

Only the explicit conversation and the backend's static app guide reach the provider. Prompts
and answers are kept in React memory, with at most 20 displayed turns and six bounded context
turns sent back. Closing, hiding, account change or session revocation clears/cancels chat.
The question remains after a transient provider failure for deliberate retry. A stopped request
may already have reached the provider and incurred usage. No automatic provider retry occurs.
The existing one-time authentication refresh happens only on a BFF 401.

`localStorage` contains only `visible`, `paused`, `right`, `bottom` under
`antasena:lil-nurdin:preferences:v1`. No chat, key or auth token is persisted. Model output is
rendered as text, not HTML. Unsupported response shapes/execution modes are refused.

## Local validation

```sh
bunx vitest run src/components/companion/lil-nurdin.test.tsx src/lib/assistant-api.test.ts src/components/release-readiness.test.tsx --maxWorkers=1
bunx biome check src/components/companion src/lib/assistant-api.ts src/lib/assistant-api.test.ts src/components/layout/app-shell.tsx src/components/release-readiness.test.tsx
bun run typecheck
```

**30 tests passed** across the focused companion/API/shell regression files. Tests use Happy
DOM and a mocked BFF adapter; backend tests separately exercise real FastAPI routes with
SQLite, test OIDC and isolated OpenAI mock transport. No live OpenAI request or full Playwright
acceptance suite was executed. The existing catalog/jobs/metadata fixtures are unchanged.

On November 13 the user authorized a lightweight local interactive browser check. The actual
Next development app called the real FastAPI routes over a same-origin proxy, using a disposable
SQLite store, the existing test OIDC flow and isolated OpenAI mock transport. The hoodie logo,
drag/keyboard positioning, pause/hide/show, desktop/narrow layout, questions/follow-ups, provider
failure/recovery, chat clearing and sign-out were exercised. Responses were explicitly labeled
fixtures. This was not organizational SSO, live AI, physical-device or formal hub acceptance.

The check exposed a React cross-component render warning when session refresh and opening chat
coincided. The companion now observes only the shared session query using TanStack's batched
observer with fetching disabled; SessionBoundary still owns session lookups. The Strict Mode
regression fails before this correction and passes afterward, without additional lookups.
The real-app browser recheck and captured Next log had no matching render warning.

Approved-runner follow-up: full frontend/backend suites and coverage, production build,
Playwright on desktop/mobile, logo placement across poses, touch dragging, keyboard/screen-reader
review, and image/runtime checks. Live provider testing additionally needs an approved account,
model, key, identity configuration, billing/data-policy decision and deployment owner wiring.
No Docker, production build or full browser suite was run on the laptop. The temporary local
test processes were stopped afterward. P-02 remains OPEN and P-11 remains HOLD.

## Suggested review

1. Open an authenticated Antasena page and move/pause/hide/show Lil Nurdin. Verify the DCI patch.
2. Open chat. Disabled/unconfigured/preview sessions explain why chat cannot send questions.
3. On an isolated test transport, ask about workflow records, then ask a follow-up. Check that
   both answers are plain text and that only `role`/`content` conversation fields reach the BFF.
4. Exercise an unavailable provider, session expiry/revocation, Stop waiting and Close. Chat
   must recover safely and must not leak into another account or browser storage.

Steps 1–4 were exercised in the isolated local browser check described above; remaining formal
runner requirements and live-provider prerequisites are unchanged.
