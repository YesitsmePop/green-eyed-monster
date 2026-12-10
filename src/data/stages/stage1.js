// Quotes: verify wording + add line numbers from the Folger edition (see docs/LITERARY_RATIONALE.md).
// Coordinates are on the 960×540 screen. platforms: [x, y, width] (y = top surface).
// ladders: [x, top, bottom]. othello/desdemona/iago: [x, y] feet position.
export default {
  title: 'Cyprus',
  tier: 0,
  mode: 'climb',
  tutorial: true, // how-to-play prompts
  hazards: ['cask'],
  spawnEveryMs: 3200,
  ladderChance: 0.2, // how often a cask takes a ladder down (more when you're below it)
  par: 30, // seconds; finishing faster earns a time bonus
  story: [
    {
      text: '"She loved me for the dangers I had passed, / And I loved her that she did pity them."',
      cite: '1.3',
      note: 'Othello, a celebrated general, has married Desdemona.',
    },
    {
      text: '"I am not what I am."',
      cite: '1.1',
      note: 'His ensign Iago, passed over for promotion, secretly plots against him.',
    },
    {
      text: '"If it were now to die, / \'Twere now to be most happy"',
      cite: '2.1',
      note: 'Reunited with Desdemona in Cyprus, Othello is at the height of his happiness.',
    },
  ],
  taunts: [ // Iago's own lines. Verify wording against the Folger edition.
    { text: '"I am not what I am."', cite: '1.1' },
    { text: '"Put money in thy purse."', cite: '1.3' },
  ],
  roses: [[300, 520], [80, 420], [180, 320], [900, 320], [150, 220]], // Desdemona's roses: optional pickups, a bonus for all of them
  platforms: [[0, 520, 960], [0, 420, 860], [100, 320, 340], [520, 320, 440], [60, 220, 800], [300, 120, 360]],
  ladders: [[520, 420, 520], [240, 320, 420], [800, 320, 420], [700, 220, 320], [480, 120, 220]],
  othello: [60, 520],
  desdemona: [620, 120],
  iago: [340, 120],
};
