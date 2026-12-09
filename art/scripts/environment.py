"""Platform/ladder tiles and the five stage backdrops (far / mid / fore layers), all toon-rendered in Blender.
Usage: art/run.sh environment.py tiles | stage <1-5>
Layers per stage go to art/renders/env/bgN_{far,mid,fore}.png; pack_env.sh converts them for the game.
"""
import math, random, sys, os
sys.path.insert(0, os.path.dirname(__file__))
import bpy, bmesh
from mathutils import Vector
from common import *

OUT = os.path.join(RENDERS, "env")
W, H = 1280, 720


# ---------------- tiles ----------------
def tiles():
    reset()
    world((0.55, 0.58, 0.7), 0.9)
    sun("key", (-0.3, 0.45, -0.85), 3.0, (1.0, 0.96, 0.9))
    stone = [toon(c, rim=0.25, shadow=(0.5, 0.46, 0.62)) for c in [(0.62, 0.58, 0.50), (0.56, 0.52, 0.45), (0.68, 0.63, 0.55), (0.58, 0.55, 0.50)]]
    cap = toon((0.80, 0.75, 0.64), rim=0.3, shadow=(0.55, 0.5, 0.65))
    mortar = toon((0.22, 0.20, 0.22))
    root = pivot("root")
    BW, BH, P = 0.48, 0.36, 4 * 0.48               # brick size; period = 4 bricks
    box("back", (3 * P + 1, 0.2, 2 * BH), (0, 0.12, 0), mortar, root, 0, bevel=0)
    for row in range(2):
        for i in range(-8, 8):
            x = (i + (0.5 if row else 0.0)) * BW
            k = (i + row * 2) % 4
            box(f"b{row}_{i}", (BW - 0.03, 0.2, BH - 0.03), (x, 0, (0.5 - row) * BH), stone[k], root, 0.006, bevel=0.03)
    box("cap", (3 * P + 1, 0.26, 0.07), (0, -0.02, BH - 0.035), cap, root, 0.006, bevel=0.015)
    # 3 periods wide, crop the middle one in pack step
    camera(0, 2 * BH, int(3 * P / (2 * BH) * 48), 48, distance=6)
    bpy.context.scene.render.resolution_x = 384
    render(os.path.join(OUT, "ledge.png"))
    for o in list(bpy.data.objects):
        if o.type == "MESH" or o.type == "EMPTY":
            bpy.data.objects.remove(o)
    # ladder: 3 periods tall (rung spacing 0.5), 0.75 wide
    wood = toon((0.55, 0.36, 0.17), rim=0.3, shadow=(0.45, 0.36, 0.5))
    wood2 = toon((0.66, 0.45, 0.22), rim=0.3)
    root = pivot("root")
    for sgn in (-1, 1):
        box(f"rail{sgn}", (0.09, 0.09, 4.0), (sgn * 0.27, 0, 0), wood, root, 0.012, bevel=0.025)
    for r in range(-4, 5):
        box(f"rung{r}", (0.5, 0.07, 0.07), (0, -0.01, r * 0.5), wood2, root, 0.012, bevel=0.02)
    camera(0, 1.5, 48, 96, distance=6)
    bpy.context.scene.render.resolution_x = 48
    bpy.context.scene.render.resolution_y = 96
    bpy.context.scene.camera.data.ortho_scale = 1.5
    render(os.path.join(OUT, "ladder.png"))


# ---------------- backdrops ----------------
from contextlib import contextmanager
LAYERS = {"far": set(), "mid": set(), "fore": set()}
_rng = random.Random(7)


@contextmanager
def layer(name):
    before = set(bpy.data.objects.keys())
    yield
    LAYERS[name] |= set(bpy.data.objects.keys()) - before


