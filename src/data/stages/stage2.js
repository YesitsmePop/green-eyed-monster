// Quotes: verify wording + add line numbers from the Folger edition (see docs/LITERARY_RATIONALE.md).
export default {
  title: 'Poison in the Ear',
  tier: 1,
  mode: 'climb',
  hazards: ['cask', 'whisper'],
  spawnEveryMs: 2200,
  ladderChance: 0.35, // how often a cask takes a ladder down (more when you're below it)
  par: 35, // seconds; finishing faster earns a time bonus
  story: [
    {
      text: '"I\'ll pour this pestilence into his ear"',
      cite: '2.3',
      note: 'Iago has disgraced Cassio and now plans to make Othello suspect Desdemona.',
    },
    {
      text: '"O, beware, my lord, of jealousy! / It is the green-eyed monster which doth mock / The meat it feeds on."',
      cite: '3.3',
      note: 'Iago "warns" Othello against jealousy, planting it as he speaks.',
    },
  ],
  taunts: [
    { text: '"Reputation is an idle and most false imposition."', cite: '2.3' },
    { text: '"Men should be what they seem."', cite: '3.3' },
  ],
  lanterns: [[60, 320]], // Emilia's truth
  roses: [[700, 520], [560, 420], [260, 320], [920, 320], [200, 220]], // Desdemona's roses: optional pickups, a bonus for all of them
  platforms: [[0, 520, 960], [0, 420, 880], [0, 320, 420], [500, 320, 460], [100, 220, 760], [380, 120, 400]],
  ladders: [[300, 420, 520], [180, 320, 420], [840, 320, 420], [380, 220, 320], [700, 220, 320], [620, 120, 220]],
  othello: [60, 520],
  desdemona: [740, 120],
  iago: [420, 120],
};
