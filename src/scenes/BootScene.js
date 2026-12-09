import * as Phaser from 'phaser';

// Placeholder art: [color, width, height]. Used only while no real image with that key is loaded.
const PLACEHOLDERS = {
  othello: [0x3a5fcd, 32, 48],
  desdemona: [0xf0f0f0, 32, 48],
  iago: [0x8b1a1a, 32, 48],
  platform: [0x8a7f6a, 32, 16],
  ladder: [0x6b4f2a, 24, 32],
};

export default class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload() {
    // Load real assets here. The key replaces the placeholder with the same name, e.g.:
    // this.load.spritesheet('othello', 'assets/sprites/othello-t0-run.png', { frameWidth: 128, frameHeight: 128 });
    // this.load.audio('music-stage1', 'assets/audio/music-stage1.mp3');
  }

  create() {
    const g = this.make.graphics({}, false);
    for (const [key, [color, w, h]] of Object.entries(PLACEHOLDERS)) {
      if (this.textures.exists(key)) continue;
      g.clear().fillStyle(color).fillRect(0, 0, w, h).generateTexture(key, w, h);
    }
    g.destroy();
    this.scene.start('Title');
  }
}
