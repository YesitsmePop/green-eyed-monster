# Task Plan (~10 days)

Two people, split by **what files you own**, so you rarely edit the same file.

- **Person A — Code:** `src/scenes/`, `src/objects/`, `src/config.js`.
- **Person B — Art, sound, story:** `art/`, `public/assets/`, `CREDITS.md`, the `story` text in `src/data/stages/`, `docs/LITERARY_RATIONALE.md`.
- Stage layouts (`platforms`, `ladders`) in `src/data/stages/`: Person A, because they need playtesting.

Swap the names in as you like. Work on a branch, open a pull request, the other person merges.

## Status

Days 1–7 **code** is done with placeholder art/sound: movement, ladders, lives, casks/whispers/handkerchief, tier effects (green creep, dark stage 4), stage 5 reversal, story cards, title, ending, synth music/SFX. **Still open:** quote verification, real Blender art, real audio (optional), tuning each stage's layout/difficulty by playtesting.

## Must-have (in this order)

| Day | Person A — Code | Person B — Art / Sound / Story |
|---|---|---|
| 1 | Player: run, jump, gravity, land on platforms | Verify all quotes on Folger, add line numbers; write story cards for all 5 stages |
| 2 | Ladders/climbing; lives; reaching goal → next stage | Othello tier 0 model + run/idle sprites; set up the shared camera/light rig |
| 3 | Wine casks: Iago throws, they roll along platforms and drop through gaps to the next one (pooled) | Iago + Desdemona sprites; cask sprite |
| 4 | Whispers (wavy path), handkerchief (flips controls 2 s) | Othello tiers 1–2 (eye glow, posture) |
| 5 | Tier effects: camera vignette/green per stage + creep over time; stage 4 darkness | Othello tiers 3–4; handkerchief, whisper, sword sprites |
| 6 | Stage 5 reversal: move along the top, throw swords, Iago climbs, can't die | Backgrounds 1–5; tiles |
| 7 | Load real art in Boot; animations; build all 5 layouts | Music + SFX, `CREDITS.md` |
| 8 | Sounds hooked up; title + ending screens | Playtest every stage, list bugs |
| 9 | Bug fixes, difficulty tuning | Presentation / write-up from LITERARY_RATIONALE.md |
| 10 | **Freeze.** Only fixes. Check the live GitHub Pages link on a school computer. | Rehearse |

## Cut line — drop these first if behind

1. Separate music per stage (use one track for all).
2. Backgrounds (use a flat color per stage).
3. Tiers 1 and 3 as separate models (reuse 0/2/4 with the in-game green filter doing the in-between).
4. Whisper hazard (keep casks + handkerchief).
5. Animations beyond run + idle.

**Never cut:** all 5 stages playable, the transformation, story cards, the stage-5 reversal. Those *are* the argument.

## Not doing

Touch controls, online high scores, full save games, settings beyond sound, extra stages.


## Visual + depth pass (done)
- [x] Blender sprites for all characters/props, 5 parallax backdrops, ledge/ladder tiles
- [x] Animated sprites wired in (Boot manifest loader, Player/Iago/Desdemona)
- [x] Particles (dust, bursts, ambient motes), hit flash, Iago taunts (verify quotes)
- [x] Emilia's truth lanterns + phantom ladders (stages 3-4), slowing whispers
- [x] `npm test` layout check
- [ ] Hand-play every stage start to finish; tune difficulty
- [ ] Verify all quotes against the Folger edition

## Fun + polish pass (done)
- [x] Jump feel: coyote time, jump buffer, variable height; softer jealousy grip curve
- [x] Iago paces and winds up before throws; throw rate ramps within a stage
- [x] Casks reach every floor (wall bounce, ladder slides); new stage 1–4 layouts with gaps and route choices
- [x] Score, combos, stage tally; stage banner; title backdrop fixed
- [x] Stage 4 night lighting (candle-lit Desdemona, Iago's eyes, glowing hazards); stage 5 aimed sword drops
- [x] `npm test` checks reachability and cask paths
- [ ] Hand-play every stage at human speed and tune `spawnEveryMs` / `ladderChance` / `par`

## Game-feel pass 2 (done)
- [x] Ladder logic rewritten: no re-grab loop at the top when holding Up, reverse mid-ladder, hop off with SPACE
- [x] Reaching Desdemona: distance check on her floor (old hitbox was offset into the floor below) + reunion scene
- [x] Hit sequence (hit-stop, knockback, cracked heart, iris respawn); game over iris
- [x] Pause menu; title menu with Chapters (unlocks saved) and How to play; best score
- [x] Roses to collect in stages 1–4; stage-1 prompts; contact shadows; casks teeter before a ladder slide
- [x] New synth music (scheduled sequencer, darker song per tier)
- [x] `?debug` self-tests (`await selftest()`)
- [ ] Hand-play at human speed on a school Chromebook; listen to the music and SFX by ear

## Visual + feel pass 3
- [x] Story cards staged as a tableau: the stage's backdrop drifting behind the text, Othello (current tier) in a spotlight, Iago in the shadows growing more visible each stage, rising motes (warm → green)
- [x] Casks land with a squash and a bigger dust puff
- [x] Stages 3–5: Othello's heartbeat, faster and louder as jealousy rises; the green vignette pulses on each beat (stage 4: the darkness closes in)
