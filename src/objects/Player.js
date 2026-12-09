import * as Phaser from 'phaser';

const SPEED = 180;
const JUMP = -430;
const CLIMB = 110;
const LADDER_GRAB = 14; // how close (px) to a ladder's x you must be to grab it

// Othello: run, jump, climb ladders. `ladders` is the stage's [x, top, bottom] list.
export default class Player extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y, ladders) {
    super(scene, x, y, 'othello');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setOrigin(0.5, 1).setCollideWorldBounds(true);
    this.ladders = ladders;
    this.climbing = false;
    this.keys = scene.input.keyboard.addKeys({
      left: 'LEFT', right: 'RIGHT', up: 'UP', down: 'DOWN',
      a: 'A', d: 'D', w: 'W', s: 'S', jump: 'SPACE',
    });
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

  update() {
    const k = this.keys;
    const dir = (k.right.isDown || k.d.isDown) - (k.left.isDown || k.a.isDown);
    const v = (k.down.isDown || k.s.isDown) - (k.up.isDown || k.w.isDown);

    if (!this.climbing && v) {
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
      }
      return;
    }

    this.setVelocityX(dir * SPEED);
    if (k.jump.isDown && this.body.blocked.down) this.setVelocityY(JUMP);
  }
}
