import * as Phaser from 'phaser';
import { WIDTH, HEIGHT, FONT } from '../config.js';
import { initAudio, sfx } from '../audio.js';

export default class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create() {
    // Cyprus at dusk, drifting slowly, under a dark veil.
    const layers = [['far', 0.78], ['mid', 1.08], ['fore', 1.1]].map(([k, sc]) => this.add.image(WIDTH / 2, HEIGHT / 2, `bg1-${k}`).setScale(sc));
    layers.forEach((img, i) => this.tweens.add({ targets: img, x: WIDTH / 2 - 12 * (i + 1), yoyo: true, repeat: -1, duration: 9000, ease: 'Sine.easeInOut' }));
    this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0x050a08, 0.72);
    this.add.sprite(WIDTH / 2 - 250, 470, 'othello-t0').setOrigin(0.5, 1).setScale(0.9).setTint(0x506050).play('othello-t0-idle');
    this.add.sprite(WIDTH / 2 + 250, 470, 'iago-t0').setOrigin(0.5, 1).setScale(0.9).setTint(0x506050).setFlipX(true).play('iago-t0-idle');
    this.registry.set('score', 0);
    // Two green eyes open in the dark, then the title appears.
    const eyes = [WIDTH / 2 - 60, WIDTH / 2 + 60].map((x) =>
      this.add.image(x, 150, 'glow').setTint(0x66ff44).setBlendMode(Phaser.BlendModes.ADD).setScale(0.1).setAlpha(0));
    this.tweens.add({ targets: eyes, alpha: 1, scale: 1.1, duration: 1800, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: eyes, alpha: 0.6, yoyo: true, repeat: -1, duration: 1400, delay: 1800 });

    const title = this.add.text(WIDTH / 2, 270, 'The Green-Eyed Monster', { ...FONT, fontSize: '56px', color: '#cfe8c0', stroke: '#0b2a0b', strokeThickness: 6 })
      .setOrigin(0.5).setAlpha(0);
    const sub = this.add.text(WIDTH / 2, 330, 'a tragedy of jealousy, after Shakespeare’s Othello', { ...FONT, fontSize: '22px', fontStyle: 'italic' })
      .setOrigin(0.5).setAlpha(0);
    const prompt = this.add.text(WIDTH / 2, 430, 'Press ENTER', { ...FONT, fontSize: '26px' }).setOrigin(0.5).setAlpha(0);
    this.tweens.add({ targets: [title, sub], alpha: 1, duration: 1200, delay: 1200 });
    this.tweens.add({ targets: prompt, alpha: 1, duration: 600, delay: 2400, onComplete: () =>
      this.tweens.add({ targets: prompt, alpha: 0.3, yoyo: true, repeat: -1, duration: 800 }) });
    this.add.text(WIDTH / 2, 500, 'Move ← → · Climb ↑ ↓ · Jump SPACE · Mute M', { ...FONT, fontSize: '14px', color: '#8a8575' }).setOrigin(0.5);

    this.input.keyboard.once('keydown-ENTER', () => {
      initAudio(); // browsers only allow audio after a key press
      sfx('card');
      this.cameras.main.fadeOut(400);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Story', { stage: 0 }));
    });
  }
}