def ramp_mat(axis, v0, v1, stops, alpha_stops=None, strength=1.0):
    """Emission gradient along a world axis (0=x,1=y,2=z) from v0..v1. stops: [(pos,(r,g,b))]."""
    m = bpy.data.materials.new("ramp")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs[1].default_value, mr.inputs[2].default_value = v0, v1
    mr.clamp = True
    cr = nt.nodes.new("ShaderNodeValToRGB")
    els = cr.color_ramp.elements
    while len(els) < len(stops):
        els.new(0.5)
    for e, (pos, c) in zip(els, stops):
        e.position = pos
        e.color = (*c, 1)
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs[1].default_value = strength
    nt.links.new(geo.outputs["Position"], sep.inputs[0])
    nt.links.new(sep.outputs[axis], mr.inputs[0])
    nt.links.new(mr.outputs[0], cr.inputs[0])
    nt.links.new(cr.outputs[0], em.inputs[0])
    surf = em.outputs[0]
    if alpha_stops:
        ar = nt.nodes.new("ShaderNodeValToRGB")
        ae = ar.color_ramp.elements
        while len(ae) < len(alpha_stops):
            ae.new(0.5)
        for e, (pos, a) in zip(ae, alpha_stops):
            e.position = pos
            e.color = (a, a, a, 1)
        nt.links.new(mr.outputs[0], ar.inputs[0])
        tr = nt.nodes.new("ShaderNodeBsdfTransparent")
        mix = nt.nodes.new("ShaderNodeMixShader")
        nt.links.new(ar.outputs[0], mix.inputs[0])
        nt.links.new(tr.outputs[0], mix.inputs[1])
        nt.links.new(em.outputs[0], mix.inputs[2])
        surf = mix.outputs[0]
        m.surface_render_method = "BLENDED"
    nt.links.new(surf, out.inputs[0])
    return m


def plane(name, w, h, center, mat, rot=(math.radians(90), 0, 0)):
    """A flat quad in the XZ plane (facing the camera) by default."""
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=0.5)
    for v in bm.verts:
        v.co = Vector((v.co.x * 2 * w, v.co.y * 2 * h, 0))
    from mathutils import Euler
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Euler(rot).to_matrix())
    bmesh.ops.translate(bm, verts=bm.verts, vec=center)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.data.materials.append(mat)
    return ob


def persp(loc, lens=50, shift_y=0.0):
    cam = bpy.data.cameras.new("cam")
    cam.lens = lens
    cam.sensor_width = 36
    cam.shift_y = shift_y
    co = bpy.data.objects.new("cam", cam)
    bpy.context.scene.collection.objects.link(co)
    co.location = loc
    co.rotation_euler = (math.radians(90), 0, 0)
    bpy.context.scene.camera = co
    bpy.context.scene.render.resolution_x, bpy.context.scene.render.resolution_y = W, H
    return co


def column(x, y, h, r, mat, z0=0.0, cap=True):
    cone("shaft", r, r * 0.88, h, (x, y, z0 + h / 2), mat, None, 0.05, seg=14)
    if cap:
        box("capital", (r * 2.7, r * 2.7, r * 0.55), (x, y, z0 + h + r * 0.27), mat, None, 0.04, bevel=0.06)
        box("base", (r * 2.6, r * 2.6, r * 0.5), (x, y, z0 + r * 0.25), mat, None, 0.04, bevel=0.06)


def arch_ring(cx, y, cz, r, thick, depth, mat, n=15):
    for k in range(n):
        th = math.pi * (k + 0.5) / n
        box(f"vous{k}", (thick, depth, 2 * math.pi * r / n * 0.97), (cx + (r + thick / 2) * math.cos(th), y, cz + (r + thick / 2) * math.sin(th)),
            mat, None, 0.04, rot=(0, -th, 0), bevel=0.03)


def arcade(x0, x1, y, h, r, mat, glow=None, depth=1.6, back=None):
    """Row of columns with round arches between them; optional glowing windows behind (glow mat)."""
    gap = 2 * r + 0.9
    x = x0
    while x <= x1 + 0.01:
        column(x, y, h, 0.45, mat)
        x += gap
    x = x0
    while x + gap <= x1 + 0.01:
        arch_ring(x + gap / 2, y, h + 0.25, r - 0.2, 0.55, depth, mat)
        if glow:
            ell("winglow", (0.7, 0.05, 1.1), (x + gap / 2, y + 0.9, h - 0.4), glow, None, 0)
        x += gap
    if back:
        box("backwall", (x1 - x0 + 4, 0.4, h + 3), ((x0 + x1) / 2, y + 1.3, (h + 3) / 2), back, None, 0, bevel=0)
    box("entab", (x1 - x0 + 3, depth, 0.7), ((x0 + x1) / 2, y, h + r + 0.9), mat, None, 0.05, bevel=0.05)


