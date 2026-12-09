// Quotes: verify wording + add line numbers from the Folger edition (see docs/LITERARY_RATIONALE.md).
export default {
  title: 'Poison in the Ear',
  tier: 1,
  mode: 'climb',
  hazards: ['cask', 'whisper'],
  spawnEveryMs: 2200,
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
  lanterns: [[480, 420]], // Emilia's truth
  platforms: [[0, 520, 960], [0, 420, 900], [100, 320, 860], [0, 220, 860], [380, 120, 400]],
  ladders: [[800, 420, 520], [880, 320, 420], [150, 220, 320], [560, 120, 220]],
  othello: [60, 520],
  desdemona: [740, 120],
  iago: [420, 120],
};
