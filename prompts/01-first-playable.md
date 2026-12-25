# Permafrost: first playable

You are building **Permafrost** in the repo `woeman/permafrost`. This one file is the whole job. It has eight milestones. Finish, test and push each one before you start the next, so that stopping anywhere leaves something that works.

Lines marked **[P]** are proposals from Claude, not the owner's decisions. Build them, keep each one easy to switch off (section 11), and never write about them as settled. Speeds, sizes and timings without a mark are working values. Change one if playing the game shows you a better one, and say so in `PROGRESS.md`.

---

## 1. Start here

1. Read `AGENTS.md`, `README.md` and `ART-DIRECTION.md`. Look at every picture in `art-direction/stills/` whose name ends in `-woodcut`, `-night` or `-storm`. Those twelve pictures are the target. The other twelve are styles that weren't chosen.
2. Read `art-direction/js/kit.js`, `models.js`, `scenes.js` and `styles.js` from top to bottom. The look, the animals, the sleighs, the buildings, Santa and the ICE WALL already exist there. You are building a game out of them, not drawing them again.
3. Serve the repo from its root (`python3 -m http.server 8000`) and open `http://localhost:8000/art-direction/`. Press Day, Night and Storm in all four scenes.
4. Check out the branch `gemini/first-playable`. If it doesn't exist, create it from `main`.
5. If `game/PROGRESS.md` exists, carry on from the first milestone that isn't ticked. Don't redo finished work. If it doesn't exist, create it with the eight milestones as a checklist.

**Never merge, never push to `main`, never force-push, never touch another branch.** Only the owner merges.

---

## 2. The game in one page

Billionaires have dug bunkers at the North Pole to get away from everybody else, behind an ICE WALL. Santa is real. He really does deliver the presents. The presents are made by people who can't leave.

The player arrives with a borrowed sleigh, six huskies and a red scarf. They roam, ski, learn trades, build a settlement, get invited into the bunkers and, one day, up above the clouds. Everything gets nicer. The better they do, the more the place starts to look like the thing everyone came here to escape.

**The idea:** systems of power and exploitation can't truly be evaded. The player should work that out from what they see. No character, quest, caption or ending ever says it.

**The feeling:** a folk tale you were told too young. Fast, funny, beautiful, and slightly wrong in every frame.

**The kind of game:** an old-school roaming RPG. You get better at things by doing them, everybody wants something, and there's always a hill you haven't been over. The structure is familiar. The names, numbers, interface, sounds, map and jokes are all our own. Copy nothing from any other game.

**In the first five minutes** the player must have gone very fast downhill, laughed once, and seen one thing they can't quite explain.

---

## 3. The look: Three-Block Print

The picture is printed from three carved blocks (ink, slate and red) on cream paper. It is real 3D with one finishing pass over the top. **That pass is already written.** Use it. Don't write a second one.

### 3.1 How to draw a frame

```js
import { THREE } from '../../art-direction/js/kit.js';
import { STYLES, MOODS, Painter, setup, sky, specks } from '../../art-direction/js/styles.js';

const DAY = STYLES.find(s => s.id === 'woodcut'), NIGHT = MOODS.night, STORM = MOODS.storm;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);                                    // Painter works in real pixels
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;       // the finishing pass does the conversion
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.autoClear = false;
setup(renderer);
const painter = new Painter(renderer);
// each frame. world = { scene, camera, sunDir: Vector3, inside: boolean }
painter.draw(world, style, [0, 0, width, height], seconds);
```

`Painter` draws the scene twice for this style: once in greys, once as directions and distances for the outlines. Then `FINISH.woodcut` turns that into ink, slate and red. What this means for you:

- **Colour every model by key**, never by hex. `new Kit().add('pine', geometry)`, then `.build(style)`. The keys are in `pal` in `styles.js`. In this style they are all greys, except `red` and `redD`. Light and shadow choose the ink.
- **No textures, no transparency, no gradients, no bloom, no coloured lights.** They all turn to mud in the filter. Glass is the one exception, and it's already handled.
- **Snow spray, wind, smoke and the sky go on layer 1** (`object.layers.set(1)`, as `specks()` and `sky()` do). Layer 1 is left out of the outline drawing. Anything you want outlined stays on layer 0.
- `style.material('glow')` is for lamps and windows. It prints as bare paper.

### 3.2 The colours, measured from the finished picture

