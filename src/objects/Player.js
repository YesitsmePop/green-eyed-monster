import * as Phaser from 'phaser';
import { sfx } from '../audio.js';

const SPEED = 180;
const JUMP = -380; // apex ~80px: clears a cask, can't hop up a 100px storey without a ladder
const CLIMB = 110;
const LADDER_GRAB = 14; // how close (px) to a ladder's x you must be to grab it

// Othello: run, jump, climb ladders. Look depends on the stage's tier (0 noble … 4 monster).
// `reversal` = {minX, maxX} pins him to the top ledge (stage 5): no jumping, no ladders.
export default class Player extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y, ladders, tier, reversal) {
    super(scene, x, y, `othello-t${tier}`);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setOrigin(0.5, 1).setCollideWorldBounds(true).setDepth(10);
    this.body.setSize(22, 56).setOffset(9, 8);
    this.ladders = ladders;
    this.reversal = reversal;
    this.climbing = false;
    this.facing = 1;
    this.invulnUntil = 0;
    this.confusedUntil = 0;
    this.stepAt = 0;
    this.keys = scene.input.keyboard.addKeys({
      left: 'LEFT', right: 'RIGHT', up: 'UP', down: 'DOWN',
      a: 'A', d: 'D', w: 'W', s: 'S', jump: 'SPACE',
    });
    // Glowing eyes (additive halo), stronger each tier.
    this.eyes = tier > 0 ? scene.add.image(0, 0, 'glow').setTint(0x66ff44).setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(11).setScale(0.25 + tier * 0.12) : null;
    this.tier = tier;
  }

  // Ladder the player can grab moving in direction v (-1 up, +1 down), or undefined.
  ladderAt(v) {
    const feet = this.y;
    return this.ladders.find(([x, top, bottom]) =>
      Math.abs(this.x - x) <= LADDER_GRAB &&
      (v < 0 ? feet > top && feet <= bottom + 2 : feet >= top - 2 && feet < bottom));
  }

  setClimbing(on) {
    this.climbing = on;
    this.body.setAllowGravity(!on);
  }

  confuse(ms) {
    this.confusedUntil = this.scene.time.now + ms;
    sfx('confuse');
  }

  respawn(x, y) {
    this.setClimbing(false);
    this.setPosition(x, y).setVelocity(0, 0);
    this.invulnUntil = this.scene.time.now + 1800;
    this.confusedUntil = 0;
  }

  update(time) {
    const k = this.keys;
    const flip = time < this.confusedUntil ? -1 : 1; // the handkerchief reverses left/right
    const dir = ((k.right.isDown || k.d.isDown) - (k.left.isDown || k.a.isDown)) * flip;
    const v = (k.down.isDown || k.s.isDown) - (k.up.isDown || k.w.isDown);

    this.setTint(flip < 0 ? 0xff88ff : 0xffffff);
    this.setAlpha(time < this.invulnUntil && Math.floor(time / 90) % 2 ? 0.35 : 1);
    if (this.eyes) this.eyes.setPosition(this.x + this.facing * 3, this.y - 50).setAlpha(0.7 + Math.sin(time / 180) * 0.3);

    if (!this.reversal && !this.climbing && v) {
      const l = this.ladderAt(v);
      if (l) {
        this.setClimbing(true);
        this.ladder = l;
        this.x = l[0];
      }
    }

    if (this.climbing) {
      const [, top, bottom] = this.ladder;
      if (k.jump.isDown || (v < 0 && this.y <= top) || (v > 0 && this.y >= bottom)) {
        if (v < 0 && this.y <= top) this.y = top;
        if (v > 0 && this.y >= bottom) this.y = bottom;
        this.setClimbing(false);
        this.setVelocity(0, 0);
      } else {
        this.setVelocity(0, v * CLIMB);
        this.setAngle(0);
        if (v && time > this.stepAt) { sfx('climb'); this.stepAt = time + 160; }
      }
      return;
    }

    this.setVelocityX(dir * SPEED);
    if (dir) { this.facing = dir; this.setFlipX(dir < 0); }
    const grounded = this.body.blocked.down;
    this.setAngle(grounded && dir ? Math.sin(time / 70) * 4 : 0); // run sway
    if (grounded && dir && time > this.stepAt) { sfx('step'); this.stepAt = time + 230; }
    if (!this.reversal && k.jump.isDown && grounded) { this.setVelocityY(JUMP); sfx('jump'); }
    if (this.reversal) this.x = Phaser.Math.Clamp(this.x, this.reversal.minX, this.reversal.maxX);
  }

  destroy(fromScene) {
    this.eyes?.destroy();
    super.destroy(fromScene);
  }
}
