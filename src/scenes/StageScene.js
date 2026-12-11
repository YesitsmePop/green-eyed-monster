import * as Phaser from 'phaser';
import { WIDTH, HEIGHT, TIER_GREEN, JEALOUS_GREEN, LIVES, WOUNDS_TO_STOP_IAGO, DEBUG, FONT } from '../config.js';
import { sfx, startMusic, stopMusic } from '../audio.js';
import { SCALE } from '../sprites.js';
import Player from '../objects/Player.js';
import Hazards from '../objects/Hazards.js';
import STAGES from '../data/stages/index.js';
import { unlockStage } from '../save.js';

const STAGE_SECONDS = 60; // green creeps up (and Iago throws faster) over this long inside a stage
const LEDGE_H = 24;
const TRUTH_MS = 9000; // how long Emilia's truth lantern reveals false ladders
const MOTE = [0xffd9a0, 0xffc080, 0x88ffaa, 0xffb060, 0x44ff55]; // ambient particle colour per tier
// Parallax layers [key suffix, scale, sway per px of player x, depth]. The scale leaves margin for the sway.
const LAYERS = [['far', 0.78, 0.02, -20], ['mid', 1.08, 0.04, -10], ['fore', 1.1, 0.07, -5]];
const DARK_DEPTH = 14; // stage 4: the night sits above the world; lights and lit things go above it
const IAGO_PACE = 90; // how far Iago wanders either side of his spot on the top ledge
const WINDUP_MS = 380; // Iago telegraphs each throw this long before it leaves his hand
const REACH = 30; // px from Desdemona, on her floor, that counts as reaching her
const IRIS_FULL = 1200; // iris radius that no longer covers any of the screen
const ROSE_PTS = 200, ALL_ROSES = 1000;

// Plays one stage. Rules live here; content (layout, hazards, tier) lives in src/data/stages/.
export default class StageScene extends Phaser.Scene {
  constructor() {
    super('Stage');
  }

