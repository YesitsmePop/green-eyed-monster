# Asset Pipeline

The game runs **right now with placeholder art drawn in code** (`src/art.js`) and **synthesized sound** (`src/audio.js`). Real art replaces a
placeholder just by dropping a PNG with the same key name (e.g. `othello-t2`, `cask`, `bg-3`) into `public/assets/sprites/` and adding
one `this.load` line in `BootScene.preload`. Note the code assumes Othello frames are single 40×64 images; animated sheets need `Player.js` changes.

## Blender → sprites (with Blender MCP)

Set up once per .blend file, then ask Claude (with Blender MCP) to do it, e.g.
*"Set up an orthographic side-view camera and render the run animation to PNGs."*

1. **Camera:** orthographic, looking straight from the side (+Y toward the character), so it reads as 2D.
2. **Background:** Render Properties → Film → **Transparent** on. Output format PNG, RGBA.
3. **Resolution:** 128×128 per frame for characters, 64×64 for hazards. Same camera framing for every frame and every tier, so frames line up.
4. **Lighting:** the same light rig for all characters so they look like one game.
5. **Render** each animation's frames to `art/renders/<character>/<anim>_0001.png …` (scratch, git-ignored).
6. **Export** the frames as one horizontal strip PNG (all frames side by side) into `public/assets/sprites/`. Blender MCP can stitch the frames into a strip with a short Python script (Blender ships with numpy).
7. Load it as a spritesheet:
   ```js
   this.load.spritesheet('othello-t0-run', 'assets/sprites/othello-t0-run.png', { frameWidth: 128, frameHeight: 128 });
   ```

## What to make

| Asset | Frames / variants | Notes |
|---|---|---|
| Othello | tiers 0–4 × (idle, run 6–8, climb 4, jump 1, hurt 1) | Same rig; tiers change materials (eye emission green), posture, veins. Keep his face and features the same across tiers: the change is jealousy, not his identity. |
| Othello stage 5 | throw 3–4 | tier 4 only |
| Desdemona | idle; lying still (stage 5) | |
| Iago | idle, throw 3–4, climb 4 (stage 5) | |
| Wine cask | roll 4–8 | |
| Whisper | 1–3 | could also be drawn as text in-game instead of art |
| Handkerchief | flutter 3–4 | white with red strawberry spots (3.3) |
| Sword | 1 | |
| Tiles | stone ledge, ladder/stairs, bed, candle | tiling 32×32 or 64×64 |
| Backgrounds | 1 per stage, 960×540 | can be a Blender render of a simple scene |

**Eye glow tip:** give the eye material an Emission shader in green; raise the strength per tier.
In-game, a Phaser `Glow` filter on Othello can push it further.

## File naming

`kebab-case`, `<thing>-<variant>-<anim>.png`, e.g. `othello-t2-run.png`, `cask-roll.png`, `bg-stage3.png`.
The file name (without `.png`) is the key used in code.

## Audio

- Free sources: Kenney.nl (CC0), Freesound.org (check each license), OpenGameArt.org (check each license), Pixabay sound effects.
- Prefer **CC0** (no credit needed). Anything else: write it in `CREDITS.md` with title, author, link and license **when you add it**, not at the end.
- Export as **.mp3**. Trim silence. Normalize volume so SFX don't blow out the music.
- Put files in `public/assets/audio/`, named `music-stage1.mp3`, `sfx-jump.mp3`, etc.

## Git rules for assets

- `.blend` source files go in `art/`. Keep each under ~50 MB (GitHub blocks files over 100 MB). Pack external textures into the .blend or keep them next to it in `art/`.
- Only final, game-ready files go in `public/assets/`.
- Don't commit `art/renders/` (it's in `.gitignore`).
- Two people editing the same `.blend` = a conflict git can't merge. Agree who owns which file (see [TASKS.md](TASKS.md)).

## Blender CLI pipeline (what is actually used)

The Blender MCP was not running, so all art is scripted and rendered headless with Blender 5.3. Anyone can reproduce it:

```
art/build_characters.sh   # Othello x5 tiers, Iago, Desdemona -> public/assets/sprites/*.png (120x144 frames, 2x rendered)
art/build_props.sh        # cask, handkerchief, sword, whisper, lantern, candle, desdemona-dead
art/build_env.sh          # ledge/ladder tiles + 5 stage backdrops (far .jpg, mid/fore .png) -> public/assets/bg/
python art/make_manifest.py   # writes sprites/manifest.json (frame ranges, fps), read by src/sprites.js
```

Set `BLENDER=` if Blender is not at the default Windows path (`art/run.sh`). Scripts live in `art/scripts/` (`common.py` toon/outline helpers, `characters.py`, `props.py`, `environment.py`, `pack.py`). Renders are git-ignored in `art/renders/`.

**Style:** Eevee cel-shading (3-step toon ramp, tinted shadows, inverted-hull outline). **Sprite contract:** feet on the bottom row, frame width camera-centred so `flipX` mirrors correctly, default facing right.

**Depiction rule:** Othello's skin and features never change between tiers. Jealousy shows only through glowing green eyes, glowing veins, cloak colour/lining, posture and wisps. No claws, spikes or horns.

**Backdrops** are three parallax layers per stage (far, mid, fore) swayed by player x in `StageScene`.
