// Quotes: verify wording + add line numbers from the Folger edition (see docs/LITERARY_RATIONALE.md).
export default {
  title: 'Trifles Light as Air',
  tier: 2,
  mode: 'climb',
  hazards: ['cask', 'whisper', 'handkerchief'],
  spawnEveryMs: 2000,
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
  platforms: [[0, 520, 960], [120, 420, 840], [0, 320, 840], [120, 220, 840], [200, 120, 360]],
  ladders: [[900, 420, 520], [60, 320, 420], [880, 220, 320], [300, 120, 220]],
  othello: [60, 520],
  desdemona: [240, 120],
  iago: [520, 120],
};
