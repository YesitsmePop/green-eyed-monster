import * as Phaser from 'phaser';
import { WIDTH, HEIGHT, FONT, JEALOUS_GREEN, LIVES, WOUNDS_TO_STOP_IAGO } from '../config.js';

const SHADOW = { stroke: '#000000', strokeThickness: 4 };

// Overlay drawn above StageScene on its own camera, so the stage's darkness/green filters don't dim it.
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
    this.lives = this.add.text(16, 30, '', { ...FONT, fontSize: '24px', color: '#e0505a', ...SHADOW });
    this.add.text(WIDTH - 216, 8, 'JEALOUSY', { ...FONT, fontSize: '13px', color: '#8fe08f', ...SHADOW });
    this.bar = this.add.graphics();
    this.score = this.add.text(WIDTH - 16, 40, '', { ...FONT, fontSize: '18px', color: '#ffe8a0', ...SHADOW }).setOrigin(1, 0);
    this.shown = s.score;
    this.status = this.add.text(WIDTH / 2, 12, '', { ...FONT, fontSize: '20px', color: '#ffb0ff', ...SHADOW }).setOrigin(0.5, 0);
    const hint = this.add.text(WIDTH / 2, 522, rev ? 'SPACE drop sword   ← → move   (M mute)' : '← → move   ↑ ↓ climb   SPACE jump (hold for higher)   (M mute)',
      { ...FONT, fontSize: '14px', ...SHADOW }).setOrigin(0.5);
    this.tweens.add({ targets: hint, alpha: 0, delay: 9000, duration: 1500 });
    this.banner(`Stage ${s.stage + 1}`, d.title, rev ? 'He will not stop. Drop your swords on him.' : 'Climb to Desdemona');
  }

  // Stage name sweeps in, holds, and sweeps out.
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

  // End-of-stage tally: rows of [label, value] count in one by one.
  tally(rows) {
    const x = WIDTH / 2, y = HEIGHT / 2 - 70;
    this.add.rectangle(x, y + 60, 420, 190, 0x000000, 0.7).setStrokeStyle(2, 0xd4af37, 0.8);
    rows.forEach(([label, value], i) => {
      const big = i === 0;
      const l = this.add.text(x - 180, y + i * 40, label, { ...FONT, fontSize: big ? '24px' : '20px', color: big ? '#f4ecd4' : '#cfc8b4' }).setAlpha(0);
      const v = this.add.text(x + 180, y + i * 40, value, { ...FONT, fontSize: big ? '24px' : '20px', color: '#ffe8a0' }).setOrigin(1, 0).setAlpha(0);
      this.tweens.add({ targets: [l, v], alpha: 1, duration: 250, delay: 200 + i * 350 });
    });
  }

  update() {
    const s = this.s;
    if (!s.data_) return;
    const rev = s.data_.mode === 'reversal';
    this.lives.setText('♥'.repeat(Math.max(0, s.lives)) + '♡'.repeat(Math.max(0, LIVES - s.lives)));
    this.bar.clear().fillStyle(0x000000, 0.6).fillRect(WIDTH - 216, 26, 200, 10);
    this.bar.fillStyle(JEALOUS_GREEN).fillRect(WIDTH - 214, 28, 196 * s.jealousy, 6);
    // Score rolls up toward its real value.
    this.shown += Math.ceil((s.score - this.shown) * 0.2);
    if (s.score < this.shown) this.shown = s.score;
    this.score.setText(`SCORE ${String(this.shown).padStart(6, '0')}`);
    const confused = s.player && this.time.now < s.player.confusedUntil;
    this.status.setText(rev ? `Iago’s wounds: ${s.wounds}/${WOUNDS_TO_STOP_IAGO}` : confused ? 'False proof! Controls reversed' : s.player && this.time.now < s.revealUntil ? 'Emilia’s truth: the false stands revealed' : '');
  }
}
