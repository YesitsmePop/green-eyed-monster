import * as Phaser from 'phaser';
import { WIDTH, HEIGHT, DEBUG } from './config.js';
import { toggleMute } from './audio.js';
import BootScene from './scenes/BootScene.js';
import TitleScene from './scenes/TitleScene.js';
import StoryScene from './scenes/StoryScene.js';
import StageScene from './scenes/StageScene.js';
import HudScene from './scenes/HudScene.js';
import PauseScene from './scenes/PauseScene.js';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: WIDTH,
  height: HEIGHT,
  backgroundColor: '#0d0d12',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  physics: { default: 'arcade', arcade: { gravity: { y: 900 } } },
  fps: { limit: Number(new URLSearchParams(location.search).get('fps')) || 0 }, // ?fps=60 to test as a Chromebook would run
  scene: [BootScene, TitleScene, StoryScene, StageScene, HudScene, PauseScene],
});

addEventListener('keydown', (e) => e.code === 'KeyM' && toggleMute());
if (DEBUG) {
  window.game = game; // for console poking: game.scene.getScene('Stage')
  import('./debug/selftest.js').then((m) => m.installSelftest(game)); // await selftest() in the console
}
