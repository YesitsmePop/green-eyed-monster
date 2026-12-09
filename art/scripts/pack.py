"""Image tools (run inside Blender so no extra Python packages are needed).
  contact <out.png> <cols> <bg-hex> <files...>   : quick preview grid on a solid background
  sheet   <out.png> <frameW> <frameH> <files...> : box-downsample 2x and stitch a horizontal strip for Phaser
"""
import bpy, numpy as np, sys, os

def load(p):
    im = bpy.data.images.load(p)
    w, h = im.size
    a = np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4)
    bpy.data.images.remove(im)
    return a[::-1]  # top row first

def save(a, out):
    h, w, _ = a.shape
    im = bpy.data.images.new("o", w, h, alpha=True)
    im.pixels = a[::-1].reshape(-1).tolist()
    im.filepath_raw = out
    im.file_format = "PNG"
    im.save()

def premul_down2(a):
    p = a.copy()
    p[..., :3] *= p[..., 3:4]
    d = (p[0::2, 0::2] + p[1::2, 0::2] + p[0::2, 1::2] + p[1::2, 1::2]) / 4
    al = d[..., 3:4]
    d[..., :3] = np.where(al > 1e-4, d[..., :3] / np.maximum(al, 1e-4), 0)
    return d

a = sys.argv[sys.argv.index("--") + 1:]
cmd, out = a[0], a[1]
os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
if cmd == "contact":
    cols = int(a[2]); bg = a[3]; files = a[4:]
    bgc = np.array([int(bg[i:i + 2], 16) / 255 for i in (0, 2, 4)] + [1.0], dtype=np.float32)
    ims = [load(f) for f in files]
    h = max(i.shape[0] for i in ims); w = max(i.shape[1] for i in ims)
    rows = (len(ims) + cols - 1) // cols
    sheet = np.tile(bgc, (rows * h, cols * w, 1))
    for i, im in enumerate(ims):
        r, c = divmod(i, cols)
        ih, iw = im.shape[:2]
        al = im[..., 3:4]
        reg = sheet[r * h:r * h + ih, c * w:c * w + iw, :3]
        sheet[r * h:r * h + ih, c * w:c * w + iw, :3] = im[..., :3] * al + reg * (1 - al)
    save(sheet, out)
elif cmd == "sheet":
    files = a[4:]
    frames = [premul_down2(load(f)) for f in files]
    save(np.concatenate(frames, axis=1), out)
    print("SHEET", out, len(frames))
elif cmd == "tile":   # tile <out> <src> <x> <y> <w> <h>: crop (2x px) then halve
    src = load(a[2]); x, y, w, h = map(int, a[3:7])
    save(premul_down2(src[y:y + h, x:x + w]), out)
elif cmd == "jpg":    # jpg <out.jpg> <src.png> <quality> : flatten onto black and save as JPEG
    src = load(a[2])
    src[..., :3] *= src[..., 3:4]; src[..., 3] = 1
    h, w, _ = src.shape
    im = bpy.data.images.new("o", w, h)
    im.pixels = src[::-1].reshape(-1).tolist()
    sc = bpy.context.scene
    sc.render.image_settings.file_format = "JPEG"
    sc.render.image_settings.quality = int(a[3])
    im.save_render(out, scene=sc)
if cmd == "comp":   # comp <out> <far> <mid> <fore> ... : alpha-composite in order
    ims = [load(f) for f in a[2:]]
    base = ims[0].copy()
    base[..., :3] *= base[..., 3:4]; base[..., 3] = 1
    for im in ims[1:]:
        al = im[..., 3:4]
        base[..., :3] = im[..., :3] * al + base[..., :3] * (1 - al)
    save(base, out)

if cmd == "scale":   # scale <out.png> <src.png> <w> <h>
    im = bpy.data.images.load(a[2])
    im.scale(int(a[3]), int(a[4]))
    im.filepath_raw = out
    im.file_format = "PNG"
    im.save()
