// Procedural placeholder art, drawn with Graphics and baked to textures in BootScene.
// Real Blender sprites replace any of these by loading an image with the same key (see ASSET_PIPELINE.md).
const CLOAK = [0x24407a, 0x2a4a6a, 0x2c4a45, 0x233b2c, 0x16301a];
const TRIM = [0xd4af37, 0xc4b040, 0xa8b040, 0x7fb040, 0x5fff4a];
const SKIN = [0x6b4226, 0x6b4226, 0x6b4226, 0x6b4226, 0x6b4226]; // never changes: the transformation is jealousy, not his body
const EYE = [0xffffff, 0xe8ffe0, 0xaaff90, 0x7cff5a, 0x4dff3a];

const make = (scene, key, w, h, draw) => {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({}, false);
  draw(g);
  g.generateTexture(key, w, h);
  g.destroy();
};

function othello(g, tier) {
  const hunch = tier === 4 ? 4 : tier === 3 ? 2 : 0;
  g.fillStyle(0x1a1a22).fillRect(12, 48, 7, 14).fillRect(21, 48, 7, 14); // legs
  g.fillStyle(CLOAK[tier]).fillTriangle(20, 22 + hunch, 3, 56, 37, 56); // cloak
  g.fillStyle(CLOAK[tier]).fillRect(10, 22 + hunch, 20, 28);
  g.fillStyle(TRIM[tier]).fillRect(10, 22 + hunch, 20, 3).fillRect(18, 25, 4, 25); // gold trim, sash
  g.fillStyle(SKIN[tier]).fillRect(5, 28 + hunch, 5, 16).fillRect(30, 28 + hunch, 5, 16); // arms
  g.fillStyle(SKIN[tier]).fillCircle(20 + hunch, 14 + hunch, 9); // head
  g.fillStyle(0x15110d).fillRect(11 + hunch, 4 + hunch, 18, 5); // hair
  g.fillStyle(EYE[tier]).fillEllipse(16 + hunch, 14 + hunch, 5, 4).fillEllipse(24 + hunch, 14 + hunch, 5, 4);
  if (tier === 0) g.fillStyle(0x15110d).fillCircle(16, 14, 1.3).fillCircle(24, 14, 1.3);
  if (tier >= 3) {
    g.lineStyle(1, 0x7cff5a, 0.9); // glowing veins
    g.lineBetween(14 + hunch, 18 + hunch, 12 + hunch, 25 + hunch).lineBetween(27 + hunch, 18 + hunch, 29 + hunch, 24 + hunch);
    g.lineBetween(7, 30 + hunch, 7, 42 + hunch).lineBetween(33, 30 + hunch, 33, 42 + hunch);
  }
}

function desdemona(g) {
  g.fillStyle(0x4a2c1a).fillRect(10, 6, 20, 30); // hair
  g.fillStyle(0xf2f2f6).fillTriangle(20, 24, 6, 62, 34, 62).fillRect(12, 24, 16, 24); // gown
  g.fillStyle(0xd8d8e6).fillRect(18, 28, 4, 30);
  g.fillStyle(0xf0d2b8).fillCircle(20, 14, 8).fillRect(6, 30, 5, 14).fillRect(29, 30, 5, 14);
  g.fillStyle(0x4a2c1a).fillRect(12, 5, 16, 5);
  g.fillStyle(0xd4af37).fillRect(14, 3, 12, 2); // circlet
  g.fillStyle(0x222222).fillCircle(17, 14, 1).fillCircle(23, 14, 1);
}

function desdemonaDead(g) {
  g.fillStyle(0x4a2c1a).fillRect(0, 8, 20, 14);
  g.fillStyle(0xf2f2f6).fillRect(14, 10, 48, 14).fillTriangle(50, 10, 64, 24, 50, 24);
  g.fillStyle(0xf0d2b8).fillCircle(14, 14, 8);
  g.fillStyle(0xf2f2f6).fillRect(26, 6, 14, 6); // folded hands on her chest
}