| Block | Day | Night | Storm |
|---|---|---|---|
| Bare paper | `#f1e7d0`: snow, sky, faces | `#f1e7d0`: **only** lamplight, windows, stars, spray | `#f1e7d0`: wind, lamps, the far distance |
| Slate | `#95aaa0`: shade | `#597372`: moonlit snow | `#a9b6a6`: snow |
| Deep slate | `#526c6c`: far shade | `#243336`: far things | `#607874`: things in the snow |
| Ink | `#131112` | `#131112` | `#131112`, close by only |
| Red | `#c2251a` | `#c2251a` lit, `#991a13` unlit | `#c2251a` |

There is no fifth colour. If you want one, the answer is a shape or a line.

### 3.3 When red may be used

Red is the last block printed, and it is only ever printed on what belongs to Santa.

- **Allowed:** his coat and carpet, the reindeer sleigh, reindeer harness, gate seals, ribbons, wax on letters, chimney tops, huskies' collars, and the player's scarf from the first second.
- **Allowed, and the point:** things the player receives from him or builds with his supplies. A cabin's door is red. So the settlement gets redder as it grows, and nobody mentions it.
- **[P]** Fire prints red, because the coal is his.
- **Never:** danger, health, errors, hearts, sale stickers, buttons, "new" dots, quest markers, blood. Red never means "look here".
- Red sits at almost the same brightness as slate at night, so a red thing always keeps its ink outline and is never the only sign of anything.

Keep a list in `game/js/red.js`: `export const RED = { 'cabin door': 'timber from his mill', ... }`. Every use of the key `red` or `redD` in `game/` must have a line there that says why it's his.

### 3.4 Keeping it readable for hours

This style's danger is that it's striking for ten minutes and tiring for ten hours. These rules are the cure. Most are already in the filter, so your job is not to undo them.

1. **Carved lines live in shadow, close by.** By day they appear only in tones darker than about half grey, and they fade out between 45 and 100 metres. Open snow is clean paper. Don't add noise, bumps or scattered detail to snow "to make it interesting".
2. **The distance is flat.** Past 100 metres there are two slates and an outline. Big simple silhouettes: a wall, a ridge, a row of sheds.
3. **Faces stay clean.** Light every face from the front or the side, so it prints as bare paper with a few ink marks. Skin is never hatched. If a face matters, it fills at least a sixth of the screen's height.
4. **The path is always the lightest thing on the ground.** Mark every route with `lampPost` every 13 metres, and packed snow without hatching. By night the pools of lamplight are the path. In a storm you can see one lamp from the last.
5. **One dark mass at a time.** Before a scene is finished, squint at a screenshot shrunk to 200 pixels wide. You should be able to say where the player is, where the path goes and what the subject is.
6. **Quiet between loud.** After every busy place, give at least 20 seconds of nearly empty paper.
7. **Lines must not crawl.** While the camera is still, two screenshots a second apart should match apart from the things that move. Keep camera shake off by default.
8. **Two settings for tired eyes.** "Softer print" sets `painter.lines = 0.5`, and "No lines" sets `painter.lines = 0`. The hatching fades or goes, and the outlines and solid ink stay.

### 3.5 Night, storm and clouds

- **Night** (`MOODS.night`): slate covers the whole sheet. Only lamplight is left as bare paper. So at night the brightest thing in any picture is whoever can afford lamps.
- **Storm** (`MOODS.storm`): wind is carved across everything. Things turn to flat slate between 14 and 44 metres, and to blank paper between 42 and 95. The player steers from lamp to lamp. Storms never hurt anyone; they only make the world smaller.
- Use day, night **or** storm, never a mixture. When you switch, change four things together: the style you give to `painter.draw`, the sky dome (`sky(style, sceneId)`), the sun and sky light strengths (`style.light.sunI` and `.hemi`), and the lamps (`style.light.warm`, used as in `w.glow` in `scenes.js`). Lamps cast light only at night and in storms. All lamp light is white.
- **[P] Changing between them:** the printer pulls a new sheet. An ink roller wipes across the picture in 0.6 seconds, and the change happens behind it. With reduced motion on, use a plain cut.
- **Above the clouds** the sun's rays are carved into the sky and the clouds are rolling solid banks, like snow with holes in it. Through the holes you can see chimneys. The clouds are coming out of them.
- **Inside** (`world.inside = true`): fewer lights, large calm areas of slate, one lit subject.

