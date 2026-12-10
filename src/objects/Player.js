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
const UP_GRAB_MARGIN = 8; // feet must be this far below a ladder's top to grab it going up (no re-grab at the top)

// Othello: run, jump, climb ladders. Look depends on the stage's tier (0 noble … 4 monster).
// `reversal` = {minX, maxX} pins him to the top ledge (stage 5): no jumping, no ladders.
// Feet are exactly at this.y (body bottom == sprite bottom), so ladder and floor maths use this.y.
export default class Player extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y, ladders, tier, reversal) {
    super(scene, x, y, `othello-t${tier}`);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.sheet = `othello-t${tier}`;
    this.setOrigin(0.5, 1).setScale(SCALE).setCollideWorldBounds(true).setDepth(10);
    this.body.setSize(44, 112).setOffset(38, 32); // unscaled frame px: ~22x56 on screen, body bottom = sprite bottom
    this.ladders = ladders; // [x, top, bottom, phantom?]
    this.reversal = reversal;
    this.tier = tier;
    this.climbing = false;
    this.ladder = null;
    this.upLatch = false; // set on topping out: Up must be released before another up-grab
    this.locked = false; // a cutscene drives him: no input
    this.autoDir = 0; // walk direction while locked
    this.facing = 1;
    this.invulnUntil = 0;
    this.confusedUntil = 0;
    this.slowUntil = 0;
    this.throwUntil = 0;
    this.hurtUntil = 0;
    this.stepAt = 0;
    this.wasGrounded = true;
    this.groundedAt = 0;
    this.jumpPressedAt = -1e9;
    this.jumpHeld = false;
    this.jumping = false;
    this.fallFrom = y; // highest point of the current fall, for landing weight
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

  get grounded() {
    return this.body.blocked.down;
  }

  // Ladder he can grab moving in direction v (-1 up, +1 down), or undefined.
  ladderAt(v) {
    const feet = this.y;
    return this.ladders.find((l) => {
      const [x, top, bottom] = l;
      if (l.gone || (l.phantom && this.revealed()) || Math.abs(this.x - x) > LADDER_GRAB) return false;
      if (v < 0) return feet > top + UP_GRAB_MARGIN && feet <= bottom + 2;
      return this.grounded && Math.abs(feet - top) <= 6; // going down: only from standing on its top
    });
  }

  startClimb(l) {
    this.climbing = true;
    this.ladder = l;
    this.body.setAllowGravity(false);
    this.setVelocity(0, 0);
    this.x = l[0];
    this.climbStart = this.y;
    this.jumping = false;
  }

  // Leave the ladder. feet: snap to this y (top or bottom) or leave where he is (let go mid-ladder).
  endClimb(feet) {
    this.climbing = false;
    this.ladder = null;
    this.body.setAllowGravity(true);
    this.anims.resume();
    if (feet !== undefined) { this.y = feet; this.setVelocity(0, 0); }
    this.fallFrom = this.y;
  }

  confuse(ms) {
    this.confusedUntil = this.scene.time.now + ms;
    sfx('confuse');
  }

  respawn(x, y) {
    if (this.climbing) this.endClimb();
    this.scene.tweens.killTweensOf(this);
    this.setPosition(x, y).setVelocity(0, 0).setAngle(0).setScale(SCALE);
    this.body.setAllowGravity(true);
    this.body.enable = true;
    this.invulnUntil = this.scene.time.now + 1800;
    this.confusedUntil = this.slowUntil = 0;
    this.upLatch = true;
    this.fallFrom = y;
  }

  playThrow() {
    this.throwUntil = this.scene.time.now + 380;
    this.play(`${this.sheet}-throw`, true);
  }

  anim(key, ignore = true) {
    this.anims.play(`${this.sheet}-${key}`, ignore);
  }

  // Squash and stretch: a quick scale pulse that settles back.
  squash(sx, sy, ms = 140) {
    this.scene.tweens.killTweensOf(this, ['scaleX', 'scaleY']);
    this.setScale(SCALE * sx, SCALE * sy);
    this.scene.tweens.add({ targets: this, scaleX: SCALE, scaleY: SCALE, duration: ms, ease: 'Back.easeOut' });
  }

  readInput(time) {
    const k = this.keys;
    if (this.locked) return { dir: this.autoDir, v: 0, jumpDown: false };
    const flip = time < this.confusedUntil ? -1 : 1; // the handkerchief reverses left/right
    const dir = ((k.right.isDown || k.d.isDown) - (k.left.isDown || k.a.isDown)) * flip;
    const v = (k.down.isDown || k.s.isDown) - (k.up.isDown || k.w.isDown);
    return { dir, v, jumpDown: k.jump.isDown };
  }

  // Grip is tuned per 60 Hz frame; scale it so 144 Hz monitors and 60 Hz Chromebooks feel the same.
  grip(delta) {
    return 1 - Math.pow(1 - GRIP[this.tier], delta / 16.667);
  }

