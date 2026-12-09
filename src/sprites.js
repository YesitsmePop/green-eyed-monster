// Loads the Blender-rendered sprite sheets listed in public/assets/sprites/manifest.json and builds their animations.
// Character frames are 120x144 (rendered at 2x), shown at SCALE. Props have their own frame sizes in the manifest.
export const SCALE = 0.5;
const P = (f) => `assets/sprites/${f}`;

export function queueAssets(scene, m) {
  const [fw, fh] = m.frame;
  for (const name of Object.keys(m.sheets)) scene.load.spritesheet(name, P(`${name}.png`), { frameWidth: fw, frameHeight: fh });
  for (const [name, p] of Object.entries(m.props)) scene.load.spritesheet(name, P(`${name}.png`), { frameWidth: p.w, frameHeight: p.h });
  scene.load.image('platform', P('ledge.png'));
  scene.load.image('ladder', P('ladder.png'));
  for (let n = 1; n <= 5; n++) {
    scene.load.image(`bg${n}-far`, `assets/bg/bg${n}-far.jpg`);
    scene.load.image(`bg${n}-mid`, `assets/bg/bg${n}-mid.png`);
    scene.load.image(`bg${n}-fore`, `assets/bg/bg${n}-fore.png`);
  }
}

export function makeAnims(scene, m) {
  for (const [sheet, anims] of Object.entries(m.sheets)) {
    for (const [name, a] of Object.entries(anims)) {
      scene.anims.create({
        key: `${sheet}-${name}`,
        frames: scene.anims.generateFrameNumbers(sheet, { start: a.start, end: a.end }),
        frameRate: a.fps,
        repeat: a.loop ? -1 : 0,
      });
    }
  }
  for (const [name, p] of Object.entries(m.props)) {
    if (p.frames > 1) {
      scene.anims.create({ key: name, frames: scene.anims.generateFrameNumbers(name, { start: 0, end: p.frames - 1 }), frameRate: p.fps, repeat: -1 });
    }
  }
}