### 3.6 Words and interface

- It looks printed too: torn strips of paper with ink text, pasted at the edges of the screen. No glass, glows, gradients or rounded app cards.
- Heading face **IM Fell English**, everything else **Instrument Sans**, both under the SIL Open Font License. Put the font files in `game/fonts/` with their licences, so the game works offline. Fall back to Georgia and system-ui.
- Body text is at least 17 px and labels at least 14 px, ink on paper (15 to 1). Never put text in slate on paper (2 to 1) or straight over the 3D picture. Deep slate `#334a54` is fine for second-rank text (7.6 to 1).
- **While roaming, at most three things are on screen:** what you can do right now (`E  Fish`), your current errand in six words or fewer, and the time of day as a small carved sun or moon. Nothing else until asked for. It all fades after three seconds of driving.
- Speech is one strip at the bottom: a name, and at most 24 words. The next strip needs a key press. No portraits. The camera frames the speaker instead.
- Icons are single carved shapes, 32 px or more, and always sit beside a word.
- Buttons are 44 px or more on touch.

---

## 4. Shapes

**No cubes, no voxels, no blocky or stepped terrain, no pixel textures, no boxes standing in for things "for now".** This is the most common way this job gets failed. A temporary box always becomes a permanent one, so use an existing model as the stand-in.

- Reuse from `models.js` with `get(name, lod).build(style)`: `dog dogUp dogLo deer deerUp deerLo musher skier worker santaBody santaHead santaHeadAwake sled sleigh gift lantern lampPost key pine rock puffA puffB puffC bunker tower cabin hall kennel glasshouse workshop belfry fire tree shed colossus`.
- Copy these from `scenes.js` into `game/js/` and adapt them, since they aren't exported: `runner()` (dog and reindeer gaits), `scarf()`, `ground()`, `wall()`, and the snow spray in `tundra()`.
- Make new things the way `kit.js` does: `solid()` to blend rounded forms into each other, `lathe()`/`turned()` for anything round, `tube()` for rope and rails, `ex()` for curved outlines with a soft edge, `arch()` for doors.
- Everything handmade is slightly crooked. **Only the camp sheds are perfectly regular.** That's how you know them.
- Snow is one smooth height function `h(x, z)` in `game/js/land.js`, built from `fbm`, `noise` and `smooth`. Normals come from the function, not from the faces. Everything stands on it: feet, runners, trees, posts. No visible steps, seams or tiles.

---

## 5. How it's built

Plain HTML and JavaScript modules. No framework, install, bundler or build step. three.js comes from `art-direction/vendor/`. Nothing loads from the internet. No accounts, tracking or payments.

```
game/
  index.html          the page: canvas, strips of paper, touch controls
  PROGRESS.md         milestone checklist, what's left, what you'd ask the owner
  js/
    main.js           start, main loop, page events. Nothing else
    land.js           h(x,z), routes, where everything is. Pure: no three.js scene, no page
    rules.js          skills, items, building, trades, time. Pure, so Node can test it
    red.js            every use of red, and why it's his
    open.js           the owner's open questions, left open (section 10)
    save.js           one save in localStorage, 'permafrost-1', wrapped in try/catch
    world.js          streams ground, trees, posts and places in and out
    travel.js         walking, sleigh, skis, flying
    camera.js         I J K L, U O, and the speed camera
    people.js         neighbours, residents, workers, Santa
    town.js           the settlement
    strips.js         all text on screen
    auto.js           watch me play
    sound.js          every sound, made in code with Web Audio
  content/
    talk.js  errands.js  residents.js  things.js
  fonts/
  tests/
    rules.test.mjs  land.test.mjs  words.test.mjs   (run with: node --test game/tests/)
  shots/              one picture per check. New ones overwrite old ones
```

`land.js` and `rules.js` run in Node with no browser. Use a fixed 1/60 second step for movement, and the seeded `hash()` from `kit.js` for chance. No `Math.random()` in `land.js`, `rules.js` or `travel.js`, so any problem can be repeated.

### 5.1 Controls. Nothing ever needs a mouse or touchpad

