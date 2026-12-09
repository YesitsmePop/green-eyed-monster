"""Builds the rigged toon characters (Othello tiers 0-4, Iago, Desdemona) and renders animation frames.
Usage: blender -b --factory-startup --python-exit-code 1 -P art/scripts/characters.py -- <kind> <tier> <anim,anim,...>
Frames go to art/renders/<kind>_t<tier>/<anim>_<NN>.png. Pack them with pack.py.

Depiction rule (see docs): Othello's skin and features NEVER change between tiers. Jealousy shows in the eyes,
glowing veins in his clothes, his cloak, his posture, and a green aura. No claws, fangs, horns or spikes.
"""
import math, sys, os
sys.path.insert(0, os.path.dirname(__file__))
import bpy
from mathutils import Vector
from common import *

FRAME_W, FRAME_H = 240, 288       # render size (2x); pack.py halves it to 96x144
HEIGHT = 2.15                     # world height covered by the frame; feet sit on the bottom edge
GOLD = (0.85, 0.66, 0.18)

# ---- per-tier look for Othello: only clothes, eyes, posture, aura change ----
OTH_SKIN = (0.36, 0.20, 0.11)
OTH_TIER = [
    dict(tunic=(0.10, 0.22, 0.60), cape=(0.55, 0.07, 0.10), lining=(0.80, 0.62, 0.20), lining_e=0.0, eye_e=0.0, lean=0.00, anger=0.0, wisps=0, veins=0, trim=(0.85, 0.66, 0.18)),
    dict(tunic=(0.09, 0.21, 0.52), cape=(0.46, 0.07, 0.11), lining=(0.55, 0.60, 0.20), lining_e=0.10, eye_e=0.55, lean=0.05, anger=0.1, wisps=0, veins=0, trim=(0.80, 0.68, 0.20)),
    dict(tunic=(0.07, 0.17, 0.36), cape=(0.26, 0.08, 0.12), lining=(0.30, 0.70, 0.25), lining_e=0.25, eye_e=0.8, lean=0.12, anger=0.28, wisps=4, veins=0, trim=(0.62, 0.70, 0.22)),
    dict(tunic=(0.05, 0.12, 0.16), cape=(0.07, 0.13, 0.09), lining=(0.25, 0.85, 0.30), lining_e=0.45, eye_e=1.0, lean=0.24, anger=0.45, wisps=7, veins=1, trim=(0.50, 0.72, 0.25)),
    dict(tunic=(0.03, 0.08, 0.08), cape=(0.03, 0.07, 0.05), lining=(0.30, 1.00, 0.35), lining_e=0.7, eye_e=1.3, lean=0.34, anger=0.6, wisps=11, veins=2, trim=(0.40, 0.75, 0.30)),
]
GREEN = (0.10, 1.0, 0.18)   # keep R/B low so the glow stays green instead of clipping to white


class Rig:
    def __init__(self, kind, tier):
        self.kind, self.tier = kind, tier
        self.j = {}
        self.feet = []
        self.wisps = []


