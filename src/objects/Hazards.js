import * as Phaser from 'phaser';
import { sfx } from '../audio.js';

const CASK_SPEED = 120;

// Iago's hazards (stages 1–4): pooled so nothing is created or destroyed mid-game.
// cask: rolls along a ledge, drops off the end, rolls toward the middle of the next one.
// whisper: drifts down in a wavy line. handkerchief: floats slowly; touching it flips your controls.
export default class Hazards {
  constructor(scene, data, source) {
    this.scene = scene;
    this.data = data;
    this.source = source; // {x, y}: where Iago throws from
    this.group = scene.physics.add.group({ maxSize: 40, allowGravity: false });
    scene.physics.add.collider(this.group, scene.platforms, (h, p) => this.land(h, p), (h) => h.kind === 'cask');
    scene.physics.add.overlap(scene.player, this.group, (pl, h) => scene.onHazard(h));
    this.timer = scene.time.addEvent({ delay: data.spawnEveryMs, loop: true, callback: () => this.spawn() });
  }

  land(h, plat) {
    if (h.landed) return;
    h.landed = true;
    h.dir = h.first ?? (plat.x + plat.displayWidth / 2 > h.x ? 1 : -1);
    h.first = null;
  }

  spawn() {
    const { x, y } = this.source;
    const kind = Phaser.Utils.Array.GetRandom(this.data.hazards);
    const h = this.group.get(x, y, kind);
    if (!h) return;
    this.scene.tweens.add({ targets: this.scene.iago, angle: 9, yoyo: true, duration: 110 }); // Iago's throwing motion
    h.enableBody(true, x, y, true, true);
    h.setTexture(kind).setDepth(5).setAlpha(1).setAngle(0).setVelocity(0, 0);
    h.body.setSize(h.width * 0.75, h.height * 0.75, true);
    h.kind = kind;
    h.phase = Math.random() * 6;
    h.landed = false;
    h.body.setAllowGravity(kind === 'cask');
    const awayFromGoal = x < this.scene.goal.x ? -1 : 1;
    if (kind === 'cask') {
      h.first = awayFromGoal;
      h.dir = awayFromGoal;
      h.setVelocityX(awayFromGoal * CASK_SPEED);
      sfx('cask');
    } else if (kind === 'whisper') {
      h.setVelocity(Phaser.Math.Between(-70, 70), 40);
      h.base = h.body.velocity.x;
      sfx('whisper');
    } else {
      h.setVelocity(0, 38);
      sfx('cloth');
    }
  }

  clear() {
    this.group.getChildren().forEach((h) => h.active && h.disableBody(true, true));
  }

  update(time) {
    this.group.getChildren().forEach((h) => {
      if (!h.active) return;
      if (h.kind === 'cask') {
        if (!h.body.blocked.down) h.landed = false;
        else h.setVelocityX(h.dir * CASK_SPEED);
        h.angle += h.dir * 6;
      } else if (h.kind === 'whisper') {
        h.setVelocityX(h.base + Math.sin(time / 220 + h.phase) * 90);
        h.setAlpha(0.7 + Math.sin(time / 120 + h.phase) * 0.3);
      } else {
        h.setVelocityX(Math.sin(time / 500 + h.phase) * 55);
        h.angle = Math.sin(time / 500 + h.phase) * 25;
      }
      if (h.y > 580 || h.x < -50 || h.x > 1010) h.disableBody(true, true);
    });
  }
}
