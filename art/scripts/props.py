"""Props: cask, handkerchief, sword, whisper ghost, truth lantern, candle, Desdemona on her bed.
Usage: art/run.sh props.py <prop>   -> art/renders/props/<prop>_NN.png   (pack with pack.py sheet)
"""
import math, sys, os
sys.path.insert(0, os.path.dirname(__file__))
import bpy, bmesh
from mathutils import Vector
from common import *

OUT = os.path.join(RENDERS, "props")
GREEN = (0.10, 1.0, 0.18)


def lights(key=(1.0, 0.95, 0.85), strength=3.2):
    world((0.45, 0.48, 0.62), 0.9)
    sun("key", (-0.45, 0.55, -0.75), strength, key)
    sun("rim", (0.15, -0.8, -0.35), 1.8, (0.8, 0.9, 1.0))


def cask():
    lights()
    camera(-0.02, 1.2, 128, 128)
    wood, dark = toon((0.62, 0.36, 0.16), rim=0.3), toon((0.45, 0.25, 0.10), rim=0.2)
    iron = toon((0.28, 0.28, 0.33), rim=0.5)
    r = (math.radians(90), 0, 0)
    root = pivot("root")
    cone("mid", 0.36, 0.36, 0.52, (0, 0, 0), wood, root, 0.014, rot=r)
    cone("taperA", 0.36, 0.30, 0.12, (0, -0.32, 0), wood, root, 0.014, rot=r)
    cone("taperB", 0.30, 0.36, 0.12, (0, 0.32, 0), wood, root, 0.014, rot=r)
    for y in (-0.30, -0.15, 0.15, 0.30):
        cone(f"hoop{y}", 0.375 if abs(y) < 0.2 else 0.33, 0.375 if abs(y) < 0.2 else 0.33, 0.04, (0, y, 0), iron, root, 0.008, rot=r)
    cone("lid", 0.30, 0.30, 0.03, (0, -0.395, 0), toon((0.78, 0.50, 0.24), rim=0.3), root, 0.008, rot=r)
    for x in (-0.12, 0.0, 0.12):
        box(f"plank{x}", (0.012, 0.01, 0.56), (x, -0.412, 0), dark, root, 0, bevel=0)
    ell("bung", (0.045, 0.02, 0.045), (0.06, -0.415, 0.12), toon((0.1, 0.05, 0.03)), root, 0)
    ell("wine", (0.07, 0.012, 0.11), (0.1, -0.42, 0.0), toon((0.55, 0.06, 0.12), rim=0.4), root, 0, rot=(0, 0, 0))
    root.rotation_euler = (math.radians(-12), 0, math.radians(32))
    render(os.path.join(OUT, "cask_00.png"))


def handkerchief():
    lights()
    camera(0.0, 1.05, 128, 128)
    cloth, red, leaf = toon((0.97, 0.95, 0.90), rim=0.4, shadow=(0.62, 0.58, 0.78)), toon((0.80, 0.08, 0.14), rim=0.5), toon((0.2, 0.6, 0.2))
    n = 26
    for f in range(6):
        ph = f / 6 * 2 * math.pi
        bm = bmesh.new()
        grid = [[bm.verts.new((0, 0, 0)) for _ in range(n)] for _ in range(n)]
        H = lambda x, y: 0.07 * math.sin(4.2 * x + ph) + 0.05 * math.sin(5.0 * y - ph + 1.1) + 0.04 * (x * y)
        for a in range(n):
            for b in range(n):
                x, y = (a / (n - 1) - 0.5) * 0.78, (b / (n - 1) - 0.5) * 0.78
                grid[a][b].co = (x, y, H(x, y))
        for a in range(n - 1):
            for b in range(n - 1):
                bm.faces.new((grid[a][b], grid[a + 1][b], grid[a + 1][b + 1], grid[a][b + 1]))
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        root = pivot("root")
        from common import _finish
        _finish("cloth", bm, cloth, root, 0)
        for k, (x, y) in enumerate([(-0.22, -0.2), (0.0, -0.24), (0.22, -0.18), (-0.12, 0.0), (0.12, 0.02), (-0.22, 0.2), (0.02, 0.22), (0.24, 0.2)]):
            ell(f"berry{k}", (0.045, 0.045, 0.03), (x, y, H(x, y) + 0.012), red, root, 0)
            ell(f"leaf{k}", (0.025, 0.025, 0.01), (x, y, H(x, y) + 0.04), leaf, root, 0)
        root.rotation_euler = (math.radians(-58), math.radians(8 * math.sin(ph)), math.radians(18 + 10 * math.cos(ph)))
        render(os.path.join(OUT, f"handkerchief_{f:02d}.png"))
        for o in list(bpy.data.objects):
            if o.name.startswith(("cloth", "berry", "leaf", "root")):
                bpy.data.objects.remove(o)


