import * as Phaser from 'phaser';
import { sfx } from '../audio.js';

const CASK_SPEED = 120;
const DESCEND = 120; // px/s a cask slides down a ladder
const HALO = { cask: 0xffb070, whisper: 0x9fb4ff, handkerchief: 0xffa0d0 }; // glow that keeps hazards readable in the dark

// Iago's hazards (stages 1–4): pooled so nothing is created or destroyed mid-game.
// cask: rolls along a ledge, sometimes takes a ladder down, drops off the end, rolls toward the middle of the next one.
// whisper: drifts down in a wavy line. handkerchief: floats slowly; touching it flips your controls.
export default class Hazards {
  constructor(scene, data) {
    this.scene = scene;
    this.data = data;
    this.floorY = Math.max(...data.platforms.map((p) => p[1])); // bottom floor
    this.group = scene.physics.add.group({ maxSize: 40, allowGravity: false });
    scene.physics.add.collider(this.group, scene.platforms, (h, p) => this.land(h, p), (h) => h.kind === 'cask' && !h.descending);
    scene.physics.add.overlap(scene.player, this.group, (pl, h) => scene.onHazard(h));
    this.queue(1600); // a moment to get your bearings
  }

  // Throws get quicker as the stage goes on (scene.creep: 0 → 1 over the stage).
  queue(ms) {
    this.timer = this.scene.time.delayedCall(ms, () => {
      if (this.stopped) return;
      if (!this.scene.done && !this.scene.dying) this.scene.iagoWindup(() => this.spawn());
      this.queue(this.data.spawnEveryMs * (1 - 0.35 * this.scene.creep));
    });
  }

  land(h, plat) {
    if (h.landed) return;
    h.landed = true;
    if (plat === h.plat) return; // the squash shrinks the body, so it "re-lands" on the same ledge: keep rolling the same way
    h.plat = plat;
    h.dir = h.first ?? (plat.x + plat.displayWidth / 2 > h.x ? 1 : -1);
    h.first = null;
    if (h.body.velocity.y > 200) { // a heavy landing: dust and a squash
      this.scene.fx.dust.explode(7, h.x, h.body.bottom);
      this.scene.tweens.killTweensOf(h);
      h.setScale(0.6, 0.4);
      this.scene.tweens.add({ targets: h, scaleX: 0.5, scaleY: 0.5, duration: 160, ease: 'Back.easeOut' });
    }
  }

  spawn() {
    const { x } = this.scene.iago;
    const y = this.scene.iago.y - 40;
    const kind = Phaser.Utils.Array.GetRandom(this.data.hazards);
    const h = this.group.get(x, y, kind);
    if (!h) return;
    h.enableBody(true, x, y, true, true);
    this.scene.tweens.killTweensOf(h); // a pooled cask may still be mid-squash
    h.anims.stop();
    h.setTexture(kind).setScale(0.5).setDepth(this.scene.dark ? 16 : 5).setAlpha(1).setAngle(0).setVelocity(0, 0);
    if (this.scene.anims.exists(kind)) h.play(kind);
    h.body.setSize(h.width * 0.6, h.height * 0.6, true);
    h.kind = kind;
    h.phase = Math.random() * 6;
    h.landed = h.scored = false;
    h.descending = h.lastLadder = h.plat = null;
    h.body.setAllowGravity(kind === 'cask');
    if (this.scene.dark) {
      h.halo ??= this.scene.add.image(x, y, 'glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(15);
      h.halo.setTint(HALO[kind]).setScale(0.55).setAlpha(0.55);
      h.setTint(0x9a9a9a);
    }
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

  // No more throws (the stage is ending).
  stop() {
    this.stopped = true;
    this.timer?.remove();
  }

  // Remove every hazard; poof = with a little puff each, so it reads as them vanishing.
  clear(poof = false) {
    this.group.getChildren().forEach((h) => {
      if (!h.active) return;
      if (poof) this.scene.burst(h.x, h.y, HALO[h.kind], 6);
      h.disableBody(true, true);
    });
  }

  // A real ladder whose top the cask is rolling across right now.
  ladderUnder(h) {
    return this.scene.ladders.find((l) => !l.phantom && !l.gone && Math.abs(l[1] - h.body.bottom) < 6 && Math.abs(l[0] - h.x) < 5);
  }

  updateCask(h) {
    const p = this.scene.player;
    const L = h.descending;
    if (L) {
      if (this.scene.time.now < h.teeterUntil) { h.angle = Math.sin(this.scene.time.now / 25) * 14; return; } // the tell: it teeters at the top
      if (h.body.velocity.y === 0) h.setVelocity(0, DESCEND);
      h.angle = Math.sin(h.y / 8) * 8;
      if (h.body.bottom >= L[2] - 8) { // let the floor below catch it, then roll off in a random direction
        h.descending = null;
        h.body.setAllowGravity(true);
        h.first = Math.random() < 0.5 ? -1 : 1;
      }
      return;
    }
    if (!h.body.blocked.down) { h.landed = false; h.angle += h.dir * 6; return; }
    if ((h.x < 14 && h.dir < 0) || (h.x > 946 && h.dir > 0)) { // the citadel wall: bounce back, or burst on the ground floor
      if (h.body.bottom < this.floorY - 4) h.dir = -h.dir;
      else { this.scene.burst(h.x, h.y, 0x9a2030, 12); h.disableBody(true, true); return; }
    }
    h.setVelocityX(h.dir * CASK_SPEED);
    h.angle += h.dir * 6;
    const l = this.ladderUnder(h);
    if (l && l !== h.lastLadder) {
      h.lastLadder = l;
      const below = p.y > l[1] + 20 && Math.abs(p.x - l[0]) < 260; // Iago aims for you
      if (Math.random() < (this.data.ladderChance ?? 0.3) * (below ? 1.6 : 0.6)) {
        h.descending = l;
        h.teeterUntil = this.scene.time.now + 260;
        h.x = l[0];
        h.setVelocity(0, 0);
        h.body.setAllowGravity(false);
      }
    }
    // Jumped clean over it: points, more for several in one leap.
    if (!h.scored && p.jumping && Math.abs(p.x - h.x) < 18 && p.body.bottom <= h.body.top + 4 && h.body.top - p.body.bottom < 90) {
      h.scored = true;
      this.scene.jumpedHazard(h);
    }
  }

  update(time) {
    this.group.getChildren().forEach((h) => {
      h.halo?.setVisible(h.active);
      if (!h.active) return;
      if (h.kind === 'cask') this.updateCask(h);
      else if (h.kind === 'whisper') {
        h.setVelocityX(h.base + Math.sin(time / 220 + h.phase) * 90);
        h.setAlpha(0.7 + Math.sin(time / 120 + h.phase) * 0.3);
      } else {
        h.setVelocityX(Math.sin(time / 500 + h.phase) * 55);
        h.angle = Math.sin(time / 500 + h.phase) * 25;
      }
      h.halo?.setPosition(h.x, h.y);
      if (h.y > 580 || h.x < -50 || h.x > 1010) h.disableBody(true, true);
    });
  }
}