def merlons(x0, x1, y, z, mat, step=1.6):
    x = x0
    while x < x1:
        box("merlon", (0.9, 1.0, 0.9), (x, y, z), mat, None, 0.04, bevel=0.05)
        x += step


def tower(x, y, h, r, mat, roof, glow=None):
    cone("tower", r, r * 0.9, h, (x, y, h / 2), mat, None, 0.06, seg=18)
    cone("roof", r * 1.25, 0.0, r * 1.8, (x, y, h + r * 0.9), roof, None, 0.06, seg=18)
    box("ring", (r * 2.3, r * 2.3, 0.4), (x, y, h), mat, None, 0.05, bevel=0.1)
    if glow:
        for dz in (h * 0.35, h * 0.65):
            ell("tw", (0.28, 0.06, 0.55), (x, y - r * 0.9, dz), glow, None, 0)


def ship(x, y, s, hull, sail, mast):
    ell("hull", (1.9 * s, 0.55 * s, 0.45 * s), (x, y, 0.2 * s), hull, None, 0.04)
    box("stern", (0.7 * s, 0.5 * s, 0.9 * s), (x - 1.5 * s, y, 0.8 * s), hull, None, 0.04, bevel=0.05)
    for dx, hh in ((-0.4, 3.4), (0.7, 2.8)):
        cone("mast", 0.06 * s, 0.05 * s, hh * s, (x + dx * s, y, 0.4 * s + hh * s / 2), mast, None, 0.02, seg=8)
        box("sail", (1.1 * s, 0.05 * s, hh * 0.62 * s), (x + dx * s + 0.12 * s, y - 0.1 * s, 0.9 * s + hh * s * 0.45), sail, None, 0.02, bevel=0.05)


def mountains(y, z0, mat, count=9, span=170, hmin=7, hmax=18):
    for i in range(count):
        x = -span / 2 + span * i / (count - 1) + _rng.uniform(-6, 6)
        h = _rng.uniform(hmin, hmax)
        ell("mtn", (_rng.uniform(14, 24), 8, h), (x, y, z0), mat, None, 0, seg=14, ring=8)


def sea(y0, y1, mat, z=0.0, waves=0.35):
    n = 90
    bm = bmesh.new()
    rows = []
    for j in range(n):
        row = []
        for i in range(n):
            x = (i / (n - 1) - 0.5) * 400
            y = y0 + (j / (n - 1)) ** 1.6 * (y1 - y0)
            row.append(bm.verts.new((x, y, z + waves * math.sin(x * 0.12 + y * 0.3) * (1 - j / n))))
        rows.append(row)
    for j in range(n - 1):
        for i in range(n - 1):
            bm.faces.new((rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]))
    me = bpy.data.meshes.new("sea")
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new("sea", me)
    bpy.context.scene.collection.objects.link(ob)
    ob.data.materials.append(mat)
    return ob


def stars(n, y, zmin, zmax, spread, strength=1.0, size=0.12):
    g = glow_mat((1, 1, 0.9), strength)
    for _ in range(n):
        ell("star", (size, 0.02, size), (_rng.uniform(-spread, spread), y, _rng.uniform(zmin, zmax)), g, None, 0, seg=6, ring=4)


def torch(x, y, z, hot=(1.0, 0.6, 0.18)):
    box("torchpole", (0.14, 0.14, 1.5), (x, y, z - 0.75), toon((0.25, 0.16, 0.1)), None, 0.02, bevel=0.02)
    cone("torchcup", 0.28, 0.16, 0.35, (x, y, z), toon((0.3, 0.3, 0.34)), None, 0.02)
    ell("flame", (0.2, 0.12, 0.45), (x, y - 0.05, z + 0.4), glow_mat(hot, 1.3), None, 0)
    plane("halo", 2.6, 2.6, (x, y - 0.3, z + 0.4), glow_mat(hot, 0.5, 0.0) if False else halo_mat(hot))