function iago(g) {
  g.fillStyle(0x15151a).fillRect(12, 48, 7, 14).fillRect(21, 48, 7, 14);
  g.fillStyle(0x7a1620).fillRect(9, 22, 22, 28); // doublet
  g.fillStyle(0x15151a).fillRect(9, 36, 22, 4).fillRect(18, 22, 4, 28);
  g.fillStyle(0x7a1620).fillRect(4, 26, 5, 18).fillRect(31, 26, 5, 18);
  g.fillStyle(0xe0b894).fillCircle(20, 14, 8).fillRect(3, 44, 6, 5).fillRect(31, 44, 6, 5);
  g.fillStyle(0x15151a).fillRect(10, 4, 20, 4).fillTriangle(10, 6, 30, 6, 36, -2); // cap
  g.fillRect(15, 18, 10, 2); // mustache
  g.fillStyle(0xffe060).fillEllipse(16, 13, 4, 3).fillEllipse(24, 13, 4, 3); // sly eyes
  g.fillStyle(0x111111).fillCircle(16, 13, 1).fillCircle(24, 13, 1);
}

function cask(g) {
  g.fillStyle(0x8a5a2b).fillEllipse(14, 14, 26, 28);
  g.fillStyle(0x6b431f).fillRect(2, 4, 3, 20).fillRect(23, 4, 3, 20);
  g.lineStyle(2, 0x2b2b30).strokeEllipse(14, 14, 26, 26).lineBetween(2, 14, 26, 14).lineBetween(14, 1, 14, 27);
}

function whisper(g) {
  g.fillStyle(0xcfe8ff, 0.18).fillCircle(14, 14, 13);
  g.fillStyle(0xcfe8ff, 0.4).fillCircle(14, 14, 8);
  g.lineStyle(2, 0xffffff, 0.9).beginPath().moveTo(5, 18).lineTo(10, 10).lineTo(15, 19).lineTo(20, 9).lineTo(24, 16).strokePath();
}

function handkerchief(g) {
  g.fillStyle(0xf8f4ea).fillTriangle(0, 4, 28, 0, 24, 28).fillTriangle(0, 4, 24, 28, 4, 26);
  g.fillStyle(0xc0242e);
  for (const [x, y] of [[8, 8], [16, 6], [14, 15], [8, 18], [19, 20]]) g.fillCircle(x, y, 1.8);
}

function sword(g) {
  g.fillStyle(0xdfe6ee).fillRect(5, 0, 4, 34).fillTriangle(5, 0, 9, 0, 7, -6);
  g.fillStyle(0xd4af37).fillRect(0, 34, 14, 3).fillRect(5, 37, 4, 9);
  g.fillStyle(0x8a0f1a).fillCircle(7, 48, 2.5);
}

function glow(g) {
  for (let r = 32; r > 0; r -= 2) g.fillStyle(0xffffff, 0.06).fillCircle(32, 32, r);
}

function platform(g) {
  g.fillStyle(0x7d7466).fillRect(0, 0, 32, 16);
  g.fillStyle(0x9a907c).fillRect(0, 0, 32, 3);
  g.fillStyle(0x4f493f).fillRect(0, 15, 32, 1).fillRect(15, 3, 1, 12).fillRect(0, 9, 32, 1);
}

function ladder(g) {
  g.fillStyle(0x6b4a26).fillRect(2, 0, 3, 32).fillRect(19, 0, 3, 32);
  g.fillStyle(0x8a6334).fillRect(2, 6, 20, 3).fillRect(2, 22, 20, 3);
}

// Stage backdrops: [sky top, sky bottom, accent]. Last two are indoors/dark.
const SKY = [
  [0x2a6fb0, 0xf0b070],
  [0x1d3f6b, 0xb06a50],
  [0x121c36, 0x5a3a4a],
  [0x08080e, 0x1a1020],
  [0x07140a, 0x2a0c0c],
];

