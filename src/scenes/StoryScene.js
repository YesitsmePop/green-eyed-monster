import * as Phaser from 'phaser';
import { WIDTH, HEIGHT, FONT } from '../config.js';
import STAGES from '../data/stages/index.js';
import ENDING from '../data/ending.js';

// Shows the story cards before stage `stage`, then starts that stage.
// After the last stage (stage === STAGES.length) it shows the ending cards, then returns to the title.
export default class StoryScene extends Phaser.Scene {
  constructor() {
    super('Story');
  }

  create({ stage }) {
    const isEnding = stage >= STAGES.length;
    const cards = isEnding ? ENDING : STAGES[stage].story;
    const heading = isEnding ? '' : `Stage ${stage + 1}: ${STAGES[stage].title}`;

    this.add.text(WIDTH / 2, 60, heading, { ...FONT, fontSize: '28px' }).setOrigin(0.5);
    const body = this.add
      .text(WIDTH / 2, HEIGHT / 2, '', { ...FONT, fontSize: '24px', align: 'center', wordWrap: { width: WIDTH - 160 } })
      .setOrigin(0.5);
    this.add.text(WIDTH / 2, HEIGHT - 40, 'Enter ▸', { ...FONT, fontSize: '18px' }).setOrigin(0.5);

    let i = 0;
    const show = () => {
      const { text, cite, note } = cards[i];
      body.setText([text, cite ? `(${cite})` : '', '', note ?? ''].join('\n'));
    };
    show();

    this.input.keyboard.on('keydown-ENTER', () => {
      if (++i < cards.length) return show();
      if (isEnding) this.scene.start('Title');
      else this.scene.start('Stage', { stage });
    });
  }
}
