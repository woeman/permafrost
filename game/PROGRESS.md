# Permafrost — First Playable Progress

Branch: `gemini/first-playable`

## Milestones

- [x] **Milestone 1. The sleigh** — The Long Run from the Low Pass to the gate, husky sleigh, drift, three jumps, pines, lamps, two bunkers, ICE WALL, camera, snow spray, scarf.
- [x] **Milestone 2. The valley** — Full streamed valley, on foot, skis (`F`), call dogs (`C`), day/night/storm with ink roller wipe, printed map (`M`), twelve small finds.
- [x] **Milestone 3. The trades** — Eight trades (levels 1–40), hidden Noticing, pack, Tally Woods & Kettle Lake gathering, cooking at fire, three neighbours, saving.
- [x] **Milestone 4. The settlement** — Nine build steps (`B`), ring grid, costs, living buildings, camp lamps dimming on the hill, hands arriving.
- [x] **Milestone 5. Bunker Row and the gate** — Five residents, underground homes, fifteen errands, camp & workers, gate list & red ribbon, `words.test.mjs`.
- [x] **Milestone 6. Above the clouds** — Reindeer sleigh, storm climb (25–40 s), cloud sea with chimney holes, sky city held by chains, colossus with keys behind back.
- [x] **Milestone 7. Santa's window** — Unhurried four-minute hall tour, pace change at the door, past-tense camp reply, workers & awake reflection, debt list, coat on hook, red gift.
- [ ] **Milestone 8. Make it last** — Procedural Web Audio soundscape, settings page, 1-hour 4× watch-me-play audit & 10 fixes, five surprises for the owner.

---

## Milestone 1–4 Summary

- **M1**: Deterministic 42.77 s Long Run, 38.0 m/s peak, 3 jumps. Computer `60 fps / 75 calls / 727k tris`, Phone `60 fps / 64 calls / 322k tris`.
- **M2**: Full 2.4 × 1.6 km streamed valley (`h` max step <= 0.35 m), skis (`F`), walking, call dogs (`C`), 16-min Day/Night/Storm + roller wipe, printed Map (`M`), 12 finds. Computer `60 fps / 80–94 calls / 585k–920k tris`, Phone `60 fps / 82 calls / 329k tris`.
- **M3**: Eight trades (`40*(n-1)^1.9`) + hidden Noticing, pack (`Q`), timing gathering, Maren/Olav/Bram, full save migration. Watch-me-play hits Lv 3 in two trades in **97.4 s**.
- **M4**: All 9 settlement build steps (`B`), ring grid, outline-loss invalid cue, 1.2 s grow wobble, camp lamps conserving `town + camp = 15`, noticeboard & hands, reload persistence. Computer `60 fps / 152–189 calls / 807k–831k tris`, Phone `60 fps / 115 calls / 340k tris`.
- **M5**: Five Bunker Row residents & round gold interiors, 15 declinable/returnable errands, 3 guarded camp workers, ridge supply sleigh, Gate portcullis & unasked red sleigh bow, `words.test.mjs`. Computer `60 fps / 15–84 calls / 20k–544k tris`, Phone `60 fps / 11–75 calls / 7k–213k tris`.
- **M6**: Reindeer sleigh, ~30.3 s storm climb into sunlit `clouds` sky dome, cloud holes revealing your actual built settlement & camp smoke, Sky City held down by iron chains, Colossus with keys behind his back, marble terrace landing. Computer `60 fps / 80–85 calls / 585k tris`, Phone `60 fps / 80 calls / 321k tris`, `roamingMaxPauseMs: 17 ms`.

## Milestone 7 Verification

- `node --check game/js/*.js game/content/*.js`: passed on all files.
- `node --test game/tests/*.test.mjs`: **19/19 passed** —
  - `words.test.mjs`: verified every Santa tour line, dynamic memory line, past-tense camp reply, and mailbox card is ≤ 24 words, Australian spelling, zero preachy words, and **zero player-facing strings mention any of the Santa signs**.
  - `rules.test.mjs`: verified the unhurried ~4-minute tour (~255 s across 8 beats), exact walking pace (`1.30 m/s` everywhere except `1.45 m/s` past the closed side door with zero dialogue change), and proved every moving element in Santa's hall (`playerWalk = 1.18`, `workerMarch = 0.52`, `snowFall = 0.78`, `smokeRise = 0.72`) stays strictly slower than Santa (`1.30 m/s`).
