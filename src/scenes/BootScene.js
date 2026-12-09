import * as Phaser from 'phaser';
import { makeTextures } from '../art.js';

export default class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload() {
    // Load real Blender art / audio here. A loaded texture replaces the procedural one with the same key, e.g.:
    // this.load.image('cask', 'assets/sprites/cask.png');
  }

  create() {
    makeTextures(this);
    this.scene.start('Title');
  }
}
