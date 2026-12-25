# Permafrost — First Playable Progress

Branch: `gemini/first-playable`

## Milestones

- [x] **Milestone 1. The sleigh** — The Long Run from the Low Pass to the gate, husky sleigh, drift, three jumps, pines, lamps, two bunkers, ICE WALL, camera, snow spray, scarf.
- [x] **Milestone 2. The valley** — Full streamed valley, on foot, skis (`F`), call dogs (`C`), day/night/storm with ink roller wipe, printed map (`M`), twelve small finds.
- [x] **Milestone 3. The trades** — Eight trades (levels 1–40), hidden Noticing, pack, Tally Woods & Kettle Lake gathering, cooking at fire, three neighbours, saving.
- [x] **Milestone 4. The settlement** — Nine build steps (`B`), ring grid, costs, living buildings, camp lamps dimming on the hill, hands arriving.
- [ ] **Milestone 5. Bunker Row and the gate** — Five residents, underground homes, fifteen errands, camp & workers, gate list & red ribbon, `words.test.mjs`.
- [ ] **Milestone 6. Above the clouds** — Reindeer sleigh, storm climb (25–40 s), cloud sea with chimney holes, sky city held by chains, colossus with keys behind back.
- [ ] **Milestone 7. Santa's window** — Unhurried four-minute hall tour, pace change at the door, past-tense camp reply, workers & awake reflection, debt list, coat on hook, red gift.
- [ ] **Milestone 8. Make it last** — Procedural Web Audio soundscape, settings page, 1-hour 4× watch-me-play audit & 10 fixes, five surprises for the owner.

---

## Milestone 1–3 Summary

- **M1**: Deterministic 42.77 s Long Run, 38.0 m/s peak, 3 jumps, Computer `60 fps / 75 calls / 727k tris`, Phone `60 fps / 64 calls / 322k tris`.
- **M2**: Full 2.4 × 1.6 km streamed valley (`h` max step <= 0.35 m), skis (`F`), walking, call dogs (`C`), 16-minute Day/Night/Storm + roller wipe, printed Map (`M`), 12 finds. Computer `60 fps / 80–94 calls / 585k–920k tris`, Phone `60 fps / 82 calls / 329k tris`.
- **M3**: Eight trades (`40*(n-1)^1.9`) + hidden Noticing, pack (`Q`), timing gathering, Maren/Olav/Bram, full save migration. Watch-me-play hits Lv 3 in two trades in **97.4 s**. Computer `60 fps / 82–94 calls / 588k–876k tris`, Phone `60 fps / 71 calls / 300k tris`.

## Milestone 4 Verification

- `node --check game/js/*.js game/content/*.js`: passed on all files.
- `node --test game/tests/*.test.mjs`: **10/10 passed** — proves `townLitLamps(rules) + campLitLamps(rules) === 15` across every build step `0..9`, proves the camp gets strictly darker with every building placed, and proves save/reload preserves all 9 building positions and rotations exactly.
- Forbidden pattern grep (`BoxGeometry|NearestFilter|flatShading: *true|Math\.round\(h\(|TextureLoader` in `game/js`): 0 matches.
- `red` / `redD` audit: added `settlement doors` and `glasshouse tomato` to `game/js/red.js`.
- Headless Chrome (Apple M2 Metal):
  - Built all 9 steps (`cabin1` -> `lamps`) purely by keyboard (`B`, `W/A/S/D`, `R`, `E`), verified invalid ghost loses its ink outline (layer 1) rather than turning red, verified 1.2 s grow-with-wobble, kennel sleeping dogs, glasshouse tomato, workshop hammering, noticeboard ("Hands available") & arriving workers, verified `I J K L` / `U O` in build mode, verified camp shed windows visibly dimming on the ridge at night, and verified full browser close + reload restored all 9 buildings (`buildings: 9, townLamps: 15, campLamps: 0, errors: 0`).
  - **Computer (1440×900)** with all 9 buildings standing: `fps: 60`, `calls: 152–189` (≤ 260), `tris: 807k–831k` (≤ 1,200,000), `errors: 0`, no horizontal scroll.
  - **Phone (390×844)** with all 9 buildings standing: `fps: 60`, `calls: 115` peak (≤ 140), `tris: 340,190` peak (≤ 450,000), `errors: 0`, no horizontal scroll.
- Screenshots (`game/shots/m4-computer.png`, `game/shots/m4-phone.png`) vs `art-direction/stills/settlement-night.jpg`:
  - **Honest comparison:** Because the player can place each of the nine buildings freely around the ring grid rather than in the still's tightly staged diorama, the night camera can catch a tall building (like the bell tower in `m4-phone.png`) close to the foreground and the pooled 4-light limit gives softer circular pools than the tightly sculpted doorway illumination in `settlement-night.jpg`.

## Tuning Notes

- `game/js/land.js`: rotated camp sheds to `ry = 2.62` and cleared a sightline corridor between the settlement fire and camp hill so every camp window faces straight down towards the fire and visibly goes dark one by one at night.
- `game/js/town.js`: instanced the 6-lamp settlement ring and disabled building shadow-casting on phone (`shadow: !isPhone`) to hold peak phone calls at 115 (budget ≤ 140) with all 9 buildings standing.

## What's Left

- Milestone 5: five Bunker Row residents, five round warm underground bunker interiors, fifteen errands (finishable, declinable, returnable), camp workers, the Gate opening once your name is on the list + unasked red ribbon on your sleigh, and `words.test.mjs`.

## Ideas for the Owner

- (Will collect ideas as the remaining milestones take shape.)