function backdrop(g, i) {
  const [top, bot] = SKY[i];
  const lerp = (a, b, t) => {
    const f = (s) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
    return (f(16) << 16) | (f(8) << 8) | f(0);
  };
  for (let y = 0; y < 540; y += 6) g.fillStyle(lerp(top, bot, y / 540)).fillRect(0, y, 960, 6);
  if (i >= 2) {
    g.fillStyle(0xffffff, 0.8);
    for (let n = 0; n < 60; n++) g.fillRect((n * 197) % 960, (n * 89) % 260, 2, 2); // stars
  }
  if (i < 4) g.fillStyle(i < 2 ? 0xfff2c0 : 0xe8e8f0, 0.9).fillCircle(780, 90, i < 2 ? 34 : 24); // sun / moon
  if (i < 2) g.fillStyle(0x1b4d78, 0.8).fillRect(0, 440, 960, 100); // sea
  g.fillStyle(0x000000, 0.35);
  for (let x = 40; x < 960; x += 220) { // arches + columns of the citadel
    g.fillRect(x, 150, 22, 390).fillRect(x + 150, 150, 22, 390);
    g.fillEllipse(x + 86, 150, 172, 100);
  }
  if (i === 3) g.fillStyle(0x3a0d16, 0.5).fillRect(300, 380, 360, 120); // the bed
}

// Stage 4's night: black with a soft hole in the middle. Drawn small, shown at 4x (1920x1080) so it covers
// the screen wherever Othello carries the light.
function darkness(scene) {
  if (scene.textures.exists('darkness')) return;
  const W = 480, H = 270;
  const tex = scene.textures.createCanvas('darkness', W, H);
  const c = tex.context;
  c.fillStyle = '#000';
  c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = 'destination-out';
  const g = c.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, 54);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(0.45, 'rgba(0,0,0,0.92)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  tex.refresh();
}

function heart(g) {
  g.fillStyle(0xff6f91).fillCircle(6, 6, 5.5).fillCircle(14, 6, 5.5).fillTriangle(1, 8, 19, 8, 10, 18);
  g.fillStyle(0xffc2d2).fillCircle(5, 4.5, 1.8);
}

// A red rose on a short stem: Desdemona's collectible.
function rose(g) {
  g.fillStyle(0x2f7a32).fillRect(10, 13, 2, 15);
  g.fillStyle(0x3f9a40).fillEllipse(6, 20, 8, 4).fillEllipse(16, 23, 8, 4);
  g.fillStyle(0x9a1028).fillCircle(11, 9, 8);
  g.fillStyle(0xd0243e).fillCircle(8, 8, 5).fillCircle(14, 8, 5).fillCircle(11, 12, 5);
  g.fillStyle(0xf04860).fillCircle(11, 7, 3.5);
  g.lineStyle(1, 0x7a0c20).strokeCircle(11, 8, 2.2);
}

export function makeTextures(scene) {
  darkness(scene);
  make(scene, 'heart', 20, 19, heart);
  make(scene, 'rose', 22, 30, rose);
  for (let t = 0; t < 5; t++) make(scene, `othello-t${t}`, 40, 64, (g) => othello(g, t));
  make(scene, 'desdemona', 40, 64, desdemona);
  make(scene, 'desdemona-dead', 64, 28, desdemonaDead);
  make(scene, 'iago', 40, 64, iago);
  make(scene, 'cask', 28, 28, cask);
  make(scene, 'whisper', 28, 28, whisper);
  make(scene, 'handkerchief', 28, 28, handkerchief);
  make(scene, 'sword', 14, 56, (g) => { g.save(); g.translateCanvas(0, 6); sword(g); g.restore(); });
  make(scene, 'glow', 64, 64, glow);
  make(scene, 'platform', 32, 16, platform);
  make(scene, 'ladder', 24, 32, ladder);
}
