# Art direction

**Chosen style: Three-Block Print.** The owner picked it on 25 December 2026. The other three are kept below for reference only. Don't build in them.

## Three-Block Print

![The tundra run by day](art-direction/stills/tundra-woodcut.jpg)

- **Mood:** black ink, slate and one red, carved line by line. A folk tale you were told too young.
- **What it hides:** red is printed last, and only on what belongs to Santa. Your scarf is red from the first minute, and your town gets redder as it does well.
- **How it's made:** the scene is lit in greys, then one filter turns light into flat tones, carved lines and outlines. Slate is printed slightly out of line. The filter is `FINISH.woodcut` in [styles.js](art-direction/js/styles.js).

| Block | Day | Night | Storm |
|---|---|---|---|
| Bare paper `#f1e7d0` | snow, sky, faces | only lamplight, windows, stars | wind, lamps, the far distance |
| Slate | `#95aaa0`, shade | `#597372`, moonlit snow | `#a9b6a6`, snow |
| Deep slate | `#526c6c`, far shade | `#243336`, far things | `#607874`, things in the snow |
| Ink `#131112` | shadows, outlines | shadows, outlines | close by only |
| Red `#c2251a` | Santa's | Santa's, `#991a13` unlit | Santa's |

### After dark

![Your settlement at night](art-direction/stills/settlement-night.jpg)

Slate covers the whole sheet, and only lamplight is left as bare paper. The brightest thing in any night picture is whoever can afford the lamps.

### In a storm

![Above the clouds in a storm](art-direction/stills/clouds-storm.jpg)

The wind is carved across everything. The world turns to flat slate, then to blank paper about 95 metres out. You steer from lamp to lamp.

### Keeping it easy on the eyes

The danger with this style is that it's striking for ten minutes and tiring for ten hours. So:

1. **Lines stay in the shadows, close by.** They fade out between 45 and 100 metres. Open snow is clean paper.
2. **The distance is flat:** two slates and an outline, in big simple shapes.
3. **Faces are never hatched.** They print as bare paper with a few ink marks.
4. **The path is the lightest thing on the ground,** and lamps mark it by night and in storms.
5. **One dark mass at a time,** with quiet, nearly empty stretches between busy places.
6. **A player can soften the lines or turn them off** (`painter.lines`, from 1 down to 0).
7. **Red is never a warning or a button,** and never the only sign of anything. At night it's as dark as the slate, so it keeps its ink outline.

## The styles that weren't chosen

### Tinted Postcard

![Tundra run in Tinted Postcard](art-direction/stills/tundra-postcard.jpg)

- **Mood:** a hand-coloured photograph from 1908. Clean morning light, and a whole city that believes in its own brochure.
- **What it hides:** the colour was painted on afterwards. Workers, camps and chimneys were left grey, because nobody was paid to colour them in.
- **How it's made:** normal smooth 3D, then one filter over the finished picture. The sharp picture becomes a warm black-and-white photo. The colour is a blurred copy laid back over it, a few pixels off its lines. Add paper grain and a rough paper edge.
- **Palette:** snow `#fdf6f2`, ice `#a9dde0`, sea green `#5fa39c`, gold `#e2a93b`, Santa's red `#cf3b35`, uncoloured grey `#8f8a85`
- **What it risks:** it's so pretty that the dark can go unnoticed. Night, storms and caves need their own faded, underexposed version.
- **Why it suits Antigravity:** the filter sits over everything, so models made at different times still look like one set.

### Gilded Frost

![Your settlement in Gilded Frost](art-direction/stills/settlement-gilded.jpg)

- **Mood:** faceted figures under an aurora, like a Christmas card left out in the dark. The nearest to an old-school RPG.
- **What it hides:** gold light only exists where someone is paying for it. Walk away from the money and you walk into the blue.
- **How it's made:** flat-shaded, low-detail shapes with organic outlines, dim blue moonlight, warm point lights and a soft glow.
- **Palette:** snow `#ccd3e8`, shadow `#8a96c4`, night `#080b22`, lamp `#ffb648`, Santa's red `#a81f30`
- **What it risks:** it's the most familiar look here, and blue on blue can hide the path.

