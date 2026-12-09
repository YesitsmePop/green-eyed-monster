// Layout sanity check: every ladder joins two platforms, every character stands on one. Run: npm test
import STAGES from '../src/data/stages/index.js';

let bad = 0;
const fail = (m) => { console.error('FAIL', m); bad++; };
const spans = (plats, x, y) => plats.some(([px, py, w]) => py === y && x >= px && x <= px + w);

STAGES.forEach((s, i) => {
  const n = `stage ${i + 1}`;
  for (const [x, top, bottom] of s.ladders) {
    if (!spans(s.platforms, x, top)) fail(`${n}: ladder x=${x} top ${top} is not on a platform`);
    if (!spans(s.platforms, x, bottom)) fail(`${n}: ladder x=${x} bottom ${bottom} is not on a platform`);
  }
  for (const k of ['othello', 'desdemona', 'iago']) if (!spans(s.platforms, s[k][0], s[k][1])) fail(`${n}: ${k} ${s[k]} is not on a platform`);
  for (const [x, y] of s.lanterns ?? []) if (!spans(s.platforms, x, y)) fail(`${n}: lantern ${x},${y} is not on a platform`);
  if (s.mode === 'climb' && !s.ladders.some((l) => !l[3])) fail(`${n}: no real ladders`);
});
console.log(bad ? `${bad} problem(s)` : `${STAGES.length} stages ok`);
process.exit(bad ? 1 : 0);
