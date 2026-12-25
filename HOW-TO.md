# How to run this project

For the owner. The style is picked, so start at step 1.

## 1. Set up Antigravity (once)

1. If it isn't installed, follow Google's [Get started page](https://antigravity.google/docs/getting-started/).
2. Open the [permafrost repo](https://github.com/woeman/permafrost), press the green **Code** button and copy the HTTPS address.
3. In Antigravity, clone that address into its own new folder. Use one folder for each repo.
4. Ask it: `Read AGENTS.md and tell me the five rules that matter most.` If it mentions no cubes, its own branch and never merging, it's ready.

## 2. Give it the job

The whole job is in [prompts/01-first-playable.md](https://github.com/woeman/permafrost/blob/main/prompts/01-first-playable.md). Antigravity can read it from the repo, so you only paste this:

```
Pull the latest main, then read prompts/01-first-playable.md in this repo and do exactly what it says. Start at the first milestone that isn't ticked in game/PROGRESS.md on the branch gemini/first-playable. Push each milestone before you start the next. Never merge.
```

Paste the same line again whenever it stops. It picks up where it left off.

## 3. Check each milestone

1. In Antigravity, ask: `Serve this repo and open the game in my browser.` Then press P to watch it play itself.
2. Open the [progress list](https://github.com/woeman/permafrost/blob/gemini/first-playable/game/PROGRESS.md) and the [list of branches](https://github.com/woeman/permafrost/branches). Both exist once it has pushed something.
3. Tell Claude which milestone is done. Claude reviews it against the art direction.
4. Nothing joins `main` until you say so.

**Milestone 1 is only the sleigh run.** If going downhill isn't fun yet, say so and keep it there. Everything else rests on it.

## 4. Turn off what you don't like

Claude's own ideas are marked **[P]** in the prompt. Each has a switch in `game/js/open.js`. Your five [open questions](https://github.com/woeman/permafrost/blob/main/ART-DIRECTION.md#still-open) stay open until you decide them.

## If it goes wrong

- **It's blocky:** `No cubes or stepped terrain. Reuse the shapes in art-direction/js/kit.js and models.js, and redo it.`
- **It looks muddy or busy:** `Read section 3.4 of the prompt again. Take out textures, small dark shapes and coloured lights.`
- **It built too much:** `Undo everything that isn't part of the current milestone.`
- **It can't push:** `Show me the exact error.` Then send that to Claude.
- **It stopped halfway:** `Carry on from where you stopped. Don't redo finished files.`
