// Quotes: verify wording + add line numbers from the Folger edition (see docs/LITERARY_RATIONALE.md).
// Reversal: Othello is at the top throwing swords down; Iago climbs up from the bottom and cannot die.
export default {
  title: 'Loved Not Wisely',
  tier: 4,
  mode: 'reversal',
  hazards: ['sword'],
  spawnEveryMs: 0, // the player throws; Iago doesn't
  story: [
    {
      text: '"Put out the light, and then put out the light."',
      cite: '5.2',
      note: 'Othello stands over the sleeping Desdemona. The screen goes dark.',
    },
    {
      text: '"Villainy, villainy, villainy!"',
      cite: '5.2',
      note: 'Emilia reveals the truth about the handkerchief. Iago\'s lies come apart, too late.',
    },
  ],
  platforms: [[0, 520, 960], [80, 420, 880], [0, 320, 860], [100, 220, 860], [200, 120, 560]],
  ladders: [[880, 420, 520], [150, 320, 420], [800, 220, 320], [480, 120, 220]],
  othello: [400, 120],
  desdemona: [700, 120],
  iago: [60, 520],
};
