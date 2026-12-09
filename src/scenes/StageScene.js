import * as Phaser from 'phaser';
import { WIDTH, HEIGHT, TIER_GREEN, JEALOUS_GREEN, LIVES, WOUNDS_TO_STOP_IAGO, DEBUG } from '../config.js';
import { sfx, startMusic } from '../audio.js';
import Player from '../objects/Player.js';
import Hazards from '../objects/Hazards.js';
import STAGES from '../data/stages/index.js';

const STAGE_SECONDS = 60; // green creeps up over this long inside a stage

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
    const data = (this.data_ = STAGES[stage]);
    const reversal = data.mode === 'reversal';
    startMusic(data.tier);
    this.cameras.main.fadeIn(500);

    this.add.image(WIDTH / 2, HEIGHT / 2, `bg-${stage}`).setDepth(-10);
    this.platforms = this.physics.add.staticGroup();
    for (const [x, y, w] of data.platforms) {
      const p = this.add.tileSprite(x, y, w, 16, 'platform').setOrigin(0, 0).setDepth(2);
      this.platforms.add(p);
      // One-way: land from above, pass through from below/sides (so ladders and jumping up work).
      Object.assign(p.body.checkCollision, { down: false, left: false, right: false });
    }
    for (const [x, top, bottom] of data.ladders) {
      this.add.tileSprite(x, top, 24, bottom - top, 'ladder').setOrigin(0.5, 0).setDepth(1);
    }

    // Positions are feet positions, so characters stand on the platform at that y.
    const [dx, dy] = data.desdemona;
    if (reversal) {
      this.goal = { x: dx };
      this.add.image(dx, dy, 'desdemona-dead').setOrigin(0.5, 1).setDepth(3);
    } else {
      this.goal = this.physics.add.staticImage(dx, dy, 'desdemona').setOrigin(0.5, 1).setDepth(3).refreshBody();
      this.tweens.add({ targets: this.goal, y: dy - 3, yoyo: true, repeat: -1, duration: 900 });
    }
    const [ix, iy] = data.iago;
    this.iago = this.physics.add.sprite(ix, iy, 'iago').setOrigin(0.5, 1).setDepth(4);
    this.iago.body.setAllowGravity(false).setImmovable(true).setSize(22, 56).setOffset(9, 8);
    this.iago.setFlipX(ix > dx);

    const top = data.platforms[data.platforms.length - 1];
    this.player = new Player(this, ...data.othello, reversal ? [] : data.ladders, data.tier,
      reversal && { minX: top[0] + 16, maxX: top[0] + top[2] - 16 });
    // Skip platform collisions while on a ladder so you can climb through/down them.
    this.physics.add.collider(this.player, this.platforms, null, () => !this.player.climbing);

    if (reversal) this.setupReversal();
    else {
      this.physics.add.overlap(this.player, this.goal, () => this.clearStage());
      this.hazards = new Hazards(this, data, { x: ix, y: iy - 40 });
    }

    // Jealousy: green vignette (grows with the tier and creeps up over the stage); stage 4 is dark but for a candle circle.
    if (data.tier > 0) this.green = this.cameras.main.filters.internal.addVignette(0.5, 0.5, 0.9, TIER_GREEN[data.tier], JEALOUS_GREEN);
    if (data.dark) this.dark = this.cameras.main.filters.internal.addVignette(0.5, 0.5, 0.3, 0.5, 0x000000);

    this.scene.launch('Hud', { s: this });
    this.events.once('shutdown', () => this.scene.stop('Hud'));
    if (DEBUG) {
      this.input.keyboard.once('keydown-N', () => this.clearStage());
      this.input.keyboard.on('keydown-K', () => this.loseLife());
    }
  }

  // Called by Hazards when the player touches one.
  onHazard(h) {
    if (!h.active) return;
    if (h.kind === 'handkerchief') {
      h.disableBody(true, true);
      this.player.confuse(2000);
    } else if (this.time.now >= this.player.invulnUntil) {
      this.loseLife();
    }
  }

  loseLife() {
    if (this.done) return;
    sfx('hit');
    this.cameras.main.shake(220, 0.012);
    if (--this.lives <= 0) {
      this.done = true;
      sfx('lose');
      this.cameras.main.fadeOut(600);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.restart({ stage: this.stage }));
      return;
    }
    this.hazards?.clear();
    this.player.respawn(...this.data_.othello);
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
    s.setTexture('sword').setDepth(6).setVelocity(f * 150, -160).setAngularVelocity(f * 480);
    s.body.setSize(12, 40, true);
    sfx('throw');
  }

  stab(sw) {
    if (this.iagoDown || !sw.active) return;
    sw.disableBody(true, true);
    this.stunUntil = this.time.now + 900;
    this.iago.setTint(0xff4444);
    this.cameras.main.shake(120, 0.006);
    sfx('stab');
    if (++this.wounds >= WOUNDS_TO_STOP_IAGO) {
      this.iagoDown = true;
      this.tweens.add({ targets: this.iago, angle: this.iago.flipX ? -90 : 90, duration: 700 });
      this.time.delayedCall(2200, () => this.clearStage());
    }
  }

  updateIago(time, delta) {
    if (this.iagoDown) return;
    const ia = this.iago;
    if (time < this.stunUntil) return;
    ia.clearTint();
    const step = 75 * (1 - 0.08 * this.wounds) * (delta / 1000); // each wound slows him
    const L = this.route[this.leg];
    if (L) {
      if (Math.abs(ia.x - L[0]) > 3) {
        ia.x += Math.sign(L[0] - ia.x) * step;
        ia.setFlipX(L[0] < ia.x);
      } else {
        ia.y -= step * 0.9;
        if (ia.y <= L[1]) { ia.y = L[1]; this.leg++; }
      }
    } else {
      const d = this.player.x - ia.x;
      ia.x += Math.sign(d) * step;
      ia.setFlipX(d < 0);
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
      this.dark.radius = 0.3 + Math.sin(time / 130) * 0.008; // candle flicker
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
