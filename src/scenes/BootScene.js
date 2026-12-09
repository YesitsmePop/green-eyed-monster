import * as Phaser from 'phaser';
import { WIDTH, HEIGHT, FONT } from '../config.js';
import { makeTextures } from '../art.js';
import { queueAssets, makeAnims } from '../sprites.js';

export default class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload() {
    const txt = this.add.text(WIDTH / 2, HEIGHT / 2 - 20, 'Loading…', { ...FONT, fontSize: '22px' }).setOrigin(0.5);
    const bar = this.add.rectangle(WIDTH / 2 - 150, HEIGHT / 2 + 20, 0, 8, 0x4cdf5a).setOrigin(0, 0.5);
    this.load.on('progress', (p) => bar.setSize(300 * p, 8));
    this.load.on('complete', () => txt.setText('Press ENTER'));
    // The manifest (written by art/make_manifest.py) says what sheets exist; queue them once it arrives.
    this.load.json('manifest', 'assets/sprites/manifest.json');
    this.load.once('filecomplete-json-manifest', (key, type, data) => queueAssets(this, data));
  }

  create() {
    makeAnims(this, this.cache.json.get('manifest'));
    makeTextures(this); // procedural stand-ins for anything that failed to load
    this.scene.start('Title');
  }
}
