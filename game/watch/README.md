# Watch me play

`game/index.html?watch=1` plays Permafrost by itself. It pushes the same stick and keys as a player, so everything
moves by the game's own rules. The player's save and settings are never read or written.

| Address | What it does |
|---|---|
| `?watch=1` | A different style each time |
| `&style=long` | The marathon: a day, a night and the sky, in 15 chapters |
| `&style=fast` | Flat out: the Long Run, a night launch, the wind rivers, a dive |
| `&style=quiet` | On skis: first tracks, small finds, the lake, the hill |
| `&style=prints` | The picture book: eleven still compositions that something crosses |
| `&chapter=lake,city` | Only those chapters, in that order (ids are in `film.js` and `film2.js`) |
| `&tv=1` | Inside the TV channel: silent, and keys do nothing here |
| `&seed=7` | The same small choices every time, for tests |

Outside the channel, any key, tap or controller button leaves for the ordinary game.

## Files

- `guard.js` loads first and puts the save and the keys out of reach.
- `hands.js` drives, skis, walks and flies.
- `lens.js` turns the player's camera gently, and sometimes stands in the snow to film the team go by.
- `film.js`, `film2.js` hold the chapters and the styles.
- `watch.js` runs them, draws the curtain and the caption, and talks to the channel.

`main.js` has five small hooks, all marked `watch`. With no `?watch=1`, `watch` is null and they do nothing.

## Messages

To the page around it: `{app:'watch', event:'ready'|'chapter'|'ended'|'failed', ...}`. From it: `{app:'watch', do:'play'|'pause'}`.
Only `https://woeman.github.io` and the page's own origin are listened to.