- Forbidden pattern grep (`BoxGeometry|NearestFilter|flatShading: *true|Math\.round\(h\(|TextureLoader` in `game/js`): 0 matches.
- `red` / `redD` audit: added `santa coat and hat`, `santa hall rug and garland baubles`, `coat on the brass hook`, and `small red gift pin` to `game/js/red.js`.
- Headless Chrome (Apple M2 Metal):
  - Entered Santa's hall cleanly from the Sky City terrace via keyboard `E`, verified `I J K L` & `U O`, asked about the camp via `C` (received warm past-tense answer), walked the tour to receive the **Red Coat Pin** (`pack.redPin === 1`), verified the coat on the hook does nothing on `E` (`OPEN.chair = null`), and exited cleanly to the terrace via `B`.
  - **Computer (1440×900)**: Santa's Hall `60 fps / 63 calls / 252,854 tris`; `errors: 0`, no horizontal scroll.
  - **Phone (390×844)**: Santa's Hall `60 fps / 63 calls / 169,486 tris`; `errors: 0`, no horizontal scroll.
- Screenshots (`game/shots/m7-computer.png`, `game/shots/m7-phone.png`) vs `art-direction/stills/santa-woodcut.jpg`:
  - **Honest comparison:** Both doorway screenshots clearly show Santa (smiling shut eyes, flowing list, back to window), the marching line of workers outside the glass, and his awake wide-open-eyed reflection readable even at 390 px wide; compared to `santa-woodcut.jpg`, the left-side window wall catches slightly lighter slate fill than the heavy black-shadow drapery in the still, and from the desktop doorway angle a vertical mullion grazes the edge of the reflection's hat and nose.

## Santa Signs (For the Owner Only)

Every sign from the `ART-DIRECTION.md` table is implemented quietly without any player-facing text confirming or pointing to it:

1. **Back always to the window; reflection faces you with eyes open:** `createSantaHall()` in `game/js/world.js` keeps `him` (`santaHead`, shut eyes) oriented toward `+Z` away from the window at `Z = -3.2` throughout the tour, while `ghost` (`santaHeadAwake` + wide-open dark ink pupils on layer 1) faces you from the arched glass.
2. **Naughty list as a ledger of debts in the same hand as your thank-you card:** The scrolled ink-ruled paper sheet flows from Santa's left hand in `santaBody` (`game/js/world.js`), paired with `MAILBOX_CARD` (`game/content/talk.js`) at your wooden settlement mailbox (`(-153.2, 474.5)`), carrying forward your scarf, collars, and sled without calling it a debt.
3. **Statue holds out a present in front and keys behind its back:** `get('colossus')` at scale `3.7` atop the Sky City (`(0, 325, 620)`, `game/js/world.js`) faces south with the gift raised high and holds the three giant gold keys behind its back to the north; flying around behind silently adds hidden `Noticing` (`rules.sawStatueBack`).
4. **City bell said to ring for prayers, ringing at shift change:** `shiftBellTick` in `game/js/main.js` rings the bronze bell above the clouds, and tour beat `bell-window` (`game/content/talk.js`) mentions evening prayers as the bell tolls while the worker line trudges outside the glass.
5. **Walks past one door slightly faster (`1.45 m/s` vs `1.30 m/s`):** Plain iron-bound closed side door at `x = -7.6` in `createSantaHall()` (`game/js/world.js`); `santaPaceAt(x)` (`game/content/talk.js`) shifts his pace from `1.30` to `1.45 m/s` across `x ∈ [-9.3, -5.9]` during beat `past-door` with ordinary tea dialogue and zero cue.
6. **Answers kindly about the camp in the past tense:** Pressing `C` in Santa's hall triggers `SANTA_CAMP_REPLIES` (`game/content/talk.js`: *"They were very happy here..."*).
7. **Your scarf was his red from the first minute:** `musher` neck scarf and `makeScarf()` (`game/js/world.js`, recorded in `game/js/red.js`) are active from second 1 of Milestone 1, alongside the red coat pin gift (`redPin`) at tour end.

## What's Left

- Milestone 8: Make it last — procedural Web Audio soundscape (runners on snow, huskies, wind, bells, low choir turning into machinery), keyboard Settings page (`Softer print`, `No lines`, `Reduced motion`, `Text size`, `Sound`), 1-hour 4× watch-me-play audit + fixing the 10 worst findings, and five small surprises for the owner.

## Ideas for the Owner

- Adding bespoke indoor coats for the five Bunker Row residents (shedding the outdoor parka hood inside their salons) would heighten the contrast between the warm bunkers and the frozen tundra outside.
