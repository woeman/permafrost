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
- [x] **Milestone 8. Make it last** — Procedural Web Audio soundscape, settings page, 1-hour 4× watch-me-play audit & 10 fixes, five surprises for the owner.

---

## Milestone 1–4 Summary

- **M1**: Deterministic 42.77 s Long Run, 38.0 m/s peak, 3 jumps. Computer `60 fps / 75 calls / 727k tris`, Phone `60 fps / 64 calls / 322k tris`.
- **M2**: Full 2.4 × 1.6 km streamed valley (`h` max step <= 0.35 m), skis (`F`), walking, call dogs (`C`), 16-min Day/Night/Storm + roller wipe, printed Map (`M`), 12 finds. Computer `60 fps / 80–94 calls / 585k–920k tris`, Phone `60 fps / 82 calls / 329k tris`.
- **M3**: Eight trades (`40*(n-1)^1.9`) + hidden Noticing, pack (`Q`), timing gathering, Maren/Olav/Bram, full save migration. Watch-me-play hits Lv 3 in two trades in **97.4 s**.
- **M4**: All 9 settlement build steps (`B`), ring grid, outline-loss invalid cue, 1.2 s grow wobble, camp lamps conserving `town + camp = 15`, noticeboard & hands, reload persistence. Computer `60 fps / 152–189 calls / 807k–831k tris`, Phone `60 fps / 115 calls / 340k tris`.
- **M5**: Five Bunker Row residents & round gold interiors, 15 declinable/returnable errands, 3 guarded camp workers, ridge supply sleigh, Gate portcullis & unasked red sleigh bow, `words.test.mjs`. Computer `60 fps / 15–84 calls / 20k–544k tris`, Phone `60 fps / 11–75 calls / 7k–213k tris`.
- **M6**: Reindeer sleigh, ~30.3 s storm climb into sunlit `clouds` sky dome, cloud holes revealing your actual built settlement & camp smoke, Sky City held down by iron chains, Colossus with keys behind his back, marble terrace landing. Computer `60 fps / 80–85 calls / 585k tris`, Phone `60 fps / 80 calls / 321k tris`, `roamingMaxPauseMs: 17 ms`.
- **M7**: Santa's Hall unhurried ~4-minute tour, subtle pace change (`1.45 m/s` vs `1.30 m/s`) past the closed side door, past-tense camp replies, marching workers + awake glass reflection readable at 390 px, debt list & mailbox card, coat on hook (`E` does nothing), Red Coat Pin gift. Computer `60 fps / 63 calls / 253k tris`, Phone `60 fps / 63 calls / 169k tris`.

## Milestone 8 Verification

- `node --check game/js/*.js game/content/*.js`: passed on all files.
- `node --test game/tests/*.test.mjs`: **20/20 passed** —
  - `rules.test.mjs`: added Milestone 8 settings cycle & `permafrost-1` persistence test (`Full print` / `Softer print` / `No lines`, `Reduced motion`, `Normal` / `Large` / `Extra large` text size, `Sound`).
  - `words.test.mjs`: all 5 prose checks pass (≤ 24 words/line, ≤ 6 words/errand title, Australian spelling, zero preachy words, zero Santa sign mentions).
