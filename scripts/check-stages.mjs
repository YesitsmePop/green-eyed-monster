// Layout check: every ladder joins two platforms, every character stands on one, Desdemona can be reached
// from Othello's start by walking, jumping gaps, dropping and climbing, and a cask Iago throws rolls all
// the way down to the bottom floor instead of leaving the screen. Run: npm test
import STAGES from '../src/data/stages/index.js';

const W = 960;
const MAX_GAP = 110; // widest gap Othello can jump (run 180 px/s, ~0.84 s airtime)
const FALL_DRIFT = 64; // a cask rolling off an edge travels ~56 px sideways falling one storey, plus its half-width
const WALL = [14, W - 14]; // casks bounce off the citadel walls (and shatter there on the bottom floor)

let bad = 0;
const fail = (m) => { console.error('FAIL', m); bad++; };
const spans = (plats, x, y) => plats.some(([px, py, w]) => py === y && x >= px && x <= px + w);
const on = (plats, x, y) => plats.findIndex(([px, py, w]) => py === y && x >= px && x <= px + w);
// Highest platform below y that spans x (what you land on if you fall at x).
const below = (plats, x, y) => {
  let best = -1;
  plats.forEach(([px, py, w], i) => { if (py > y && x >= px && x <= px + w && (best < 0 || py < plats[best][1])) best = i; });
  return best;
};

function reachable(s) {
  const P = s.platforms;
  const edges = P.map(() => new Set());
  for (const [x, top, bottom, phantom] of s.ladders) {
    if (phantom) continue; // false proof: it gives way under you
    const a = on(P, x, top), b = on(P, x, bottom);
    edges[a].add(b); edges[b].add(a);
  }
  P.forEach(([x, y, w], i) => {
    P.forEach(([x2, y2, w2], j) => { if (i !== j && y === y2 && (x2 - (x + w) >= 0 && x2 - (x + w) <= MAX_GAP)) { edges[i].add(j); edges[j].add(i); } });
    for (const ex of [x - 12, x + w + 12]) { const j = below(P, ex, y); if (j >= 0 && ex > 0 && ex < W) edges[i].add(j); }
  });
  const start = on(P, ...s.othello);
  const seen = new Set([start]);
  const todo = [start];
  while (todo.length) for (const j of edges[todo.pop()]) if (!seen.has(j)) { seen.add(j); todo.push(j); }
  return (x, y) => seen.has(on(P, x, y));
}

// Follow one cask: it rolls away from Desdemona, drops off ledge ends, rolls toward the middle of each new ledge.
function caskPath(s) {
  const P = s.platforms;
  const bottomY = Math.max(...P.map((p) => p[1]));
  let x = s.iago[0], i = on(P, ...s.iago), dir = s.iago[0] < s.desdemona[0] ? -1 : 1;
  const floors = [];
  for (let n = 0; n < 40; n++) {
    const [px, py, w] = P[i];
    floors.push(py);
    if (py === bottomY) return { ok: true, floors };
    let edge = dir < 0 ? px : px + w;
    if (edge <= WALL[0] || edge >= WALL[1]) { // bounces off the wall and rolls back across
      dir = -dir;
      edge = dir < 0 ? px : px + w;
      if (edge <= WALL[0] || edge >= WALL[1]) return { ok: false, why: `stuck on ledge y=${py}`, floors };
    }
    x = edge + dir * FALL_DRIFT;
    const j = below(P, x, py);
    if (j < 0 || x < 0 || x > W) return { ok: false, why: `leaves the screen at x=${Math.round(x)} from y=${py}`, floors };
    i = j;
    dir = P[j][0] + P[j][2] / 2 > x ? 1 : -1;
  }
  return { ok: false, why: 'loops forever', floors };
}

STAGES.forEach((s, i) => {
  const n = `stage ${i + 1}`;
  for (const [x, top, bottom] of s.ladders) {
    if (!spans(s.platforms, x, top)) fail(`${n}: ladder x=${x} top ${top} is not on a platform`);
    if (!spans(s.platforms, x, bottom)) fail(`${n}: ladder x=${x} bottom ${bottom} is not on a platform`);
  }
  for (const k of ['othello', 'desdemona', 'iago']) if (!spans(s.platforms, s[k][0], s[k][1])) fail(`${n}: ${k} ${s[k]} is not on a platform`);
  for (const [x, y] of s.lanterns ?? []) if (!spans(s.platforms, x, y)) fail(`${n}: lantern ${x},${y} is not on a platform`);
  if (s.mode !== 'climb') return;
  if (!s.ladders.some((l) => !l[3])) fail(`${n}: no real ladders`);
  const can = reachable(s);
  if (!can(...s.desdemona)) fail(`${n}: Desdemona can't be reached without phantom ladders`);
  for (const [x, y] of s.lanterns ?? []) if (!can(x, y)) fail(`${n}: lantern ${x},${y} can't be reached`);
  for (const [x, y] of s.roses ?? []) {
    if (!spans(s.platforms, x, y)) fail(`${n}: rose ${x},${y} is not on a platform`);
    else if (!can(x, y)) fail(`${n}: rose ${x},${y} can't be reached`);
  }
  if (s.hazards.includes('cask')) {
    const c = caskPath(s);
    if (!c.ok) fail(`${n}: a cask ${c.why} (floors ${c.floors.join(' → ')})`);
  }
});

// The checker must itself catch a broken layout: a cask that rolls off the screen edge.
const broken = { platforms: [[0, 520, 960], [100, 220, 840], [300, 120, 360]], iago: [340, 120], desdemona: [620, 120] };
if (caskPath(broken).ok) fail('self-test: caskPath missed a cask leaving the screen');
console.log(bad ? `${bad} problem(s)` : `${STAGES.length} stages ok`);
process.exit(bad ? 1 : 0);
