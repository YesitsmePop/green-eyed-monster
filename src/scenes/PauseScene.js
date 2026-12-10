import * as Phaser from 'phaser';
import { WIDTH, HEIGHT, FONT } from '../config.js';
import { sfx, toggleMute, isMuted } from '../audio.js';

// Pause menu over a paused StageScene. ↑ ↓ to choose, ENTER to pick, ESC/P to resume.
export default class PauseScene extends Phaser.Scene {
  constructor() {
    super('Pause');
  }

  create({ stage }) {
    sfx('pause');
    this.add.rectangle(0, 0, WIDTH, HEIGHT, 0x000000, 0.6).setOrigin(0);
    this.add.text(WIDTH / 2, 150, 'Paused', { ...FONT, fontSize: '44px', color: '#f4ecd4' }).setOrigin(0.5);
    const items = [
      ['Resume', () => this.resume()],
      ['Restart stage', () => this.leave('Stage', { stage })],
      [() => `Sound: ${isMuted() ? 'off' : 'on'}`, () => toggleMute()],
      ['Quit to title', () => this.leave('Title')],
    ];
    const label = (it) => (typeof it[0] === 'function' ? it[0]() : it[0]);
    this.rows = items.map((it, i) => this.add.text(WIDTH / 2, 230 + i * 48, label(it), { ...FONT, fontSize: '26px' }).setOrigin(0.5));
    let sel = 0;
    const draw = () => this.rows.forEach((t, i) => t.setText((i === sel ? '▸ ' : '') + label(items[i]) + (i === sel ? ' ◂' : ''))
      .setColor(i === sel ? '#ffe8a0' : '#9a9484'));
    draw();
    const kb = this.input.keyboard;
    kb.on('keydown-UP', () => { sel = (sel + items.length - 1) % items.length; sfx('card'); draw(); });
    kb.on('keydown-DOWN', () => { sel = (sel + 1) % items.length; sfx('card'); draw(); });
    kb.on('keydown-W', () => { sel = (sel + items.length - 1) % items.length; sfx('card'); draw(); });
    kb.on('keydown-S', () => { sel = (sel + 1) % items.length; sfx('card'); draw(); });
    kb.on('keydown-ENTER', () => { items[sel][1](); if (this.scene.isActive()) draw(); });
    kb.on('keydown-ESC', () => this.resume());
    kb.on('keydown-P', () => this.resume());
  }

  resume() {
    const stage = this.scene.get('Stage');
    stage.input.keyboard.resetKeys(); // keys released while paused would otherwise stay "down"
    this.scene.resume('Stage');
    this.scene.stop();
  }

  leave(key, data) {
    this.scene.stop('Stage');
    this.scene.start(key, data);
  }
}
