# Project notes for Claude

Browser game for an AP Literature project on *Othello*. Read `docs/` first: GAME_DESIGN, ARCHITECTURE, ASSET_PIPELINE, TASKS.

- Stack: Phaser **4.2.1** (pinned) + Vite, plain JavaScript ES modules. Phaser 4 is not Phaser 3: effects are
  `filters` (e.g. `camera.filters.internal.addVignette`), not `preFX/postFX`. Check `node_modules/phaser/src` before using an API from memory.
- Stage content lives in `src/data/stages/stageN.js`; rules live in `src/scenes/StageScene.js`. Keep it that way.
- Follow the performance rules in docs/ARCHITECTURE.md (960×540 fixed res, Arcade physics, pooled hazards).
- Originality: genre-inspired only. No Donkey Kong names, art, sounds, layouts or hammer power-up. Every hazard comes from the play.
- Quotes must be real and cited (act.scene); never invent Shakespeare lines.
- Assets from Blender MCP: final PNG/MP3 into `public/assets/`, sources in `art/`. Add every third-party sound to CREDITS.md.
- Commands: `npm run dev`, `npm run build`. Deploy is automatic on push to `main` (GitHub Pages).