def sword():
    lights()
    camera(0.12, 1.2, 64, 256)  # 1:4 portrait; ortho height is the vertical extent
    steel, gold = toon((0.82, 0.88, 0.95), rim=0.7, shadow=(0.45, 0.5, 0.65)), toon((0.88, 0.68, 0.18), rim=0.4)
    root = pivot("root")
    box("blade", (0.075, 0.012, 0.70), (0, 0, 0.25), steel, root, 0.008, bevel=0)
    box("tip", (0.053, 0.012, 0.053), (0, 0, 0.62), steel, root, 0.008, rot=(0, math.radians(45), 0), bevel=0)
    box("fuller", (0.014, 0.014, 0.55), (0, -0.003, 0.22), toon((0.6, 0.66, 0.78)), root, 0, bevel=0)
    box("guard", (0.34, 0.045, 0.055), (0, 0, -0.12), gold, root, 0.008, bevel=0.012)
    ell("grip", (0.026, 0.026, 0.11), (0, 0, -0.25), toon((0.25, 0.12, 0.08), rim=0.3), root, 0.008)
    ell("pommel", (0.048, 0.048, 0.048), (0, 0, -0.38), gold, root, 0.008)
    root.rotation_euler = (0, 0, 0)
    render(os.path.join(OUT, "sword_00.png"))


def whisper():
    lights((0.9, 0.95, 1.0), 2.6)
    camera(-0.08, 1.15, 128, 128)
    body = toon((0.74, 0.88, 1.0), emit=(0.5, 0.75, 1.0), emit_strength=0.55, rim=0.4, alpha=0.88)
    dark = toon((0.04, 0.05, 0.12))
    for f in range(4):
        ph = f / 4 * 2 * math.pi
        root = pivot("root")
        ell("head", (0.24, 0.20, 0.27), (0, 0, 0.1), body, root, 0.01)
        for k in range(4):
            s = 1 - k * 0.18
            ell(f"tail{k}", (0.20 * s, 0.17 * s, 0.17 * s), (0.10 * math.sin(ph - k * 0.9) * (k + 1) / 2, 0, -0.14 - k * 0.14), body, root, 0.01)
        for sgn in (-1, 1):
            ell(f"eye{sgn}", (0.045, 0.02, 0.075), (sgn * 0.09, -0.175, 0.17), dark, root, 0)
        ell("mouth", (0.05, 0.02, 0.04 + 0.01 * math.sin(ph)), (0, -0.18, 0.02), dark, root, 0)
        root.rotation_euler = (0, 0, math.radians(8 * math.sin(ph)))
        render(os.path.join(OUT, f"whisper_{f:02d}.png"))
        for o in list(bpy.data.objects):
            if o.name.startswith(("head", "tail", "eye", "mouth", "root")):
                bpy.data.objects.remove(o)


def lantern():
    lights((1.0, 0.9, 0.75), 2.6)
    camera(0.0, 1.0, 96, 128)  # frame ratio 3:4 -> width 0.75
    gold = toon((0.88, 0.68, 0.18), rim=0.5)
    glass = toon((1.0, 0.85, 0.45), emit=(1.0, 0.7, 0.25), emit_strength=0.5, rim=0.3, alpha=0.5)
    for f in range(3):
        fl = [1.0, 1.25, 0.85][f]
        root = pivot("root")
        cone("base", 0.19, 0.15, 0.06, (0, 0, -0.30), gold, root, 0.008)
        cone("top", 0.12, 0.19, 0.06, (0, 0, 0.18), gold, root, 0.008)
        cone("cap", 0.02, 0.12, 0.10, (0, 0, 0.26), gold, root, 0.008)
        for a in range(4):
            ang = a * math.pi / 2 + math.pi / 4
            box(f"post{a}", (0.022, 0.022, 0.46), (0.15 * math.cos(ang), 0.15 * math.sin(ang), -0.06), gold, root, 0.006, bevel=0)
        cone("glass", 0.15, 0.15, 0.44, (0, 0, -0.06), glass, root, 0, seg=16)
        cone("stand", 0.05, 0.05, 0.08, (0, 0, -0.22), toon((0.9, 0.9, 0.85)), root, 0.006)
        ell("flame", (0.07 * fl ** -0.5, 0.07, 0.15 * fl), (0.0, 0, -0.04), glow_mat((1.0, 0.68, 0.18), 1.2), root, 0)
        ell("core", (0.035, 0.035, 0.08 * fl), (0.0, -0.02, -0.07), glow_mat((1.0, 0.95, 0.7), 1.0), root, 0)
        bpy.ops.mesh.primitive_torus_add(major_radius=0.09, minor_radius=0.014, location=(0, 0, 0.36), rotation=(math.radians(90), 0, 0))
        ring = bpy.context.object
        ring.data.materials.append(gold)
        ring.parent = root
        render(os.path.join(OUT, f"lantern_{f:02d}.png"))
        for o in list(bpy.data.objects):
            if o.name.startswith(("base", "top", "cap", "post", "glass", "stand", "flame", "core", "Torus", "root")):
                bpy.data.objects.remove(o)


