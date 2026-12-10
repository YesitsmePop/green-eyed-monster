# Architecture

## Stack

| Piece | Choice | Why |
|---|---|---|
| Game engine | **Phaser 4.2.1** (pinned) | Mature 2D web engine: WebGL renderer, Arcade physics (platforms, ladders, gravity), sprites, animation, sound, scenes. No engine to write ourselves. |
| Build tool | **Vite 8** | Instant dev server with hot reload; `npm run build` makes a small static site. |
| Language | **Plain JavaScript (ES modules)** | No compile step or type errors to fight on a 1.5-week deadline. |
| Hosting | **GitHub Pages** via GitHub Actions | Free; every push to `main` redeploys automatically. |
| Art | Blender (via Blender MCP) → PNG sprites | See [ASSET_PIPELINE.md](ASSET_PIPELINE.md). |

> Phaser 4 is different from Phaser 3 in places (effects are now **filters**, e.g.
> `this.cameras.main.filters.internal.addVignette()`, not `preFX/postFX`). Most tutorials online are
> Phaser 3. When something doesn't work, check `node_modules/phaser/src/` or the docs at
> https://docs.phaser.io before copying tutorial code.

## Running it

```
npm install      # once
npm run dev      # play at the URL it prints, reloads on save
npm run build    # production build into dist/ (what GitHub Pages serves)
```

## Folder layout

```
index.html                  page shell, just a <div id="game">
vite.config.js              base: './' so the game works under /<repo-name>/ on Pages
src/
  main.js                   creates the Phaser.Game and lists the scenes
  config.js                 shared constants (screen size, colors, physics numbers)
  scenes/
    BootScene.js            loads all assets; makes placeholder art until real art exists
    TitleScene.js           title menu: Begin, Chapters, How to play
    PauseScene.js           pause overlay (Esc/P): resume, restart, sound, quit
    StoryScene.js           shows a stage's story cards, then starts that stage (also shows the ending)
    StageScene.js           plays one stage, built from its data file
  save.js                   unlocked chapters + best score in localStorage (guarded; storage may be blocked)
  debug/selftest.js         ?debug only: `await selftest()` drives real key states through ladder/goal/hit/pause/stage-5 cases
  data/
    stages/index.js         the ordered list of stages
    stages/stage1.js … 5    one file per stage: layout, hazards, tier, story text
    ending.js               ending cards + credits line
public/assets/
  sprites/                  final PNGs the game loads (exported from Blender)
  audio/                    final .mp3 files
art/                        Blender .blend source files (art/renders/ is git-ignored scratch)
docs/                       these docs
.github/workflows/deploy.yml  builds and publishes to GitHub Pages
```

`src/objects/Player.js` (run/jump/climb, eye glow, confusion) and `Hazards.js` (pooled casks, whispers, handkerchiefs).
`src/scenes/HudScene.js` is an overlay scene (lives, jealousy bar) so the stage's darkness/green filters don't dim it.
`src/art.js` draws every placeholder sprite and backdrop in code; `src/audio.js` synthesizes all sound and music (Web Audio, no files).
Stage 5 logic (sword throwing, Iago climbing) lives in `StageScene.js`. Phaser 4 gotchas: use `group.getChildren().forEach`, and `overlap(sprite, group)` calls back `(sprite, groupChild)`.

## Scene flow

```
Boot → Title → Story(1) → Stage(1) → Story(2) → Stage(2) → … → Stage(5) → Story(ending) → Title
```

Scenes pass the stage index with `this.scene.start('Story', { stage: 0 })` (0 = stage 1).
`Story` with `stage` past the last stage shows the ending cards. The only other shared value
is the run's score in the game registry (`this.registry.get('score')`), reset on the title screen.

Debug: open the game with `?debug` (N = skip stage, K = lose a life) and run `await selftest()` in the
console after changing movement, ladders, the goal or the death sequence. Every case should say `ok: true`.
Add `&fps=60` to the URL to run as a 60 Hz Chromebook would; movement is tuned to feel the same at any refresh rate.

`npm test` checks every layout: ladders join platforms, Desdemona and the lanterns can be reached
without phantom ladders, gaps are jumpable (≤ 110 px), roses are reachable, and a cask thrown by Iago rolls all the way
down instead of leaving the screen. Run it after any layout change.

## Data-driven stages

`StageScene` contains the **rules**; each `stageN.js` contains the **content**. Changing a level,
its hazards or its story text means editing only its stage file. That also means the two of you
rarely edit the same file, so fewer git merge conflicts.

Stage file shape:

```js
export default {
  title: 'Cyprus',
  tier: 0,                    // Othello's look 0 (noble) … 4 (monster)
  mode: 'climb',              // 'climb' (stages 1–4) or 'reversal' (stage 5)
  hazards: ['cask'],          // which hazard types Iago uses
  spawnEveryMs: 2500,         // how often Iago throws (gets ~35% faster over a stage)
  ladderChance: 0.3,          // how often a cask slides down a ladder it rolls past
  par: 45,                    // seconds; faster clears earn a time bonus
  lanterns: [[x, y]],         // optional: Emilia's truth lanterns
  roses: [[x, y]],            // optional: five roses to collect (feet positions on platforms)
  tutorial: true,             // optional: stage 1's climb/jump prompts
  dark: true, outro: [...],   // optional: stage 4's night, cards shown after reaching Desdemona
  story: [{ text: '…', cite: '2.1', note: '…' }],
  platforms: [[x, y, width]], // pixel coords on the 960×540 screen, y = top surface
  ladders: [[x, top, bottom]],
  othello: [x, y], desdemona: [x, y], iago: [x, y], // feet positions
};
```

## Performance rules

The game should hold 60 fps on a school Chromebook.

1. **Fixed internal resolution 960×540**, scaled to the window with `Scale.FIT`. The game never renders more pixels than that, whatever the screen size.
2. **Arcade physics only** (rectangle collisions). Don't turn on Matter physics.
3. **Pool hazards.** Create a `physics.add.group({ maxSize: 30 })` and reuse dead casks/whispers with `group.get()` instead of creating new objects every throw.
4. **Static platforms.** Platforms and ladders go in a `physics.add.staticGroup()`; they never move.
5. **Sprite sizes.** Characters ≤ 128 px tall per frame; hazards ≤ 64 px. If we end up with many separate frame PNGs, pack them into one atlas (see the asset pipeline).
6. **Audio as .mp3**, music ≤ ~2 MB per track, loaded once in Boot.
7. **Filters (vignette, glow, color matrix) on the camera**, a few at most, not one per hazard.
8. Load everything in `BootScene` once. No loading mid-stage.

## Deploy

Push to `main` → GitHub Actions runs `npm ci && npm run build` → publishes `dist/` to GitHub Pages.
The live URL is `https://<github-user>.github.io/<repo-name>/`.