def halo_mat(color, strength=0.7):
    m = bpy.data.materials.new("halo")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    gr = nt.nodes.new("ShaderNodeTexGradient")
    gr.gradient_type = "SPHERICAL"
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Location"].default_value = (-0.5, -0.5, 0)
    nt.links.new(tc.outputs["UV"], mp.inputs[0])
    nt.links.new(mp.outputs[0], gr.inputs[0])
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs[1].default_value, mr.inputs[2].default_value = 0.5, 1.0
    mr.inputs[3].default_value, mr.inputs[4].default_value = 0.0, 1.0
    mr.clamp = True
    nt.links.new(gr.outputs[0], mr.inputs[0])
    sq = nt.nodes.new("ShaderNodeMath")
    sq.operation = "POWER"
    sq.inputs[1].default_value = 2.5
    nt.links.new(mr.outputs[0], sq.inputs[0])
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs[0].default_value = (*color, 1)
    em.inputs[1].default_value = strength
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(sq.outputs[0], mix.inputs[0])
    nt.links.new(tr.outputs[0], mix.inputs[1])
    nt.links.new(em.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs[0])
    m.surface_render_method = "BLENDED"
    return m


def mist(y, z0, z1, color, alpha, w=240, strength=1.0):
    m = ramp_mat(2, z0, z1, [(0, color), (1, color)], [(0, 0.0), (0.5, alpha), (1, 0.0)], strength)
    return plane("mist", w, (z1 - z0) / 2, (0, y, (z0 + z1) / 2), m)


def sunlight(direction, energy, color, fill=(0.4, 0.42, 0.6), fill_s=0.7):
    world(fill, fill_s)
    sun("key", direction, energy, color, angle=8)


def render_layers(n, ext=None):
    sc = bpy.context.scene
    sc.eevee.taa_render_samples = 64
    for name, objs in LAYERS.items():
        if not objs:
            continue
        for o in bpy.data.objects:
            if o.type in ("MESH",):
                o.hide_render = o.name not in objs
        render(os.path.join(OUT, f"bg{n}_{name}.png"))


# ---- stage 1: Cyprus harbour at sunset ----
def stage1():
    reset()
    persp((0, -30, 3.2), shift_y=0.03)
    sunlight((-0.45, 0.6, -0.55), 3.0, (1.0, 0.82, 0.62), (0.55, 0.45, 0.6), 0.8)
    stone = toon((0.86, 0.66, 0.46), rim=0.5, rim_color=(1.0, 0.7, 0.45), shadow=(0.55, 0.40, 0.55), brick=0.9)
    dark = toon((0.30, 0.20, 0.26), rim=0.4, rim_color=(1.0, 0.65, 0.4), shadow=(0.25, 0.18, 0.3), brick=1.2)
    roof = toon((0.72, 0.28, 0.2), rim=0.5, rim_color=(1.0, 0.6, 0.4), shadow=(0.4, 0.2, 0.35))
    warm = glow_mat((1.0, 0.72, 0.30), 1.4)
    sail = toon((0.95, 0.8, 0.65), emit=(1, 0.6, 0.4), emit_strength=0.3)
    with layer("far"):
        plane("sky", 600, 130, (0, 330, 70), ramp_mat(2, 0, 62, [(0.0, (1.0, 0.70, 0.30)), (0.22, (1.0, 0.42, 0.34)), (0.55, (0.52, 0.22, 0.52)), (1.0, (0.10, 0.10, 0.36))]))
        plane("sunhalo", 110, 110, (40, 300, 14), halo_mat((1.0, 0.85, 0.5), 1.4))
        ell("sun", (10, 1, 10), (40, 299, 14), glow_mat((1.0, 0.96, 0.8), 2.2), None, 0, seg=24, ring=16)
        for k in range(7):  # streaky sunset clouds
            ell("cloud", (_rng.uniform(30, 60), 6, _rng.uniform(1.2, 2.6)), (_rng.uniform(-150, 150), 290, _rng.uniform(20, 70)),
                toon((1.0, 0.45, 0.40), emit=(1.0, 0.45, 0.30), emit_strength=0.5, rim=0.3), None, 0, seg=12, ring=6)
        mountains(250, -3, toon((0.42, 0.30, 0.52), emit=(0.45, 0.3, 0.5), emit_strength=0.35, shadow=(0.4, 0.3, 0.5)), 9, 300, 4, 9)
        sea(30, 330, ramp_mat(1, 30, 330, [(0.0, (0.06, 0.15, 0.30)), (0.55, (0.30, 0.30, 0.50)), (1.0, (1.0, 0.62, 0.40))]), z=-1.2)
        for k in range(50):  # glitter path under the sun
            d = _rng.uniform(0.05, 1.0) ** 1.3
            ell("glint", (_rng.uniform(1.0, 2.4) * (1 + d * 5), 0.04, 0.06 + 0.10 * d), (40 + _rng.uniform(-6, 6) * (1 + d * 5), 60 + d * 260, -1.1),
                glow_mat((1.0, 0.85, 0.55), 1.3), None, 0, seg=8, ring=4)
        ship(-40, 150, 2.4, dark, sail, dark)
        ship(8, 210, 3.2, dark, sail, dark)
        ship(70, 125, 1.6, dark, sail, dark)
        mist(240, -3, 14, (1.0, 0.65, 0.5), 0.6, w=500, strength=0.9)
    with layer("mid"):
        box("quay", (160, 6, 12), (0, 46, -6), dark, None, 0.1, bevel=0.15)
        arcade(-30, 30, 62, 5.0, 2.4, stone)
        merlons(-34, 34, 62, 9.8, stone, 2.0)
        tower(-34, 64, 15, 3.4, stone, roof, warm)
        tower(34, 64, 15, 3.4, stone, roof, warm)
        for x in (-9.3, 2.1, 13.5, 24.9):  # lanterns hanging in the arches
            ell("lamp", (0.28, 0.28, 0.4), (x, 61, 4.2), warm, None, 0)
            plane("lamphalo", 3.4, 3.4, (x, 60.5, 4.2), halo_mat((1.0, 0.7, 0.3), 0.8))
    with layer("fore"):
        for sx in (-1, 1):
            column(sx * 8.4, -5, 12, 0.75, dark, z0=-4)
            torch(sx * 7.0, -5, 0.4)
    render_layers(1)


