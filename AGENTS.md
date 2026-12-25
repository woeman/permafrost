# Rules for AI agents (Antigravity, Gemini, Grok, ChatGPT, Claude)

Read [README.md](README.md) and [ART-DIRECTION.md](ART-DIRECTION.md) before you do anything.

## Is it time to build?

- The current job is [prompts/01-first-playable.md](prompts/01-first-playable.md). Do that, or the job the owner gives you, and nothing beyond it.
- The style is **Three-Block Print**. Don't build in any other style, and don't mix them.
- `SPEC.md` doesn't exist yet. The open questions at the end of ART-DIRECTION.md are the owner's. Don't answer them.
- If a prompt names its own folders, the prompt wins over the table below.

## Push your work, and never merge

1. Work on your own branch, never `main`: `gemini/<short-name>`, `grok/<short-name>` or `chatgpt/<short-name>`.
2. Commit and push that branch at every checkpoint, and always before you stop or ask a question.
3. Check it landed: `git ls-remote origin <your-branch>` must show the same commit as `git rev-parse HEAD`.
4. Then tell the owner the branch name, what changed and what's left.
5. Never merge into `main`, push to `main` or publish anything without the owner's word. Never force-push. Leave other branches alone.
6. If a push fails, show the exact error. Don't say it's done.

## Where to save

| What | Where |
|---|---|
| Game code | `game/` |
| Small tests and trials | `prototypes/<short-name>/index.html` |
| 3D models (GLB, with a line on source and licence) | `assets/models/` |
| Pictures and textures | `assets/art/` |
| Music and sound (MP3) | `assets/audio/` |
| Dialogue, quests, lore | `content/` |
| Art direction | `ART-DIRECTION.md` and `art-direction/`. Change these only when asked |

One version of each file. A new model, render or picture overwrites the old one, because disk space is short. No `-v2`, `-final` or backup copies.

## How it must look

- **No cubes, voxels, blocky or stepped terrain, or pixel textures.** Low detail is fine, boxy is not. Faceted shapes still need organic outlines.
- Follow the seven shared rules in ART-DIRECTION.md. Red is only for what belongs to Santa.
- Before you write your own, look at `art-direction/js/`. It already has working code you can reuse:
  - `kit.js`: smooth blended solids, curved roofs, lathes, one mesh per material
  - `models.js`: huskies, reindeer, sleighs, skier, Santa, cabins, pines, camp sheds
  - `scenes.js`: rolling snow that never ends, the ICE WALL, snow spray, dog and reindeer gaits
  - `styles.js`: the finishing filters, skies and palettes. `MOODS` holds the print's night and storm

## How it must play

- Everything works from the keyboard. **I, J, K and L turn the camera**, U and O zoom, W A S D or the arrows move. Nothing may need a mouse or touchpad. Touch works too.
- Every prototype has a **watch me play** mode, where the game plays itself, with as few words on screen as possible.
- Test at phone size (390 px wide) and computer size (1440 px wide). Keep it smooth on a phone.
- Reduced-motion settings are respected.

## Words

- Australian spelling.
- Dry, short and human. The satire comes from people being polite about terrible things, never from a narrator explaining the lesson.
- Never confirm in words that Santa knows.

## Never

- Copy another game's characters, names, buildings, emblems, interface, maps or music.
- Put anyone's personal details, email addresses, keys or passwords in this repo. It's public.
- Add accounts, tracking or payments.
