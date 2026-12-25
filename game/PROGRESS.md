# Permafrost — First Playable Progress

Branch: `gemini/first-playable`

## Milestones

- [x] **Milestone 1. The sleigh** — The Long Run from the Low Pass to the gate, husky sleigh, drift, three jumps, pines, lamps, two bunkers, ICE WALL, camera, snow spray, scarf.
- [x] **Milestone 2. The valley** — Full streamed valley, on foot, skis (`F`), call dogs (`C`), day/night/storm with ink roller wipe, printed map (`M`), twelve small finds.
- [ ] **Milestone 3. The trades** — Eight trades (levels 1–40), hidden Noticing, pack, Tally Woods & Kettle Lake gathering, cooking at fire, three neighbours, saving.
- [ ] **Milestone 4. The settlement** — Nine build steps (`B`), ring grid, costs, living buildings, camp lamps dimming on the hill, hands arriving.
- [ ] **Milestone 5. Bunker Row and the gate** — Five residents, underground homes, fifteen errands, camp & workers, gate list & red ribbon, `words.test.mjs`.
- [ ] **Milestone 6. Above the clouds** — Reindeer sleigh, storm climb (25–40 s), cloud sea with chimney holes, sky city held by chains, colossus with keys behind back.
- [ ] **Milestone 7. Santa's window** — Unhurried four-minute hall tour, pace change at the door, past-tense camp reply, workers & awake reflection, debt list, coat on hook, red gift.
- [ ] **Milestone 8. Make it last** — Procedural Web Audio soundscape, settings page, 1-hour 4× watch-me-play audit & 10 fixes, five surprises for the owner.

---

## Milestone 1 Verification

- `node --check game/js/*.js`: passed on all 10 files.
- `node --test game/tests/*.test.mjs`: 3/3 passed (deterministic Long Run finish **42.77 s**, peak **38.0 m/s**, all **3 jumps** cleared, height within 0.15 m of `h`).
- Forbidden pattern grep: 0 matches. Every `red` documented in `game/js/red.js`.
- Headless Chrome (Apple M2 Metal GPU):
  - **Computer (1440×900)**: `fps: 60`, `calls: 75` (≤ 260), `tris: 726,574` (≤ 1,200,000), `maxPauseMs: 17 ms`, `errors: 0`.
  - **Phone (390×844)**: `fps: 60`, `calls: 64` (≤ 140), `tris: 322,386` (≤ 450,000), `maxPauseMs: 17 ms`, `errors: 0`.
- Screenshots (`game/shots/m1-computer.png`, `game/shots/m1-phone.png`) vs `art-direction/stills/tundra-woodcut.jpg`:
  - **Honest comparison:** Because the chase camera sits further behind the sleigh than the showcase still's side-on view, the six huskies overlap slightly in silhouette so individual red collars read less distinctly than in `tundra-woodcut.jpg`, and at mid-run distance the ICE WALL's vertical ribs and tally marks sit smaller on the horizon until the lower half of the descent.

## Milestone 2 Verification

- `node --check game/js/*.js`: passed on all files.
- `node --test game/tests/*.test.mjs`: 5/5 passed — heightfield `h(x, z)` has no step > 0.35 m across 0.25 m samples over the entire 2.4 × 1.6 km valley; all lit routes have lamps every ~13 m; watch-me-play drove cleanly between every major landmark (`lowPass -> gate -> bunkerRow -> tallyWoods -> settlement -> kettleLake -> lowPass`) with zero falling through; skis, walking on foot, calling dogs (`C`), and 16-minute day/night/storm schedule all verified; Milestone 1 deterministic run still passes untouched.
- Forbidden pattern grep (`BoxGeometry|NearestFilter|flatShading: *true|Math\.round\(h\(|TextureLoader` in `game/js`): 0 matches.
- `red` / `redD` audit: every use (`player scarf (neck)`, `trailing scarf`, `husky collars`, `settlement campfire` under `[P] redFire`) documented in `game/js/red.js`.
- Headless Chrome (Apple M2 Metal GPU):
  - **Computer (1440×900)**: `fps: 60`, `calls: 80–94` (≤ 260), `tris: 585k–920k` (≤ 1,200,000), `maxPauseMs: 17 ms` (≤ 50 ms), `errors: 0`, no horizontal scroll.
  - **Phone (390×844)**: `fps: 60`, `calls: 82` (≤ 140), `tris: 328,582` (≤ 450,000), `maxPauseMs: 17 ms` (≤ 50 ms), `errors: 0`, no horizontal scroll.
  - Verified `F` swap (sleigh → skis → foot), `C` call dogs, `I J K L` and `U O` across travel modes, `M` printed ink-on-paper map showing only explored snow, `Night` & `Storm` moods + 0.6 s ink roller wipe, and 60 s continuous watch-me-play across the valley (`Mid Run -> Gate -> Bunker Row -> Tally Woods -> Mid Junction`) with 0 words on screen and 0 stalls.
- Screenshots (`game/shots/m2-computer.png`, `game/shots/m2-phone.png`) vs `art-direction/stills/tundra-night.jpg`:
  - **Honest comparison:** Because at most four white point lights are pooled onto the nearest lamps at night, the sleigh's bow lantern pool spreads slightly wider and softer than the tight round pools under the lamp posts in `tundra-night.jpg`, and distant roadside lamps beyond the four closest show only their bright paper globe without a snow pool until you approach.

## Tuning Notes

- `game/js/land.js`: widened Kettle Lake's shoreline blend (`smooth(54, 136, dLake)`, floor `18.0 m`) so the shoreline stays smoothly below the 0.35 m / 0.25 m slope test everywhere.
- `game/js/world.js`: spatial 120 m chunk streaming builds at most 1 chunk per frame and updates pooled `InstancedMesh` counts within a 195–260 m radius so nothing pops within 60 m and longest frame pause stays at 17 ms.

## What's Left

- Milestone 3: eight trades (levels 1–40) + hidden Noticing, pack, Tally Woods & Kettle Lake gathering, cooking at fire, three teaching neighbours, and full save/load testing (`rules.test.mjs`).

## Ideas for the Owner

- (Will collect ideas as the remaining milestones take shape.)
