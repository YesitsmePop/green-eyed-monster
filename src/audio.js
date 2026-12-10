// All sound is synthesized with the Web Audio API: no audio files, no licenses to track.
// Replace with real files later by loading them in BootScene (see ASSET_PIPELINE.md).
let ctx, master, timer, musicTier = -1, step = 0;

export function initAudio() {
  if (ctx) return;
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
}

export const isMuted = () => !!master && master.gain.value === 0;

export function toggleMute() {
  if (master) master.gain.value = master.gain.value ? 0 : 0.5;
}

function tone(freq, dur, type = 'square', vol = 0.15, slideTo = 0, when = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur);
}

function noise(dur, vol = 0.2, freq = 800) {
  if (!ctx) return;
  const n = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(master);
  src.start();
}

const SFX = {
  jump: () => tone(260, 0.16, 'square', 0.12, 620),
  step: () => tone(140, 0.05, 'triangle', 0.08),
  climb: () => tone(420, 0.04, 'triangle', 0.07),
  cask: () => noise(0.35, 0.18, 300),
  whisper: () => { noise(0.5, 0.1, 3000); tone(900, 0.4, 'sine', 0.04, 500); },
  cloth: () => tone(500, 0.3, 'sine', 0.08, 800),
  confuse: () => { tone(300, 0.4, 'sawtooth', 0.1, 120); tone(310, 0.4, 'sawtooth', 0.1, 130); },
  hit: () => { noise(0.25, 0.3, 500); tone(180, 0.3, 'sawtooth', 0.15, 50); },
  lose: () => { tone(300, 0.5, 'sawtooth', 0.15, 60); },
  clear: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.25, 'triangle', 0.14, 0, i * 0.12)),
  throw: () => noise(0.15, 0.15, 2500),
  stab: () => { noise(0.12, 0.25, 1500); tone(700, 0.1, 'square', 0.1, 200); },
  card: () => tone(330, 0.12, 'triangle', 0.08),
  pickup: () => [660, 880, 1320].forEach((f, i) => tone(f, 0.3, 'sine', 0.1, 0, i * 0.08)),
  thud: () => { tone(90, 0.12, 'sine', 0.18, 45); noise(0.08, 0.12, 300); },
  rose: (n = 1) => { const f = 660 * Math.pow(2, (n - 1) * 2 / 12); tone(f, 0.12, 'sine', 0.1); tone(f * 1.5, 0.2, 'sine', 0.08, 0, 0.07); },
  reunion: () => [523, 659, 784, 1046, 1318].forEach((f, i) => { tone(f, 0.9 - i * 0.1, 'sine', 0.09, 0, i * 0.11); tone(f / 2, 1.2, 'triangle', 0.05, 0, i * 0.11); }),
  snuff: () => { noise(0.5, 0.08, 1200); tone(300, 0.6, 'sine', 0.05, 90); },
  heart: () => { tone(220, 0.25, 'triangle', 0.12, 110); },
  pause: () => tone(440, 0.08, 'triangle', 0.08, 330),
  windup: () => tone(180, 0.22, 'triangle', 0.07, 320),
  score: () => { tone(880, 0.08, 'square', 0.06); tone(1320, 0.12, 'square', 0.06, 0, 0.06); },
  combo: () => [880, 1108, 1320, 1760].forEach((f, i) => tone(f, 0.1, 'square', 0.06, 0, i * 0.045)),
  clang: () => { tone(1500, 0.12, 'square', 0.06, 900); noise(0.08, 0.1, 5000); },
  vanish: () => { tone(500, 0.5, 'sine', 0.1, 120); noise(0.4, 0.06, 4000); },
};

export const sfx = (name, ...args) => SFX[name]?.(...args);

// Music: a looping bass + arpeggio. Brighter at tier 0, slower, lower and more dissonant each tier.
const MAJOR = [0, 4, 7, 12, 7, 4, 9, 7];
const MINOR = [0, 3, 7, 12, 7, 3, 8, 7];
const DISS = [0, 1, 6, 7, 6, 1, 11, 6];

export function startMusic(tier) {
  if (!ctx || tier === musicTier) return;
  musicTier = tier;
  clearInterval(timer);
  const scale = tier === 0 ? MAJOR : tier < 3 ? MINOR : DISS;
  const root = 196 * Math.pow(2, -tier / 12);
  const ms = 190 + tier * 35;
  step = 0;
  timer = setInterval(() => {
    const s = scale[step % 8];
    const f = root * Math.pow(2, s / 12);
    tone(f * 2, 0.22, tier < 2 ? 'triangle' : 'sawtooth', tier < 2 ? 0.06 : 0.04);
    if (step % 4 === 0) tone(root / 2, 0.6, 'sine', 0.14);
    if (tier >= 3 && step % 8 === 4) tone(root * 1.06, 1, 'sine', 0.05);
    step++;
  }, ms);
}

export function stopMusic() {
  clearInterval(timer);
  musicTier = -1;
}