  create({ stage }) {
    this.stage = stage;
    this.lives = LIVES;
    this.done = false; // the stage is over (reached her, or out of lives): no more hits, no more input
    this.cleared = false;
    this.dying = false; // the hit/respawn sequence is playing
    this.reunionPlaying = false;
    this.roses = [];
    this.lanterns = [];
    this.candle = this.candleGlow = this.iagoEyes = null;
    this.hazards = this.route = this.green = this.dark = null; // this scene object is reused between stages
    this.iagoDown = false;
    this.startedAt = null; // set on the first update: the scene clock is stale during create() after a restart
    this.creep = 0;
    this.jealousy = 0;
    this.beatAt = this.lastBeat = null;
    this.wounds = 0;
    this.throws = 0;
    this.revealUntil = 0;
    this.iagoBusyUntil = 0;
    this.rosesGot = 0;
    this.hinted = {};
    this.scoreAtStart = this.registry.get('score') ?? 0;
    this.score = this.scoreAtStart;
    this.physics.resume(); // the world outlives a restart, so undo any hit-stop pause
    const data = (this.data_ = STAGES[stage]);
    const reversal = data.mode === 'reversal';
    startMusic(data.tier);
    this.cameras.main.setZoom(1).centerOn(WIDTH / 2, HEIGHT / 2);

    this.layers = LAYERS.map(([k, sc, sway, depth]) =>
      ({ img: this.add.image(WIDTH / 2, HEIGHT / 2, `bg${stage + 1}-${k}`).setScale(sc).setDepth(depth), sway }));
    this.platforms = this.physics.add.staticGroup();
    for (const [x, y, w] of data.platforms) {
      this.add.rectangle(x, y + LEDGE_H, w, 10, 0x000000, 0.25).setOrigin(0, 0).setDepth(1.5); // soft shadow under each ledge
      const p = this.add.tileSprite(x, y, w, LEDGE_H, 'platform').setOrigin(0, 0).setDepth(2);
      this.platforms.add(p);
      // One-way: land from above, pass through from below/sides (so ladders and jumping up work).
      Object.assign(p.body.checkCollision, { down: false, left: false, right: false });
    }
    // Ladders: [x, top, bottom, 'phantom'?]. A phantom is a false proof: it dissolves when you trust it.
    this.ladders = (reversal ? [] : data.ladders).map((l) => Object.assign([...l], { phantom: l[3] === 'phantom' }));
    for (const l of reversal ? data.ladders : this.ladders) {
      const spr = this.add.tileSprite(l[0], l[1], 24, l[2] - l[1], 'ladder').setOrigin(0.5, 0).setDepth(1);
      if (!reversal) l.sprite = spr;
    }

    this.setupFx(data);

    // Positions are feet positions, so characters stand on the platform at that y.
    const [dx, dy] = data.desdemona;
    this.goal = this.add.sprite(dx, dy, reversal ? 'desdemona-dead' : 'desdemona-t0').setOrigin(0.5, 1).setScale(SCALE).setDepth(3);
    if (!reversal) this.goal.setFlipX(data.othello[0] < dx).play('desdemona-t0-idle');
    const [ix, iy] = data.iago;
    this.iago = this.physics.add.sprite(ix, iy, 'iago-t0').setOrigin(0.5, 1).setScale(SCALE).setDepth(4);
    this.iago.body.setAllowGravity(false).setImmovable(true).setSize(44, 112).setOffset(38, 32);
    this.iago.setFlipX(ix > dx).play('iago-t0-idle');
    this.iagoRange = this.paceRange(data);
    this.iagoDir = 1;
    this.bubble = this.add.text(0, 0, '', { fontFamily: 'Georgia, serif', fontSize: '15px', fontStyle: 'italic', color: '#f4e8c8',
      backgroundColor: '#000000c0', padding: { x: 10, y: 6 }, align: 'center', wordWrap: { width: 300 } }).setOrigin(0.5, 1).setDepth(40).setAlpha(0);

    // Soft contact shadows: they ground the characters on the ledges.
    const shadow = (x, y) => this.add.image(x, y + 1, 'glow').setTint(0x000000).setAlpha(0.4).setScale(0.5, 0.1).setDepth(2.5);
    this.shadows = { player: shadow(...data.othello), iago: shadow(ix, iy) };
    if (!reversal) shadow(dx, dy);
    const top = data.platforms[data.platforms.length - 1];
    this.player = new Player(this, ...data.othello, this.ladders, data.tier,
      reversal && { minX: top[0] + 16, maxX: top[0] + top[2] - 16 });
    this.player.revealed = () => this.time.now < this.revealUntil;
    // Skip platform collisions while on a ladder (so you can climb through) and while knocked down.
    this.physics.add.collider(this.player, this.platforms, null, () => !this.player.climbing && !this.dying);

    if (reversal) this.setupReversal();
    else {
      this.hazards = new Hazards(this, data);
      const lit = data.dark ? DARK_DEPTH : 0; // in the dark, lanterns and roses shine through the night
      this.lanterns = (data.lanterns ?? []).map(([x, y]) => {
        const glow = this.add.image(x, y - 16, 'glow').setTint(0x9dffb0).setBlendMode(Phaser.BlendModes.ADD).setScale(0.7).setDepth(lit + 1);
        this.tweens.add({ targets: glow, alpha: 0.4, yoyo: true, repeat: -1, duration: 700 });
        const lt = this.add.sprite(x, y, 'lantern').setOrigin(0.5, 1).setScale(SCALE).setDepth(lit + 3).play('lantern');
        lt.glow = glow;
        return lt;
      });
      // Roses for Desdemona: optional, worth points, all of them for a bonus. They wilt as he darkens.
      const wilt = data.tier >= 3;
      this.roses = (data.roses ?? []).map(([x, y], i) => {
        const r = this.add.image(x, y - 14, 'rose').setDepth(lit + 3).setTint(wilt ? 0x9a7a6a : 0xffffff);
        r.glow = this.add.image(x, y - 14, 'glow').setTint(wilt ? 0x806050 : 0xff5070).setBlendMode(Phaser.BlendModes.ADD).setScale(0.45).setAlpha(0.5).setDepth(lit + 2);
        this.tweens.add({ targets: [r, r.glow], y: y - 20, yoyo: true, repeat: -1, duration: 900, ease: 'Sine.easeInOut', delay: i * 170 });
        return r;
      });
    }

    // Jealousy: green vignette (grows with the tier and creeps up over the stage); stage 4 is night but for Othello's light.
    if (data.tier > 0 && !data.dark) this.green = this.cameras.main.filters.internal.addVignette(0.5, 0.5, 0.9, TIER_GREEN[data.tier], JEALOUS_GREEN);
    if (data.dark) this.setupNight();

    // Iris: a black ring whose hole opens on Othello at the start and closes on the scene's subject at the end.
    this.iris = { g: this.add.graphics().setDepth(100), r: 0, x: data.othello[0], y: data.othello[1] - 30 };
    this.irisTo(IRIS_FULL, 900, null, 'Cubic.easeIn');

    this.scene.launch('Hud', { s: this });
    this.events.once('shutdown', () => this.scene.stop('Hud'));
    const pause = () => this.pauseGame();
    this.input.keyboard.on('keydown-ESC', pause);
    this.input.keyboard.on('keydown-P', pause);
    if (!DEBUG) { // auto-pause when the tab or window loses focus (off in debug so test scripts can run unfocused)
      this.game.events.on('blur', pause);
      this.game.events.on('hidden', pause);
    }
    this.events.once('shutdown', () => { this.game.events.off('blur', pause); this.game.events.off('hidden', pause); });
    if (DEBUG) {
      this.input.keyboard.on('keydown-N', () => this.reachGoal(true));
      this.input.keyboard.on('keydown-K', () => this.loseLife());
    }
  }

