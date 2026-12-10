import * as Phaser from 'phaser';
import { WIDTH, HEIGHT, FONT } from '../config.js';
import { sfx, startMusic } from '../audio.js';
import STAGES from '../data/stages/index.js';
import ENDING from '../data/ending.js';
import { bestScore, recordScore } from '../save.js';

// Story cards before stage `stage`, then starts it.
// `outro`: show that stage's outro cards instead, then continue to the next stage's cards.
// stage === STAGES.length: the ending cards, then back to the title.
export default class StoryScene extends Phaser.Scene {
  constructor() {
    super('Story');
  }

  create({ stage, outro }) {
    const isEnding = stage >= STAGES.length;
    const cards = isEnding ? ENDING : outro ? STAGES[stage].outro : STAGES[stage].story;
    const heading = isEnding || outro ? '' : `Stage ${stage + 1}: ${STAGES[stage].title}`;
    const tier = Math.min(4, isEnding ? 4 : STAGES[stage].tier);
    if (isEnding) startMusic(4);
    this.cameras.main.fadeIn(500);

    // The eyes in the dark get greener as the play goes on.
    for (const x of [WIDTH / 2 - 50, WIDTH / 2 + 50]) {
      this.add.image(x, 110, 'glow').setTint(tier ? 0x66ff44 : 0xd8d0b0).setBlendMode(Phaser.BlendModes.ADD)
        .setScale(0.25 + tier * 0.2).setAlpha(0.4 + tier * 0.15);
    }
    this.add.text(WIDTH / 2, 190, heading, { ...FONT, fontSize: '28px', color: tier ? '#a8e8a0' : '#e8e2d0' }).setOrigin(0.5);
    const body = this.add
      .text(WIDTH / 2, HEIGHT / 2 + 50, '', { ...FONT, fontSize: '26px', align: 'center', wordWrap: { width: WIDTH - 200 }, lineSpacing: 6 })
      .setOrigin(0.5);
    const note = this.add.text(WIDTH / 2, HEIGHT - 110, '', { ...FONT, fontSize: '18px', fontStyle: 'italic', color: '#b8b2a0', align: 'center', wordWrap: { width: WIDTH - 200 } })
      .setOrigin(0.5);
    const hint = this.add.text(WIDTH / 2, HEIGHT - 36, 'ENTER ▸', { ...FONT, fontSize: '16px', color: '#8a8575' }).setOrigin(0.5);
    this.tweens.add({ targets: hint, alpha: 0.3, yoyo: true, repeat: -1, duration: 700 });

    let i = 0;
    let typing;
    const show = () => {
      const { text, cite, note: n } = cards[i];
      const full = cite ? `${text}\n(${cite})` : text;
      note.setText(n ?? '').setAlpha(0);
      let c = 0;
      typing?.remove();
      typing = this.time.addEvent({ delay: 22, repeat: full.length - 1, callback: () => {
        body.setText(full.slice(0, ++c));
        if (c === full.length) this.tweens.add({ targets: note, alpha: 1, duration: 500 });
      } });
      sfx('card');
      if (isEnding && i === cards.length - 1) {
        const score = this.registry.get('score') ?? 0;
        const best = Math.max(bestScore(), score);
        recordScore(score);
        this.add.text(WIDTH / 2, HEIGHT - 70, `Final score ${score}${score >= best && score > 0 ? '  ·  a new best' : `  ·  best ${best}`}`, { ...FONT, fontSize: '18px', color: '#8a8575' }).setOrigin(0.5);
      }
    };
    show();

    this.input.keyboard.on('keydown-ENTER', () => {
      if (typing && typing.getOverallProgress() < 1) { // first press finishes the typing
        typing.remove();
        const { text, cite } = cards[i];
        body.setText(cite ? `${text}\n(${cite})` : text);
        note.setAlpha(1);
        typing = null;
        return;
      }
      if (++i < cards.length) return show();
      this.cameras.main.fadeOut(400);
      this.cameras.main.once('camerafadeoutcomplete', () => {
        if (isEnding) this.scene.start('Title');
        else if (outro) this.scene.start('Story', { stage: stage + 1 });
        else this.scene.start('Stage', { stage });
      });
    });
  }
}
