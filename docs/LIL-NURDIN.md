# Lil Nurdin hover pet

Lil Nurdin is a floating pet in the Antasena shell. He takes short runs across the page using
the supplied left/right running sprites, rests, waves when hovered, and reacts happily when
clicked or activated with Enter/Space. Petting him does not open a dialog or send a question.
The DCI hoodie patch and original hamster artwork are preserved.

## Controls

- Hover to stop him and get a wave; move the pointer away to let him roam again.
- Drag to place him anywhere within the viewport. He then roams at that height.
- Use arrow keys while focused to move him; Home resets his position. Keyboard focus stops
  roaming so he cannot move away from someone using the controls.
- Use the small Pause/Play control to stop/resume movement and sprite playback.
- Use the pet's close control or **Lil Nurdin** in the header to hide him. The header restores him.
- Reduced-motion preferences and hidden tabs stop travel and sprite animation automatically.

The whole pet is optional. Its hover bubble is a small local greeting, not a chatbot. The
surrounding Antasena app still uses its normal session/catalog APIs; the pet itself makes no
backend or model requests and needs no OpenAI account, key, model or session lookup of its own.

## Implementation

`src/components/companion/lil-nurdin.tsx` controls the local interactions and rest/run cycle.
`pet-motion.ts` bounds placement and chooses a short horizontal destination. `pet-sprite.tsx`
plays the existing atlas frames and projects the supplied DCI patch onto the hoodie.

Runs use compositor transforms at about 95 pixels/second, with eight frames in each direction
at 95 ms/frame and 2.6-second rests. React updates the destination/phase, not the position every
animation frame. Hovering, dragging, pausing or resizing freezes the current interpolated
position rather than jumping to the destination. Controls stay still while being used.

Only `visible`, `paused`, `right` and `bottom` are saved under the existing
`antasena:lil-nurdin:preferences:v1` localStorage key. Existing preferences remain compatible.
Automatic running does not continuously write positions to storage. There is no prompt,
conversation, credential, catalog context or authoritative workflow outcome in pet state.

Artwork and source hashes: [asset README](../public/companions/lil-nurdin/README.md).
The original atlas and logo remain byte-identical; no image generation or new dependency is
needed for this version. The run rows are 1 (right) and 2 (left), eight populated frames each.

## Earlier question-answering work

The authenticated backend assistant and frontend API/panel implementation remain available
in source for a future explicitly designed integration. The hover pet does not import or
mount that panel. Its privacy, bounds, failure and cancellation tests now exercise the panel
directly in `assistant-panel.test.tsx`. Backend assistant configuration remains disabled by
default; its contract is in the backend's `docs/LIL-NURDIN.md`. No server flags were changed.

## Validation

```sh
bunx vitest run src/components/companion src/lib/assistant-api.test.ts src/components/release-readiness.test.tsx --maxWorkers=1
bunx biome check src/components/companion
bun run typecheck
```

39 focused tests passed: roaming and frame order in both directions, hover interruptions,
interpolated-position freezing, dragging, keyboard placement, storage compatibility, pause,
hidden tabs, reduced motion, viewport bounds, no pet network calls, retained assistant behavior,
and shell regressions. The two initial behavior tests failed before implementation (clicking
opened chat; the pet never ran). Typecheck and targeted Biome checks passed.

A lightweight local browser check exercised the actual Next app with an isolated fixture
backend: both run directions, hover, petting, dragging, pause/resume, hide/show, and a 375-pixel
viewport. Document width matched the viewport and the pet stayed inside it. AI was disabled
throughout. No browser errors or React render warnings were observed. Temporary processes were
stopped after testing. This is development UI evidence, not live provider or hub acceptance.

Full suites/coverage, production build, automated Playwright, physical touch-device and
screen-reader acceptance remain for the approved runner. No Docker, deployment or live
metadata writes were performed. P-02 remains OPEN; P-11 remains HOLD.
