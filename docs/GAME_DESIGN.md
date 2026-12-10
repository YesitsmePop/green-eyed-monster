# Game Design — *The Green-Eyed Monster* (working title)

A short browser game about Othello's unraveling. It borrows the **genre** of the classic
"climb the tower, dodge what's thrown at you, reach the person at the top" arcade game,
but everything you see and dodge comes from *Othello*. Over five stages Othello slowly
becomes the green-eyed monster, until the roles flip: you are the one at the top
throwing things down, with Desdemona dead beside you.

The literary argument behind each mechanic is in [LITERARY_RATIONALE.md](LITERARY_RATIONALE.md).

## Originality rule (read this before designing anything)

We are inspired by a genre, not copying a game. So:

- **No** Donkey Kong names, characters, art, sounds, music, or level layouts.
- **No** slanted red girder screens, **no** ape-at-top-left throwing barrels, **no** hammer power-up.
- Every hazard, place and power-up must come from the play (wine casks are fine because Iago gets Cassio drunk in 2.3).
- Levels are built from the play's settings: Cyprus citadel ramparts, stairs, balconies, the bedchamber.

## Core loop (stages 1–4)

1. Othello starts at the bottom of the screen.
2. Desdemona waits at the top. Iago stands somewhere above and throws or releases hazards.
3. You run, jump and climb ladders/stairs to reach Desdemona.
4. Getting hit costs a life (3 lives per stage). Losing all lives restarts the stage.
5. Reaching her ends the stage and shows the next **story card**.

## Controls

| Action | Keys |
|---|---|
| Move | ← → or A D |
| Climb | ↑ ↓ or W S (on a ladder) |
| Jump | Space |
| Throw sword (stage 5 only) | Space |
| Skip a story card | Enter |

Keyboard only. Touch controls are on the cut list (see [TASKS.md](TASKS.md)).

## The transformation

Othello has 5 looks, called **tiers**. Each stage uses one tier. Blender renders a sprite set per tier.

| Tier | Look | Screen effect |
|---|---|---|
| 0 | Noble general, warm colors | none |
| 1 | Faint green glint in the eyes | slight green vignette |
| 2 | Glowing green eyes, posture hunched | stronger vignette, colors start to desaturate |
| 3 | Green veins, clawed hands, eyes blazing | dark stage, only a light circle around Othello |
| 4 | Full green-eyed monster | heavy green, the world looks "poisoned" |

Within a stage the green also creeps up slowly over time, so the change feels continuous, not just stage by stage.

## Stages

Each stage is one file in `src/data/stages/`. One new idea per stage; old hazards stay.

### Stage 1 — "Cyprus" (Acts 1–2)
- **Tier 0.** Bright citadel ramparts by the sea.
- **Hazard: wine casks** that Iago rolls down the ramps (2.3, getting Cassio drunk).
- **Story card before:** Othello's joy at reuniting with Desdemona in Cyprus (2.1).

### Stage 2 — "Poison in the Ear" (Acts 2–3)
- **Tier 1.**
- **New hazard: whispers.** Words drift through the air in wavy lines, harder to predict than casks.
- **Story card before:** Iago's plan to "pour this pestilence into his ear" (2.3), and the "green-eyed monster" warning (3.3).

### Stage 3 — "Trifles Light as Air" (Act 3)
- **Tier 2.**
- **New hazard: the handkerchief.** It floats down slowly. It doesn't hurt you, but touching it **flips your controls for 2 seconds**: false "proof" warps Othello's perception.
- **Story card before:** "Trifles light as air / Are to the jealous confirmations strong" (3.3).

### Stage 4 — "Put Out the Light" (Act 5, scene 2)
- **Tier 3.** The bedchamber at night. The screen is dark except a candle-light circle around Othello.
- All hazards, faster.
- **Reaching Desdemona** does not reunite them. The screen fades to black on "Put out the light, and then put out the light" (5.2). No violence is shown.

### Stage 5 — "Loved Not Wisely" (Act 5, scene 2) — the reversal
- **Tier 4.** Othello is now at the **top**, Desdemona lying still beside him.
- **Iago climbs up from the bottom.** You move left/right along the top and throw swords down at him.
- Iago **cannot be killed**. Hits only slow him ("I bleed, sir, but not killed," 5.2). After enough hits he stops and the stage ends, a hollow win.
- **Ending cards:** Iago's refusal to speak, then Othello's final speech ("one that loved not wisely but too well").

## Feel and scoring

- **Controls forgive:** a short grace period to jump after running off a ledge, an early jump press is remembered, and releasing SPACE early makes a short hop.
- **Iago is readable:** he paces his ledge and flashes/winds up before every throw. Throws speed up as a stage goes on.
- **Casks** zigzag down the floors, bounce off the citadel walls, burst on the ground floor, and sometimes slide down a ladder (more often when you're below it).
- **Roses** (stages 1–4): five per stage to pick up for Desdemona, +200 each, +1000 for all five. Optional, but they pull you off the safe route.
- **Reaching Desdemona:** be on her floor and walk up to her. Othello takes the last steps himself, they turn to each other, hearts, then the tally. Stage 4 instead ends with the candle going out.
- **Getting hit:** a short freeze, Othello is knocked back, a heart cracks, and the screen irises back to the stage start (no instant teleport).
- **Score** (for the current run; the best score is remembered on this computer): jump a cask +100 (two in one jump ×2, three ×4), Emilia's lantern +500, a sword wound on Iago +250, and a tally after stages 1–3 (time under par + lives left). Stages 4 and 5 end quietly, with no tally: there is nothing to celebrate.
- Losing all lives restarts the stage and its score.

## Menus and progress

- **Title:** Begin, Chapters, How to play. A chapter unlocks once you reach it, so a class demo can jump straight to stage 4 or 5. Progress and the best score are kept in the browser (`localStorage`); if a school computer blocks storage the game still works, it just forgets.
- **Pause:** ESC or P (and automatically when the tab loses focus): Resume, Restart stage, Sound, Quit to title.
- **Stage 1 teaches:** short prompts for climbing and jumping the first time they matter.

## Story cards

Between stages: a dark card with one or two lines from the play, the act.scene citation, and a one-sentence plain-English note on what is happening. Press Enter to continue. The text lives in each stage file (`story`), so writers don't touch game code.

## Audio

- One music loop per stage, darker each time (or one loop that gets slowed/filtered per tier).
- SFX: jump, climb, cask roll, whisper, handkerchief, hit, stage clear, sword throw.
- All sounds are CC0 or credited in `CREDITS.md` (see [ASSET_PIPELINE.md](ASSET_PIPELINE.md)).

## Out of scope

Online high scores, full save games, settings beyond sound on/off, difficulty levels, mobile/touch, more than 5 stages.
