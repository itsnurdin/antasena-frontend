# Progress log: antasena-frontend

## Hub integration session 2026-11-07 (A12)

Hub merged #6, #13 (Antasena P-02 lane) and #7, #8 (P-07) with `--no-ff`; main `d1bc163` pushed. VM gates on the merge commit: check, typecheck PASS; 163 passed, 1 skipped; lines 88.58 %, branches 80.09 %; build PASS; Playwright list 11; real Dockerfile built on the VM and run `--read-only --tmpfs /tmp --cap-drop ALL`: `/healthz` 200, `/catalog` 200, CSP header present, 0 EROFS, 0 Google font references. The 10 contract fixtures are byte-equal to backend main. Held: #9-#11 (P-11). #12 must not merge as is (N-2: it carries the held stack, not #13): rebase it docs-only. Open: R3-G (`/api#frag` return path), stale rows BL-FE-4/BL-FE-7, F-18 parity not a CI gate. Close superseded #3 and #5 in the GitHub UI.

## P-02 evidence follow-up — 2026-11-06

See [release evidence](test-reports/p02-release-evidence-2026-11-06.md). Hub gates remain open.

## Hub remediation — 2026-11-06

P-02 work adds meaningful job, shell and lineage coverage and the read-only catalog runtime probe. See [targeted evidence](test-reports/hub-remediation-2026-11-06.md). P-11 integration remains in draft.
