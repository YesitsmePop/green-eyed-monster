import * as Phaser from 'phaser';
import { WIDTH, HEIGHT, TIER_GREEN, JEALOUS_GREEN, LIVES, WOUNDS_TO_STOP_IAGO, DEBUG, FONT } from '../config.js';
import { sfx, startMusic } from '../audio.js';
import { SCALE } from '../sprites.js';
import Player from '../objects/Player.js';
import Hazards from '../objects/Hazards.js';
import STAGES from '../data/stages/index.js';

const STAGE_SECONDS = 60; // green creeps up (and Iago throws faster) over this long inside a stage
const LEDGE_H = 24;
const TRUTH_MS = 9000; // how long Emilia's truth lantern reveals false ladders
const MOTE = [0xffd9a0, 0xffc080, 0x88ffaa, 0xffb060, 0x44ff55]; // ambient particle colour per tier
// Parallax layers [key suffix, scale, sway per px of player x, depth]. The scale leaves margin for the sway.
const LAYERS = [['far', 0.78, 0.02, -20], ['mid', 1.08, 0.04, -10], ['fore', 1.1, 0.07, -5]];
const DARK_DEPTH = 14; // stage 4: the night sits above the world; lights and lit things go above it
const IAGO_PACE = 90; // how far Iago wanders either side of his spot on the top ledge
const WINDUP_MS = 380; // Iago telegraphs each throw this long before it leaves his hand

// Plays one stage. Rules live here; content (layout, hazards, tier) lives in src/data/stages/.
export default class StageScene extends Phaser.Scene {
  constructor() {
    super('Stage');
  }

