# How to run this project

For the owner. Do step 1 now. The rest can wait until you've picked a style.

## 1. Pick a style

1. Open [ART-DIRECTION.md](https://github.com/woeman/permafrost/blob/main/ART-DIRECTION.md) and look at the four pictures.
2. See more in the [stills folder](https://github.com/woeman/permafrost/tree/main/art-direction/stills). There are 16: four scenes in each style.
3. Tell Claude the name of the one you want, or a mix, such as "Postcard, but darker".

Claude then changes the "Chosen style" line, talks through the [open questions](https://github.com/woeman/permafrost/blob/main/ART-DIRECTION.md#still-open) with you, and writes `SPEC.md`.

## 2. Set up Antigravity (once)

1. If it isn't installed, follow Google's [Get started page](https://antigravity.google/docs/getting-started/).
2. Open the [permafrost repo](https://github.com/woeman/permafrost), press the green **Code** button and copy the HTTPS address.
3. In Antigravity, clone that address into its own new folder. Use one folder for each repo.
4. Ask it: `Read AGENTS.md and tell me the five rules that matter most.` If it mentions no cubes, its own branch and never merging, it's ready.

## 3. Give it one small trial

This shows what it can really make before you spend time on the whole game. Change the style name on the first line, then paste it all.

```
Style: Tinted Postcard

Read AGENTS.md, README.md and ART-DIRECTION.md in this repo (woeman/permafrost), then look at the code in art-direction/js/.

Create the branch gemini/sleigh-trial from main.
Build ONE thing: a husky sleigh I can drive across the tundra towards the ICE WALL, in the style named above.
Save it as prototypes/sleigh-trial/index.html, with its other files in the same folder. Plain HTML and JavaScript modules, using the copy of three.js in art-direction/vendor/. No install and no build step.

It must have:
- W A S D or arrows to steer and speed up, Shift for a burst, F to swap between sleigh and skis
- I J K L to turn the camera, U and O to zoom. Nothing needs a mouse
- a "watch me play" button where it drives itself, with almost no words on screen
- long downhill runs, a jump or two, snow spray, and a camera that drops low as you go faster
- smooth, rolling, organic shapes. No cubes, voxels, blocky or stepped terrain, or pixel textures

Don't build quests, menus, saving or a settlement. Don't change any other file.
Test it at 390 px and 1440 px wide. Commit, push the branch, check it with git ls-remote, then tell me the branch name. Don't merge.
```

## 4. Check what it made

1. Open the [list of branches](https://github.com/woeman/permafrost/branches) and look for `gemini/sleigh-trial`.
2. Tell Claude it's there. Claude reviews it against the art direction.
3. Nothing joins `main` until you say so.

## If it goes wrong

- **It's blocky:** `No cubes or stepped terrain. Reuse the shapes in art-direction/js/kit.js and models.js, and redo it.`
- **It built too much:** `Undo everything outside prototypes/sleigh-trial/.`
- **It can't push:** `Show me the exact error.` Then send that to Claude.
- **It stopped halfway:** `Carry on from where you stopped. Don't redo finished files.`
