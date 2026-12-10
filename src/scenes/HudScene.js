import * as Phaser from 'phaser';
import { WIDTH, HEIGHT, FONT, JEALOUS_GREEN, LIVES, WOUNDS_TO_STOP_IAGO } from '../config.js';
import { sfx } from '../audio.js';

const SHADOW = { stroke: '#000000', strokeThickness: 4 };

// Overlay drawn above StageScene on its own camera, so the stage's darkness/green filters (and its zoom) don't touch it.
export default class HudScene extends Phaser.Scene {
  constructor() {
    super('Hud');
  }

  create({ s }) {
    this.s = s;
    const d = s.data_;
    const rev = d.mode === 'reversal';
    this.add.rectangle(0, 0, WIDTH, 62, 0x000000, 0.35).setOrigin(0);
    this.add.text(16, 8, `${s.stage + 1}. ${d.title}`, { ...FONT, fontSize: '18px', ...SHADOW });
    this.hearts = Array.from({ length: LIVES }, (_, i) => this.add.image(26 + i * 26, 44, 'heart').setScale(1.1));
    this.roses = null;
    if (s.roses?.length) {
      this.add.image(WIDTH / 2 - 26, 46, 'rose').setScale(0.8);
      this.roses = this.add.text(WIDTH / 2 - 12, 46, '', { ...FONT, fontSize: '18px', color: '#ffb8c8', ...SHADOW }).setOrigin(0, 0.5);
    }
    this.add.text(WIDTH - 216, 8, 'JEALOUSY', { ...FONT, fontSize: '13px', color: '#8fe08f', ...SHADOW });
    this.bar = this.add.graphics();
    this.score = this.add.text(WIDTH - 16, 40, '', { ...FONT, fontSize: '18px', color: '#ffe8a0', ...SHADOW }).setOrigin(1, 0);
    this.shown = s.score;
    this.status = this.add.text(WIDTH / 2, 14, '', { ...FONT, fontSize: '18px', color: '#ffb0ff', ...SHADOW }).setOrigin(0.5, 0);
    const hint = this.add.text(WIDTH / 2, 522, rev ? 'SPACE drop sword   ← → move   ESC pause   M mute' : '← → move   ↑ ↓ climb   SPACE jump (hold = higher)   ESC pause   M mute',
      { ...FONT, fontSize: '14px', ...SHADOW }).setOrigin(0.5);
    this.tweens.add({ targets: hint, alpha: 0, delay: 9000, duration: 1500 });
    this.banner(`Stage ${s.stage + 1}`, d.title, rev ? 'He will not stop. Drop your swords on him.' : 'Climb to Desdemona');
  }

  // Big centred title that sweeps in, holds, and sweeps out.
  banner(small, big, sub) {
    const y = HEIGHT / 2 - 40;
    const band = this.add.rectangle(WIDTH / 2, y + 22, WIDTH, 120, 0x000000, 0.55).setScale(1, 0);
    const parts = [
      this.add.text(WIDTH / 2, y - 22, small.toUpperCase(), { ...FONT, fontSize: '16px', color: '#b8b2a0' }).setOrigin(0.5),
      this.add.text(WIDTH / 2, y + 14, big, { ...FONT, fontSize: '44px', color: '#f4ecd4', ...SHADOW }).setOrigin(0.5),
      this.add.text(WIDTH / 2, y + 58, sub, { ...FONT, fontSize: '17px', fontStyle: 'italic', color: '#cfe8c0' }).setOrigin(0.5),
    ];
    parts.forEach((p) => p.setAlpha(0).setX(WIDTH / 2 + 40));
    this.tweens.add({ targets: band, scaleY: 1, duration: 260, ease: 'Cubic.easeOut' });
    this.tweens.add({ targets: parts, alpha: 1, x: WIDTH / 2, duration: 420, delay: this.tweens.stagger(90, { start: 120 }), ease: 'Cubic.easeOut' });
    this.tweens.add({ targets: [band, ...parts], alpha: 0, duration: 400, delay: 1900 });
  }

  // A life lost: that heart swells, cracks grey and drops.
  loseHeart(i) {
    const h = this.hearts[i];
    if (!h) return;
    sfx('heart');
    this.tweens.add({ targets: h, scale: 1.8, duration: 120, yoyo: true, ease: 'Quad.easeOut', onComplete: () => {
      h.setTint(0x555555);
      this.tweens.add({ targets: h, y: h.y + 6, alpha: 0.45, angle: 15, duration: 300, ease: 'Bounce.easeOut' });
    } });
  }

  pulseRoses() {
    if (this.roses) this.tweens.add({ targets: this.roses, scale: 1.5, duration: 110, yoyo: true });
  }

  // End-of-stage tally in the lower third (the camera is busy with the couple in the middle): rows count in one by one.
  tally(rows) {
    const x = WIDTH / 2, h = 40 + rows.length * 32, y = HEIGHT - 30 - h;
    const box = this.add.rectangle(x, y + h / 2, 440, h, 0x000000, 0.72).setStrokeStyle(2, 0xd4af37, 0.8).setScale(1, 0);
    this.tweens.add({ targets: box, scaleY: 1, duration: 200, ease: 'Cubic.easeOut' });
    rows.forEach(([label, value], i) => {
      const big = i === 0, ty = y + 18 + i * 32;
      const l = this.add.text(x - 190, ty, label, { ...FONT, fontSize: big ? '22px' : '18px', color: big ? '#f4ecd4' : '#cfc8b4' }).setAlpha(0);
      const v = this.add.text(x + 190, ty, value, { ...FONT, fontSize: big ? '22px' : '18px', color: '#ffe8a0' }).setOrigin(1, 0).setAlpha(0);
      this.tweens.add({ targets: [l, v], alpha: 1, duration: 220, delay: 200 + i * 300, onStart: () => sfx('score') });
    });
  }

  update() {
    const s = this.s;
    if (!s.data_) return;
    const rev = s.data_.mode === 'reversal';
    this.roses?.setText(`${s.rosesGot}/${s.roses.length}`);
    this.bar.clear().fillStyle(0x000000, 0.6).fillRect(WIDTH - 216, 26, 200, 10);
    this.bar.fillStyle(JEALOUS_GREEN).fillRect(WIDTH - 214, 28, 196 * s.jealousy, 6);
    // Score rolls up toward its real value.
    this.shown += Math.ceil((s.score - this.shown) * 0.2);
    if (s.score < this.shown) this.shown = s.score;
    this.score.setText(`SCORE ${String(this.shown).padStart(6, '0')}`);
    const now = s.time.now, p = s.player;
    const status = rev ? `Iago’s wounds: ${s.wounds}/${WOUNDS_TO_STOP_IAGO}`
      : p && now < p.confusedUntil ? 'False proof! Left and right reversed'
        : p && now < p.slowUntil ? 'A whisper drags at you'
          : now < s.revealUntil ? 'Emilia’s truth: false ladders show red' : '';
    if (this.status.text !== status) this.status.setText(status);
  }
}
