import * as Phaser from 'phaser';
import { WIDTH, FONT, TIER_GREEN, JEALOUS_GREEN } from '../config.js';
import STAGES from '../data/stages/index.js';

// Plays one stage. Rules live here; content (layout, hazards, tier) lives in src/data/stages/.
export default class StageScene extends Phaser.Scene {
  constructor() {
    super('Stage');
  }

  create({ stage }) {
    this.stage = stage;
    const data = STAGES[stage];

    this.platforms = this.physics.add.staticGroup();
    for (const [x, y, w] of data.platforms) {
      this.platforms.add(this.add.tileSprite(x, y, w, 16, 'platform').setOrigin(0, 0));
    }
    for (const [x, top, bottom] of data.ladders) {
      this.add.tileSprite(x, top, 24, bottom - top, 'ladder').setOrigin(0.5, 0);
    }

    // Positions are feet positions, so characters stand on the platform at that y.
    this.add.image(...data.desdemona, 'desdemona').setOrigin(0.5, 1);
    this.add.image(...data.iago, 'iago').setOrigin(0.5, 1);
    this.add.image(...data.othello, 'othello').setOrigin(0.5, 1);

    if (data.tier > 0) {
      this.cameras.main.filters.internal.addVignette(0.5, 0.5, 0.9, TIER_GREEN[data.tier], JEALOUS_GREEN);
    }

    // TODO(Person A): player movement, ladders, hazards, lives, win check. See docs/TASKS.md.
    this.add.text(WIDTH / 2, 20, `${data.title} — tier ${data.tier} — ${data.mode} (stub: press N to clear)`, {
      ...FONT,
      fontSize: '16px',
    }).setOrigin(0.5, 0);
    this.input.keyboard.once('keydown-N', () => this.clearStage());
  }

  clearStage() {
    this.scene.start('Story', { stage: this.stage + 1 });
  }
}
