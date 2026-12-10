// Debug-only self-tests that drive Othello with real key states (loaded only with ?debug).
// In the console: await selftest()  → array of {name, ok, info}. Each case restarts a stage.
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function installSelftest(game) {
  const stageScene = () => game.scene.getScene('Stage');
  const keys = () => stageScene().player.keys;
  const release = () => { const k = keys(); for (const n of Object.keys(k)) k[n].isDown = false; };

  async function fresh(stage, x, y) {
    game.scene.getScenes(true).forEach((s) => game.scene.stop(s.scene.key));
    game.scene.start('Stage', { stage });
    await wait(350);
    const s = stageScene();
    s.hazards?.stop();
    s.hazards?.clear();
    s.player.invulnUntil = Infinity;
    if (x !== undefined) s.player.setPosition(x, y).setVelocity(0, 0);
    await wait(250);
    return s;
  }

  // Sample a value every frame-ish for ms.
  async function watch(ms, fn) {
    const out = [];
    const t0 = performance.now();
    while (performance.now() - t0 < ms) { out.push(fn()); await wait(16); }
    return out;
  }

  const cases = {
    async ladderTopHoldUp() { // stage 1 ladder [520, 420, 520]: hold Up through the top for 2.5 s
      const s = await fresh(0, 520, 520);
      keys().up.isDown = true;
      const states = await watch(2500, () => s.player.climbing);
      release();
      const grabs = states.filter((c, i) => c && !states[i - 1]).length;
      const p = s.player;
      return { ok: grabs === 1 && !p.climbing && p.grounded && Math.abs(p.y - 420) < 1.5, info: { grabs, y: p.y, grounded: p.grounded } };
    },
    async climbDown() {
      const s = await fresh(0, 520, 420);
      keys().down.isDown = true;
      await wait(1400);
      release();
      await wait(200);
      const p = s.player;
      return { ok: !p.climbing && p.grounded && Math.abs(p.y - 520) < 1.5, info: { y: p.y } };
    },
    async reverseMidLadder() {
      const s = await fresh(0, 520, 520);
      keys().up.isDown = true;
      await wait(450);
      const mid = s.player.y;
      keys().up.isDown = false;
      keys().down.isDown = true;
      await wait(900);
      release();
      await wait(200);
      const p = s.player;
      return { ok: mid < 500 && !p.climbing && p.grounded && Math.abs(p.y - 520) < 1.5, info: { mid, y: p.y } };
    },
    async jumpOffMidLadder() {
      const s = await fresh(0, 520, 520);
      keys().up.isDown = true;
      await wait(450);
      keys().up.isDown = false;
      keys().right.isDown = true;
      keys().jump.isDown = true;
      await wait(120);
      keys().jump.isDown = false;
      await wait(250);
      keys().right.isDown = false;
      await wait(900);
      const p = s.player;
      return { ok: !p.climbing && p.grounded && Math.abs(p.y - 520) < 1.5 && p.x > 540, info: { x: p.x, y: p.y } };
    },
    async noStuckState() { // mash every direction on a ladder for 3 s, then he must still be free to walk
      const s = await fresh(0, 520, 520);
      const k = keys();
      for (let i = 0; i < 30; i++) {
        release();
        k[['up', 'down', 'left', 'right', 'jump'][i % 5]].isDown = true;
        if (i % 3 === 0) k.up.isDown = true;
        await wait(100);
      }
      release();
      await wait(1200);
      const x0 = s.player.x;
      k.left.isDown = true;
      await wait(500);
      release();
      const p = s.player;
      return { ok: !p.climbing && p.grounded && p.x < x0 - 30, info: { x0, x: p.x, y: p.y } };
    },
    async reachFromLeft() { // stage 1: Desdemona at (620, 120)
      const s = await fresh(0, 540, 120);
      keys().right.isDown = true;
      await wait(900);
      release();
      await wait(800);
      return { ok: s.cleared && Math.abs(s.player.x - 594) < 8, info: { cleared: s.cleared, x: s.player.x } };
    },
    async reachFromRight() {
      const s = await fresh(0, 655, 120);
      keys().left.isDown = true;
      await wait(900);
      release();
      await wait(800);
      return { ok: s.cleared && Math.abs(s.player.x - 646) < 8, info: { cleared: s.cleared, x: s.player.x } };
    },
    async reunionPlaysEveryTime() { // the scene object is reused: the cutscene must play on every run, not just the first
      const zooms = [];
      for (let i = 0; i < 2; i++) {
        const s = await fresh(i, ...[[560, 120], [700, 120]][i]);
        keys().right.isDown = true;
        await wait(400);
        release();
        await wait(1500);
        zooms.push(s.cameras.main.zoom);
      }
      return { ok: zooms.every((z) => z > 1.5), info: { zooms } };
    },
    async noReachFromBelow() { // standing and jumping on the floor right under her must not count
      const s = await fresh(0, 620, 220);
      await wait(500);
      keys().jump.isDown = true;
      await wait(400);
      release();
      await wait(800);
      return { ok: !s.cleared, info: { cleared: s.cleared, y: s.player.y } };
    },
    async hitWhileClimbing() {
      const s = await fresh(0, 520, 520);
      keys().up.isDown = true;
      await wait(400);
      s.player.invulnUntil = 0;
      s.loseLife();
      await wait(1800);
      release();
      const p = s.player;
      return { ok: s.lives === 2 && !p.climbing && !p.locked && !s.dying && Math.abs(p.y - 520) < 1.5 && p.body.allowGravity,
        info: { lives: s.lives, y: p.y, locked: p.locked, dying: s.dying } };
    },
    async phantomDissolves() { // stage 3 phantom ladder [300, 320, 420]
      const s = await fresh(2, 300, 420);
      keys().up.isDown = true;
      await wait(700);
      keys().up.isDown = false;
      await wait(800);
      const p = s.player;
      const fell = !p.climbing && p.grounded && Math.abs(p.y - 420) < 1.5;
      keys().right.isDown = true;
      await wait(400);
      release();
      return { ok: fell && p.x > 330, info: { y: p.y, x: p.x } };
    },
    async pauseResume() {
      const s = await fresh(0, 300, 520);
      keys().right.isDown = true;
      s.pauseGame();
      await wait(300);
      const paused = game.scene.isPaused('Stage') && game.scene.isActive('Pause');
      game.scene.getScene('Pause').resume();
      await wait(300);
      const x0 = s.player.x;
      await wait(300);
      return { ok: paused && game.scene.isActive('Stage') && !keys().right.isDown && Math.abs(s.player.x - x0) < 3,
        info: { paused, x0, x: s.player.x } };
    },
  };

  window.selftest = async (only) => {
    const out = [];
    for (const [name, fn] of Object.entries(cases)) {
      if (only && !name.includes(only)) continue;
      try { out.push({ name, ...(await fn()) }); } catch (e) { out.push({ name, ok: false, info: String(e) }); }
      release();
    }
    window.__selftest = out;
    return out;
  };
}
