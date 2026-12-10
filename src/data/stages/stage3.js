// Quotes: verify wording + add line numbers from the Folger edition (see docs/LITERARY_RATIONALE.md).
export default {
  title: 'Trifles Light as Air',
  tier: 2,
  mode: 'climb',
  hazards: ['cask', 'whisper', 'handkerchief'],
  spawnEveryMs: 2000,
  ladderChance: 0.35, // how often a cask takes a ladder down (more when you're below it)
  par: 40, // seconds; finishing faster earns a time bonus
  story: [
    {
      text: '"Give me the ocular proof"',
      cite: '3.3',
      note: 'Othello demands evidence of Desdemona\'s betrayal.',
    },
    {
      text: '"Trifles light as air / Are to the jealous confirmations strong / As proofs of holy writ."',
      cite: '3.3',
      note: 'Iago plants Desdemona\'s lost handkerchief with Cassio. A trifle becomes "proof."',
    },
  ],
  taunts: [
    { text: '"Look to your wife; observe her well with Cassio."', cite: '3.3' },
    { text: "\"I will in Cassio's lodging lose this napkin.\"", cite: '3.3' },
  ],
  lanterns: [[700, 420]],
  roses: [[820, 520], [180, 420], [500, 320], [40, 320], [760, 220]], // Desdemona's roses: optional pickups, a bonus for all of them
  platforms: [[0, 520, 960], [100, 420, 860], [0, 320, 880], [100, 220, 760], [200, 120, 360]],
  ladders: [[480, 420, 520], [820, 320, 420], [160, 220, 320], [400, 120, 220], [300, 320, 420, 'phantom'], [620, 220, 320, 'phantom']],
  othello: [60, 520],
  desdemona: [240, 120],
  iago: [520, 120],
};
