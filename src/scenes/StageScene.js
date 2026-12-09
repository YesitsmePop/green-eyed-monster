import * as Phaser from 'phaser';
import { WIDTH, FONT, TIER_GREEN, JEALOUS_GREEN } from '../config.js';
import Player from '../objects/Player.js';
import STAGES from '../data/stages/index.js';

const LIVES = 3;

// Plays one stage. Rules live here; content (layout, hazards, tier) lives in src/data/stages/.
export default class StageScene extends Phaser.Scene {
  constructor() {
    super('Stage');
  }

  create({ stage }) {
    this.stage = stage;
    this.lives = LIVES;
    this.done = false;
    const data = (this.data_ = STAGES[stage]);

    this.platforms = this.physics.add.staticGroup();
    for (const [x, y, w] of data.platforms) {
      const p = this.add.tileSprite(x, y, w, 16, 'platform').setOrigin(0, 0);
      this.platforms.add(p);
      // One-way: land from above, pass through from below/sides (so ladders and jumping up work).
      Object.assign(p.body.checkCollision, { down: false, left: false, right: false });
    }
    for (const [x, top, bottom] of data.ladders) {
      this.add.tileSprite(x, top, 24, bottom - top, 'ladder').setOrigin(0.5, 0);
    }

    // Positions are feet positions, so characters stand on the platform at that y.
    this.goal = this.physics.add.staticImage(...data.desdemona, 'desdemona').setOrigin(0.5, 1).refreshBody();
    this.add.image(...data.iago, 'iago').setOrigin(0.5, 1);
    this.player = new Player(this, ...data.othello, data.ladders);
    // Skip platform collisions while on a ladder so you can climb through/down them.
    this.physics.add.collider(this.player, this.platforms, null, () => !this.player.climbing);

    if (data.mode === 'climb') {
      this.physics.add.overlap(this.player, this.goal, () => this.clearStage());
    }

    if (data.tier > 0) {
      this.cameras.main.filters.internal.addVignette(0.5, 0.5, 0.9, TIER_GREEN[data.tier], JEALOUS_GREEN);
    }

    this.hud = this.add.text(16, 12, '', { ...FONT, fontSize: '18px' });
    this.updateHud();
    // Debug keys until hazards (day 3) and the stage-5 reversal (day 6) exist.
    this.input.keyboard.once('keydown-N', () => this.clearStage());
    this.input.keyboard.on('keydown-K', () => this.loseLife());
  }

  updateHud() {
    this.hud.setText(`${this.data_.title}   Lives: ${this.lives}   (debug: N skip, K lose life)`);
  }

  // Hazards call this when they hit the player.
  loseLife() {
    if (this.done) return;
    if (--this.lives <= 0) {
      this.done = true;
      return this.scene.restart({ stage: this.stage });
    }
    const [x, y] = this.data_.othello;
    this.player.setClimbing(false);
    this.player.setPosition(x, y).setVelocity(0, 0);
    this.updateHud();
  }

  update() {
    this.player.update();
  }

  clearStage() {
    if (this.done) return;
    this.done = true;
    this.scene.start('Story', { stage: this.stage + 1 });
  }
}