def build(kind, tier=0):
    rig = Rig(kind, tier)
    j = rig.j
    o = kind == "othello"
    ia = kind == "iago"
    de = kind == "desdemona"
    T = OTH_TIER[tier] if o else None
    k = 0.86 if ia else 1.0                       # Iago is lean

    skin = OTH_SKIN if o else ((0.86, 0.64, 0.50) if ia else (0.96, 0.80, 0.68))
    hair = (0.07, 0.05, 0.05) if o else ((0.06, 0.05, 0.05) if ia else (0.40, 0.19, 0.09))
    tunic = T["tunic"] if o else ((0.50, 0.05, 0.09) if ia else (0.95, 0.93, 0.90))
    trou = (0.10, 0.09, 0.12) if not de else tunic
    boot = (0.16, 0.10, 0.07) if o else ((0.08, 0.07, 0.08) if ia else (0.85, 0.82, 0.78))
    trim = T["trim"] if o else (GOLD if not ia else (0.70, 0.62, 0.55))
    ob = lambda c, **kw: toon(c, rim=0.35, **kw)
    m_skin, m_hair, m_tunic = ob(skin), ob(hair), ob(tunic, rim_color=GREEN if (o and tier >= 2) else (0.7, 0.8, 1.0))
    m_trou, m_boot, m_trim = ob(trou), ob(boot), toon(trim, rim=0.4)

    root = pivot("root"); j["root"] = root
    body = pivot("body", root, (0, 0, 0.62)); j["body"] = body
    spine = pivot("spine", body, (0, 0, 0.02)); j["spine"] = spine
    neck = pivot("neck", spine, (0, 0, 0.56)); j["neck"] = neck

    # pelvis + tunic tails / skirt
    ell("pelvis", (0.20 * k, 0.17 * k, 0.14), (0, 0, 0), m_trou if not de else m_tunic, body)
    if de:
        cone("skirt", 0.40, 0.15, 0.64, (0, 0, -0.30), m_tunic, body, 0.013)
        cone("skirt_hem", 0.405, 0.39, 0.04, (0, 0, -0.60), m_trim, body, 0.0)
    else:
        cone("tails", 0.25 * k, 0.19 * k, 0.22, (0, 0, -0.05), m_tunic, body, 0.012)
        cone("tails_hem", 0.255 * k, 0.25 * k, 0.03, (0, 0, -0.15), m_trim, body, 0.0)

    # chest, belt/sash, collar
    ell("chest", (0.22 * k, 0.19 * k, 0.30), (0, 0, 0.27), m_tunic, spine)
    cone("belt", 0.215 * k, 0.215 * k, 0.07, (0, 0, 0.07), toon((0.35, 0.2, 0.1) if not de else (0.55, 0.70, 0.95), rim=0.3), spine, 0.008)
    box("buckle", (0.03, 0.09, 0.06), (0.215 * k, 0, 0.07), m_trim, spine, 0.006, bevel=0.01)
    cone("collar", 0.13, 0.12, 0.05, (0, 0, 0.55), m_trim if not ia else ob((0.1, 0.09, 0.1)), spine, 0.008)
    if o or ia:
        for sgn in (-1, 1):
            ell(f"epaulette{sgn}", (0.075, 0.095, 0.04), (0, sgn * 0.265 * k, 0.51), m_trim, spine, 0.008)
    if ia:  # doublet slashes + buttons
        for dz in (0.18, 0.30, 0.42):
            box(f"slash{dz}", (0.01, 0.30, 0.03), (0.205, 0, dz), ob((0.07, 0.05, 0.05)), spine, 0, bevel=0)

    # head
    head = pivot("head", neck, (0, 0, 0.0)); j["head"] = head
    ell("skull", (0.25, 0.23, 0.27), (0, 0, 0.27), m_skin, head)
    ell("ear1", (0.03, 0.025, 0.05), (-0.02, 0.235, 0.26), m_skin, head, 0.006)
    ell("ear2", (0.03, 0.025, 0.05), (-0.02, -0.235, 0.26), m_skin, head, 0.006)
    ell("nose", (0.045, 0.035, 0.05), (0.245, 0, 0.21), m_skin, head, 0.006)
    ell("mouth", (0.01, 0.06, 0.012), (0.232, 0, 0.115), toon((0.15, 0.04, 0.04)), head, 0)
    eye_c = (0.12, 0.07, 0.04) if not o else (0.10, 0.06, 0.03)
    eye_e = T["eye_e"] if o else (0.6 if ia else 0)
    m_iris = toon(GREEN if (o and tier >= 1) else ((0.9, 0.8, 0.2) if ia else eye_c), emit=GREEN if (o and tier >= 1) else ((1, 0.9, 0.3) if ia else None), emit_strength=eye_e)
    for sgn in (-1, 1):
        ell(f"sclera{sgn}", (0.045, 0.06, 0.066), (0.21, sgn * 0.09, 0.30), toon((0.95, 0.95, 0.92)), head, 0)
        ell(f"iris{sgn}", (0.022, 0.04, 0.047), (0.248, sgn * 0.09, 0.30), m_iris, head, 0)
        anger = (T["anger"] if o else (0.35 if ia else 0.0))
        box(f"brow{sgn}", (0.03, 0.10, 0.022), (0.222, sgn * 0.095, 0.372), m_hair, head, 0.003, rot=(-sgn * anger, 0, 0), bevel=0.006)
    # hair
    if o:
        ell("hair", (0.27, 0.245, 0.19), (-0.025, 0, 0.385), m_hair, head, 0.012)
        for a in range(7):
            ang = a / 6 * math.pi
            ell(f"curl{a}", (0.06, 0.06, 0.06), (-0.03 + 0.05 * math.cos(ang) * 0, 0.2 * math.cos(ang), 0.5 + 0.03 * math.sin(ang)), m_hair, head, 0.008)
        ell("beard", (0.21, 0.205, 0.10), (0.03, 0, 0.075), m_hair, head, 0.01)
    elif ia:
        ell("hair", (0.265, 0.245, 0.20), (-0.03, 0, 0.37), m_hair, head, 0.012)
        ell("goatee", (0.07, 0.06, 0.09), (0.215, 0, 0.065), m_hair, head, 0.008)
        ell("mustache", (0.03, 0.10, 0.018), (0.235, 0, 0.15), m_hair, head, 0)
        cone("cap", 0.275, 0.13, 0.24, (-0.02, 0, 0.56), ob((0.07, 0.05, 0.07)), head, 0.01)
        ell("feather", (0.03, 0.035, 0.24), (-0.26, 0.10, 0.66), toon((0.85, 0.12, 0.15), rim=0.3), head, 0.006, rot=(0, 0.9, 0))
    else:
        ell("hair", (0.275, 0.25, 0.20), (-0.03, 0, 0.40), m_hair, head, 0.012)
        ell("fringe", (0.12, 0.2, 0.07), (0.15, 0, 0.5), m_hair, head, 0.008)
        ell("nose2", (0.0001, 0.0001, 0.0001), (0, 0, 0), m_skin, head, 0)
        cone("circlet", 0.255, 0.26, 0.035, (0.02, 0, 0.50), m_trim, head, 0.0)
        for n, (px, pz) in enumerate([(-0.07, 0.0), (-0.12, -0.20)]):  # swinging long hair
            hp = pivot(f"hair{n}", head if n == 0 else j["hair0"], (-0.22, 0, 0.38) if n == 0 else (0, 0, -0.27))
            j[f"hair{n}"] = hp
            ell(f"hairlong{n}", (0.09, 0.16 - n * 0.02, 0.19), (0, 0, -0.10), m_hair, hp, 0.01)

    # arms
    for sgn, nm in ((-1, "R"), (1, "L")):
        sh = pivot(f"sh{nm}", spine, (0, sgn * 0.27 * k, 0.47)); j[f"sh{nm}"] = sh
        ell(f"uarm{nm}", (0.078 * k, 0.078 * k, 0.20), (0, 0, -0.16), m_tunic, sh, 0.01)
        el = pivot(f"el{nm}", sh, (0, 0, -0.33)); j[f"el{nm}"] = el
        ell(f"farm{nm}", (0.066 * k, 0.066 * k, 0.16), (0, 0, -0.13), m_tunic if not de else m_skin, el, 0.01)
        cone(f"cuff{nm}", 0.075 * k, 0.07 * k, 0.05, (0, 0, -0.27), m_trim if not ia else m_trou, el, 0.006)
        ell(f"hand{nm}", (0.065, 0.055, 0.072), (0, 0, -0.34), m_skin, el, 0.008)
    # legs
    for sgn, nm in ((-1, "R"), (1, "L")):
        hp = pivot(f"hip{nm}", body, (0, sgn * 0.11 * k, 0)); j[f"hip{nm}"] = hp
        ell(f"thigh{nm}", (0.09 * k, 0.09 * k, 0.17), (0, 0, -0.14), m_trou, hp, 0.01)
        kn = pivot(f"knee{nm}", hp, (0, 0, -0.28)); j[f"knee{nm}"] = kn
        ell(f"shin{nm}", (0.075 * k, 0.075 * k, 0.16), (0, 0, -0.13), m_trou, kn, 0.01)
        cone(f"bootcuff{nm}", 0.085 * k, 0.08 * k, 0.07, (0, 0, -0.18), m_boot, kn, 0.008)
        fb = box(f"boot{nm}", (0.20, 0.11, 0.095), (0.04, 0, -0.30), m_boot, kn, 0.008, bevel=0.03)
        rig.feet.append(fb)
    # Othello: sword at the hip, cloak and aura
    if o:
        ell("scabbard", (0.022, 0.03, 0.17), (-0.05, 0.21, -0.12), toon((0.12, 0.08, 0.07)), body, 0.006, rot=(0, 0.2, 0))
        ell("hilt", (0.03, 0.04, 0.05), (-0.02, 0.20, 0.04), m_trim, body, 0.006)
        cape_c = toon(T["cape"], rim=0.5, rim_color=GREEN if tier >= 2 else (1, 0.8, 0.6))
        lin = toon(T["lining"], emit=T["lining"], emit_strength=T["lining_e"], rim=0.2)
        c0 = pivot("cape0", spine, (-0.20 * k, 0, 0.52)); j["cape0"] = c0
        for n, (w, h) in enumerate([(0.46, 0.30), (0.50, 0.30), (0.54, 0.28)]):
            cp = c0 if n == 0 else j[f"cape{n-1}"]
            cn = pivot(f"cape{n}", cp, (0, 0, -0.30)) if n else c0
            j[f"cape{n}"] = cn
            w2 = [0.52, 0.58, 0.66][n]
            trap(f"capeout{n}", w, w2, h, 0.045, (-0.03, 0, 0.01), cape_c, cn, 0.008)
            trap(f"capelin{n}", w - 0.05, w2 - 0.05, h - 0.03, 0.02, (0.005, 0, 0.0), lin, cn, 0.0)
        trap("hem", 0.66, 0.68, 0.035, 0.055, (-0.03, 0, -0.28), m_trim, j["cape2"], 0.0)
        if T["veins"]:
            vm = glow_mat(GREEN, 1.1)
            for n, y in enumerate([-0.10, 0.0, 0.10]):
                ell(f"vein{n}", (0.006, 0.006, 0.20), (0.225 * k, y + (n - 1) * 0.0, 0.25 + n * 0.03), vm, spine, 0, rot=(0, 0, 0))
            for nm in ("R", "L"):
                ell(f"sveinu{nm}", (0.006, 0.075 * k, 0.12), (0.0, 0, -0.16), vm, j[f"sh{nm}"], 0)
            if T["veins"] > 1:
                ell("vein_neck", (0.006, 0.12, 0.012), (0.13, 0, 0.55), vm, spine, 0)
                for nm in ("R", "L"):
                    ell(f"sveinf{nm}", (0.07 * k, 0.006, 0.12), (0.0, 0, -0.13), vm, j[f"el{nm}"], 0)
        # aura wisps drift around him (positions animated by pose())
        for n in range(T["wisps"]):
            rig.wisps.append(ell(f"wisp{n}", (0.03, 0.03, 0.10), (0, 0, 0), glow_mat(GREEN, 1.0, 0.75), root, 0))
    return rig