  update(time, delta = 16.667) {
    const { dir, v, jumpDown } = this.readInput(time);
    const pressed = jumpDown && !this.jumpHeld;
    if (pressed) this.jumpPressedAt = time;
    this.jumpHeld = jumpDown;
    if (v >= 0) this.upLatch = false;

    const confused = time < this.confusedUntil, slowed = time < this.slowUntil;
    this.setTint(confused ? 0xff88ff : slowed ? 0x9fb4ff : 0xffffff);
    this.setAlpha(time < this.invulnUntil && !this.locked && Math.floor(time / 90) % 2 ? 0.35 : 1);
    if (this.eyes) this.eyes.setPosition(this.x + this.facing * 4, this.y - 53).setAlpha(0.45 + Math.sin(time / 180) * 0.25);
    if (this.reversal) return this.updateTop(time, dir, delta);

    if (!this.climbing && v && !(v < 0 && this.upLatch)) {
      const l = this.ladderAt(v);
      if (l) this.startClimb(l);
    }
    if (this.climbing && this.updateClimb(time, dir, v, pressed)) return;

    const slow = slowed ? 0.55 : 1; // a whisper in the ear drags at him
    const target = dir * SPEED * (1 + 0.05 * this.tier) * slow;
    this.setVelocityX(Phaser.Math.Linear(this.body.velocity.x, target, this.grip(delta)));
    if (dir) { this.facing = dir; this.setFlipX(dir < 0); }
    const grounded = this.grounded;
    if (!grounded) this.fallFrom = Math.min(this.fallFrom, this.y);
    if (grounded) {
      if (!this.wasGrounded) this.land();
      this.groundedAt = time;
      this.jumping = false;
      this.combo = 0;
      this.fallFrom = this.y;
    }
    this.wasGrounded = grounded;
    if (grounded && dir && time > this.stepAt) { sfx('step'); this.stepAt = time + 230; if (this.tier < 4) this.scene.fx?.dust.explode(1, this.x - this.facing * 6, this.y); }
    if (!this.locked && time - this.jumpPressedAt < BUFFER && time - this.groundedAt < COYOTE && !this.jumping) {
      this.setVelocityY(JUMP);
      this.jumping = true;
      this.jumpPressedAt = this.groundedAt = -1e9;
      sfx('jump');
      this.squash(0.8, 1.2);
      this.scene.fx?.dust.explode(6, this.x, this.y);
    }
    if (this.jumping && !jumpDown && this.body.velocity.y < JUMP_CUT) this.setVelocityY(JUMP_CUT);

    if (time < this.throwUntil || time < this.hurtUntil) return; // throw/hurt animation owns the sprite
    if (!grounded && !this.jumping && time - this.groundedAt < COYOTE) this.anim('run'); // coyote: still looks grounded
    else if (!grounded) this.anim('jump');
    else if (Math.abs(this.body.velocity.x) > 25) { this.anim('run'); this.anims.msPerFrame = 1000 / (9 + Math.abs(this.body.velocity.x) / 20); }
    else this.anim('idle');
  }

  land() {
    const drop = this.y - this.fallFrom;
    this.scene.fx?.dust.explode(drop > 60 ? 10 : 5, this.x, this.y);
    if (drop > 20) this.squash(1.25, 0.78, 180);
    if (drop > 90) { this.scene.cameras.main.shake(90, 0.004); sfx('thud'); }
  }

  // On a ladder. Returns true while he stays on it.
  updateClimb(time, dir, v, pressed) {
    const l = this.ladder;
    const [, top, bottom] = l;
    if (l.phantom && !l.gone && Math.abs(this.y - this.climbStart) > 34) this.scene.dissolveLadder(l); // "ocular proof" that was never there
    if (l.gone) { this.endClimb(); return false; } // nothing to hold: he falls, and can steer
    if (pressed) { // hop off sideways (or just let go)
      this.endClimb();
      if (dir) { this.facing = dir; this.setFlipX(dir < 0); this.setVelocity(dir * SPEED * 0.7, -200); }
      return false;
    }
    if (v < 0 && this.y - CLIMB / 60 <= top) { this.endClimb(top); this.upLatch = true; return false; } // topped out: stand on the ledge
    if (v > 0 && this.y + CLIMB / 60 >= bottom) { this.endClimb(bottom); return false; }
    if (dir && !v && this.y >= bottom - 4) { this.endClimb(bottom); return false; } // step off at the foot
    this.setVelocity(0, v * CLIMB);
    this.setAngle(0).setFlipX(false);
    this.anim('climb');
    if (v) { this.anims.resume(); if (time > this.stepAt) { sfx('climb'); this.stepAt = time + 160; } } else this.anims.pause();
    return true;
  }

  // Stage 5: pinned to the top ledge, left/right only.
  updateTop(time, dir, delta) {
    const target = dir * SPEED * 1.1;
    this.setVelocityX(time < this.throwUntil ? 0 : Phaser.Math.Linear(this.body.velocity.x, target, this.grip(delta)));
    if (dir) { this.facing = dir; this.setFlipX(dir < 0); }
    this.x = Phaser.Math.Clamp(this.x, this.reversal.minX, this.reversal.maxX);
    if (time < this.throwUntil || time < this.hurtUntil) return;
    if (Math.abs(this.body.velocity.x) > 25) this.anim('run'); else this.anim('idle');
  }

  destroy(fromScene) {
    this.eyes?.destroy();
    super.destroy(fromScene);
  }
}
