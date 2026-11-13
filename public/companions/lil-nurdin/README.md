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
idle row 0 (7), run-right row 1 (8), run-left row 2 (8), wave row 3 (4), happy row 4 (5),
sad row 5 (8), thinking row 6 (6), typing row 7 (6). The hover pet uses idle, running,
wave and happy states; look-direction rows remain available in the original file.

`src/components/companion/pet-sprite.tsx` renders the exact logo as a small white hoodie badge,
using pose/frame positions in source pixels. It hides the badge for bowed frames where the
chest is obscured, and compresses it horizontally for the side-facing run poses. This preserves
sprite geometry/alpha and does not bake a new logo or change the hamster's identity. Running,
hover and petting were checked in a local browser; exhaustive pose review remains for the runner.