def starry(top, mid, hor, n=90, zmax=62, moon=None):
    plane("sky", 600, 130, (0, 330, 70), ramp_mat(2, 0, zmax, [(0.0, hor), (0.3, mid), (1.0, top)]))
    stars(n, 320, 8, 62, 190, 1.2, 0.35)
    if moon:
        mx, mz, mr, mc = moon
        plane("moonhalo", mr * 5, mr * 5, (mx, 305, mz), halo_mat(mc, 1.0))
        ell("moon", (mr, 1, mr), (mx, 300, mz), glow_mat((1.0, 0.98, 0.9), 1.6), None, 0, seg=28, ring=18)


def stage2():
    reset()
    persp((0, -30, 3.2), shift_y=0.03)
    sunlight((-0.4, 0.7, -0.6), 1.5, (0.8, 0.7, 1.0), (0.35, 0.3, 0.6), 0.7)
    stone = toon((0.52, 0.42, 0.62), rim=0.6, rim_color=(1.0, 0.65, 0.35), shadow=(0.3, 0.25, 0.5), brick=0.9)
    dark = toon((0.16, 0.12, 0.26), rim=0.5, rim_color=(1.0, 0.6, 0.3), shadow=(0.15, 0.12, 0.3), brick=1.2)
    cloth = toon((0.45, 0.10, 0.28), rim=0.5, rim_color=(1.0, 0.6, 0.4))
    warm = glow_mat((1.0, 0.68, 0.28), 1.4)
    with layer("far"):
        starry((0.05, 0.05, 0.22), (0.22, 0.14, 0.45), (0.78, 0.38, 0.50), moon=(-34, 34, 7, (0.8, 0.8, 1.0)))
        sea(30, 330, ramp_mat(1, 30, 330, [(0.0, (0.04, 0.06, 0.16)), (0.6, (0.20, 0.16, 0.40)), (1.0, (0.70, 0.36, 0.50))]), z=-1.2)
        for k in range(26):
            d = _rng.uniform(0.05, 1.0) ** 1.3
            ell("glint", (_rng.uniform(0.8, 2.0) * (1 + d * 5), 0.04, 0.06 + 0.08 * d), (-34 + _rng.uniform(-5, 5) * (1 + d * 4), 60 + d * 250, -1.1), glow_mat((0.8, 0.8, 1.0), 1.0), None, 0, seg=8, ring=4)
        for x, h, r in ((-110, 12, 3), (-58, 17, 3.4), (-6, 11, 3), (50, 18, 3.4), (104, 13, 3)):  # citadel skyline
            tower(x, 230, h, r, dark, dark, warm)
        mountains(250, -3, toon((0.22, 0.16, 0.36), shadow=(0.2, 0.15, 0.3)), 9, 300, 4, 9)
        mist(240, -3, 16, (0.7, 0.35, 0.55), 0.5, w=500, strength=0.8)
    with layer("mid"):
        box("quay", (160, 6, 12), (0, 40, -6), dark, None, 0.1, bevel=0.15)
        arcade(-30, 30, 46, 6.0, 2.6, stone)
        merlons(-34, 34, 46, 11.6, stone, 2.0)
        for x in (-24.4, -13.0, -1.6, 9.8, 21.2):
            torch(x, 45, 3.0)
            box("banner", (1.1, 0.1, 3.6), (x + 2.8, 45, 6.2), cloth, None, 0.02, bevel=0.03)
            ell("lamp", (0.3, 0.3, 0.42), (x + 2.85, 44.6, 2.4), warm, None, 0)
    with layer("fore"):
        for sx in (-1, 1):
            column(sx * 8.4, -5, 12, 0.75, dark, z0=-4)
    render_layers(2)