| Keys | On foot, sleigh, skis | Building | Flying |
|---|---|---|---|
| W A S D or arrows | move, steer, speed | move the building | steer, climb, dive |
| **I J K L** | **turn the camera** | turn the camera | turn the camera |
| U, O | zoom in, out | zoom | zoom |
| Shift | run, or a burst | move faster | a burst |
| Space | jump, or brake on the sleigh | | brake |
| E | do the thing | put it down | land |
| F | swap sleigh and skis | | |
| C | call the dogs | | |
| B, M, Q | build, map, pack | B leaves | M map |
| R | | turn it | |
| P | watch me play | | |
| Esc | close, or pause | cancel | pause |

Every list and menu works with W, S, E and Esc. Show where the keyboard is with a thick ink bracket. On touch: the left thumb steers, dragging on the right turns the camera, two fingers zoom, and two round-ended buttons sit at the right (do the thing, and burst). Don't use Tab, or keys that browsers keep for themselves.

### 5.2 How fast it has to run

The scenes in `art-direction/` were built to be looked at, not played. At phone size, the tundra scene draws about 1.3 million triangles and 240 calls a frame, counting all its passes. That's too much for a phone.

| | Phone (390 px wide) | Computer (1440 px wide) |
|---|---|---|
| Triangles a frame, all passes | 450,000 or fewer | 1,200,000 or fewer |
| Draw calls a frame, all passes | 140 or fewer | 260 or fewer |
| Frames a second | 30 or more, steady | 60 |
| Longest pause while roaming | 50 ms | 50 ms |

How to get there: `get(name, 'lo')` past 25 metres and for every repeated thing on phones; instanced trees, rocks and posts (`.build(style, { count })`); ground in rings that get coarser with distance; at most four point lights alive at once, moved to the nearest lamps; shadows only within 30 metres, and on phones redrawn every second frame; build at most one new piece of world per frame. Let sharpness drop in steps to 0.6 when frames are slow, as the `slow` and `q` code in `art-direction/index.html` does. Never drop the outlines.

Put `window.pf = { fps, calls, tris, state, go(place), time(kind), errors }` on the page so that you and the owner can check it.

---

## 6. The land

**[P]** One valley, about 2.4 km by 1.6 km, crossed in about two minutes flat out. Small and full beats big and empty.

```
                  I C E   W A L L   (58 m high, on every horizon to the north)
        ================[ the gate ]================
   Bunker Row             the Long Run             the camp
   five gold slits     (900 m downhill, the        (behind the last ridge.
   in five hills        best drive in the game)     No road is marked to it)
                               |
     Tally Woods ------ your settlement ------ Kettle Lake
     (pines, timber)     (starts as a fire)     (ice, fish, drying racks)
                               |
                          the Low Pass
                        (where you came in)
```

- Every lamp-lit route joins another. None dead-ends without something to find.
- From anywhere, the player can see at least two of these: the wall, their own smoke, a tower.
- **Beautiful from the front, wrong from the side.** Every good view has the camp, the chimneys, the chains or the tally marks somewhere in it. Never point at them with the camera, a sound or a word.
- The searchlights on the wall point inward. The cracks in the ice are tally marks, in fives.
- **[P]** Leave twelve small finds off the paths, each worth one line of text, and each a little story: a sleigh track that ends in the middle of a field, a snowman facing the wall, a mailbox a kilometre from any house with its flag up.

---

## 7. Moving about

Going fast is the main pleasure of the game. If you have an hour to spare, spend it here.

**Husky sleigh.** Cruise 16 m/s, full 26, downhill with a burst 38. It takes 2.5 seconds to reach cruise.
- The dogs pull and the sleigh follows. Steering turns the lead dogs, and the sleigh swings out behind on a rope and slides. Let it drift. Reward a clean drift with a small push out of the corner.
- Slopes matter: gravity speeds you up and slows you down. Crests lift you off the snow. Landing kicks up a cloud of bare paper, and the dogs scramble.
- Camera: behind and to one side. As speed rises, it drops from 2.6 m to 1.3 m, moves in from 11 m to 7 m, and widens from 48 to 66 degrees. It leans a little into corners. I J K L always wins over it, and it drifts home two seconds after you let go.
- At speed: spray from the runners, the scarf streaming, lamps flicking past, pines rushing by close on the inside of bends. No speed-line overlay. Let the world do it.
- Each of the six huskies has a name and one habit (**[P]** Biscuit, Admiral, Mum, Second Biscuit, Ledger and Gav; Ledger never looks at the camp). They bark when you brake, shake when you stop, and can be patted with E.
- You can't crash and lose anything. Hit a tree and you tip into the snow, a dog looks at you, and you're off again in 1.5 seconds.