- Forbidden pattern grep (`BoxGeometry|NearestFilter|flatShading: *true|Math\.round\(h\(|TextureLoader` in `game/js`): 0 matches.
- `red` / `redD` audit: added `musher lapel red pin` to `game/js/red.js`; every red usage in `game/js/` is accounted for.
- Procedural Web Audio (`game/js/sound.js`): 100% synthesized in code (zero audio downloads) — filtered snow runner/ski hiss modulated by speed & drift, husky barks & panting, wind rising with speed/storm and hushed above clouds, level-up & Sky City bronze bells, and a four-voice low choir that smoothly crossfades into a 1.65 Hz industrial steam-piston machinery drone near the camp chimneys, behind the Colossus, or past Santa's closed side door.
- Headless Chrome (Apple M2 Metal):
  - Verified keyboard Settings page (`Esc` → Settings → `W/S/E/Esc`), cycling `Softer print` (`0.5`), `No lines` (`0.0`), `Reduced motion: On`, `Text size: Extra large`, and `Sound: Muted` with `overflowX: false` on both 1440×900 and 390×844.
  - Verified **Reduced motion** stops camera lean (`camRoll: 0` during hard turning), skips the ink roller wipe (`ink-roller` stays hidden on weather switch), suppresses all 3D wind/snow particles, and freezes shader gust time passed to `painter.draw` (note: `art-direction/js/styles.js` is untouched per rules, so static storm gust hatch bands remain in Storm print while all motion stops).
  - Live 4× speed Watch-Me-Play soak (`pf.setTimeScale(4)`): Computer `59–60 fps`, peak `126 calls`, peak `902,814 tris`, `maxPauseMs: 33 ms`, `hudWordsMax: 4`, `0 errors`; Phone `60 fps`, peak `94 calls`, peak `381,454 tris`, `maxPauseMs: 17 ms`, `hudWordsMax: 4`, `0 errors`.
  - Final Milestone 8 screenshots (`game/shots/m8-computer.png`, `game/shots/m8-phone.png`): Computer `60 fps / 88 calls / 774,918 tris / 17 ms pause`, Phone `60 fps / 79 calls / 318,066 tris / 33 ms pause`, `0 errors`.
  - **Honest comparison vs `art-direction/stills/tundra-woodcut.jpg`:** Speed, streaming red scarf, carved snow runner tracks, and sparse pine silhouettes read crisply at both sizes, though the distant ground-ridge horizon line prints slightly thinner and the sky band shows bolder horizontal black stripes at low pitch than the softer sunlit cloud haze in `tundra-woodcut.jpg`.

## 1-Hour (3,600 s) 4× Watch-Me-Play Audit — 10 Worst Things Found & Fixed

1. **Streaming red scarf printed solid black when driving south:** Three.js `MeshLambertMaterial` flips normals on back-facing triangles of a single `PlaneGeometry`, dropping luminance to 0 facing away from the sun. **Fixed:** switched the thin ribbon in `makeScarf()` (`game/js/world.js`) to double-sided unshaded crimson (`MeshBasicMaterial` with `style.colour('red')`) while preserving layer 0 ink outlines.
2. **44 recurring tree tips across 21 valley laps (`(-80.8, 537.8)` and `(27.3, 23.8)`):** Watch-Me-Play's 20 m waypoint lookahead cut across the inside chord of two S-bends straight into roadside pines. **Fixed:** tightened waypoint capture to `13.5 m` and strengthened forward-frame tree repulsion in `stepAuto()` (`game/js/auto.js`), dropping 1-hour tips from **44 to 0**.
3. **Snow runner tracks vanished on Day snow:** `snowD` (`#c9c9c9`) thresholded straight to bare white paper in the woodcut shader. **Fixed:** switched `makeSnowTracks()` to `rock` mid-slate (`#6a6a6a`) at `+0.08 m` on layer 1 so crisp twin tracks print across open snow.
4. **Storm ended only 40 seconds before nightfall on Storm Days:** Storm ran `tod = 340..560` right before Night at `600`. **Fixed:** moved storm window in `computeMood()` (`game/js/rules.js`) to `tod = 210..430`, leaving nearly 3 minutes of clear sunlit snow after every storm.
5. **Torn-paper `.strip` `clip-path` clipped top/bottom borders on Settings & Pause dialogs:** Made dialogs bleed into bright snow on top and bottom edges. **Fixed:** refined `.strip` polygon bounds and added `box-shadow: inset 0 0 0 1.5px var(--ink)` in `game/index.html`.
6. **Narrow 390 px top HUD strips risked colliding in `Extra large` text mode:** Long errand names could crowd the time badge. **Fixed:** clamped mobile `#strip-errand` font scaling with `max-width: calc(100vw - 134px)` and clean ellipsis in `game/index.html`.
7. **Sky dome horizon band stayed fixed at `y = 0` on high ridges (`y = 65 m`):** Pushed dark upper sky stripes down into view when climbing toward Bunker Row or Low Pass. **Fixed:** tracked `activeDome.position.y` to `player.y + 4` on the ground in `game/js/world.js`.
8. **Calling dogs (`C`) from ~155 m away took up to 15 seconds:** Long waits broke exploration flow. **Fixed:** lowered the hill-crest reposition threshold to `95 m` and raised homing trot speed to `20 m/s` in `game/js/travel.js`, cutting max wait nearly in half (`8.87 s`).
9. **Vertical window mullion grazed Santa's reflection on desktop doorway framing (`m7-computer.png`):** Reflection sat slightly too far left (`-1.24`). **Fixed:** centered `ghost` cleanly inside the left-middle glass pane (`tour.x - 1.02`) in `game/js/world.js` so both 1440 px and 390 px frame his awake eyes unobstructed.
10. **Entering Santa's hall during an overridden Storm left the HUD weather badge on `STORM`:** Hall lighting reset to Day while `rules.currentMood` stayed overridden. **Fixed:** synced `rules.currentMood = 'day'` and skipped outdoor clock advancement while `world.inSantaHall` is true in `game/js/main.js`.