def trap(name, w_top, w_bot, h, d, off, mat, parent, outline):
    """Cape panel: trapezoid prism hanging down from its pivot (width top/bottom, height h, thickness d)."""
    import bmesh
    bm = bmesh.new()
    vs = []
    for z, w in ((0, w_top), (-h, w_bot)):
        for x in (-d / 2, d / 2):
            for y in (-w / 2, w / 2):
                vs.append(bm.verts.new((x + off[0], y + off[1], z + off[2])))
    # vs index = z*4 + x*2 + y
    for f in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)):
        bm.faces.new([vs[i] for i in f])
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    from common import _finish
    return _finish(name, bm, mat, parent, outline, smooth=False)


def reset_pose(rig):
    for e in rig.j.values():
        e.rotation_euler = (0, 0, 0)
    rig.j["root"].location = (0, 0, 0)


def ry(rig, name, a):
    if name in rig.j:
        rig.j[name].rotation_euler.y = a


def stance(rig, lean=0.0):
    t = OTH_TIER[rig.tier]["lean"] if rig.kind == "othello" else (0.12 if rig.kind == "iago" else 0.0)
    ry(rig, "spine", t + lean)
    ry(rig, "neck", t * 0.5)


def pose(rig, anim, i, n):
    """Set joint angles for frame i of n of an animation. Y-rotation: + leans/pushes tops forward (+X), limbs (hanging down) swing BACK."""
    reset_pose(rig)
    p = 2 * math.pi * i / n
    o = rig.kind == "othello"
    stance(rig)
    t = OTH_TIER[rig.tier]["lean"] if o else 0
    yaw = {'idle': -38, 'run': -18, 'walk': -18, 'throw': -26}.get(anim, -22)
    grounded = True
    if anim == "idle":
        s = math.sin(p)
        ry(rig, "spine", t + 0.025 * s); ry(rig, "head", -0.02 * s)
        for nm, sg in (("R", 1), ("L", -1)):
            ry(rig, f"sh{nm}", 0.08 * s * sg + 0.05); ry(rig, f"el{nm}", -0.35 - 0.05 * s)
        for c, ph in (("cape0", 0.0), ("cape1", 0.6), ("cape2", 1.1)):
            ry(rig, c, 0.06 + 0.04 * math.sin(p - ph))
        if rig.kind == "desdemona":
            ry(rig, "hair0", 0.1 + 0.05 * s); ry(rig, "hair1", 0.1 + 0.07 * math.sin(p - 0.8))
            for nm in ("R", "L"):  # hands clasped in front
                ry(rig, f"sh{nm}", -0.5); ry(rig, f"el{nm}", -1.2)
        if rig.kind == "iago":  # rubbing hands, scheming
            for nm, sg in (("R", 1), ("L", -1)):
                ry(rig, f"sh{nm}", -0.6 + 0.12 * math.sin(p * 2) * sg); ry(rig, f"el{nm}", -1.3)
    elif anim in ("run", "walk"):
        A = 0.85 if anim == "run" else 0.55
        K = 1.0 if anim == "run" else 0.6
        lean = (0.16 if anim == "run" else 0.05)
        ry(rig, "spine", t + lean); ry(rig, "neck", -0.1)
        for nm, ph in (("R", 0.0), ("L", math.pi)):
            ry(rig, f"hip{nm}", -A * math.sin(p + ph))
            ry(rig, f"knee{nm}", 0.2 + K * max(0.0, math.cos(p + ph - 0.3)))
            ry(rig, f"sh{nm}", A * 0.9 * math.sin(p + ph))
            ry(rig, f"el{nm}", -(0.9 if anim == "run" else 0.4) - 0.3 * max(0, -math.sin(p + ph)))
        for c, ph in (("cape0", 0.0), ("cape1", 0.7), ("cape2", 1.4)):
            ry(rig, c, (0.30 if anim == "run" else 0.12) + 0.10 * math.sin(2 * p - ph))
        ry(rig, "hair0", 0.5 if anim == "run" else 0.2); ry(rig, "hair1", 0.3 + 0.2 * math.sin(2 * p))
    elif anim == "climb":  # back to camera, reaching up the ladder
        yaw = 90
        grounded = False
        for nm, ph in (("R", 0.0), ("L", math.pi)):
            s = math.sin(p + ph)
            ry(rig, f"sh{nm}", -2.0 - 0.55 * s)       # arm reaches up/forward (projected: up)
            ry(rig, f"el{nm}", -0.5 - 0.4 * max(0, -s))
            ry(rig, f"hip{nm}", -0.2 - 0.85 * max(0, s))  # knee comes up on the rung
            ry(rig, f"knee{nm}", 0.3 + 1.2 * max(0, s))
        ry(rig, "spine", 0.08 + t * 0.5)
        rig.j["root"].location.z = 0.04 * math.sin(2 * p) + 0.07
        for c, ph in (("cape0", 0.0), ("cape1", 0.5), ("cape2", 1.0)):
            ry(rig, c, 0.04 + 0.03 * math.sin(p - ph))
    elif anim == "jump":
        grounded = False
        up = i == 0
        for nm, sg in (("R", 1), ("L", -1)):
            ry(rig, f"sh{nm}", -1.9 if up else -1.2); ry(rig, f"el{nm}", -0.4)
            ry(rig, f"hip{nm}", -0.9 if sg > 0 else -0.5); ry(rig, f"knee{nm}", 1.4 if sg > 0 else 0.9)
        ry(rig, "spine", t + 0.05)
        for c, ph in (("cape0", 0), ("cape1", 0), ("cape2", 0)):
            ry(rig, c, 0.45 if not up else 0.15)
        rig.j["root"].location.z = 0.12
    elif anim == "throw":  # overhead throw: wind-up, release at frame 2, follow-through
        seq = [(1.1, -0.15), (2.2, -0.3), (-2.4, 0.15), (-1.0, 0.25), (-0.2, 0.1)]
        a, lean = seq[min(i, len(seq) - 1)]
        if rig.kind == "iago":
            for nm in ("R", "L"):
                ry(rig, f"sh{nm}", -a if a < 0 else a * 0.8); ry(rig, f"el{nm}", -0.3)
        else:
            ry(rig, "shR", a); ry(rig, "elR", -0.4); ry(rig, "shL", -0.3)
        ry(rig, "spine", t + lean)
        ry(rig, "hipR", -0.25); ry(rig, "hipL", 0.35); ry(rig, "kneeL", 0.4)
        for c in ("cape0", "cape1", "cape2"):
            ry(rig, c, 0.15 + lean)
    elif anim == "hurt":
        ry(rig, "spine", -0.2); ry(rig, "head", -0.25)
        for nm in ("R", "L"):
            ry(rig, f"sh{nm}", 0.6); ry(rig, f"el{nm}", -0.3)
        for c in ("cape0", "cape1", "cape2"):
            ry(rig, c, 0.3)
    elif anim == "kneel":
        ry(rig, "hipR", -1.5); ry(rig, "kneeR", 1.5); ry(rig, "hipL", 0.3); ry(rig, "kneeL", 2.2)
        ry(rig, "spine", 0.3); ry(rig, "neck", 0.5)
        for nm in ("R", "L"):
            ry(rig, f"sh{nm}", -0.2); ry(rig, f"el{nm}", -0.5)
        rig.j["root"].location.z = 0.2
    rig.j["root"].rotation_euler.z = math.radians(yaw)
    # aura wisps: drift upward in a loop around the body
    for w, wi in zip(rig.wisps, range(len(rig.wisps))):
        ph = p + wi * 1.9
        rad = 0.45 + 0.12 * (wi % 3)
        a = wi * 2.4 + 0.5 * math.sin(ph)
        w.location = (math.cos(a) * rad * 0.6, math.sin(a) * rad, 0.2 + ((wi * 0.37 + i / n) % 1.0) * 1.6)
        w.rotation_euler = (0, 0.3 * math.sin(ph), 0.4 * wi)
    return grounded


