import * as Phaser from 'phaser';
import { WIDTH, FONT, JEALOUS_GREEN, WOUNDS_TO_STOP_IAGO } from '../config.js';

// Overlay drawn above StageScene on its own camera, so the stage's darkness/green filters don't dim it.
export default class HudScene extends Phaser.Scene {
  constructor() {
    super('Hud');
  }

  create({ s }) {
    this.s = s;
    this.title = this.add.text(16, 10, '', { ...FONT, fontSize: '18px' });
    this.lives = this.add.text(16, 34, '', { ...FONT, fontSize: '22px', color: '#e0505a' });
    this.add.text(WIDTH - 216, 10, 'JEALOUSY', { ...FONT, fontSize: '14px', color: '#8fe08f' });
    this.bar = this.add.graphics();
    this.hint = this.add.text(WIDTH / 2, 516, '', { ...FONT, fontSize: '14px', color: '#e8e2d0', stroke: '#000000', strokeThickness: 3 }).setOrigin(0.5);
    this.status = this.add.text(WIDTH / 2, 12, '', { ...FONT, fontSize: '20px', color: '#ffb0ff' }).setOrigin(0.5, 0);
  }

  update() {
    const s = this.s;
    if (!s.data_) return;
    const rev = s.data_.mode === 'reversal';
    this.title.setText(`${s.stage + 1}. ${s.data_.title}`);
    this.lives.setText('♥'.repeat(s.lives) + '♡'.repeat(Math.max(0, 3 - s.lives)));
    this.bar.clear().fillStyle(0x000000, 0.6).fillRect(WIDTH - 216, 30, 200, 12);
    this.bar.fillStyle(JEALOUS_GREEN).fillRect(WIDTH - 214, 32, 196 * s.jealousy, 8);
    this.hint.setText(rev ? 'SPACE throw sword   ← → move   (M mute)' : '← → move   ↑ ↓ climb   SPACE jump   (M mute)');
    const confused = s.player && this.time.now < s.player.confusedUntil;
    this.status.setText(rev ? `Iago’s wounds: ${s.wounds}/${WOUNDS_TO_STOP_IAGO}` : confused ? 'False proof! Controls reversed' : s.player && this.time.now < s.revealUntil ? 'Emilia’s truth: the false stands revealed' : '');
  }
}
