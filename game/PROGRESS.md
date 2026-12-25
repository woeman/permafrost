# Permafrost — First Playable Progress

Branch: `gemini/first-playable`

## Milestones

- [x] **Milestone 1. The sleigh** — The Long Run from the Low Pass to the gate, husky sleigh, drift, three jumps, pines, lamps, two bunkers, ICE WALL, camera, snow spray, scarf.
- [x] **Milestone 2. The valley** — Full streamed valley, on foot, skis (`F`), call dogs (`C`), day/night/storm with ink roller wipe, printed map (`M`), twelve small finds.
- [x] **Milestone 3. The trades** — Eight trades (levels 1–40), hidden Noticing, pack, Tally Woods & Kettle Lake gathering, cooking at fire, three neighbours, saving.
- [x] **Milestone 4. The settlement** — Nine build steps (`B`), ring grid, costs, living buildings, camp lamps dimming on the hill, hands arriving.
- [x] **Milestone 5. Bunker Row and the gate** — Five residents, underground homes, fifteen errands, camp & workers, gate list & red ribbon, `words.test.mjs`.
- [x] **Milestone 6. Above the clouds** — Reindeer sleigh, storm climb (25–40 s), cloud sea with chimney holes, sky city held by chains, colossus with keys behind back.
- [ ] **Milestone 7. Santa's window** — Unhurried four-minute hall tour, pace change at the door, past-tense camp reply, workers & awake reflection, debt list, coat on hook, red gift.
- [ ] **Milestone 8. Make it last** — Procedural Web Audio soundscape, settings page, 1-hour 4× watch-me-play audit & 10 fixes, five surprises for the owner.

---

## Milestone 1–4 Summary

- **M1**: Deterministic 42.77 s Long Run, 38.0 m/s peak, 3 jumps. Computer `60 fps / 75 calls / 727k tris`, Phone `60 fps / 64 calls / 322k tris`.
- **M2**: Full 2.4 × 1.6 km streamed valley (`h` max step <= 0.35 m), skis (`F`), walking, call dogs (`C`), 16-min Day/Night/Storm + roller wipe, printed Map (`M`), 12 finds. Computer `60 fps / 80–94 calls / 585k–920k tris`, Phone `60 fps / 82 calls / 329k tris`.
- **M3**: Eight trades (`40*(n-1)^1.9`) + hidden Noticing, pack (`Q`), timing gathering, Maren/Olav/Bram, full save migration. Watch-me-play hits Lv 3 in two trades in **97.4 s**.
- **M4**: All 9 settlement build steps (`B`), ring grid, outline-loss invalid cue, 1.2 s grow wobble, camp lamps conserving `town + camp = 15`, noticeboard & hands, reload persistence. Computer `60 fps / 152–189 calls / 807k–831k tris`, Phone `60 fps / 115 calls / 340k tris`.
- **M5**: Five Bunker Row residents & round gold interiors, 15 declinable/returnable errands, 3 guarded camp workers, ridge supply sleigh, Gate portcullis & unasked red sleigh bow, `words.test.mjs`. Computer `60 fps / 15–84 calls / 20k–544k tris`, Phone `60 fps / 11–75 calls / 7k–213k tris`.

## Milestone 6 Verification

- `node --check game/js/*.js game/content/*.js`: passed on all files.
- `node --test game/tests/*.test.mjs`: **17/17 passed** —
  - `rules.test.mjs`: verified reindeer take-off climbs cleanly through the storm cloud deck in **~30.3 s** (strictly within 25–40 s), holds level automatically when W/S are released, stays strictly within `18..55 m/s`, never crashes below the snow floor cushion (`h + 10 m`), and lands safely on both the Sky City marble terrace and the valley floor without stranding.
- Forbidden pattern grep (`BoxGeometry|NearestFilter|flatShading: *true|Math\.round\(h\(|TextureLoader` in `game/js`): 0 matches.
- `red` / `redD` audit: added `reindeer sleigh body`, `reindeer harness and collars`, and `sky city hall door seal` to `game/js/red.js`.
- Headless Chrome (Apple M2 Metal):
  - Verified storm transition climbing through `y ∈ [105, 292]`, ink roller wipe into sunlit `clouds` sky dome + bronze shift-change bell at `y >= 292`, looking straight down through the cloud gap at `(-160, 480)` via `I` to see your actual built settlement & the camp sheds below, flying behind the Colossus (`+Z`) revealing the three giant keys behind his back (silently triggering hidden `Noticing` with zero text/prompt), landing on the marble terrace via `E`, `I J K L` & `U O` camera controls in flight, and `P` watch-me-play flight with 0 HUD words.
  - **Computer (1440×900)**: Flying above clouds `60 fps / 80 calls / 584,570 tris`, `roamingMaxPauseMs: 17 ms`; Terrace `59–60 fps / 85 calls / 585,206 tris`; `errors: 0`, no horizontal scroll.
  - **Phone (390×844)**: Flying above clouds `60 fps / 80 calls / 321,334 tris`, `roamingMaxPauseMs: 17 ms`; `errors: 0`, no horizontal scroll.
- Screenshots (`game/shots/m6-computer.png`, `game/shots/m6-phone.png`) vs `art-direction/stills/clouds-woodcut.jpg`:
  - **Honest comparison:** The desktop flight view matches the target's bold carved diagonal sun rays, red swan-backed sleigh, six antlered reindeer, chains, and Colossus silhouette closely, though the overlapping lower cloud puffs show slightly sharper slate intersection outlines than the softer billowing cloud floor in `clouds-woodcut.jpg`, and in 390 px portrait mode the Colossus sits off the right frame edge unless banking left or turning the camera with `J/L`.

## What's Left

- Milestone 7: Santa's window — unhurried four-minute hall tour, pace bump past one door (`1.45 m/s` vs `1.3 m/s`), past-tense camp reply, workers & awake reflection in the glass, debt list, coat on hook (`E` does nothing), red gift, and full Santa signs verification.
- Milestone 8: Make it last — procedural Web Audio soundscape, settings page, 1-hour 4× watch-me-play audit & 10 fixes, and five surprises for the owner.

## Ideas for the Owner

- Adding bespoke indoor coats for the five Bunker Row residents (shedding the outdoor parka hood inside their salons) would heighten the contrast between the warm bunkers and the frozen tundra outside.
