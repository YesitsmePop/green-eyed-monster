import * as Phaser from 'phaser';
import { WIDTH, HEIGHT, FONT, DEBUG } from '../config.js';
import { initAudio, sfx, startMusic } from '../audio.js';
import { unlockedStages, bestScore } from '../save.js';
import STAGES from '../data/stages/index.js';

const DIM = '#8a8575', SEL = '#ffe8a0', OFF = '#cfc8b4';

// Title: eyes open in the dark, then a menu — Begin, Chapters (unlocked stages), How to play.
export default class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create() {
    // Cyprus at dusk, drifting slowly, under a dark veil.
    const layers = [['far', 0.78], ['mid', 1.08], ['fore', 1.1]].map(([k, sc]) => this.add.image(WIDTH / 2, HEIGHT / 2, `bg1-${k}`).setScale(sc));
    layers.forEach((img, i) => this.tweens.add({ targets: img, x: WIDTH / 2 - 12 * (i + 1), yoyo: true, repeat: -1, duration: 9000, ease: 'Sine.easeInOut' }));
    this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0x050a08, 0.72);
    this.add.sprite(WIDTH / 2 - 300, 500, 'othello-t0').setOrigin(0.5, 1).setScale(0.9).play('othello-t0-idle');
    this.add.sprite(WIDTH / 2 + 300, 500, 'iago-t0').setOrigin(0.5, 1).setScale(0.9).setFlipX(true).play('iago-t0-idle');
    this.registry.set('score', 0);
    this.cameras.main.fadeIn(500);
    startMusic(0); // back from a stage: swap its song for the title's (no-op before the first key press)
    // Two green eyes open in the dark, then the title appears.
    const eyes = [WIDTH / 2 - 60, WIDTH / 2 + 60].map((x) =>
      this.add.image(x, 110, 'glow').setTint(0x66ff44).setBlendMode(Phaser.BlendModes.ADD).setScale(0.1).setAlpha(0));
    this.tweens.add({ targets: eyes, alpha: 1, scale: 1.1, duration: 1800, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: eyes, alpha: 0.6, yoyo: true, repeat: -1, duration: 1400, delay: 1800 });

    const title = this.add.text(WIDTH / 2, 210, 'The Green-Eyed Monster', { ...FONT, fontSize: '56px', color: '#cfe8c0', stroke: '#0b2a0b', strokeThickness: 6 })
      .setOrigin(0.5).setAlpha(0);
    const sub = this.add.text(WIDTH / 2, 266, 'a tragedy of jealousy, after Shakespeare’s Othello', { ...FONT, fontSize: '22px', fontStyle: 'italic' })
      .setOrigin(0.5).setAlpha(0);
    this.tweens.add({ targets: [title, sub], alpha: 1, duration: 1000, delay: 900 });
    const best = bestScore();
    if (best) this.add.text(WIDTH / 2, 520, `Best score ${best}`, { ...FONT, fontSize: '14px', color: DIM }).setOrigin(0.5);

    this.panel = this.add.container(0, 0).setAlpha(0);
    this.tweens.add({ targets: this.panel, alpha: 1, duration: 500, delay: 1600 });
    this.showMain();
    const kb = this.input.keyboard;
    const move = (d) => { if (!this.items.length) return; this.sel = (this.sel + d + this.items.length) % this.items.length; sfx('card'); this.draw(); };
    kb.on('keydown-UP', () => move(-1));
    kb.on('keydown-W', () => move(-1));
    kb.on('keydown-DOWN', () => move(1));
    kb.on('keydown-S', () => move(1));
    kb.on('keydown-ENTER', () => { initAudio(); startMusic(0); const it = this.items[this.sel]; if (it && !it.locked) { sfx('card'); it.go(); } });
    kb.on('keydown-SPACE', () => kb.emit('keydown-ENTER'));
    kb.on('keydown-ESC', () => this.showMain());
  }

  // A vertical list of {label, go, locked?} under the title.
  menu(items, y = 330, gap = 40) {
    this.panel.removeAll(true);
    this.items = items;
    this.sel = Math.min(this.sel ?? 0, items.length - 1);
    this.rows = items.map((it, i) => {
      const t = this.add.text(WIDTH / 2, y + i * gap, '', { ...FONT, fontSize: '24px' }).setOrigin(0.5);
      this.panel.add(t);
      return t;
    });
    this.draw();
  }

  draw() {
    this.rows.forEach((t, i) => {
      const it = this.items[i], on = i === this.sel;
      t.setText(on ? `▸  ${it.label}  ◂` : it.label).setColor(it.locked ? '#55524a' : on ? SEL : OFF).setScale(on ? 1.05 : 1);
    });
  }

  showMain() {
    this.sel = 0;
    this.menu([
      { label: 'Begin', go: () => this.begin(0) },
      { label: 'Chapters', go: () => this.showChapters() },
      { label: 'How to play', go: () => this.showHelp() },
    ]);
    this.panel.add(this.add.text(WIDTH / 2, 470, '↑ ↓ choose   ENTER select', { ...FONT, fontSize: '14px', color: DIM }).setOrigin(0.5));
  }

  showChapters() {
    const open = DEBUG ? STAGES.length : unlockedStages();
    this.sel = 0;
    this.menu([
      ...STAGES.map((s, i) => ({ label: i < open ? `${i + 1}.  ${s.title}` : `${i + 1}.  ———`, locked: i >= open, go: () => this.begin(i) })),
      { label: 'Back', go: () => this.showMain() },
    ], 310, 34);
    this.panel.add(this.add.text(WIDTH / 2, 520 - 4, 'Reach a chapter to unlock it   ESC back', { ...FONT, fontSize: '14px', color: DIM }).setOrigin(0.5));
  }

  showHelp() {
    this.sel = 0;
    this.menu([{ label: 'Back', go: () => this.showMain() }], 505);
    const box = this.add.rectangle(WIDTH / 2, 386, 760, 180, 0x000000, 0.6).setStrokeStyle(1, 0xd4af37, 0.6);
    this.panel.addAt(box, 0);
    const rows = [
      ['cask', 'Wine cask: rolls down the floors. Jump it (points!), or it costs a life.'],
      ['whisper', 'Whisper: slows you for a moment.'],
      ['handkerchief', 'Handkerchief: false proof. Left and right swap for 2 s.'],
      ['lantern', 'Emilia’s lantern: clears the hazards and shows false ladders in red.'],
      ['rose', 'Rose: for Desdemona. Collect all five for a bonus.'],
    ];
    rows.forEach(([key, text], i) => {
      const y = 314 + i * 30;
      const icon = this.add.image(WIDTH / 2 - 340, y, key).setDisplaySize(key === 'lantern' ? 18 : 26, 26);
      this.panel.add([icon, this.add.text(WIDTH / 2 - 315, y, text, { ...FONT, fontSize: '17px' }).setOrigin(0, 0.5)]);
    });
    this.panel.add(this.add.text(WIDTH / 2, 470, '← → move   ↑ ↓ climb   SPACE jump (hold = higher)   ESC pause   M mute', { ...FONT, fontSize: '15px', color: SEL }).setOrigin(0.5).setY(460));
  }

  begin(stage) {
    this.input.keyboard.removeAllListeners();
    this.registry.set('score', 0);
    this.cameras.main.fadeOut(400);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Story', { stage }));
  }
}