**Skis.** 8 to 32 m/s, driven entirely by slope. Carve with A and D, tuck with W, plough with S, jump with Space.
- Quieter, tighter, and able to go where the sleigh can't: trees, gullies, the ridge above the camp.
- No lantern and no dogs. At night you are the darkest thing on the snow.
- Going uphill is a slow herringbone step, so a good line down is worth planning.

**On foot.** Walk 3.2 m/s, run 5.2. For talking, gathering and building. Never make a walk between two things you need to do longer than 25 seconds.

**Reindeer sleigh.** Milestone 6.

---

## 8. What you do

### 8.1 Getting better at things

**[P]** Eight trades, levels 1 to 40: **Mushing, Skiing, Timber, Ice, Fishing, Building, Cooking, Carving.** You improve by doing them, never by spending points. Experience needed for level *n* is `Math.round(40 * Math.pow(n - 1, 1.9))`. One action takes 3 to 5 seconds and gives about 25. So level 10 takes roughly ten minutes of one trade.

- Every trade gives something you can see or do at levels 3, 6, 10, 15, 20, 30 and 40: a longer jump, a new building, a dog that turns faster, a bigger fish. Never only "+2%".
- Each gathering job has one small choice of timing or place, so it's never only holding a key.
- A new level is a line of ink and one low bell. No fireworks.

**[P] The ninth trade is never mentioned.** It's called Noticing. It goes up when the player stops and looks at something wrong: the tally marks, the back of the statue, the direction of the searchlights. No number, no message, no reward. At certain levels, a few people change one line of what they say to you. If the player never finds out it exists, that's fine.

### 8.2 Your settlement

It starts as a fire. Building order comes from `BUILDS` in `scenes.js`, and `town.js` lets the player place each one where they like, on a soft ring grid around the fire that they never see.

- B opens it. The ghost of the building moves with W A S D, turns with R, sits on the snow, and shows where it can't go by losing its outline, not by turning red. E puts it down. It grows out of the snow in 1.2 seconds with a wobble.
- Costs are timber, ice, rope and coal. Timber and ice you gather. Rope and coal you can only get from people who get them from him.
- Every building changes the place: the kennel adds dogs asleep in the snow, the workshop makes hammering, the glasshouse grows one astonishing tomato.
- **[P] The lamps.** For each lamp or window lit in the settlement, one goes out in the camp on the hill. It's always true and always visible from the fire, and the game never mentions it.
- **Hands.** From the great hall on, the settlement needs more people than you have. Some arrive. They're polite, tired and glad of the soup. The noticeboard says "Hands available". What to do about that is one of the owner's open questions (section 10).

### 8.3 The people in the bunkers

Five residents on Bunker Row. All rich, all charming, all here to be left alone, and all lonely enough to invite you in. None is based on a real person or company.

**[P]** Three to set the tone. Write the other two yourself:

- **Corwin Ashby-Thrale** made his money selling tickets to evacuations. He has a wine cellar and no corkscrew. "I came here to be nobody. Do you know who I am?"
- **Philippa Voss** owned a company that taught other companies to be kind. She has brought her whole board, as portraits. "We don't have staff. We have a family that leaves at six."
- **Dunstan Oake** invented a chair and has been sorry ever since. He thinks the wall is keeping people *in*, says so cheerfully, and then offers you a biscuit.

Each has three errands, a home you go down into (warm, round, gold, no straight walls, one window), one thing they're proud of and one thing they've asked not to be told. Errands use the game: a delivery against the sunset, a tree brought back whole, a fish of a certain size, a dog race. No errand is "collect ten".

**The joke is manners.** People are polite about terrible things. Nobody is a cartoon villain, and nobody explains.

### 8.4 The workers

They aren't scenery, and they aren't there to be pitied. They're the best-drawn people in the game: funny, tired, good at things, and careful about who's listening. They carve toys that are better than they need to be. They have names, and they tell you them only if you ask twice, on different days.

- The camp has no marker, no errand and no music. You find it because you followed something: smoke, a dog, a sleigh that goes over the ridge full and comes back empty.
- Show long hours, a tally, a bell, locked shoes, a debt that grows. **Never show violence, bodies, or suffering for effect.** No workers who are, or look like, children.
- Nobody is freed by a quest in this build.

### 8.5 Santa