def stage3():
    reset()
    persp((0, -30, 3.2), shift_y=0.03)
    sunlight((-0.3, 0.7, -0.5), 1.6, (0.7, 1.0, 0.85), (0.25, 0.4, 0.45), 0.7)
    stone = toon((0.48, 0.58, 0.55), rim=0.7, rim_color=(0.6, 1.0, 0.8), shadow=(0.22, 0.3, 0.42), brick=0.9)
    dark = toon((0.12, 0.2, 0.22), rim=0.5, rim_color=(0.5, 1.0, 0.7), shadow=(0.1, 0.16, 0.26), brick=1.2)
    leaf = toon((0.15, 0.45, 0.25), rim=0.5, rim_color=(0.6, 1.0, 0.6))
    cool = glow_mat((0.6, 1.0, 0.7), 1.2)
    cloth = toon((0.96, 0.94, 0.9), rim=0.5, rim_color=(0.7, 1.0, 0.9))
    red = toon((0.8, 0.08, 0.14), rim=0.4)
    with layer("far"):
        starry((0.02, 0.05, 0.13), (0.07, 0.17, 0.25), (0.28, 0.5, 0.5), n=70, moon=(22, 36, 13, (0.7, 1.0, 0.85)))
        sea(30, 330, ramp_mat(1, 30, 330, [(0.0, (0.02, 0.06, 0.12)), (0.6, (0.07, 0.2, 0.28)), (1.0, (0.3, 0.55, 0.55))]), z=-1.2)
        for k in range(40):  # moon glitter
            d = _rng.uniform(0.05, 1.0) ** 1.3
            ell("glint", (_rng.uniform(1.0, 2.4) * (1 + d * 5), 0.04, 0.06 + 0.10 * d), (22 + _rng.uniform(-6, 6) * (1 + d * 5), 60 + d * 260, -1.1), glow_mat((0.8, 1.0, 0.9), 1.2), None, 0, seg=8, ring=4)
        for k in range(5):
            ell("cloud", (_rng.uniform(30, 60), 6, _rng.uniform(1.0, 2.0)), (_rng.uniform(-150, 150), 290, _rng.uniform(18, 55)), toon((0.2, 0.35, 0.4), emit=(0.3, 0.5, 0.5), emit_strength=0.3), None, 0, seg=12, ring=6)
        mountains(250, -3, toon((0.10, 0.18, 0.24), shadow=(0.08, 0.14, 0.2)), 9, 300, 4, 9)
        mist(240, -3, 16, (0.35, 0.7, 0.6), 0.5, w=500, strength=0.7)
    with layer("mid"):
        box("quay", (160, 6, 12), (0, 40, -6), dark, None, 0.1, bevel=0.15)
        arcade(-30, 30, 54, 5.2, 2.4, stone, None)
        for x in range(-33, 34, 2):  # balustrade
            cone("baluster", 0.22, 0.18, 1.6, (x, 40, 0.8), stone, None, 0.03, seg=8)
        box("rail", (70, 0.6, 0.35), (0, 40, 1.75), stone, None, 0.04, bevel=0.06)
        for x in (-22, -8, 6, 20):  # hanging lanterns + vines
            ell("lamp", (0.34, 0.34, 0.5), (x, 53, 5.3), cool, None, 0)
            plane("lamphalo", 4, 4, (x, 52.4, 5.3), halo_mat((0.5, 1.0, 0.7), 0.8))
        for k in range(36):
            ell("vine", (0.2, 0.05, 0.12), (_rng.uniform(-30, 30), 53, _rng.uniform(5.5, 11)), leaf, None, 0, seg=6, ring=4, rot=(0, _rng.uniform(0, 3), 0))
    with layer("fore"):
        for sx in (-1, 1):
            column(sx * 8.4, -5, 12, 0.75, dark, z0=-4)
    render_layers(3)


