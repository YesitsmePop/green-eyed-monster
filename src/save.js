// Tiny progress save in localStorage: which chapters are unlocked and the best score.
// School computers may block storage, so every access is guarded and falls back to defaults.
const KEY = 'green-eyed-monster';

function read() {
  try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; }
}

function write(patch) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...read(), ...patch })); } catch { /* storage blocked: progress just isn't kept */ }
}

export const unlockedStages = () => Math.max(1, read().unlocked ?? 1); // how many stages can be picked from Chapters
export const unlockStage = (n) => n > unlockedStages() && write({ unlocked: n });
export const bestScore = () => read().best ?? 0;
export const recordScore = (s) => s > bestScore() && write({ best: s });
