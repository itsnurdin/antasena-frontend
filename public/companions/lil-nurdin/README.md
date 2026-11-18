# Lil Nurdin artwork

User-supplied assets, kept byte-for-byte:

| File | SHA-256 |
| --- | --- |
| `spritesheet.webp` | `b9592c4e13429327b49936054cda20cda7ce277831d6debd4bab29eee618ec89` |
| `dci-logo.png` | `ee148e1a679ea668371e1d0c7eab7766e9e3caa54e397e219ff245461c57eb74` |

The original archive was `vincent-hamster.zip`, with display name Vincent Hamster. The user
renamed the companion **Lil Nurdin** and supplied the DCI logo for his hoodie. `pet.json` is the
application asset descriptor, not an installation into the Codex or ChatGPT Pets runtime.

The transparent atlas is 1536×2288, eight columns and eleven rows of 192×208 pixels. The UI
displays 120×130 tiles with a 960×1430 CSS background. It plays only populated frames:
idle row 0 (7), running-right row 1 (8), running-left row 2 (8), wave row 3 (4), happy row 4 (5),
sad row 5 (8), thinking row 6 (6), typing row 7 (6). Running rows play at 100 ms per frame while
dragging and follow the latest horizontal movement, including reversals. Vertical movement
keeps the previous facing direction. Release, cancellation or lost capture restores the normal
pose. Pause and reduced-motion preferences still apply. The extra expression row 8 (6 frames)
now supplies a curious reaction in local help. Rows 9 and 10 supply sixteen static head-turn
directions, selected clockwise from up as the mouse moves while the pet is idle. Touch input,
open panels, dragging, pause, reduced motion and hidden documents suppress head tracking.
The local-help header waves on opening, reacts to topic disclosures and briefly celebrates
shortcut navigation. The floating pet reuses these poses for hover, idle, drag-landing and
arrow-key reactions (see `docs/LIL-NURDIN.md`); every populated cell was already in use. No blank atlas cells are played and the source images remain unchanged.

`src/components/companion/pet-sprite.tsx` renders the exact logo as a small white hoodie badge,
using pose/frame positions in source pixels. It hides the badge for bowed frames where the
chest is obscured. This preserves sprite geometry/alpha and does not bake a new logo or change
the hamster's identity. Browser visual review of every pose remains pending the approved runner.