def chamber(n, sick=False):
    reset()
    persp((0, -30, 3.2), shift_y=0.03)
    if sick:
        sunlight((-0.3, 0.7, -0.5), 1.0, (0.5, 1.0, 0.6), (0.18, 0.30, 0.22), 0.6)
        wallc, shadow, rimc, drape_c, glowc = (0.24, 0.30, 0.26), (0.10, 0.16, 0.14), (0.4, 1.0, 0.5), (0.26, 0.05, 0.09), (0.3, 1.0, 0.35)
    else:
        sunlight((-0.3, 0.7, -0.5), 1.0, (1.0, 0.75, 0.55), (0.3, 0.2, 0.3), 0.6)
        wallc, shadow, rimc, drape_c, glowc = (0.50, 0.30, 0.28), (0.22, 0.13, 0.22), (1.0, 0.6, 0.35), (0.55, 0.08, 0.14), (1.0, 0.68, 0.28)
    wall = toon(wallc, rim=0.5, rim_color=rimc, shadow=shadow, brick=0.8)
    wood = toon((0.28, 0.15, 0.09) if not sick else (0.13, 0.15, 0.11), rim=0.5, rim_color=rimc, shadow=shadow)
    drape = toon(drape_c, rim=0.6, rim_color=rimc, shadow=(0.15, 0.04, 0.1))
    sheet = toon((0.9, 0.86, 0.8) if not sick else (0.55, 0.68, 0.58), rim=0.5, rim_color=rimc)
    flame = glow_mat(glowc, 1.4)
    night = ramp_mat(2, 3, 28, [(0, (0.14, 0.16, 0.40)), (1, (0.02, 0.03, 0.14))]) if not sick else ramp_mat(2, 3, 28, [(0, (0.12, 0.34, 0.20)), (1, (0.02, 0.08, 0.05))])
    with layer("far"):
        box("wall", (240, 2, 90), (0, 80, 36), wall, None, 0, bevel=0)
        plane("floor", 240, 70, (0, 30, 0.0), ramp_mat(1, -25, 80, [(0, (0.04, 0.02, 0.05)), (0.6, (0.18, 0.10, 0.12) if not sick else (0.07, 0.10, 0.08)), (1, (0.30, 0.18, 0.16) if not sick else (0.12, 0.16, 0.13))]), rot=(0, 0, 0))
        box("baseboard", (240, 1.2, 1.4), (0, 79, 0.7), wood, None, 0.03, bevel=0.1)
        # tall arched window with night sky
        plane("window", 6.5, 9.5, (-15, 78.9, 13.5), night)
        ell("winarch", (6.5, 0.1, 6.5), (-15, 78.9, 23), night, None, 0, seg=24, ring=10)
        arch_ring(-15, 78.2, 23, 6.5, 1.1, 2.0, wall)
        box("winL", (1.1, 2.0, 19.5), (-15 - 7.05, 78.2, 13.25), wall, None, 0.04, bevel=0.05)
        box("winR", (1.1, 2.0, 19.5), (-15 + 7.05, 78.2, 13.25), wall, None, 0.04, bevel=0.05)
        box("sill", (16, 3, 1.2), (-15, 78, 3.0), wall, None, 0.05, bevel=0.1)
        if not sick:
            ell("moon", (2.6, 0.3, 2.6), (-12, 78.6, 18), glow_mat((1, 0.98, 0.9), 1.3), None, 0, seg=20, ring=12)
            plane("moonhalo", 14, 14, (-12, 78.4, 18), halo_mat((0.7, 0.8, 1.0), 0.7))
            for _ in range(24):
                ell('star', (0.14, 0.02, 0.14), (_rng.uniform(-20, -10), 78.6, _rng.uniform(6, 26)), glow_mat((1, 1, 0.9), 1.1), None, 0, seg=6, ring=4)
        for tx in (18, 34, 50):  # tapestries
            box("tapestry", (4.2, 0.2, 15), (tx, 78.2, 14), drape, None, 0.03, bevel=0.05)
            box("tapetrim", (4.6, 0.25, 0.5), (tx, 78.0, 6.4), toon((0.85, 0.66, 0.18), rim=0.4), None, 0.02, bevel=0.03)
        for sx in (-30, 6, 28):  # wall sconces
            cone("sconce", 0.28, 0.16, 0.5, (sx, 78.2, 11), toon((0.3, 0.3, 0.34)), None, 0.02)
            ell("sflame", (0.18, 0.12, 0.42), (sx, 78.1, 12), flame, None, 0)
            plane("shalo", 9, 9, (sx, 77.7, 12), halo_mat(glowc, 0.9))
        if sick:  # the green-eyed monster watches from the dark
            for sx in (-1, 1):
                ell("bigeye", (11, 0.5, 4.2), (4 + sx * 17, 78.4, 21), toon((0.02, 0.07, 0.04), rim=0.0), None, 0, seg=28, ring=12)
                ell("bigiris", (5.0, 0.55, 3.6), (4 + sx * 17, 78.2, 21), glow_mat((0.15, 1.0, 0.25), 1.2), None, 0, seg=28, ring=12)
                ell("bigpupil", (1.0, 0.6, 3.6), (4 + sx * 17, 78.0, 21), toon((0.01, 0.03, 0.01)), None, 0, seg=14, ring=10)
                plane("eyehalo", 22, 14, (4 + sx * 17, 77.6, 21), halo_mat((0.2, 1.0, 0.3), 1.0))
    with layer("mid"):
        # canopy bed
        box("bed", (22, 12, 3.2), (12, 62, 1.6), wood, None, 0.05, bevel=0.1)
        box("mattress", (20.5, 11, 2.0), (12, 62, 3.9), sheet, None, 0.05, bevel=0.5)
        box("headboard", (1.4, 12, 15), (2.0, 62, 8.0), wood, None, 0.06, bevel=0.15)
        for px, py in ((2.0, 56.2), (2.0, 67.8), (22.0, 56.2), (22.0, 67.8)):
            cone("post", 0.5, 0.5, 18, (px, py, 9), wood, None, 0.06, seg=10)
        box("canopy", (21, 13, 0.8), (12, 62, 18.2), drape, None, 0.05, bevel=0.2)
        for k in range(6):
            box("curtain", (1.6, 0.3, 9 - (k % 2)), (3.0 + k * 3.8, 55.9, 13.5), drape, None, 0.03, bevel=0.05)
        box("blanket", (11, 11.4, 1.2), (17, 62, 5.2), drape, None, 0.04, bevel=0.3)
        box("table", (4, 3, 4.4), (-26, 66, 2.2), wood, None, 0.05, bevel=0.1)
        cone("candlewax", 0.28, 0.28, 1.5, (-26, 66, 5.2), toon((0.95, 0.9, 0.78), rim=0.4), None, 0.02)
        ell("flame", (0.2, 0.15, 0.45), (-26, 66, 6.3), flame, None, 0)
        plane("flamehalo", 11, 11, (-26, 65.3, 6.2), halo_mat(glowc, 1.0))
        if sick:
            cone("candlefall", 0.28, 0.28, 1.5, (-21, 65, 4.7), toon((0.95, 0.9, 0.78), rim=0.4), None, 0.02, rot=(0, math.radians(80), 0))
    with layer("fore"):
        for sx in (-1, 1):
            column(sx * 8.4, -5, 12, 0.75, wood, z0=-4)
            box("fdrape", (0.4, 0.15, 12), (sx * 7.4, -5.4, 4.0), drape, None, 0.02, bevel=0.04)
    render_layers(n)


def stage4():
    chamber(4)


def stage5():
    chamber(5, sick=True)


STAGES = {1: stage1, 2: stage2, 3: stage3, 4: stage4, 5: stage5}


if __name__ == "__main__":
    a = args()
    if a[0] == "tiles":
        tiles()
    else:
        STAGES[int(a[1])]()
    print("ENV", a)
