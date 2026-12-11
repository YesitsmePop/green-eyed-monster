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
  beat: (v = 0.1) => { tone(62, 0.14, 'sine', v, 40); tone(55, 0.16, 'sine', v * 0.7, 36, 0.17); noise(0.06, v * 0.8, 180); }, // lub-dub; the noise thump carries on laptop speakers
  heart: () => { tone(220, 0.25, 'triangle', 0.12, 110); },
  pause: () => tone(440, 0.08, 'triangle', 0.08, 330),
  windup: () => tone(180, 0.22, 'triangle', 0.07, 320),
  score: () => { tone(880, 0.08, 'square', 0.06); tone(1320, 0.12, 'square', 0.06, 0, 0.06); },
  combo: () => [880, 1108, 1320, 1760].forEach((f, i) => tone(f, 0.1, 'square', 0.06, 0, i * 0.045)),
  clang: () => { tone(1500, 0.12, 'square', 0.06, 900); noise(0.08, 0.1, 5000); },
  vanish: () => { tone(500, 0.5, 'sine', 0.1, 120); noise(0.4, 0.06, 4000); },
};

export const sfx = (name, ...args) => SFX[name]?.(...args);

// Music: a small look-ahead sequencer (notes are scheduled against the audio clock, so they don't jitter
// on slow machines). One song per tier: bright and major in Cyprus, then slower, minor, and finally a
// dissonant heartbeat by the end. Chords are [semitones above the key, quality].
const CHORD = { M: [0, 4, 7], m: [0, 3, 7], d: [0, 3, 6] };
const SONGS = [
  { bpm: 100, key: 0, prog: [[0, 'M'], [7, 'M'], [9, 'm'], [5, 'M']], arp: 'triangle', hat: true, kick: true },
  { bpm: 94, key: -3, prog: [[0, 'm'], [8, 'M'], [3, 'M'], [10, 'M']], arp: 'triangle', hat: true, kick: true },
  { bpm: 88, key: -5, prog: [[0, 'm'], [5, 'm'], [8, 'M'], [7, 'M']], arp: 'sawtooth', hat: true },
  { bpm: 76, key: -6, prog: [[0, 'm'], [1, 'M'], [0, 'm'], [6, 'd']], arp: 'sine', heart: true },
  { bpm: 66, key: -8, prog: [[0, 'd'], [1, 'd'], [0, 'd'], [11, 'd']], arp: 'sawtooth', heart: true },
];
const ARP = [0, 1, 2, 3, 2, 1, 2, 1]; // chord-tone index per eighth note (3 = root an octave up)
let music;

// One note on the music bus with a soft attack (for pads) or a pluck (attack 0).
function note(freq, at, dur, type, vol, attack = 0.005) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(vol, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(music);
  o.start(at);
  o.stop(at + dur + 0.05);
}

let hatBuf;
function hat(at, vol) {
  if (!hatBuf) { // one short noise burst, made once
    const n = Math.floor(ctx.sampleRate * 0.04), d = (hatBuf = ctx.createBuffer(1, n, ctx.sampleRate)).getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  }
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = hatBuf;
  f.type = 'highpass';
  f.frequency.value = 7000;
  g.gain.value = vol;
  src.connect(f).connect(g).connect(music);
  src.start(at);
}

function kick(at, vol) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(110, at);
  o.frequency.exponentialRampToValueAtTime(40, at + 0.14);
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.18);
  o.connect(g).connect(music);
  o.start(at);
  o.stop(at + 0.2);
}

function playStep(song, step, at, eighth) {
  const pos = step % 8, [r, q] = song.prog[Math.floor(step / 8) % song.prog.length];
  const base = 130.81 * Math.pow(2, (song.key + r) / 12); // C3 shifted to the chord root
  const tones = [...CHORD[q].map((i) => base * Math.pow(2, i / 12)), base * 2];
  if (pos === 0) {
    for (const f of tones.slice(0, 3)) note(f, at, eighth * 8, 'triangle', 0.022, 0.4); // pad
    note(base / 2, at, eighth * 3.5, 'sine', 0.11); // bass
  }
  if (pos === 4) note(tones[2] / 2, at, eighth * 3.5, 'sine', 0.08); // bass on the fifth
  note(tones[ARP[pos]] * 2, at, eighth * 0.9, song.arp, song.arp === 'sawtooth' ? 0.022 : 0.035);
  if (song.hat && pos % 2) hat(at, 0.025);
  if (song.kick && pos % 4 === 0) kick(at, 0.1);
  if (song.heart && (pos === 0 || pos === 1)) kick(at + (pos ? eighth * 0.1 : 0), pos ? 0.08 : 0.13); // lub-dub
}

export function startMusic(tier) {
  if (!ctx || tier === musicTier) return;
  stopMusic();
  musicTier = tier;
  if (!music) { music = ctx.createGain(); music.gain.value = 0.9; music.connect(master); }
  const song = SONGS[Math.max(0, Math.min(4, tier))], eighth = 30 / song.bpm;
  let next = ctx.currentTime + 0.1;
  step = 0;
  timer = setInterval(() => {
    if (next < ctx.currentTime) next = ctx.currentTime + 0.05; // a throttled background tab: skip, don't pile up notes
    while (next < ctx.currentTime + 0.25) playStep(song, step++, next, eighth), next += eighth;
  }, 50);
}

export function stopMusic() {
  clearInterval(timer);
  musicTier = -1;
}
