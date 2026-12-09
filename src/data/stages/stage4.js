// Quotes: verify wording + add line numbers from the Folger edition (see docs/LITERARY_RATIONALE.md).
export default {
  title: 'Put Out the Light',
  tier: 3,
  mode: 'climb',
  dark: true, // only a candle-lit circle around Othello is visible
  // Shown after Desdemona is reached, instead of a happy ending. Verify quote against Folger.
  outro: [{ text: '"Put out the light, and then put out the light."', cite: '5.2', note: 'He reaches her bedside. The light goes out.' }],
  hazards: ['cask', 'whisper', 'handkerchief'],
  spawnEveryMs: 1900,
  story: [
    {
      text: '"They are not ever jealous for the cause, / But jealous for they\'re jealous. It is a monster / Begot upon itself, born on itself."',
      cite: '3.4',
      note: 'Emilia sees that jealousy needs no reason to grow.',
    },
    {
      text: '"Work on, / My medicine, work!"',
      cite: '4.1',
      note: 'Othello collapses in a fit. Iago watches his poison take hold. Night falls on the bedchamber.',
    },
  ],
  taunts: [
    { text: '"Work on, my medicine, work!"', cite: '4.1' },
    { text: '"This is the night that either makes me or fordoes me quite."', cite: '5.1' },
  ],
  lanterns: [[420, 320]],
  platforms: [[0, 520, 960], [0, 420, 880], [80, 320, 880], [0, 220, 880], [560, 120, 400]],
  ladders: [[160, 420, 520], [820, 320, 420], [140, 220, 320], [780, 120, 220], [400, 220, 320, 'phantom'], [520, 420, 520, 'phantom']],
  othello: [60, 520],
  desdemona: [880, 120],
  iago: [600, 120],
};
