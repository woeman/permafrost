# Permafrost

A roaming and settlement game at the top of the world.

Billionaires have dug bunkers at the North Pole to get away from everyone else, behind an ICE WALL. Santa is real up there, and he really does deliver the presents. Find out who makes them.

You roam the tundra on a very fast husky sleigh or on skis, fly above the clouds behind reindeer, and build a settlement of your own. Sooner or later you notice what it runs on. The game's one idea is that power and exploitation follow you wherever you flee, especially when you're the one doing well.

![Santa at his window, in Three-Block Print](art-direction/stills/santa-woodcut.jpg)

## Where things are

| Open this | For |
|---|---|
| [HOW-TO.md](HOW-TO.md) | Step-by-step instructions for the owner, with links |
| [ART-DIRECTION.md](ART-DIRECTION.md) | The chosen look, Three-Block Print, its rules, and Santa |
| [AGENTS.md](AGENTS.md) | Rules for Antigravity and any other AI that works here |
| [prompts/01-first-playable.md](prompts/01-first-playable.md) | The job for Antigravity, in eight milestones |
| [art-direction/](art-direction/) | The live 3D style page, its code, and stills |

## Where it's up to

- [x] Four art styles, drawn with the same scenes
- [x] Pick a style: Three-Block Print
- [ ] Talk through the open questions at the end of [ART-DIRECTION.md](ART-DIRECTION.md#still-open)
- [x] Write Antigravity's first prompt
- [ ] Antigravity builds the [first playable](prompts/01-first-playable.md), milestone by milestone
- [ ] Write the full spec (`SPEC.md`)

There is no game on `main` yet, only the art direction and the prompt. The game grows on the branch `gemini/first-playable`.

## Run the style page

It needs no install and no internet, apart from two web fonts. From this folder:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000/art-direction/>.
