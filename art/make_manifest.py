"""Writes public/assets/sprites/manifest.json: per sheet, frame size and each animation's frame range + fps."""
import json, os
ANIMS = {
    "othello": ["idle", "run", "climb", "jump", "throw", "hurt"],
    "iago": ["idle", "throw", "walk", "climb", "kneel"],
    "desdemona": ["idle"],
}
COUNT = dict(idle=6, run=8, walk=8, climb=8, jump=2, throw=5, hurt=1, kneel=1)
FPS = dict(idle=5, run=14, walk=9, climb=9, jump=4, throw=14, hurt=1, kneel=1)
LOOP = dict(idle=True, run=True, walk=True, climb=True, jump=False, throw=False, hurt=False, kneel=False)
out = {"frame": [120, 144], "sheets": {}}
tiers = {"othello": range(5), "iago": range(1), "desdemona": range(1)}
for kind, an in ANIMS.items():
    for t in tiers[kind]:
        i, d = 0, {}
        for a in an:
            d[a] = dict(start=i, end=i + COUNT[a] - 1, fps=FPS[a], loop=LOOP[a])
            i += COUNT[a]
        out["sheets"][f"{kind}-t{t}"] = d
# props: name -> (frame w, frame h, frames, fps)
PROPS = dict(cask=(64, 64, 1, 1), handkerchief=(64, 64, 6, 8), sword=(32, 128, 1, 1), whisper=(64, 64, 4, 6),
             lantern=(48, 64, 3, 8), candle=(32, 64, 4, 8), **{"desdemona-dead": (240, 100, 1, 1)})
out["props"] = {k: dict(w=v[0], h=v[1], frames=v[2], fps=v[3]) for k, v in PROPS.items()}
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "assets", "sprites")
json.dump(out, open(os.path.join(root, "manifest.json"), "w"), indent=1)
print("manifest ok")