def ground(rig):
    bpy.context.view_layer.update()
    rig.j["root"].location.z = 0
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    lo = 9e9
    for f in rig.feet:
        e = f.evaluated_get(dg)
        for c in e.bound_box:
            lo = min(lo, (e.matrix_world @ Vector(c)).z)
    rig.j["root"].location.z = -lo + 0.005


def setup_scene(rig):
    sc = reset()
    return sc


def main():
    a = args()
    kind, tier = a[0], int(a[1])
    anims = a[2].split(",")
    sc = reset()
    world((0.42, 0.45, 0.62), 0.9)
    rig = build(kind, tier)
    camera(HEIGHT / 2, HEIGHT, FRAME_W, FRAME_H)
    sun("key", (-0.45, 0.55, -0.75), 3.4, (1.0, 0.95, 0.88))
    sun("rim", (0.15, -0.8, -0.35), 2.2, (0.55, 1.0, 0.6) if (kind == "othello" and tier >= 2) else (0.75, 0.85, 1.0))
    counts = dict(idle=6, run=8, walk=8, climb=8, jump=2, throw=5, hurt=1, kneel=1)
    outdir = os.path.join(RENDERS, f"{kind}_t{tier}")
    for an in anims:
        n = counts[an]
        for i in range(n):
            g = pose(rig, an, i, n)
            if g:
                ground(rig)
            render(os.path.join(outdir, f"{an}_{i:02d}.png"))
    print("RENDERED", kind, tier, anims)


if __name__ == "__main__":
    main()
