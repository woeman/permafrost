# Permafrost — First Playable Progress

Branch: `gemini/first-playable`

## Milestones

- [x] **Milestone 1. The sleigh** — The Long Run from the Low Pass to the gate, husky sleigh, drift, three jumps, pines, lamps, two bunkers, ICE WALL, camera, snow spray, scarf.
- [x] **Milestone 2. The valley** — Full streamed valley, on foot, skis (`F`), call dogs (`C`), day/night/storm with ink roller wipe, printed map (`M`), twelve small finds.
- [x] **Milestone 3. The trades** — Eight trades (levels 1–40), hidden Noticing, pack, Tally Woods & Kettle Lake gathering, cooking at fire, three neighbours, saving.
- [x] **Milestone 4. The settlement** — Nine build steps (`B`), ring grid, costs, living buildings, camp lamps dimming on the hill, hands arriving.
- [x] **Milestone 5. Bunker Row and the gate** — Five residents, underground homes, fifteen errands, camp & workers, gate list & red ribbon, `words.test.mjs`.
- [ ] **Milestone 6. Above the clouds** — Reindeer sleigh, storm climb (25–40 s), cloud sea with chimney holes, sky city held by chains, colossus with keys behind back.
- [ ] **Milestone 7. Santa's window** — Unhurried four-minute hall tour, pace change at the door, past-tense camp reply, workers & awake reflection, debt list, coat on hook, red gift.
- [ ] **Milestone 8. Make it last** — Procedural Web Audio soundscape, settings page, 1-hour 4× watch-me-play audit & 10 fixes, five surprises for the owner.

---

## Milestone 1–4 Summary

- **M1**: Deterministic 42.77 s Long Run, 38.0 m/s peak, 3 jumps. Computer `60 fps / 75 calls / 727k tris`, Phone `60 fps / 64 calls / 322k tris`.
- **M2**: Full 2.4 × 1.6 km streamed valley (`h` max step <= 0.35 m), skis (`F`), walking, call dogs (`C`), 16-min Day/Night/Storm + roller wipe, printed Map (`M`), 12 finds. Computer `60 fps / 80–94 calls / 585k–920k tris`, Phone `60 fps / 82 calls / 329k tris`.
- **M3**: Eight trades (`40*(n-1)^1.9`) + hidden Noticing, pack (`Q`), timing gathering, Maren/Olav/Bram, full save migration. Watch-me-play hits Lv 3 in two trades in **97.4 s**.
- **M4**: All 9 settlement build steps (`B`), ring grid, outline-loss invalid cue, 1.2 s grow wobble, camp lamps conserving `town + camp = 15`, noticeboard & hands, reload persistence. Computer `60 fps / 152–189 calls / 807k–831k tris`, Phone `60 fps / 115 calls / 340k tris`.

## Milestone 5 Verification

- `node --check game/js/*.js game/content/*.js`: passed on all files.
- `node --test game/tests/*.test.mjs`: **16/16 passed** —
  - `words.test.mjs`: verified every spoken line across neighbours, camp workers, Bunker Row residents, fifteen errands, and small finds is ≤ 24 words, every errand title is ≤ 6 words, zero American spellings, and zero forbidden/preachy words (`exploit`, `slave`, `capitalism`, `system`, `oppress`, `complicit`).
  - `rules.test.mjs`: verified ALL 15 errands across the 5 residents (Corwin Ashby-Thrale, Philippa Voss, Dunstan Oake, Harriet Penn, Alastair Gorse) can be declined, returned to, accepted, and completed; verified Gate list unlock; verified camp workers (Petra, Tomas, Sora) withhold their real names until asked again on a different day.
- Forbidden pattern grep (`BoxGeometry|NearestFilter|flatShading: *true|Math\.round\(h\(|TextureLoader` in `game/js`): 0 matches.
- `red` / `redD` audit: added `unasked sleigh ribbon` and `gate seal ribbon` to `game/js/red.js`.
- Headless Chrome (Apple M2 Metal):
  - Verified entering Dunstan Oake's round subterranean bunker (`E`), declining an errand (`Esc`), returning & accepting it (`E`), `I J K L` & `U O` inside, exiting (`B`), Gate portcullis lifting open once name is on the list, and the unasked crimson bow appearing on the player's sleigh.
  - **Computer (1440×900)**: Bunker interior `60 fps / 15 calls / 19,898 tris`; Open Gate outside `60 fps / 84 calls / 544,134 tris`; `errors: 0`, no horizontal scroll.
  - **Phone (390×844)**: Bunker interior `60 fps / 11 calls / 7,002 tris`; Open Gate outside `60 fps / 75 calls / 213,402 tris`; `errors: 0`, no horizontal scroll.
- Screenshots (`game/shots/m5-computer.png`, `game/shots/m5-phone.png`) vs `art-direction/stills/santa-woodcut.jpg`:
  - **Honest comparison:** The round bunker salon captures the calm slate interior and luminous horizontal window slit well, but because residents reuse the hooded `musher` mesh rather than bespoke parlour attire, Dunstan still wears a winter parka indoors and lacks the layered background view outside the window slit seen in `santa-woodcut.jpg`.

## Tuning Notes

- `game/js/camera.js`: added instant snap (`farAway > 12 m`) when entering/exiting bunker interiors so the camera never interpolates across the valley from outside the dome.
- `game/js/people.js`: added unmarked automated ridge supply sleigh cycling loaded out of the camp and empty back in so curious players can discover the camp organically.

## What's Left

- Milestone 6: Above the clouds — reindeer arriving in the red sleigh one night, flying (18–55 m/s), 25–40 s climb through a storm into sun & cloud banks with chimney holes, sky city held by chains with shift-change bell, colossus with keys behind his back, and landing on a terrace.

## Ideas for the Owner

- Adding bespoke indoor coats for the five Bunker Row residents (shedding the outdoor parka hood inside their salons) would heighten the contrast between the warm bunkers and the frozen tundra outside.
