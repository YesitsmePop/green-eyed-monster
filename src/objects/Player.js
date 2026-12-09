import * as Phaser from 'phaser';

const SPEED = 180;
const JUMP = -430;

// Othello: run left/right, jump when standing on something.
export default class Player extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y) {
    super(scene, x, y, 'othello');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setOrigin(0.5, 1).setCollideWorldBounds(true);
    const k = scene.input.keyboard;
    this.keys = k.addKeys({ left: 'LEFT', right: 'RIGHT', a: 'A', d: 'D', jump: 'SPACE' });
  }

  update() {
    const { left, right, a, d, jump } = this.keys;
    const dir = (right.isDown || d.isDown) - (left.isDown || a.isDown);
    this.setVelocityX(dir * SPEED);
    if (jump.isDown && this.body.blocked.down) this.setVelocityY(JUMP);
  }
}
