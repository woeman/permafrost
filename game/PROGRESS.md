# Permafrost — First Playable Progress

Branch: `gemini/first-playable`

## Milestones

- [x] **Milestone 1. The sleigh** — The Long Run from the Low Pass to the gate, husky sleigh, drift, three jumps, pines, lamps, two bunkers, ICE WALL, camera, snow spray, scarf.
- [x] **Milestone 2. The valley** — Full streamed valley, on foot, skis (`F`), call dogs (`C`), day/night/storm with ink roller wipe, printed map (`M`), twelve small finds.
- [x] **Milestone 3. The trades** — Eight trades (levels 1–40), hidden Noticing, pack, Tally Woods & Kettle Lake gathering, cooking at fire, three neighbours, saving.
- [ ] **Milestone 4. The settlement** — Nine build steps (`B`), ring grid, costs, living buildings, camp lamps dimming on the hill, hands arriving.
- [ ] **Milestone 5. Bunker Row and the gate** — Five residents, underground homes, fifteen errands, camp & workers, gate list & red ribbon, `words.test.mjs`.
- [ ] **Milestone 6. Above the clouds** — Reindeer sleigh, storm climb (25–40 s), cloud sea with chimney holes, sky city held by chains, colossus with keys behind back.
- [ ] **Milestone 7. Santa's window** — Unhurried four-minute hall tour, pace change at the door, past-tense camp reply, workers & awake reflection, debt list, coat on hook, red gift.
- [ ] **Milestone 8. Make it last** — Procedural Web Audio soundscape, settings page, 1-hour 4× watch-me-play audit & 10 fixes, five surprises for the owner.

---

## Milestone 1 Verification

- `node --test game/tests/*.test.mjs`: deterministic Long Run finish **42.77 s**, peak **38.0 m/s**, all **3 jumps** cleared, height within 0.15 m of `h`.
- Chrome (Apple M2 Metal): Computer `60 fps / 75 calls / 726,574 tris`; Phone `60 fps / 64 calls / 322,386 tris`; `maxPauseMs: 17 ms`, `errors: 0`.
- `m1-computer.png` / `m1-phone.png` vs `tundra-woodcut.jpg`: Because the chase camera sits further behind the sleigh than the showcase still's side-on view, the six huskies overlap slightly in silhouette and the wall's ribs sit smaller until the lower half of the run.

## Milestone 2 Verification

- `node --test game/tests/*.test.mjs`: `h(x, z)` max step <= 0.35 m across the 2.4 × 1.6 km valley; all lit routes have lamps every ~13 m; watch-me-play drove cleanly between every major landmark without falling through; skis (`F`), walking, calling dogs (`C`), 16-minute day/night/storm cycle verified.
- Chrome (Apple M2 Metal): Computer `60 fps / 80–94 calls / 585k–920k tris`; Phone `60 fps / 82 calls / 328,582 tris`; `maxPauseMs: 17 ms`, `errors: 0`.
- `m2-computer.png` / `m2-phone.png` vs `tundra-night.jpg`: Because at most four white point lights are pooled onto the nearest lamps at night, the sleigh bow lantern casts a wider snow pool than the tight circular post pools in `tundra-night.jpg`, and far lamp posts beyond the four closest show only their paper globe until approached.

## Milestone 3 Verification

- `node --check game/js/*.js game/content/*.js`: passed on all files.
- `node --test game/tests/*.test.mjs`: **9/9 passed** — `rules.test.mjs` covers the `Math.round(40 * Math.pow(n - 1, 1.9))` curve across levels 1–40, all eight visible trades & milestone unlocks (3, 6, 10, 15, 20, 30, 40), hidden Noticing staying absent from visible lists/banners, pack capacity & expansion, gathering/cooking/carving costs, neighbour trades, and loading **no save**, **old v1 save**, **broken/corrupt save**, and full v2 round-trip.
- Watch-me-play two-trade Lv 3 test: reached **Level 3 in two trades in 97.4 s** (`Mushing Lv 5`, `Timber Lv 3`), well within 10 minutes with no tutorial window.
- Forbidden pattern grep: 0 matches. Every `red` documented in `game/js/red.js`.
- Headless Chrome (Apple M2 Metal):
  - **Computer (1440×900)**: `fps: 60`, `calls: 82–94` (≤ 260), `tris: 588k–876k` (≤ 1,200,000), `maxPauseMs: 17 ms`, `errors: 0`, no horizontal scroll.
  - **Phone (390×844)**: `fps: 60`, `calls: 71` (≤ 140), `tris: 299,730` (≤ 450,000), `maxPauseMs: 17 ms`, `errors: 0`, no horizontal scroll.
  - Verified Maren (Tally Woods), Olav (Kettle Lake), Bram (Settlement) dialogue & speaker framing, timing-bar gathering (`E`), Pack & Trades sheet (`Q`, 8 trades shown, Noticing absent), low Web Audio bell on level-up, `I J K L` / `U O`, and 60 s watch-me-play.
- Screenshots (`game/shots/m3-computer.png`, `game/shots/m3-phone.png`) vs `art-direction/stills/settlement-woodcut.jpg`:
  - **Honest comparison:** Reusing the hooded `musher` silhouette for neighbours gives Bram an outstretched sleigh-holding posture and simpler added ink facial dots rather than unique idle hand gestures beside his kettle, which makes close-up speaker framing feel slightly stiffer than the lived-in village figures in `settlement-woodcut.jpg`.

## Tuning Notes

- `game/js/people.js`: added crisp ink eye spheres and smile curve proud of the `musher` hood face so faces print cleanly as bare paper with sharp ink marks at all LODs.
- `game/js/camera.js`: speaker framing offsets slightly to the sunlit flank so the player's own streaming red scarf never crosses the lens during dialogue.

## What's Left

- Milestone 4: building the nine-step settlement (`B`), invisible soft ring grid, ghost placement without red invalid cues, 1.2 s grow-with-wobble animation, camp lamps dimming on the hill (conservation test!), and arriving hands.

## Ideas for the Owner

- (Will collect ideas as the remaining milestones take shape.)
