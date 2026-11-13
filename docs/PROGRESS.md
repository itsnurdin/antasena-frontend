# Progress log: antasena-frontend

## 2026-11-13: Lil Nurdin roaming hover pet

Changed the companion to a local pet: eight-frame running sprites in both directions, idle
pauses, hover waves and petting reactions. CSS transform travel stops at the visible position
on hover/drag/pause; keyboard controls, bounds, reduced motion, hidden tabs and old preferences
are supported. No chat panel or API calls from the pet. Earlier assistant code/tests retained
separately. 39 focused tests, typecheck and targeted Biome passed; real-app fixture browser
check passed in desktop/narrow layouts. No backend or raster asset changes. See
[LIL-NURDIN.md](LIL-NURDIN.md). P-02 OPEN; P-11 HOLD.

## 2026-11-13: Lil Nurdin browser verification and session observer fix

User-authorized lightweight browser check exercised the actual Next/FastAPI app with SQLite,
test OIDC and isolated OpenAI transport. Fixed a reproduced cross-component React render warning
by replacing the raw query-cache subscription with a passive, batched session observer. The
new Strict Mode race regression failed before the fix; all 30 focused tests pass afterward,
and the real-app recheck log is clean. No live AI or formal browser acceptance claimed. Details:
[LIL-NURDIN.md](LIL-NURDIN.md). Temporary processes stopped; P-02 OPEN, P-11 HOLD.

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