A revered founder: tall, gentle, unhurried, always well lit. He never raises his voice, and he never says anything untrue. **It must look as if he refuses to look.** The signs that he's in on all of it are so small that two players could finish the game and argue.

- Build the signs from the table in `ART-DIRECTION.md`. The scene is ready: `santa()` in `scenes.js`, with `santaHead` (eyes shut) on him and `santaHeadAwake` (eyes open) only in the reflection.
- He faces away from every window. He walks you past one door slightly faster than the rest: 1.45 m/s in place of 1.3, and no line of dialogue changes.
- Ask about the camp and he answers kindly, in the past tense. "They were very happy here."
- He remembers everything you've done and thanks you for it, including things nobody saw.
- **Never confirm it.** Not in speech, an errand, a file name the player can see, an achievement or an ending. Put a list of every sign, and where it is, in `game/PROGRESS.md` for the owner, and nowhere else.

---

## 9. The milestones

For every milestone: build it, run its checks, look at your own screenshots beside the target stills, fix what's wrong, tick it in `PROGRESS.md`, commit, push, check with `git ls-remote origin gemini/first-playable`, and only then go on.

**The checks that apply every time**

- [ ] `node --test game/tests/` passes, and `node --check` passes on every file in `game/js/`.
- [ ] The page opens at 390 x 844 and 1440 x 900 with no console errors, and nothing scrolls sideways. `pf.errors` is 0.
- [ ] The whole milestone can be played with the keyboard only. Unplug the idea of a mouse.
- [ ] I J K L turn the camera and U O zoom in every state you've built.
- [ ] P plays it by itself for 60 seconds without getting stuck, with six words or fewer on screen.
- [ ] The budgets in 5.2 hold in the busiest spot: print `pf.fps`, `pf.calls` and `pf.tris` in `PROGRESS.md`. If your browser has no real graphics chip, say so, and report calls and triangles only.
- [ ] These find nothing that isn't explained in `PROGRESS.md`:
  `grep -rnE "BoxGeometry|NearestFilter|flatShading: *true|Math\.round\(h\(|TextureLoader" game/js`
- [ ] Every `red` in `game/js` has its line in `red.js`.
- [ ] Screenshots at both sizes, saved as `game/shots/m<number>-<phone|computer>.png`. Put each beside the matching still. Write one honest sentence on what looks worse than the target.

### Milestone 1. The sleigh

The Long Run, from the Low Pass to the gate: 900 metres of downhill with bends, three jumps, pines, lamps, two bunkers and the wall growing ahead of you. Sleigh, dogs, camera, spray, scarf. Day only. Loads straight into motion.

- [ ] Someone who has never seen it is moving within 3 seconds of the page opening, with no menu.
- [ ] Full speed feels fast with the sound off and the words hidden.
- [ ] A test drives the run with fixed inputs twice and gets the same finish time both times, between 40 and 60 seconds.
- [ ] The sleigh never sinks into or floats above the snow by more than 0.15 m (test it against `h`).

**This is the most important milestone. Don't move on while it's merely fine.**

### Milestone 2. The valley

The whole land from section 6, streamed. On foot, skis, F to swap, C to call the dogs. Day, night and storm with the roller wipe, on a 16-minute day with a storm about once every third day. The map (M) is a print too: ink on paper, showing only where you've been.

- [ ] Drive from every place to every other with watch me play. No falling through, no visible popping within 60 metres, no pause over 50 ms.
- [ ] At night and in a storm, you can follow any lit route by lamps alone.
- [ ] `land.test.mjs` proves the ground has no jumps: neighbouring samples 0.25 m apart never differ by more than 0.35 m outside marked cliffs.

### Milestone 3. The trades

The eight trades, the pack, gathering at Tally Woods and Kettle Lake, cooking at the fire, saving. Three neighbours who teach by asking for help. Never a tutorial window.

- [ ] A new player reaches level 3 in two trades within ten minutes without being told how. Have watch me play do it and log the time.
- [ ] `rules.test.mjs` covers experience, pack limits, costs, and loading an old save, a broken save and no save.

### Milestone 4. The settlement

Everything in 8.2, including the lamps on the hill and hands arriving.

- [ ] Build all nine steps by keyboard. Then close the page, open it again, and it's all still where you put it.
- [ ] A test proves that lit lamps in the town plus lit lamps in the camp always add up to the same number.
- [ ] At night, from the fire, the player can see the camp get darker.