  create({ stage }) {
    this.stage = stage;
    this.lives = LIVES;
    this.done = false;
    this.cleared = false;
    this.hazards = this.route = this.green = this.dark = null; // this scene object is reused between stages
    this.iagoDown = false;
    this.startedAt = null; // set on the first update: the scene clock is stale during create() after a restart
    this.creep = 0;
    this.jealousy = 0;
    this.wounds = 0;
    this.throws = 0;
    this.revealUntil = 0;
    this.iagoBusyUntil = 0;
    this.scoreAtStart = this.registry.get('score') ?? 0;
    this.score = this.scoreAtStart;
    this.physics.resume(); // the world outlives a restart, so undo any hit-stop pause
    const data = (this.data_ = STAGES[stage]);
    const reversal = data.mode === 'reversal';
    startMusic(data.tier);
    this.cameras.main.fadeIn(500);

    this.layers = LAYERS.map(([k, sc, sway, depth]) =>
      ({ img: this.add.image(WIDTH / 2, HEIGHT / 2, `bg${stage + 1}-${k}`).setScale(sc).setDepth(depth), sway }));
    this.platforms = this.physics.add.staticGroup();
    for (const [x, y, w] of data.platforms) {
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
    if (reversal) {
      this.goal = { x: dx };
      this.add.image(dx, dy, 'desdemona-dead').setOrigin(0.5, 1).setScale(SCALE).setDepth(3);
    } else {
      this.goal = this.physics.add.staticSprite(dx, dy, 'desdemona-t0').setOrigin(0.5, 1).setScale(SCALE).setDepth(3).refreshBody();
      this.goal.body.setSize(44, 112).setOffset(38, 30);
      this.goal.setFlipX(data.othello[0] < dx).play('desdemona-t0-idle');
    }
    const [ix, iy] = data.iago;
    this.iago = this.physics.add.sprite(ix, iy, 'iago-t0').setOrigin(0.5, 1).setScale(SCALE).setDepth(4);
    this.iago.body.setAllowGravity(false).setImmovable(true).setSize(44, 112).setOffset(38, 30);
    this.iago.setFlipX(ix > dx).play('iago-t0-idle');
    this.iagoRange = this.paceRange(data);
    this.iagoDir = 1;
    this.bubble = this.add.text(0, 0, '', { fontFamily: 'Georgia, serif', fontSize: '15px', fontStyle: 'italic', color: '#f4e8c8',
      backgroundColor: '#000000c0', padding: { x: 10, y: 6 }, align: 'center', wordWrap: { width: 300 } }).setOrigin(0.5, 1).setDepth(20).setAlpha(0);

    const top = data.platforms[data.platforms.length - 1];
    this.player = new Player(this, ...data.othello, this.ladders, data.tier,
      reversal && { minX: top[0] + 16, maxX: top[0] + top[2] - 16 });
    this.player.revealed = () => this.time.now < this.revealUntil;
    // Skip platform collisions while on a ladder so you can climb through/down them.
    this.physics.add.collider(this.player, this.platforms, null, () => !this.player.climbing);

    if (reversal) this.setupReversal();
    else {
      this.physics.add.overlap(this.player, this.goal, () => this.clearStage());
      this.hazards = new Hazards(this, data);
      this.lanterns = (data.lanterns ?? []).map(([x, y]) => {
        const lit = data.dark ? DARK_DEPTH : 0; // in the dark the lantern shines through the night
        const glow = this.add.image(x, y - 16, 'glow').setTint(0x9dffb0).setBlendMode(Phaser.BlendModes.ADD).setScale(0.7).setDepth(lit + 1);
        this.tweens.add({ targets: glow, alpha: 0.4, yoyo: true, repeat: -1, duration: 700 });
        const lt = this.physics.add.staticSprite(x, y, 'lantern').setOrigin(0.5, 1).setScale(SCALE).setDepth(lit + 3).refreshBody().play('lantern');
        lt.glow = glow;
        this.physics.add.overlap(this.player, lt, () => this.takeLantern(lt));
        return lt;
      });
    }

    // Jealousy: green vignette (grows with the tier and creeps up over the stage); stage 4 is night but for Othello's light.
    if (data.tier > 0 && !data.dark) this.green = this.cameras.main.filters.internal.addVignette(0.5, 0.5, 0.9, TIER_GREEN[data.tier], JEALOUS_GREEN);
    if (data.dark) this.setupNight();

    this.scene.launch('Hud', { s: this });
    this.events.once('shutdown', () => this.scene.stop('Hud'));
    if (DEBUG) {
      this.input.keyboard.once('keydown-N', () => this.clearStage());
      this.input.keyboard.on('keydown-K', () => this.loseLife());
    }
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
    this.add.sprite(dx + side * 26, dy, 'candle').setOrigin(0.5, 1).setScale(SCALE).setDepth(DARK_DEPTH + 2).play('candle');
    const glow = this.add.image(dx + side * 20, dy - 30, 'glow').setTint(0xffb050).setBlendMode(Phaser.BlendModes.ADD).setScale(2.2).setAlpha(0.55).setDepth(DARK_DEPTH + 1);
    this.tweens.add({ targets: glow, alpha: 0.4, scale: 2.05, yoyo: true, repeat: -1, duration: 260, ease: 'Sine.easeInOut' });
    this.iagoEyes = this.add.image(0, 0, 'glow').setTint(0xffd040).setBlendMode(Phaser.BlendModes.ADD).setScale(0.22).setDepth(DARK_DEPTH + 1);
  }

  // Particles: dust puffs, impact bursts, and slow ambient motes that turn green with the tier.
  setupFx(data) {
    const col = MOTE[data.tier];
    this.fx = {
      dust: this.add.particles(0, 0, 'glow', { lifespan: 380, speed: { min: 15, max: 45 }, angle: { min: 195, max: 345 },
        scale: { start: 0.09, end: 0 }, alpha: { start: 0.45, end: 0 }, tint: 0xd8c8a8, emitting: false }).setDepth(9),
      burst: this.add.particles(0, 0, 'glow', { lifespan: 520, speed: { min: 60, max: 190 }, scale: { start: 0.12, end: 0 },
        alpha: { start: 0.9, end: 0 }, blendMode: 'ADD', emitting: false }).setDepth(DARK_DEPTH + 3),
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
      .setOrigin(0.5).setDepth(30);
    this.tweens.add({ targets: t, y: y - 36, alpha: { from: 1, to: 0 }, scale: { from: 1.25, to: 1 }, duration: 900, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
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

  speak({ text, cite }) {
    const side = this.goal.x > this.iago.x ? -1 : 1; // beside him, away from Desdemona, clear of the HUD
    this.bubble.setText(`${text}  — ${cite}`).setPosition(Phaser.Math.Clamp(this.iago.x + side * 190, 160, WIDTH - 160), this.iago.y - 12);
    this.tweens.killTweensOf(this.bubble);
    this.bubble.setAlpha(0);
    this.tweens.add({ targets: this.bubble, alpha: 1, duration: 250, hold: 2600, yoyo: true });
  }

  takeLantern(lt) {
    if (!lt.active) return;
    lt.glow.destroy();
    lt.destroy();
    this.revealUntil = this.time.now + TRUTH_MS;
    this.hazards.clear(); // "Ocular proof": the false things vanish
    this.cameras.main.flash(350, 190, 255, 200);
    this.burst(this.player.x, this.player.y - 30, 0xaaffbb, 22);
    this.addScore(500);
    this.popup('+500  Emilia’s truth', this.player.x, this.player.y - 70, '#b8ffc8', 20);
    sfx('pickup');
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
    if (!h.active || this.done) return;
    // A cask rolling on the floor above only grazes his head through the ledge: not a hit.
    if (h.kind === 'cask' && !h.descending && h.body.blocked.down && this.player.body.bottom - h.body.bottom > 30) return;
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
      this.loseLife();
    }
  }

  loseLife() {
    if (this.done) return;
    sfx('hit');
    this.cameras.main.shake(260, 0.014);
    this.cameras.main.flash(180, 255, 60, 60);
    this.burst(this.player.x, this.player.y - 30, 0xff4444, 20);
    // Hit-stop: freeze the world for a beat so the hit reads.
    this.physics.pause();
    this.time.delayedCall(140, () => this.physics.resume());
    if (--this.lives <= 0) {
      this.done = true;
      sfx('lose');
      this.score = this.scoreAtStart; // the stage starts over, and so does its score
      this.registry.set('score', this.score);
      this.time.delayedCall(350, () => {
        this.cameras.main.fadeOut(700);
        this.cameras.main.once('camerafadeoutcomplete', () => this.scene.restart({ stage: this.stage }));
      });
      return;
    }
    this.hazards?.clear();
    this.player.respawn(...this.data_.othello);
    this.player.play(`${this.player.sheet}-hurt`);
    if (this.route) this.resetIago();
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
    if (this.done || now - this.lastThrow < 350) return;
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
      this.iago.play('iago-t0-kneel');
      this.speak({ text: '"I bleed, sir, but not killed."', cite: '5.2' });
      this.time.delayedCall(2800, () => this.clearStage());
    }
  }

  updateIago(time, delta) {
    if (this.iagoDown) return;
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
      ia.x += Math.sign(d) * step;
      ia.setFlipX(d < 0);
      ia.anims.play('iago-t0-walk', true);
      if (Math.abs(d) < 26) this.loseLife();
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
    if (time < this.iagoBusyUntil || this.cleared) return;
    const [lo, hi] = this.iagoRange;
    if (ia.x <= lo) this.iagoDir = 1;
    if (ia.x >= hi) this.iagoDir = -1;
    ia.x = Phaser.Math.Clamp(ia.x + this.iagoDir * 42 * (delta / 1000), lo, hi);
    ia.setFlipX(this.iagoDir < 0);
    ia.anims.play('iago-t0-walk', true);
  }

  update(time, delta) {
    if (this.cleared) return;
    this.startedAt ??= time;
    const t = time - this.startedAt;
    this.creep = Math.min(1, t / (STAGE_SECONDS * 1000));
    this.jealousy = Math.min(1, (this.stage + 0.2 + this.creep * 0.7) / STAGES.length);
    if (this.green) this.green.strength = TIER_GREEN[this.data_.tier] + this.creep * 0.06;
    if (this.dark) {
      this.dark.setPosition(this.player.x, this.player.y - 30).setScale(4 + Math.sin(time / 130) * 0.04); // candle flicker
      this.iagoEyes.setPosition(this.iago.x + (this.iago.flipX ? -4 : 4), this.iago.y - 56).setAlpha(0.7 + Math.sin(time / 300) * 0.3);
    }
    const off = this.player.x - WIDTH / 2;
    for (const { img, sway } of this.layers) img.x = WIDTH / 2 - off * sway;
    const reveal = time < this.revealUntil;
    for (const l of this.ladders) {
      if (l.phantom && l.sprite?.active) {
        l.sprite.setTint(reveal ? 0xff7777 : 0xffffff).setAlpha(reveal ? 0.4 + Math.sin(time / 90) * 0.15 : 1);
      }
    }
    this.player.update(time);
    this.hazards?.update(time);
    if (this.route) {
      this.updateIago(time, delta);
      this.swords.getChildren().forEach((s) => s.active && s.y > 580 && s.disableBody(true, true));
      const onTarget = this.onTarget();
      this.beam.setPosition(this.player.x, this.player.y).setSize(onTarget ? 6 : 4, HEIGHT - this.player.y)
        .setFillStyle(onTarget ? 0xff8080 : 0xd8ffd0, onTarget ? 0.32 : 0.14);
    } else if (!this.done) this.paceIago(time, delta);
  }

  clearStage() {
    if (this.cleared || this.done) return;
    this.cleared = true;
    this.done = true;
    this.player.setVelocity(0, 0).anims.play(`${this.player.sheet}-idle`, true);
    this.hazards?.clear();
    const data = this.data_;
    // Stage 4 (the bedchamber) and stage 5 end quietly: nothing to celebrate.
    if (data.outro || data.mode === 'reversal') {
      this.cameras.main.fadeOut(1400);
    } else {
      sfx('clear');
      const secs = Math.floor((this.time.now - this.startedAt) / 1000);
      const time = Math.max(0, (data.par ?? 45) - secs) * 20;
      const lives = this.lives * 300;
      this.addScore(time + lives);
      this.burst(this.goal.x, this.goal.y - 40, 0xffd0e0, 26);
      this.scene.get('Hud').tally([['Reached Desdemona', `${secs}s`], ['Time bonus', `+${time}`], ['Lives bonus', `+${lives}`]]);
      this.time.delayedCall(2600, () => this.cameras.main.fadeOut(600));
    }
    this.cameras.main.once('camerafadeoutcomplete', () =>
      this.scene.start('Story', { stage: data.outro ? this.stage : this.stage + 1, outro: !!data.outro }));
  }
}