### What I Would Do Next

- Author bespoke indoor parlour coats for the five Bunker Row residents so they shed their outdoor hooded parkas inside their warm salons.
- Add curved low-poly snowbanks along road cut-ins so the transition from open drifts to packed lantern paths reads even more organically at 38 m/s.
- Extend `art-direction/js/styles.js` (with owner approval) so Storm's `gust` shader uniform scales smoothly to 0 in `reducedMotion` instead of freezing static diagonal wind lines.

## Five Small Surprises for the Owner (Easy to Veto Any)

1. **Crisp woodcut snow tracks (`makeSnowTracks` in `game/js/world.js`):** Twin slate-ink runner and ski marks trail behind you across open bare-paper snow (1 instanced layer-1 draw call, 88 tris).
2. **Husky frost breath puffs (`breath` specks in `game/js/world.js`):** When you brake to a stop in the cold, tiny bare-paper puffs of steam rise from all six huskies' muzzles (off in Reduced motion).
3. **Ledger turns away from the eastern ridge (`makeDogPack` in `game/js/world.js`):** Whenever you stop near your settlement or the ridge, Ledger quietly angles his muzzle away from the camp bearing `(-215, 575)`.
4. **Distant dusk bell echoing down to the valley (`game/js/main.js`):** When Day turns to Night on the valley floor, a faint bronze bell (`playCityBell(0.32)`) drifts down from above the clouds right as the unmarked supply sleigh leaves the ridge.
5. **Quiet crimson lapel pin (`makeLapelPin` in `game/js/world.js`):** Once Santa gives you the Red Coat Pin at the end of his tour, a tiny red dot appears unannounced on your musher's coat lapel (documented in `game/js/red.js`).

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

- All 8 first-playable milestones are complete. Now executing the **Overnight Build** (Parts 1–15 + Last) on `gemini/first-playable`:

## Overnight Build Progress

