import * as Phaser from 'phaser';
import { WIDTH, HEIGHT, FONT } from '../config.js';

export default class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create() {
    this.add.text(WIDTH / 2, HEIGHT / 2 - 40, 'The Green-Eyed Monster', { ...FONT, fontSize: '48px' }).setOrigin(0.5);
    this.add.text(WIDTH / 2, HEIGHT / 2 + 30, 'Press Enter', { ...FONT, fontSize: '22px' }).setOrigin(0.5);
    this.input.keyboard.once('keydown-ENTER', () => this.scene.start('Story', { stage: 0 }));
  }
}
