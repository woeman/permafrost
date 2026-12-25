# Permafrost — First Playable Progress

Branch: `gemini/first-playable`

## Milestones

- [x] **Milestone 1. The sleigh** — The Long Run from the Low Pass to the gate, husky sleigh, drift, three jumps, pines, lamps, two bunkers, ICE WALL, camera, snow spray, scarf.
- [ ] **Milestone 2. The valley** — Full streamed valley, on foot, skis (`F`), call dogs (`C`), day/night/storm with ink roller wipe, printed map (`M`), twelve small finds.
- [ ] **Milestone 3. The trades** — Eight trades (levels 1–40), hidden Noticing, pack, Tally Woods & Kettle Lake gathering, cooking at fire, three neighbours, saving.
- [ ] **Milestone 4. The settlement** — Nine build steps (`B`), ring grid, costs, living buildings, camp lamps dimming on the hill, hands arriving.
- [ ] **Milestone 5. Bunker Row and the gate** — Five residents, underground homes, fifteen errands, camp & workers, gate list & red ribbon, `words.test.mjs`.
- [ ] **Milestone 6. Above the clouds** — Reindeer sleigh, storm climb (25–40 s), cloud sea with chimney holes, sky city held by chains, colossus with keys behind back.
- [ ] **Milestone 7. Santa's window** — Unhurried four-minute hall tour, pace change at the door, past-tense camp reply, workers & awake reflection, debt list, coat on hook, red gift.
- [ ] **Milestone 8. Make it last** — Procedural Web Audio soundscape, settings page, 1-hour 4× watch-me-play audit & 10 fixes, five surprises for the owner.

---

## Milestone 1 Verification

- `node --check game/js/*.js`: passed on all 10 files.
- `node --test game/tests/*.test.mjs`: 3/3 passed (`land.test.mjs` max height step <= 0.35 m across Long Run & valley; `sleigh.test.mjs` exact deterministic finish time **42.77 s**, peak downhill speed **38.0 m/s**, all **3 jumps** cleared, sleigh never sinks or floats beyond 0.15 m against `h(x, z)`).
- Forbidden pattern grep (`BoxGeometry|NearestFilter|flatShading: *true|Math\.round\(h\(|TextureLoader` in `game/js`): 0 matches.
- `red` / `redD` audit: every use (`player scarf (neck)`, `trailing scarf`, `husky collars`) documented in `game/js/red.js`.
- Headless Chrome (Apple M2 Metal GPU):
  - **Computer (1440×900)**: `fps: 60`, `calls: 75` (≤ 260), `tris: 726,574` (≤ 1,200,000), `maxPauseMs: 17 ms` (≤ 50 ms), `errors: 0`, no horizontal scroll.
  - **Phone (390×844)**: `fps: 60`, `calls: 64` (≤ 140), `tris: 322,386` (≤ 450,000), `maxPauseMs: 17 ms` (≤ 50 ms), `errors: 0`, no horizontal scroll.
  - Moving within 1.2 s of page load with no menu; `I J K L` and `U O` camera controls verified; keyboard-only pause menu (`Esc` / `W` `S` / `E`) verified; `P` watch-me-play ran continuously for >62 s without stalling, clearing all 3 jumps, reaching the gate, looping cleanly, with 0 visible words on screen while running.
- Screenshots (`game/shots/m1-computer.png`, `game/shots/m1-phone.png`) compared beside `art-direction/stills/tundra-woodcut.jpg`:
  - **Honest comparison:** Because the gameplay chase camera sits further behind the sleigh than the showcase still's side-on view, the six huskies overlap slightly in silhouette so individual red collars read less distinctly than in `tundra-woodcut.jpg`, and at mid-run distance the ICE WALL's vertical ribs and tally marks sit smaller on the horizon until the lower half of the descent.

## Tuning Notes

- `game/js/travel.js`: tuned `accelToCruise: 6.8`, `gravity: 11.2`, `airGravity: 13.5`, and speed-dependent drag so the sleigh reaches 16 m/s cruise in ~2.5 s, cruises at 24–26 m/s at full throttle, peaks at 38 m/s downhill with burst, launches cleanly off all 3 crests via physical downward-curvature lift-off, and finishes the 900 m winding run deterministically in 42.77 s.
- `game/js/world.js`: instanced the six articulated huskies (`dog`, `dogUp`, `dogLo`) into 3 `InstancedMesh` groups (cutting ~150 draw calls across passes) while preserving individual gaits and habits.

## What's Left

- Milestone 2: full streamed valley, walking & skiing (`F` swap, `C` call dogs), day/night/storm cycle with ink roller wipe, printed map (`M`), and the twelve small finds.

## Ideas for the Owner

- (Will collect ideas as the remaining milestones take shape.)