  pauseGame() {
    if (this.done || !this.scene.isActive()) return;
    this.scene.pause();
    this.scene.launch('Pause', { stage: this.stage });
  }

  // Grow or shrink the iris hole to radius r around (iris.x, iris.y).
  irisTo(r, ms, onComplete, ease = 'Cubic.easeOut') {
    this.tweens.killTweensOf(this.iris);
    this.tweens.add({ targets: this.iris, r, duration: ms, ease, onComplete });
  }

  drawIris() {
    const { g, r, x, y } = this.iris;
    g.clear();
    if (r >= IRIS_FULL) return;
    const thick = 2600; // wide enough to cover the screen from any hole position, even zoomed out
    g.lineStyle(thick, 0x000000, 1).strokeCircle(x, y, r + thick / 2);
  }

  // Where Iago may wander on his ledge: near his spot, never on top of Desdemona.
  paceRange({ platforms, iago: [ix, iy], desdemona: [dx] }) {
    const [px, , pw] = platforms.find(([x, y, w]) => y === iy && ix >= x && ix <= x + w);
    let lo = Math.max(px + 20, ix - IAGO_PACE), hi = Math.min(px + pw - 20, ix + IAGO_PACE);
    if (dx > ix) hi = Math.min(hi, dx - 70); else lo = Math.max(lo, dx + 70);
    return [Math.min(lo, ix), Math.max(hi, ix)];
  }

  // Stage 4: a dark layer with a soft hole that follows Othello. Desdemona is lit by her own candle,
  // Iago is just a pair of eyes, and hazards carry a faint glow so the stage stays fair.
  setupNight() {
    this.dark = this.add.image(0, 0, 'darkness').setScale(4).setDepth(DARK_DEPTH).setAlpha(0.94).setTint(0x0a2410); // the night is green too
    const [dx, dy] = this.data_.desdemona;
    const side = this.data_.othello[0] < dx ? 1 : -1;
    this.goal.setDepth(DARK_DEPTH + 2).setTint(0xffd2a8);
    this.candle = this.add.sprite(dx + side * 26, dy, 'candle').setOrigin(0.5, 1).setScale(SCALE).setDepth(DARK_DEPTH + 2).play('candle');
    this.candleGlow = this.add.image(dx + side * 20, dy - 30, 'glow').setTint(0xffb050).setBlendMode(Phaser.BlendModes.ADD).setScale(2.2).setAlpha(0.55).setDepth(DARK_DEPTH + 1);
    this.tweens.add({ targets: this.candleGlow, alpha: 0.4, scale: 2.05, yoyo: true, repeat: -1, duration: 260, ease: 'Sine.easeInOut' });
    this.iagoEyes = this.add.image(0, 0, 'glow').setTint(0xffd040).setBlendMode(Phaser.BlendModes.ADD).setScale(0.22).setDepth(DARK_DEPTH + 1);
  }

  // Particles: dust puffs, impact bursts, hearts, and slow ambient motes that turn green with the tier.
  setupFx(data) {
    const col = MOTE[data.tier];
    this.fx = {
      dust: this.add.particles(0, 0, 'glow', { lifespan: 380, speed: { min: 15, max: 45 }, angle: { min: 195, max: 345 },
        scale: { start: 0.09, end: 0 }, alpha: { start: 0.45, end: 0 }, tint: 0xd8c8a8, emitting: false }).setDepth(9),
      burst: this.add.particles(0, 0, 'glow', { lifespan: 520, speed: { min: 60, max: 190 }, scale: { start: 0.12, end: 0 },
        alpha: { start: 0.9, end: 0 }, blendMode: 'ADD', emitting: false }).setDepth(DARK_DEPTH + 3),
      hearts: this.add.particles(0, 0, 'heart', { lifespan: 1600, speedY: { min: -60, max: -25 }, speedX: { min: -30, max: 30 },
        scale: { start: 0.6, end: 1 }, alpha: { start: 1, end: 0 }, rotate: { min: -20, max: 20 }, emitting: false }).setDepth(DARK_DEPTH + 4),
      motes: this.add.particles(0, 0, 'glow', { x: { min: 0, max: WIDTH }, y: { min: 80, max: HEIGHT }, lifespan: 4200,
        speedY: { min: -22, max: -6 }, speedX: { min: -10, max: 10 }, scale: { start: 0.05, end: 0.01 },
        alpha: { start: 0, end: 0.75, ease: 'Sine.easeInOut' }, tint: col, blendMode: 'ADD', frequency: 260 - data.tier * 40 }).setDepth(7),
    };
    this.fx.motes.advance?.(2500);
  }

  burst(x, y, color, n = 14) {
    this.fx.burst.setParticleTint(color);
    this.fx.burst.explode(n, x, y);
  }

