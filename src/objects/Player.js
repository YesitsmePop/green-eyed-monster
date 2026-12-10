import * as Phaser from 'phaser';
import { sfx } from '../audio.js';
import { SCALE } from '../sprites.js';

const SPEED = 180;
const JUMP = -380; // apex ~80px: clears a cask, can't hop up a 100px storey without a ladder
const CLIMB = 110;
const LADDER_GRAB = 18; // how close (px) to a ladder's x you must be to grab it
// Control gets looser as jealousy grows: how fast he reaches his target speed each frame (1 = instant).
const GRIP = [0.6, 0.5, 0.42, 0.35, 0.3];
const COYOTE = 90; // ms after leaving a ledge you can still jump
const BUFFER = 130; // ms a jump press is remembered before landing
const JUMP_CUT = -240; // releasing SPACE early caps the rise: short hops (a quick tap still clears a cask)

// Othello: run, jump, climb ladders. Look depends on the stage's tier (0 noble … 4 monster).
// `reversal` = {minX, maxX} pins him to the top ledge (stage 5): no jumping, no ladders.
export default class Player extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y, ladders, tier, reversal) {
    super(scene, x, y, `othello-t${tier}`);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.sheet = `othello-t${tier}`;
    this.setOrigin(0.5, 1).setScale(SCALE).setCollideWorldBounds(true).setDepth(10);
    this.body.setSize(44, 112).setOffset(38, 30); // unscaled frame px: ~22x56 on screen, feet at the bottom
    this.ladders = ladders; // [x, top, bottom, phantom?]
    this.reversal = reversal;
    this.tier = tier;
    this.climbing = false;
    this.facing = 1;
    this.invulnUntil = 0;
    this.confusedUntil = 0;
    this.slowUntil = 0;
    this.shieldUntil = 0;
    this.throwUntil = 0;
    this.hurtUntil = 0;
    this.stepAt = 0;
    this.wasGrounded = true;
    this.groundedAt = 0;
    this.jumpPressedAt = -1e9;
    this.jumpHeld = false;
    this.jumping = false;
    this.combo = 0; // hazards cleared in the current jump
    this.revealed = () => false; // set by the scene: true while a truth lantern is lit
    this.keys = scene.input.keyboard.addKeys({
      left: 'LEFT', right: 'RIGHT', up: 'UP', down: 'DOWN',
      a: 'A', d: 'D', w: 'W', s: 'S', jump: 'SPACE',
    });
    // Soft glow around the eyes (the art already has glowing eyes; this is the bloom).
    this.eyes = tier > 0 ? scene.add.image(0, 0, 'glow').setTint(0x66ff44).setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(11).setScale(0.12 + tier * 0.05) : null;
    this.play(`${this.sheet}-idle`);
  }

  // Ladder the player can grab moving in direction v (-1 up, +1 down), or undefined.
  ladderAt(v) {
    const feet = this.y;
    return this.ladders.find((l) => {
      const [x, top, bottom] = l;
      if (l.gone || (l.phantom && this.revealed())) return false;
      return Math.abs(this.x - x) <= LADDER_GRAB &&
        (v < 0 ? feet > top && feet <= bottom + 2 : feet >= top - 2 && feet < bottom);
    });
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
    this.hurtUntil = this.scene.time.now + 350; // hold the hurt pose for a beat
    this.confusedUntil = this.slowUntil = 0;
  }

  playThrow() {
    this.throwUntil = this.scene.time.now + 380;
    this.play(`${this.sheet}-throw`, true);
  }

  anim(key, ignore = true) {
    this.anims.play(`${this.sheet}-${key}`, ignore);
  }

  update(time) {
    const k = this.keys;
    const flip = time < this.confusedUntil ? -1 : 1; // the handkerchief reverses left/right
    const slow = time < this.slowUntil ? 0.55 : 1; // a whisper in the ear drags at him
    const dir = ((k.right.isDown || k.d.isDown) - (k.left.isDown || k.a.isDown)) * flip;
    const v = (k.down.isDown || k.s.isDown) - (k.up.isDown || k.w.isDown);
    if (k.jump.isDown && !this.jumpHeld) this.jumpPressedAt = time;
    this.jumpHeld = k.jump.isDown;

    this.setTint(flip < 0 ? 0xff88ff : time < this.slowUntil ? 0x9fb4ff : 0xffffff);
    this.setAlpha(time < this.invulnUntil && time > this.shieldUntil && Math.floor(time / 90) % 2 ? 0.35 : 1);
    if (this.eyes) this.eyes.setPosition(this.x + this.facing * 4, this.y - 53).setAlpha(0.45 + Math.sin(time / 180) * 0.25);

    if (!this.reversal && !this.climbing && v) {
      const l = this.ladderAt(v);
      if (l) {
        this.setClimbing(true);
        this.ladder = l;
        this.x = l[0];
        this.climbStart = this.y;
      }
    }

    if (this.climbing) {
      const [, top, bottom] = this.ladder;
      const faded = this.ladder.phantom && !this.ladder.gone && Math.abs(this.y - this.climbStart) > 34;
      if (faded) this.scene.dissolveLadder(this.ladder); // "ocular proof" that was never there
      if (this.ladder.gone || k.jump.isDown || (v < 0 && this.y <= top) || (v > 0 && this.y >= bottom)) {
        if (!this.ladder.gone && v < 0 && this.y <= top) this.y = top;
        if (!this.ladder.gone && v > 0 && this.y >= bottom) this.y = bottom;
        this.setClimbing(false);
        this.setVelocity(0, 0);
      } else {
        this.setVelocity(0, v * CLIMB);
        this.setAngle(0);
        this.setFlipX(false);
        this.anim('climb');
        if (v) { this.anims.resume(); if (time > this.stepAt) { sfx('climb'); this.stepAt = time + 160; } } else this.anims.pause();
        return;
      }
    }

    const target = dir * SPEED * (1 + 0.05 * this.tier) * slow;
    this.setVelocityX(this.reversal && time < this.throwUntil ? 0 : Phaser.Math.Linear(this.body.velocity.x, target, GRIP[this.tier]));
    if (dir) { this.facing = dir; this.setFlipX(dir < 0); }
    const grounded = this.body.blocked.down;
    if (grounded) { this.groundedAt = time; this.jumping = false; this.combo = 0; }
    if (grounded && !this.wasGrounded) this.scene.fx?.dust.explode(5, this.x, this.y);
    this.wasGrounded = grounded;
    if (grounded && dir && time > this.stepAt) { sfx('step'); this.stepAt = time + 230; if (this.tier < 4) this.scene.fx?.dust.explode(1, this.x - this.facing * 6, this.y); }
    if (!this.reversal && time - this.jumpPressedAt < BUFFER && time - this.groundedAt < COYOTE && !this.jumping) {
      this.setVelocityY(JUMP);
      this.jumping = true;
      this.jumpPressedAt = this.groundedAt = -1e9;
      sfx('jump');
      this.scene.fx?.dust.explode(6, this.x, this.y);
    }
    if (this.jumping && !k.jump.isDown && this.body.velocity.y < JUMP_CUT) this.setVelocityY(JUMP_CUT);
    if (this.reversal) this.x = Phaser.Math.Clamp(this.x, this.reversal.minX, this.reversal.maxX);

    if (time < this.throwUntil || time < this.hurtUntil) return; // throw/hurt animation owns the sprite
    if (!grounded && !this.jumping && time - this.groundedAt < COYOTE) this.anim('run'); // coyote: still looks grounded
    else if (!grounded) this.anim('jump');
    else if (Math.abs(this.body.velocity.x) > 25) { this.anim('run'); this.anims.msPerFrame = 1000 / (9 + Math.abs(this.body.velocity.x) / 20); }
    else this.anim('idle');
  }

  destroy(fromScene) {
    this.eyes?.destroy();
    super.destroy(fromScene);
  }
}
