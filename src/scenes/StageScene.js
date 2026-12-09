import * as Phaser from 'phaser';
import { WIDTH, HEIGHT, TIER_GREEN, JEALOUS_GREEN, LIVES, WOUNDS_TO_STOP_IAGO, DEBUG } from '../config.js';
import { sfx, startMusic } from '../audio.js';
import { SCALE } from '../sprites.js';
import Player from '../objects/Player.js';
import Hazards from '../objects/Hazards.js';
import STAGES from '../data/stages/index.js';

const STAGE_SECONDS = 60; // green creeps up over this long inside a stage
const LEDGE_H = 24;
const TRUTH_MS = 9000; // how long Emilia's truth lantern reveals false ladders
const MOTE = [0xffd9a0, 0xffc080, 0x88ffaa, 0xffb060, 0x44ff55]; // ambient particle colour per tier
// Parallax layers [key suffix, scale, sway per px of player x, depth]. The scale leaves margin for the sway.
const LAYERS = [['far', 0.78, 0.02, -20], ['mid', 1.08, 0.04, -10], ['fore', 1.1, 0.07, -5]];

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
    this.startedAt = this.time.now;
    this.jealousy = 0;
    this.wounds = 0;
    this.throws = 0;
    this.revealUntil = 0;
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
    this.bubble = this.add.text(0, 0, '', { fontFamily: 'Georgia, serif', fontSize: '15px', fontStyle: 'italic', color: '#f4e8c8',
      backgroundColor: '#000000b0', padding: { x: 8, y: 4 }, align: 'center', wordWrap: { width: 300 } }).setOrigin(0.5, 1).setDepth(20).setAlpha(0);

    const top = data.platforms[data.platforms.length - 1];
    this.player = new Player(this, ...data.othello, this.ladders, data.tier,
      reversal && { minX: top[0] + 16, maxX: top[0] + top[2] - 16 });
    this.player.revealed = () => this.time.now < this.revealUntil;
    // Skip platform collisions while on a ladder so you can climb through/down them.
    this.physics.add.collider(this.player, this.platforms, null, () => !this.player.climbing);

    if (reversal) this.setupReversal();
    else {
      this.physics.add.overlap(this.player, this.goal, () => this.clearStage());
      this.hazards = new Hazards(this, data, { x: ix, y: iy - 40 });
      this.lanterns = (data.lanterns ?? []).map(([x, y]) => {
        const glow = this.add.image(x, y - 16, 'glow').setTint(0x9dffb0).setBlendMode(Phaser.BlendModes.ADD).setScale(0.7).setDepth(3);
        this.tweens.add({ targets: glow, alpha: 0.4, yoyo: true, repeat: -1, duration: 700 });
        const lt = this.physics.add.staticSprite(x, y, 'lantern').setOrigin(0.5, 1).setScale(SCALE).setDepth(3).refreshBody().play('lantern');
        lt.glow = glow;
        this.physics.add.overlap(this.player, lt, () => this.takeLantern(lt));
        return lt;
      });
    }

    // Jealousy: green vignette (grows with the tier and creeps up over the stage); stage 4 is dark but for a candle circle.
    if (data.tier > 0) this.green = this.cameras.main.filters.internal.addVignette(0.5, 0.5, 0.9, TIER_GREEN[data.tier], JEALOUS_GREEN);
    if (data.dark) this.dark = this.cameras.main.filters.internal.addVignette(0.5, 0.5, 0.5, 0.35, 0x000000);

    this.scene.launch('Hud', { s: this });
    this.events.once('shutdown', () => this.scene.stop('Hud'));
    if (DEBUG) {
      this.input.keyboard.once('keydown-N', () => this.clearStage());
      this.input.keyboard.on('keydown-K', () => this.loseLife());
    }
  }

  // Particles: dust puffs, impact bursts, and slow ambient motes that turn green with the tier.
  setupFx(data) {
    const col = MOTE[data.tier];
    this.fx = {
      dust: this.add.particles(0, 0, 'glow', { lifespan: 380, speed: { min: 15, max: 45 }, angle: { min: 195, max: 345 },
        scale: { start: 0.09, end: 0 }, alpha: { start: 0.45, end: 0 }, tint: 0xd8c8a8, emitting: false }).setDepth(9),
      burst: this.add.particles(0, 0, 'glow', { lifespan: 520, speed: { min: 60, max: 190 }, scale: { start: 0.12, end: 0 },
        alpha: { start: 0.9, end: 0 }, blendMode: 'ADD', emitting: false }).setDepth(12),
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

  // Iago's throw animation, and now and then a line from the play.
  iagoThrow() {
    const ia = this.iago;
    ia.play('iago-t0-throw').chain('iago-t0-idle');
    const lines = this.data_.taunts;
    if (lines?.length && this.throws++ % 5 === 2) this.speak(lines[Math.floor(this.throws / 5) % lines.length]);
  }

  speak({ text, cite }) {
    this.bubble.setText(`${text}  — ${cite}`).setPosition(Phaser.Math.Clamp(this.iago.x, 170, WIDTH - 170), this.iago.y - 84);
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
    sfx('pickup');
  }

  // A false ladder gives way while you are on it.
  dissolveLadder(l) {
    l.gone = true;
    this.burst(l[0], (l[1] + l[2]) / 2, 0xff8888, 18);
    this.tweens.add({ targets: l.sprite, alpha: 0, duration: 300, onComplete: () => l.sprite.destroy() });
    sfx('vanish');
  }

  // Called by Hazards when the player touches one.
  onHazard(h) {
    if (!h.active) return;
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
      this.loseLife();
    }
  }

  loseLife() {
    if (this.done) return;
    sfx('hit');
    this.cameras.main.shake(220, 0.012);
    this.cameras.main.flash(180, 255, 60, 60);
    this.burst(this.player.x, this.player.y - 30, 0xff4444, 20);
    if (--this.lives <= 0) {
      this.done = true;
      sfx('lose');
      this.cameras.main.fadeOut(600);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.restart({ stage: this.stage }));
      return;
    }
    this.hazards?.clear();
    this.player.respawn(...this.data_.othello);
    this.player.play(`${this.player.sheet}-hurt`);
    if (this.route) this.resetIago();
  }

  // ---- Stage 5: Othello at the top throws swords down at Iago, who climbs toward him. ----
  setupReversal() {
    this.swords = this.physics.add.group({ maxSize: 12 });
    this.route = [...this.data_.ladders].sort((a, b) => b[2] - a[2]); // bottom ladder first
    this.stunUntil = 0;
    this.lastThrow = 0;
    this.resetIago();
    this.physics.add.overlap(this.iago, this.swords, (ia, sw) => this.stab(sw));
    this.input.keyboard.on('keydown-SPACE', () => this.throwSword());
    if (DEBUG) this.input.keyboard.once('keydown-N', () => this.clearStage());
  }

  resetIago() {
    this.leg = 0;
    this.iago.setPosition(...this.data_.iago).setAngle(0).clearTint();
  }

  throwSword() {
    const now = this.time.now;
    if (this.done || now - this.lastThrow < 350) return;
    this.lastThrow = now;
    const f = this.player.facing;
    const s = this.swords.get(this.player.x, this.player.y - 30, 'sword');
    if (!s) return;
    s.enableBody(true, this.player.x, this.player.y - 30, true, true);
    s.setTexture('sword').setScale(SCALE).setDepth(6).setVelocity(f * 150, -160).setAngularVelocity(f * 480);
    s.body.setSize(20, 90, true);
    this.player.playThrow();
    sfx('throw');
  }

  stab(sw) {
    if (this.iagoDown || !sw.active) return;
    sw.disableBody(true, true);
    this.stunUntil = this.time.now + 900;
    this.iago.setTint(0xff4444);
    this.burst(this.iago.x, this.iago.y - 30, 0xff3030, 16);
    this.cameras.main.shake(120, 0.006);
    sfx('stab');
    if (++this.wounds >= WOUNDS_TO_STOP_IAGO) {
      this.iagoDown = true;
      this.iago.play('iago-t0-kneel');
      this.time.delayedCall(2200, () => this.clearStage());
    }
  }

  updateIago(time, delta) {
    if (this.iagoDown) return;
    const ia = this.iago;
    if (time < this.stunUntil) { ia.anims.play('iago-t0-idle', true); return; }
    ia.clearTint();
    const step = 75 * (1 - 0.08 * this.wounds) * (delta / 1000); // each wound slows him
    const L = this.route[this.leg];
    if (L) {
      if (Math.abs(ia.x - L[0]) > 3) {
        ia.x += Math.sign(L[0] - ia.x) * step;
        ia.setFlipX(L[0] < ia.x);
        ia.anims.play('iago-t0-walk', true);
      } else {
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
  }

  update(time, delta) {
    if (this.cleared) return;
    const t = time - this.startedAt;
    const creep = Math.min(1, t / (STAGE_SECONDS * 1000));
    this.jealousy = Math.min(1, (this.stage + 0.2 + creep * 0.7) / STAGES.length);
    if (this.green) this.green.strength = TIER_GREEN[this.data_.tier] + creep * 0.06;
    if (this.dark) {
      this.dark.x = this.player.x / WIDTH;
      this.dark.y = (this.player.y - 30) / HEIGHT;
      this.dark.radius = 0.5 + Math.sin(time / 130) * 0.008; // candle flicker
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
    }
  }

  clearStage() {
    if (this.cleared || this.done) return;
    this.cleared = true;
    this.done = true;
    sfx('clear');
    this.cameras.main.fadeOut(500);
    this.cameras.main.once('camerafadeoutcomplete', () =>
      this.scene.start('Story', { stage: this.data_.outro ? this.stage : this.stage + 1, outro: !!this.data_.outro }));
  }
}