def candle():
    lights((1.0, 0.9, 0.75), 2.4)
    camera(0.0, 1.0, 64, 128)
    wax, gold = toon((0.95, 0.9, 0.78), rim=0.4), toon((0.88, 0.68, 0.18), rim=0.4)
    for f in range(4):
        fl = [1.0, 1.3, 0.9, 1.15][f]
        root = pivot("root")
        cone("dish", 0.17, 0.10, 0.04, (0, 0, -0.45), gold, root, 0.008)
        cone("wax", 0.055, 0.052, 0.42, (0, 0, -0.22), wax, root, 0.008)
        ell("drip", (0.012, 0.012, 0.05), (0.05, 0, -0.04), wax, root, 0)
        ell("flame", (0.045 / fl ** 0.5, 0.045, 0.10 * fl), (0.0, 0, 0.07), glow_mat((1.0, 0.65, 0.15), 1.3), root, 0)
        ell("core", (0.022, 0.022, 0.05 * fl), (0.0, -0.01, 0.05), glow_mat((1.0, 0.95, 0.7), 1.0), root, 0)
        render(os.path.join(OUT, f"candle_{f:02d}.png"))
        for o in list(bpy.data.objects):
            if o.name.startswith(("dish", "wax", "drip", "flame", "core", "root")):
                bpy.data.objects.remove(o)


def bed_dead():
    """Desdemona lying on her bed with folded hands (stage 5)."""
    sys.argv = [sys.argv[0], "--", "desdemona", "0", "idle"]
    import importlib
    ch = importlib.import_module("characters")  # runs nothing: characters.main() is guarded
    lights()
    camera(0.38, 1.0, 480, 200)
    rig = ch.build("desdemona", 0)
    ch.reset_pose(rig)
    ch.ry(rig, "shR", 0.05); ch.ry(rig, "shL", 0.05)
    ch.ry(rig, "elR", -0.25); ch.ry(rig, "elL", -0.25)
    ch.ry(rig, "neck", -0.15)
    rig.j["root"].rotation_euler = (0, math.radians(-90), 0)
    rig.j["root"].location = (0.66, 0, 0.40)
    for nm in ("skirt", "skirt_hem"):  # slimmer skirt so it lies flatter on the bed
        bpy.data.objects[nm].scale = (0.62, 0.62, 1.0)
    wood = toon((0.30, 0.16, 0.09), rim=0.3)
    mat = toon((0.92, 0.88, 0.80), rim=0.3)
    blanket = toon((0.55, 0.07, 0.12), rim=0.4)
    box("frame", (2.15, 0.9, 0.16), (0.0, 0, 0.0), wood, None, 0.01)
    box("mattress", (2.0, 0.8, 0.14), (0.0, 0, 0.12), mat, None, 0.01, bevel=0.05)
    ell("pillow", (0.30, 0.30, 0.09), (-0.80, 0, 0.24), toon((0.98, 0.96, 0.92), rim=0.4), None, 0.01)
    box("headboard", (0.1, 0.9, 0.7), (-1.1, 0, 0.30), wood, None, 0.01)
    box("blanket", (0.78, 0.9, 0.34), (0.60, 0, 0.36), blanket, None, 0.01, bevel=0.035)
    render(os.path.join(OUT, "desdemona-dead_00.png"))


if __name__ == "__main__":
    a = args()
    sc = reset()
    {"desdemona-dead": bed_dead}.get(a[0], globals().get(a[0]))()
    print("PROP", a[0])