### Wind-Up Tin

![Above the clouds in Wind-Up Tin](art-direction/stills/clouds-tin.jpg)

- **Mood:** a shop window of printed tin toys, glossy and loud, with a painted sun.
- **What it hides:** everyone has a wind-up key between the shoulders: huskies, neighbours, workers, you. Santa hasn't.
- **How it's made:** shiny clear-coated materials reflecting a photographer's softbox, a blurred top and bottom so it looks miniature, and faint printer's dots.
- **Palette:** red `#d81e28`, yellow `#f6c23e`, cobalt `#1a66b8`, teal `#5fc3cf`, pine `#0f7a55`
- **What it risks:** it reads as a toy ad, so sadness has to come from the story. Shiny surfaces cost the most on a phone.

**Considered and folded in:** a concrete-and-sodium-lamp look for the whole game. It gives the twist away on day one, so that hard, repeated shape is used only for the camps, in every style.

## Rules every style shares

1. **Nothing blocky.** No cubes, voxels, stepped terrain or pixel textures. Snow rolls, roofs swoop, logs are round, ice is ribbed. If a shape is a plain box, it isn't finished.
2. **Red belongs to Santa.** Sleigh, coat, seals, gates, ribbons, and quietly your scarf and the dogs' collars. Use it for nothing else.
3. **One shape for the camps.** Long, low, round-topped sheds in rows, all the same. Everything else in the game is hand-built and different.
4. **The rot is always in the picture.** Every beautiful view has the camp, the chimneys, the chains or the tally marks in it somewhere, never pointed out.
5. **The wall is a set of lies.** It says protection. Its searchlights point inward, and the cracks in the ice are tally marks.
6. **Speed is the pleasure.** Low camera, long downhill runs, snow spray, lamps flicking past, a scarf streaming. Roaming should feel better than any reward.
7. **The emblem is a bell with a keyhole in it.** It's on the gate, his belt and the banners.

## Santa

He's a revered founder: tall, gentle, unhurried, always lit well. He never raises his voice and never says anything untrue. It must look as if he refuses to look. The signs that he's in on it are small enough that a player could finish the game and argue about them.

| Sign | Where it shows |
|---|---|
| His back is always to the window. His reflection faces you, with its eyes open. | His hall |
| The naughty list is a list of debts, in the same handwriting as your thank-you card. | His hall, your mailbox |
| His statue holds out a present to everyone who arrives. Behind its back it holds the keys. | The sky city |
| The city's bell is said to ring for prayers. It rings at shift change. | The sky city |
| He walks you past one door slightly faster than the rest. | The tour |
| Ask about the camp and he answers kindly, in the past tense. | Any talk with him |
| Your scarf was his red before you met him. | The first minute |

Never confirm it in dialogue, a cutscene or a quest log.

## The places

- **The tundra:** husky sleigh and skis, lantern trails, half-buried bunkers with gold slits for windows, the ICE WALL on every horizon.
- **Above the clouds:** a city of bells and terraces, lit like a promise. It is held down by chains, and the clouds come up from the chimneys below.
- **Santa's window:** firelight, garlands, presents, and the line of workers he isn't looking at.
- **Your settlement:** a fire and a cabin that grow into a town. Every lamp you light goes out in the camp on the hill.

## Ours, not theirs

The mood is a beautiful sky-high idyll with rot under it, and an old-school roaming RPG on the ground. Copy no other game's characters, names, buildings, emblems, music, interface or maps.

## Still open

1. **What does flying cost?** Huskies are yours. Reindeer are a gift, and gifts go on the list.
2. **Who works for you?** A bigger settlement needs hands. Does the game wait to see if you ask where they came from?
3. **Can the wall come down?** If it falls, someone richer could simply buy the hole.
4. **Do you take his chair?** The last quest could be the coat, on a hook, in your size.
5. **What is skiing for?** It's free, quiet and leaves no lights, so it could be the only way into the camp unseen.