  // Floating score text.
  popup(text, x, y, color = '#ffe8a0', size = 18) {
    const t = this.add.text(x, y, text, { ...FONT, fontSize: `${size}px`, fontStyle: 'bold', color, stroke: '#000000', strokeThickness: 4 })
      .setOrigin(0.5).setDepth(50);
    this.tweens.add({ targets: t, y: y - 36, alpha: { from: 1, to: 0 }, scale: { from: 1.25, to: 1 }, duration: 900, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
  }

  // A one-off how-to-play prompt that bobs above a spot (stage 1 only).
  hint(key, text, x, y, ms = 2600) {
    if (!this.data_.tutorial || this.hinted[key]) return;
    this.hinted[key] = true;
    const t = this.add.text(x, y, text, { ...FONT, fontSize: '16px', color: '#fff4d0', backgroundColor: '#000000a0', padding: { x: 8, y: 4 } })
      .setOrigin(0.5, 1).setDepth(45).setAlpha(0);
    this.tweens.add({ targets: t, alpha: 1, y: y - 8, duration: 250, ease: 'Back.easeOut' });
    this.tweens.add({ targets: t, alpha: 0, delay: ms, duration: 400, onComplete: () => t.destroy() });
    return t;
  }

  addScore(n) {
    this.score += n;
    this.registry.set('score', this.score);
  }

  // Cleared a cask mid-air. Chain several in one jump for double, then quadruple.
  jumpedHazard(h) {
    const c = ++this.player.combo;
    const pts = 100 * 2 ** Math.min(c - 1, 3);
    this.addScore(pts);
    this.popup(c > 1 ? `+${pts}  x${c}` : `+${pts}`, h.x, h.y - 28, c > 1 ? '#ffd060' : '#ffe8a0', c > 1 ? 22 : 18);
    this.burst(h.x, h.y - 10, 0xffe0a0, 6 + c * 3);
    sfx(c > 1 ? 'combo' : 'score');
  }

  // Iago stops, winds up (a readable tell), then lets go. Now and then he quotes himself.
  iagoWindup(release) {
    const ia = this.iago;
    this.iagoBusyUntil = this.time.now + WINDUP_MS + 300;
    ia.setFlipX(ia.x > this.player.x);
    ia.play('iago-t0-throw').chain('iago-t0-idle');
    ia.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL); // a white flash: the tell
    this.time.delayedCall(70, () => ia.clearTint());
    sfx('windup');
    this.time.delayedCall(WINDUP_MS, () => !this.done && release());
    const lines = this.data_.taunts;
    if (lines?.length && this.throws++ % 5 === 2) this.speak(lines[Math.floor(this.throws / 5) % lines.length]);
  }

  // The bubble follows Iago as he paces, so it never covers him.
  placeBubble() {
    const half = this.bubble.width / 2 + 40, x = this.iago.x;
    let side = this.bubble.getData('side');
    if (x + side * half * 2 < 0 || x + side * half * 2 > WIDTH) side = -side; // no room on that side
    this.bubble.setPosition(Phaser.Math.Clamp(x + side * half, half - 40, WIDTH - half + 40), this.iago.y - 12);
  }

  speak({ text, cite }) {
    const side = this.goal.x > this.iago.x ? -1 : 1; // beside him, away from Desdemona, clear of the HUD
    this.bubble.setText(`${text}  — ${cite}`).setData('side', side);
    this.placeBubble();
    this.tweens.killTweensOf(this.bubble);
    this.bubble.setAlpha(0);
    this.tweens.add({ targets: this.bubble, alpha: 1, duration: 250, hold: 2600, yoyo: true });
  }

  // Is Othello's body over this point (with some slack)?
  touches(x, y, slack = 10) {
    const b = this.player.body;
    return x > b.left - slack && x < b.right + slack && y > b.top - slack && y < b.bottom + slack;
  }

  takeLantern(lt) {
    lt.glow.destroy();
    lt.destroy();
    this.revealUntil = this.time.now + TRUTH_MS;
    this.hazards.clear(true); // "Ocular proof": the false things vanish
    this.cameras.main.flash(350, 190, 255, 200);
    this.burst(this.player.x, this.player.y - 30, 0xaaffbb, 22);
    this.addScore(500);
    this.popup('+500  Emilia’s truth', this.player.x, this.player.y - 70, '#b8ffc8', 20);
    sfx('pickup');
  }

  takeRose(r) {
    r.glow.destroy();
    r.destroy();
    const n = ++this.rosesGot, all = n === this.roses.length;
    this.addScore(ROSE_PTS + (all ? ALL_ROSES : 0));
    this.burst(r.x, r.y, 0xff6080, 12);
    this.popup(all ? `All roses! +${ROSE_PTS + ALL_ROSES}` : `+${ROSE_PTS}`, r.x, r.y - 20, '#ffa0b8', all ? 22 : 18);
    this.scene.get('Hud').pulseRoses();
    sfx('rose', n);
  }

  // A false ladder gives way while you are on it.
  dissolveLadder(l) {
    l.gone = true;
    this.burst(l[0], (l[1] + l[2]) / 2, 0xff8888, 18);
    this.tweens.add({ targets: l.sprite, alpha: 0, duration: 300, onComplete: () => l.sprite.destroy() });
    this.cameras.main.shake(140, 0.005);
    sfx('vanish');
  }

  // Called by Hazards when the player touches one.
  onHazard(h) {
    if (!h.active || this.done || this.dying) return;
    // A cask rolling on the floor above only grazes his head through the ledge: not a hit.
    if (h.kind === 'cask' && !h.descending && h.body.blocked.down && this.player.y - h.body.bottom > 30) return;
    if (h.kind === 'handkerchief') {
      h.disableBody(true, true);
      this.player.confuse(2000);
      this.burst(h.x, h.y, 0xff88ff, 10);
    } else if (h.kind === 'whisper') {
      h.disableBody(true, true);
      this.player.slowUntil = this.time.now + 2200; // a whisper clings: slower, not dead
      this.burst(h.x, h.y, 0x9fb4ff, 10);
      sfx('confuse');
    } else if (this.time.now >= this.player.invulnUntil) {
      this.burst(h.x, h.y, 0xb0302a, 16); // the cask bursts: wine everywhere
      h.disableBody(true, true);
      this.loseLife(Math.sign(this.player.x - h.x));
    }
  }

  // Hit: freeze a beat, knock him off his feet, then an iris carries him back to the start.
  loseLife(from = -this.player.facing) {
    if (this.done || this.dying) return;
    const p = this.player;
    this.dying = true;
    this.lives--;
    sfx('hit');
    this.cameras.main.shake(260, 0.014);
    this.cameras.main.flash(160, 255, 60, 60);
    this.burst(p.x, p.y - 30, 0xff4444, 22);
    this.scene.get('Hud').loseHeart(this.lives);
    if (p.climbing) p.endClimb();
    p.locked = true;
    p.autoDir = 0;
    p.anims.play(`${p.sheet}-hurt`, true);
    p.hurtUntil = Infinity;
    this.physics.pause(); // hit-stop
    const out = this.lives <= 0;
    if (out) { this.done = true; sfx('lose'); }
    this.time.delayedCall(150, () => {
      this.physics.resume();
      if (this.data_.mode === 'reversal') p.setVelocity(0, 0); // pinned to the top ledge
      else { p.setVelocity((from || 1) * 140, -300); this.tweens.add({ targets: p, angle: (from || 1) * 100, duration: 600 }); }
    });
    const [sx, sy] = this.data_.othello;
    this.time.delayedCall(out ? 1100 : 750, () => {
      Object.assign(this.iris, { x: p.x, y: p.y - 30 });
      this.irisTo(0, 380, () => (out ? this.gameOver() : this.respawn(sx, sy)), 'Cubic.easeIn');
    });
  }

  respawn(x, y) {
    const p = this.player;
    this.hazards?.clear();
    if (this.route) this.resetIago();
    p.respawn(x, y);
    p.locked = false;
    p.hurtUntil = 0;
    this.dying = false;
    Object.assign(this.iris, { x, y: y - 30 });
    this.time.delayedCall(150, () => this.irisTo(IRIS_FULL, 650, null, 'Cubic.easeIn'));
  }

  gameOver() {
    this.score = this.scoreAtStart; // the stage starts over, and so does its score
    this.registry.set('score', this.score);
    this.scene.get('Hud').banner('', 'The tale begins again', '');
    this.time.delayedCall(1300, () => this.scene.restart({ stage: this.stage }));
  }

  // ---- Reaching Desdemona: he walks the last steps, they turn to each other, and the moment holds. ----
  reachGoal(skip = false) {
    if (this.done || this.dying) return;
    if (this.data_.mode === 'reversal') return this.endStage(); // debug skip in stage 5
    this.done = this.cleared = true;
    const p = this.player, d = this.goal;
    this.hazards.stop();
    this.hazards.clear(true);
    this.bubble.setAlpha(0);
    p.locked = true;
    p.invulnUntil = Infinity;
    const side = Math.sign(p.x - d.x) || -1;
    this.standX = d.x + side * 26;
    p.autoDir = Math.sign(this.standX - p.x);
    d.setFlipX(side < 0);
    this.iago.anims.play('iago-t0-idle', true).setFlipX(this.iago.x > d.x);
    if (skip) { p.x = this.standX; p.autoDir = 0; }
    this.reunionAt = this.time.now;
  }

  // Runs each frame while the reunion plays: finish the walk, then the moment.
  updateReunion() {
    const p = this.player;
    if (p.autoDir && Math.sign(this.standX - p.x) !== p.autoDir) p.autoDir = 0;
    if (p.autoDir || this.reunionPlaying) return;
    if (!p.grounded && this.time.now - this.reunionAt < 1500) return;
    this.reunionPlaying = true;
    p.setVelocityX(0);
    p.setFlipX(this.goal.x < p.x);
    p.facing = this.goal.x < p.x ? -1 : 1;
    if (this.data_.outro) this.lightsOut(); else this.embrace();
  }

  // Stages 1–3: they meet. The camera leans in, hearts rise, then the tally.
  embrace() {
    const p = this.player, d = this.goal;
    const mx = (p.x + d.x) / 2, my = d.y - 10, hy = d.y - 70; // frame them above the tally; hearts rise from their heads
    sfx('reunion');
    this.cameras.main.pan(mx, my, 900, 'Sine.easeInOut');
    this.cameras.main.zoomTo(1.8, 900, 'Sine.easeInOut');
    this.tweens.add({ targets: d, y: d.y - 8, yoyo: true, duration: 180, ease: 'Quad.easeOut', delay: 250 });
    this.tweens.add({ targets: p, y: p.y - 6, yoyo: true, duration: 180, ease: 'Quad.easeOut', delay: 330 });
    this.time.delayedCall(400, () => { this.fx.hearts.explode(6, mx, hy); this.burst(mx, hy + 20, 0xffd0e0, 18); });
    this.time.delayedCall(1100, () => this.fx.hearts.explode(4, mx, hy));
    this.time.delayedCall(1500, () => this.showTally());
    this.time.delayedCall(4300, () => {
      Object.assign(this.iris, { x: mx, y: hy + 30 });
      this.irisTo(0, 800, () => this.nextScene(), 'Cubic.easeIn');
    });
  }

  showTally() {
    const data = this.data_;
    const secs = Math.floor((this.reunionAt - this.startedAt) / 1000);
    const time = Math.max(0, (data.par ?? 45) - secs) * 20;
    const lives = this.lives * 300;
    this.addScore(time + lives);
    sfx('clear');
    const rows = [['Reached Desdemona', `${secs}s`], ['Time bonus', `+${time}`], ['Lives bonus', `+${lives}`]];
    if (this.roses.length) rows.push(['Roses', `${this.rosesGot}/${this.roses.length}`]);
    this.scene.get('Hud').tally(rows);
  }

  // Stage 4: he reaches her bedside and the candle goes out. No tally.
  lightsOut() {
    stopMusic(); // the stage-4 ending plays in silence
    this.time.delayedCall(700, () => {
      this.candle.anims.stop();
      this.tweens.add({ targets: this.candleGlow, alpha: 0, scale: 0.3, duration: 900, ease: 'Quad.easeIn' });
      this.tweens.add({ targets: this.goal, alpha: 0.35, duration: 1400 });
      this.burst(this.candle.x, this.candle.y - 30, 0x888888, 6); // a thread of smoke
      sfx('snuff');
    });
    this.time.delayedCall(1500, () => {
      this.tweens.add({ targets: this.dark, alpha: 1, duration: 900 });
      Object.assign(this.iris, { x: this.player.x, y: this.player.y - 30 });
      this.irisTo(0, 2200, () => this.time.delayedCall(600, () => this.nextScene()), 'Quad.easeIn');
    });
  }

  nextScene() {
    const data = this.data_;
    unlockStage(Math.min(STAGES.length, this.stage + 2)); // the next chapter can now be picked from the title
    this.scene.start('Story', { stage: data.outro ? this.stage : this.stage + 1, outro: !!data.outro });
  }

  // ---- Stage 5: Othello at the top drops swords on Iago, who climbs toward him. ----
  setupReversal() {
    this.swords = this.physics.add.group({ maxSize: 12 });
    this.route = [...this.data_.ladders].sort((a, b) => b[2] - a[2]); // bottom ladder first
    this.stunUntil = 0;
    this.lastThrow = 0;
    // Where the sword will fall: a faint line straight down from Othello.
    this.beam = this.add.rectangle(0, 0, 4, HEIGHT, 0xd8ffd0, 0.14).setOrigin(0.5, 0).setDepth(5).setBlendMode(Phaser.BlendModes.ADD);
    this.resetIago();
    this.physics.add.overlap(this.iago, this.swords, (ia, sw) => this.stab(sw));
    this.input.keyboard.on('keydown-SPACE', () => this.throwSword());
  }

  resetIago() {
    this.leg = 0;
    this.stunUntil = 0;
    this.iago.setPosition(...this.data_.iago).setAngle(0).clearTint();
  }

  throwSword() {
    const now = this.time.now;
    if (this.done || this.dying || now - this.lastThrow < 350) return;
    this.lastThrow = now;
    const { x, y } = this.player;
    const s = this.swords.get(x, y - 30, 'sword');
    if (!s) return;
    s.enableBody(true, x, y - 30, true, true);
    // Point down, nearly straight: aiming is about where you stand, not guessing an arc.
    s.setTexture('sword').setScale(SCALE).setDepth(6).setAngle(180).setAngularVelocity(0).setVelocity(this.player.facing * 20, 60);
    s.body.setSize(20, 90, true);
    this.player.playThrow();
    sfx('throw');
  }

  stab(sw) {
    if (this.iagoDown || !sw.active) return;
    sw.disableBody(true, true);
    if (this.time.now < this.stunUntil) { // still reeling: the blade glances off
      this.burst(sw.x, sw.y, 0xdfe6ee, 6);
      sfx('clang');
      return;
    }
    this.stunUntil = this.time.now + 900;
    this.iago.setTint(0xff4444);
    this.burst(this.iago.x, this.iago.y - 30, 0xff3030, 16);
    this.cameras.main.shake(120, 0.006);
    this.addScore(250);
    this.popup('+250', this.iago.x, this.iago.y - 80, '#ff9a8a');
    sfx('stab');
    if (++this.wounds >= WOUNDS_TO_STOP_IAGO) {
      this.iagoDown = true;
      this.done = true;
      this.iago.play('iago-t0-kneel');
      this.speak({ text: '"I bleed, sir, but not killed."', cite: '5.2' });
      this.cameras.main.pan(this.iago.x, this.iago.y - 40, 1400, 'Sine.easeInOut');
      this.cameras.main.zoomTo(1.5, 1400, 'Sine.easeInOut');
      this.time.delayedCall(3200, () => this.endStage());
    }
  }

  endStage() {
    this.done = true;
    Object.assign(this.iris, { x: this.iago.x, y: this.iago.y - 40 });
    this.irisTo(0, 1200, () => this.nextScene(), 'Cubic.easeIn');
  }

  updateIago(time, delta) {
    if (this.iagoDown || this.dying) return;
    const ia = this.iago;
    const x0 = ia.x;
    this.iagoVx = 0;
    if (time < this.stunUntil) { ia.anims.play('iago-t0-idle', true); return; }
    ia.clearTint();
    // Each wound slows him; the longer you take, the bolder he gets.
    const step = 75 * (1 + 0.35 * this.creep) * (1 - 0.08 * this.wounds) * (delta / 1000);
    const L = this.route[this.leg];
    if (L) {
      if (Math.abs(ia.x - L[0]) > 3) {
        ia.x += Math.sign(L[0] - ia.x) * Math.min(step, Math.abs(L[0] - ia.x));
        ia.setFlipX(L[0] < ia.x);
        ia.anims.play('iago-t0-walk', true);
      } else {
        ia.x = L[0];
        ia.y -= step * 0.9;
        ia.anims.play('iago-t0-climb', true);
        if (ia.y <= L[1]) { ia.y = L[1]; this.leg++; }
      }
    } else {
      const d = this.player.x - ia.x;
      ia.x += Math.sign(d) * Math.min(step, Math.abs(d));
      ia.setFlipX(d < 0);
      ia.anims.play('iago-t0-walk', true);
      if (Math.abs(d) < 26) return this.loseLife(Math.sign(d));
    }
    this.iagoVx = ((ia.x - x0) / delta) * 1000;
  }

  // Would a sword dropped now hit Iago? Leads him by his speed over the sword's fall time (vy0 60, g 900).
  onTarget() {
    if (this.iagoDown) return false;
    const dy = Math.max(0, this.iago.y - this.player.y);
    const t = (-60 + Math.sqrt(3600 + 1800 * dy)) / 900;
    return this.time.now + t * 1000 > this.stunUntil && Math.abs(this.iago.x + (this.iagoVx ?? 0) * t - this.player.x) < 22;
  }

  // Stages 1–4: Iago strolls his ledge between throws, so they don't all come from one spot.
  paceIago(time, delta) {
    const ia = this.iago;
    if (time < this.iagoBusyUntil) return;
    const [lo, hi] = this.iagoRange;
    if (ia.x <= lo) this.iagoDir = 1;
    if (ia.x >= hi) this.iagoDir = -1;
    ia.x = Phaser.Math.Clamp(ia.x + this.iagoDir * 42 * (delta / 1000), lo, hi);
    ia.setFlipX(this.iagoDir < 0);
    ia.anims.play('iago-t0-walk', true);
  }

  // Pickups, the goal and tutorial prompts: plain distance checks on Othello's feet and body.
  checkTouches() {
    const p = this.player;
    if (this.done || this.dying) return;
    for (const lt of this.lanterns ?? []) if (lt.active && this.touches(lt.x, lt.y - 16)) this.takeLantern(lt);
    for (const r of this.roses ?? []) if (r.active && this.touches(r.x, r.y)) this.takeRose(r);
    const d = this.goal;
    const onHerFloor = !p.climbing && p.grounded && Math.abs(p.y - d.y) <= 6;
    if (this.route) return; // stage 5: she lies still; there is nothing to reach
    if (onHerFloor && Math.abs(p.x - d.x) <= REACH) return this.reachGoal();
    if (onHerFloor) d.setFlipX(p.x < d.x); // she turns toward him as he comes
    if (!this.data_.tutorial) return;
    const first = this.ladders[0];
    if (p.grounded && Math.abs(p.y - first[2]) < 3 && Math.abs(p.x - first[0]) < 60) this.hint('climb', '↑  climb', first[0], first[2] - 64);
    const cask = this.hazards.group.getChildren().find((h) => h.active && h.kind === 'cask' && h.body.blocked.down &&
      Math.abs(h.body.bottom - p.y) < 8 && Math.sign(p.x - h.x) === h.dir && Math.abs(p.x - h.x) < 220);
    if (cask && p.grounded) this.hint('jump', 'SPACE  jump the cask!  (hold = higher)', p.x, p.y - 68, 2000);
  }

  // Othello's shadow sits on the ledge below him and shrinks with height; Iago's follows him along his.
  updateShadows() {
    const p = this.player, { player, iago } = this.shadows;
    let floor = Infinity;
    for (const [x, y, w] of this.data_.platforms) if (y >= p.y - 2 && y < floor && p.x >= x && p.x <= x + w) floor = y;
    const h = floor - p.y;
    player.setVisible(floor < Infinity && !this.dying && !p.climbing).setPosition(p.x, floor + 1)
      .setScale(0.5 * Math.max(0.3, 1 - h / 160), 0.1).setAlpha(0.4 * Math.max(0.2, 1 - h / 160));
    const onLadder = this.route && Math.abs(this.iago.x - (this.route[this.leg]?.[0] ?? -1e9)) <= 3; // stage 5: hidden while he climbs
    iago.setPosition(this.iago.x, this.iago.y + 1).setVisible(!onLadder);
  }

  update(time, delta) {
    this.startedAt ??= time;
    this.drawIris();
    const p = this.player;
    const pulse = this.lastBeat === null ? 0 : Math.exp(-(time - this.lastBeat) / 150); // 1 on a heartbeat, fading
    if (this.dark) {
      this.dark.setPosition(p.x, p.y - 30);
      if (!this.reunionPlaying) this.dark.setScale(4 + Math.sin(time / 130) * 0.04 - pulse * 0.25); // candle flicker; the dark closes in on each beat
      this.iagoEyes.setPosition(this.iago.x + (this.iago.flipX ? -4 : 4), this.iago.y - 56).setAlpha(0.7 + Math.sin(time / 300) * 0.3);
    }
    const off = p.x - WIDTH / 2;
    for (const { img, sway } of this.layers) img.x = WIDTH / 2 - off * sway;
    p.update(time, delta);
    this.updateShadows();
    if (this.bubble.alpha > 0) this.placeBubble();
    if (this.cleared) { if (this.route) return; this.updateReunion(); return; }

    const t = time - this.startedAt;
    this.creep = Math.min(1, t / (STAGE_SECONDS * 1000));
    this.jealousy = Math.min(1, (this.stage + 0.2 + this.creep * 0.7) / STAGES.length);
    if (this.green) this.green.strength = TIER_GREEN[this.data_.tier] + this.creep * 0.06 + pulse * 0.05;
    if (this.data_.tier >= 2 && !this.dying) { // from stage 3 his heart pounds, faster as jealousy rises
      this.beatAt ??= time + 1500;
      if (time >= this.beatAt) { this.lastBeat = time; this.beatAt = time + 1100 - this.jealousy * 450; sfx('beat', 0.05 + this.jealousy * 0.08); }
    }
    const reveal = time < this.revealUntil;
    for (const l of this.ladders) {
      if (l.phantom && l.sprite?.active) {
        l.sprite.setTint(reveal ? 0xff7777 : 0xffffff).setAlpha(reveal ? 0.4 + Math.sin(time / 90) * 0.15 : 1);
      }
    }
    if (this.dying && p.y > HEIGHT + 80) p.setVelocity(0, 0).body.setAllowGravity(false); // don't fall forever
    this.hazards?.update(time);
    this.checkTouches();
    if (this.route) {
      this.updateIago(time, delta);
      this.swords.getChildren().forEach((s) => s.active && s.y > 580 && s.disableBody(true, true));
      const onTarget = this.onTarget();
      this.beam.setPosition(p.x, p.y).setSize(onTarget ? 6 : 4, HEIGHT - p.y)
        .setFillStyle(onTarget ? 0xff8080 : 0xd8ffd0, onTarget ? 0.32 : 0.14);
    } else if (!this.done) this.paceIago(time, delta);
  }
}
