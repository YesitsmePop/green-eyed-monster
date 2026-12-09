# The Green-Eyed Monster

A browser game for AP Literature about Shakespeare's *Othello*. You climb as Othello toward
Desdemona while Iago throws obstacles. Stage by stage Othello turns into the green-eyed monster of
jealousy, until the roles reverse and you are the one at the top.

## Run it

Needs [Node.js](https://nodejs.org) 20+.

```
npm install
npm run dev
```

Open the URL it prints. Add `?debug` to the URL for cheats: **N** skips the stage, **K** loses a life, and `window.game` is exposed for poking in the console.

## Docs

| Doc | What's in it |
|---|---|
| [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md) | Stages, mechanics, controls, the transformation |
| [docs/LITERARY_RATIONALE.md](docs/LITERARY_RATIONALE.md) | Why each mechanic means something in the play (the graded part) |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Tech stack, folder layout, how the code fits together, performance rules |
| [docs/ASSET_PIPELINE.md](docs/ASSET_PIPELINE.md) | Blender → sprites, audio, naming, git rules for big files |
| [docs/TASKS.md](docs/TASKS.md) | 10-day plan, who owns what, what to cut if behind |

## Working together

1. `git pull` before you start.
2. Make a branch: `git switch -c player-movement`.
3. Commit, `git push -u origin player-movement`, open a pull request on GitHub.
4. The other person looks at it and merges. Pushing to `main` redeploys the live site.

Asset credits: [CREDITS.md](CREDITS.md).