- [x] **Part 1. Remove the traps** — Neighbours ask before every trade (declinable via `Esc`), pack items can be put down (`E`/`X` in `Q`), work stations take priority over neighbours (100% of every station's disc works), save restore places player safely on the snow pushed clear of obstacles, `R` only rotates buildings, smooth sliding collisions on bunkers/sheds/buildings with a reserved clear settlement road exit. (`24/24` tests passing including pack-full-of-rope, refused trade, work-spot share, save restore & obstacle sliding; verified in Chrome: `0 errors`).
- [x] **Part 2. Space jumps** — `S` brakes on the sleigh with full old-Space stopping power; `Space` taps for a ~1.2 m hop and holds up to 0.6 s to crouch the team for a ~3.0 m leap (plus crest bonus, 0.12 s pre-landing buffer, 0.10 s coyote window, no double jump). Dogs leave the snow in a front-to-back wave, lines go slack then snap tight, scarf floats, landing throws a carved snow fan with a clean-landing push and zero tips. (`game/tests/jump.test.mjs` 5/5 passed, `sleigh.test.mjs` untouched, verified mid-air & touchdown in Chrome).
- [x] **Part 3. A camera that goes where I look** — Smooth eased `I J K L` panning & `U O` zoom (~8° tap nudge, ~140°/s hold ramp in 0.24 s, eased stop), `I` looks up & `K` looks down, stays put indefinitely while standing still (tested 30 s), waits 6 s while moving then returns over ~3 s (any camera key cancels immediately), snow/building/tree/city-wall clearance, and verified by keyboard across sleigh, skis, foot, flying, terrace, bunkers, Santa's hall, build mode, conversation, map (`I J K L`/`U O` pan & zoom), and watch-me-play (`game/tests/camera.test.mjs` 6/6 passed).
- [x] **Part 4. Hold F** — Single unified `game/js/launch.js` state machine driven by `charge` (0..1); tap F (< 0.25 s) swaps sleigh/skis on release; hold F launches from minute one anywhere outdoors (summoning dogs seamlessly from foot or skis without stopping), auto-steers onto clearest snow ahead (A/D lean still works, cannot hit obstacles), early release before 4.0 s unwinds in 0.6 s with zero speed loss, finishes automatically after 4.0 s, 3rd+ launch runs in 3.5 s, one-time `"Hold F"` hint, huskies waiting silently on valley landing (`game/tests/launch.test.mjs` 4/4 passed).
- [x] **Part 5. The build-up** — All 6 woodblock-poster launch beats (`game/js/launch_fx.js`, `game/js/launch.js`, `game/js/world.js`, `game/js/camera.js`, `game/js/sound.js`, zero-default `FINISH.woodcut` uniforms in `art-direction/js/styles.js`): (1) Gathering crouch, taut lines & upward-rising snow (`launch-1.png`), (2) sweeping carved spiralling wind ribbons, bending pines, 48 m/s climb & sinking wide camera (`launch-2.png`), (3) hard-edged branching corner ice ferns, streaming snow cut lines & giant branching antler shadows beside unchanged huskies (`launch-3.png`), (4) total silence, frozen ribbons & camp-ridge gap framing (`launch-4.png`), (5) sleek Ring of Wind + front-to-back pair leaps breaking into stretched woodcut gouge lines, intact red collars, Slate→Ink→Red printer passes & swan sleigh (`launch-5.png`, `launch-phone.png`), (6) bronze bell, single brightness jump, outward shattering bare-paper shards, ground snow blast ring flattening pines & 40° ascent with camera lag (`launch-6.png`). Reduced motion melts frost smoothly without camera drop, streaks, flash, or shards. Measured at busiest moment: Desktop `54–60 fps / 93–110 calls / 665k–920k tris`, Phone `60 fps / 99 calls / 389,742 tris`, `0 errors`.
- [x] **Part 6. The colours wake up** — Added `wake` (`0..1`) and `goldAmt` (`0..1`) uniforms to `FINISH.woodcut` in `art-direction/js/styles.js`: cream paper wakes to clean white, slate deepens to glacier blue (`#2f7f9c`), ink stays ink, red burns brighter (`#dd2a1c`), and above the clouds ONLY (never on ground, people, or buttons) flat 5th ink gold leaf (`#e3ac3a`) gilds cloud crests, sun rays, and Sky City rims by day and folded carved aurora curtains by night; `wake` falls back to `0` over 3 s after valley landing (`launch.test.mjs`). Proven **exact byte-for-byte, pixel-for-pixel identical** (`1,586,172` bytes matched) vs pre-edit `styles.js` with every new uniform at `0`. Saved `game/shots/wake-valley.png` (`60 fps / 92 calls / 719,366 tris`) and `game/shots/wake-sky.png` (`60 fps / 81 calls / 584,570 tris`, `0 errors`).
- [x] **Part 7. See the wind, ride the wind** — One unified deterministic wind field (`game/js/wind.js` + `game/js/wind_fx.js`): ground snow-drift snakes, visible Kettle Lake gusts, leaning pines, wind-obeying smoke/flags/scarf; sky families of 4–5 tapering carved woodblock ribbons curling & splitting round clouds; 6 looping Wind Rivers (including `cityReturn` back to Sky City and `settlementLoop` high above Your Settlement) accelerating up to 75 m/s with flat-back scarf and one rising note (`sound.js`); monumental huge-and-few clouds (3 anvils, 2 fly-under arches, 4 long shelves) that part round you when flown through, carve closing curling wakes + paper-white hoof curls when skimmed, and bounce the team in a long slow leap on `Space`; 16–24 s storm climb with cloud rags & hard cut into sunlight/gold. (`game/tests/wind.test.mjs` 4/4 passed, 44/44 total; saved `wind-ground.png`, `wind-river.png`, `wind-night.png` at `49–60 fps / 81–120 calls / 426k–706k tris / 0 errors`).
- [x] **Part 8. Sound** — 100% procedural Web Audio (`game/js/sound.js`): launch rises in distinct layers (held breath + crisp snow runners, sweeping wind, six dogs' individual harness bells phase-locking smoothly into unified rhythmic step, rising low choir sharing the exact same harmonic oscillator bank as the far-off camp machinery), cutting to literal silence at 3.6–4.0 s, shattered by one deep bronze bell (`playBreakBell`) at 4.7 s; above the clouds: only soft airy wind, delicate small harness bells, and one pure rising note inside Wind Rivers. Verified in Chrome through full unlocked launch & sky flight (`0 errors`).
- [x] **Part 9. Give everyone a face** — Built 11 bespoke rounded-Kit characters in `game/js/people.js` (zero cubes) plus 2 bespoke adult settlement hands in `game/js/town.js`: Petra (coiled braid, kerchief, woodcarving toy & chisel), Tomas (broad shoulders, peaked cap, saw), Sora (compact smock, beret, paint pot & brush); 5 indoor Bunker Row residents with no hoods and unmistakable outlines (Corwin, Philippa, Dunstan, Harriet, Alastair); 3 distinct neighbours (Maren with bobble hat & rope coil, Olav with ear-flap trapper hat, rod & the sole red neighbour scarf recorded in `red.js`, Bram with Cossack cap, beard & felling axe). Conversation camera frames the sunlit bare-paper face at >= 1/4 screen height with no sleigh/player blocking. Saved & inspected `game/shots/fix1-people.png` and `game/shots/fix1-outlines.png` (`0 errors`).
- [x] **Part 10. Make the phone work** — Thumb pad moves player inside bunkers, Santa's hall, and moves the building ghost in Build Mode; added `Menu` button (`68×44 px`) reaching build, pack, map, skis/sleigh, call dogs, watch me play, and settings; added contextual 2nd button (`>= 46 px`) shown ONLY when it has a job (`Decline`, `Turn`, `Leave`, `Ask about camp`); added outdoors `Jump` (`66×46 px`) and `Skis` (`64×46 px`, tap swaps skis/sleigh, hold starts launch); touch prompts name on-screen buttons instead of keys; tightened narrow-screen portrait camera so whole driver sits cleanly in frame from Frame 1. Verified at `390×844` using touch only (enter/move/leave bunker, decline errand, build/move/turn/place building, swap to skis & hold-launch, enter/move/ask/leave Santa's hall; `0 errors`, saved `game/shots/fix2-phone.png`).
- [ ] **Part 11. Let the player see the camp go dark**
- [ ] **Part 12. Make rewards and errands real**
- [ ] **Part 13. Fix the words**
- [ ] **Part 14. Small repairs**
- [ ] **Part 15. Show it all in watch me play**
- [ ] **Last. Hold it together**

## Ideas for the Owner

- Adding bespoke indoor coats for the five Bunker Row residents (shedding the outdoor parka hood inside their salons) would heighten the contrast between the warm bunkers and the frozen tundra outside.