### Milestone 5. Bunker Row and the gate

Five residents, their homes, fifteen errands. The gate in the ICE WALL opens for people with the right name. By the end the player's name is on the list, and a red ribbon appears on their sleigh that they didn't put there.

- [ ] `words.test.mjs` fails on any line over 24 words, any errand title over 6, American spelling from a short list you write (color, center, gray, neighbor), and any of these words in speech: exploit, slave, capitalism, system, oppress, complicit.
- [ ] Every errand can be finished, declined and come back to.

### Milestone 6. Above the clouds

Reindeer arrive one night, already harnessed, in the red sleigh. Flying: 18 to 55 m/s, easy to hold level, a long slow climb through a storm, then silence and light. The city of bells and terraces is held down by chains, and its bell rings at shift change. Land on a terrace. Fly round the back of the statue if you like. Nobody suggests it.

- [ ] Take-off to breaking through the cloud takes 25 to 40 seconds and is the best-looking stretch of the game.
- [ ] You can look down through gaps in the cloud and see your own settlement, tiny, where you built it.
- [ ] Flying can't crash or strand you.

### Milestone 7. Santa's window

The tour of his hall, his questions, the window, the list, the coat on the hook. About four minutes, unhurried. He gives you something. It's red.

- [ ] Every sign from the table is there, and no text mentions any of them (`words.test.mjs` checks).
- [ ] A screenshot from the doorway shows him, the line of workers through the glass, and the reflection, all readable at 390 px wide.
- [ ] Nothing in the scene moves faster than he does.

### Milestone 8. Make it last

Sound, all made in code: runners on snow, dogs, wind, bells, a low choir that turns out to be the machinery. A settings page: Softer print, No lines, reduced motion, text size, sound. Then play the whole thing for an hour with watch me play at 4x speed and fix the ten worst things you find.

- [ ] Reduced motion stops the camera lean, the roller wipe and the wind streaks.
- [ ] `PROGRESS.md` lists the ten things, what you did, and what you'd do next.
- [ ] Leave the owner five surprises they didn't ask for, small and in keeping. List them in `PROGRESS.md` so they can veto any of them.

---

## 10. The owner's open questions. Don't answer them

These aren't decided yet. Build so that any answer still fits, put each one in `game/js/open.js` with the neutral setting below, and never write a line of dialogue that settles one. If you have a strong idea, put it in `PROGRESS.md` under "Ideas for the owner".

| Question | For now |
|---|---|
| What does flying cost? | `flyingCost: null`. Flying is free, and nobody says why. |
| Who works for you? | `hands: 'offered'`. The noticeboard makes the offer, the player can take it or walk away, and the game doesn't comment on either. |
| Can the wall come down? | `wallCanFall: false`. Nothing in the game says it can or can't. |
| Do you take his chair? | `chair: null`. The coat hangs on its hook. E does nothing. |
| What is skiing for? | `skiSecret: null`. Skis can reach the camp quietly. Nothing requires it. |

## 11. Claude's proposals. Easy to switch off

Everything marked **[P]**: red fire, the roller wipe, the size of the valley, the twelve finds, the dogs' names, the eight trades and their numbers, Noticing, the lamps going out on the hill, and the three residents. Give each a true/false or a value in `open.js` under `proposals`, so that the owner can turn one off by changing one word.

---

## 12. If something goes wrong

- **Running out of time or quota:** stop at the end of the piece you're on, make sure the page still opens, write what's left in `PROGRESS.md`, commit and push. A smaller thing that works is better than a bigger thing that doesn't.
- **A check fails and you can't fix it:** leave it unticked, write down exactly what happens, push, and go on only if the next milestone doesn't depend on it.
- **It looks muddy:** you've added a texture, a transparent thing, a coloured light or too many small dark shapes. Take them out before you touch the filter.
- **It looks like a different game:** go back to `art-direction/stills/tundra-woodcut.jpg` and match its camera, its empty snow and its number of trees first.
- **The push fails:** show the exact error. Never say it's done.
- **You want to change `art-direction/`:** don't. Write the reason in `PROGRESS.md`.

## 13. When you stop

Tell the owner, in this order and in under 120 words: which milestones are finished, the branch (`gemini/first-playable`), how to open it (`python3 -m http.server 8000`, then `http://localhost:8000/game/`), the numbers for frames, calls and triangles, the worst thing about it, and one question if you have one. Don't merge.
