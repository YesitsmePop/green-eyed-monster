"""Shared Blender helpers: toon materials, outline, primitive builders, camera, render.
Run with Blender 5.3 headless, e.g.:
  blender -b --factory-startup --python-exit-code 1 -P art/scripts/characters.py -- othello 0 idle,run
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector, Euler

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
RENDERS = os.path.join(ROOT, "art", "renders")
_mats = {}


def args():
    return sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.film_transparent = True
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    sc.eevee.taa_render_samples = 48
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.render.filter_size = 1.2
    return sc


def world(color=(0.35, 0.38, 0.55), strength=0.8):
    w = bpy.data.worlds.new("w")
    bpy.context.scene.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (*color, 1)
    bg.inputs[1].default_value = strength
    return w


def _n(nt, kind, **kw):
    n = nt.nodes.new(kind)
    for k, v in kw.items():
        setattr(n, k, v)
    return n


def toon(color, emit=None, emit_strength=0.0, shadow=(0.50, 0.44, 0.68), rim=0.0, rim_color=(0.6, 1.0, 0.6), steps=3, alpha=1.0, brick=0.0):
    """Cel-shaded material: diffuse -> ShaderToRGB -> constant ramp, tinted shadows, optional rim + emission."""
    key = (tuple(round(c, 3) for c in color), emit and tuple(emit), round(emit_strength, 2), tuple(shadow), rim, steps, alpha, brick)
    if key in _mats:
        return _mats[key]
    m = bpy.data.materials.new("toon")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = _n(nt, "ShaderNodeOutputMaterial")
    diff = _n(nt, "ShaderNodeBsdfDiffuse")
    diff.inputs[0].default_value = (1, 1, 1, 1)
    s2r = _n(nt, "ShaderNodeShaderToRGB")
    ramp = _n(nt, "ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "CONSTANT"
    els = ramp.color_ramp.elements
    els[0].position = 0.0
    els[0].color = (*shadow, 1)
    els[1].position = 0.30
    els[1].color = (0.82, 0.80, 0.92, 1)
    e3 = els.new(0.62)
    e3.color = (1.0, 1.0, 1.0, 1)
    if steps > 3:
        e4 = els.new(0.85)
        e4.color = (1.12, 1.10, 1.05, 1)
    mul = _n(nt, "ShaderNodeMix", data_type="RGBA", blend_type="MULTIPLY")
    mul.inputs[0].default_value = 1.0
    if brick:  # stone-block pattern on the XZ plane (faces the camera), driven by object coordinates
        tc = _n(nt, "ShaderNodeTexCoord")
        mp = _n(nt, "ShaderNodeMapping")
        mp.inputs["Rotation"].default_value = (math.radians(90), 0, 0)
        br = _n(nt, "ShaderNodeTexBrick")
        br.inputs["Color1"].default_value = (*[c * 1.08 for c in color], 1)
        br.inputs["Color2"].default_value = (*[c * 0.90 for c in color], 1)
        br.inputs["Mortar"].default_value = (*[c * 0.55 for c in color], 1)
        br.inputs["Scale"].default_value = brick
        br.inputs["Mortar Size"].default_value = 0.012
        br.inputs["Brick Width"].default_value = 1.4
        br.inputs["Row Height"].default_value = 0.6
        nt.links.new(tc.outputs["Object"], mp.inputs[0])
        nt.links.new(mp.outputs[0], br.inputs["Vector"])
        nt.links.new(br.outputs["Color"], mul.inputs[6])
    else:
        mul.inputs[6].default_value = (*color, 1)
    last = mul.outputs[2]
    nt.links.new(diff.outputs[0], s2r.inputs[0])
    nt.links.new(s2r.outputs[0], ramp.inputs[0])
    nt.links.new(ramp.outputs[0], mul.inputs[7])
    if rim > 0:
        fr = _n(nt, "ShaderNodeLayerWeight")
        fr.inputs[0].default_value = 0.35
        rr = _n(nt, "ShaderNodeValToRGB")
        rr.color_ramp.interpolation = "CONSTANT"
        rr.color_ramp.elements[0].position = 0.0
        rr.color_ramp.elements[0].color = (0, 0, 0, 1)
        rr.color_ramp.elements[1].position = 0.78
        rr.color_ramp.elements[1].color = (*[c * rim for c in rim_color], 1)
        nt.links.new(fr.outputs["Facing"], rr.inputs[0])
        add = _n(nt, "ShaderNodeMix", data_type="RGBA", blend_type="ADD")
        add.inputs[0].default_value = 1.0
        nt.links.new(last, add.inputs[6])
        nt.links.new(rr.outputs[0], add.inputs[7])
        last = add.outputs[2]
    if emit and emit_strength > 0:
        add2 = _n(nt, "ShaderNodeMix", data_type="RGBA", blend_type="ADD")
        add2.inputs[0].default_value = 1.0
        nt.links.new(last, add2.inputs[6])
        add2.inputs[7].default_value = (*[c * emit_strength for c in emit], 1)
        last = add2.outputs[2]
    em = _n(nt, "ShaderNodeEmission")
    nt.links.new(last, em.inputs[0])
    surf = em.outputs[0]
    if alpha < 1.0:
        tr = _n(nt, "ShaderNodeBsdfTransparent")
        mix = _n(nt, "ShaderNodeMixShader")
        mix.inputs[0].default_value = alpha
        nt.links.new(tr.outputs[0], mix.inputs[1])
        nt.links.new(em.outputs[0], mix.inputs[2])
        surf = mix.outputs[0]
    nt.links.new(surf, out.inputs[0])
    if alpha < 1.0:
        m.surface_render_method = "BLENDED"
    _mats[key] = m
    return m


def glow_mat(color, strength=3.0, alpha=1.0):
    key = ("glow", tuple(color), strength, alpha)
    if key in _mats:
        return _mats[key]
    m = bpy.data.materials.new("glow")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = _n(nt, "ShaderNodeOutputMaterial")
    em = _n(nt, "ShaderNodeEmission")
    em.inputs[0].default_value = (*color, 1)
    em.inputs[1].default_value = strength
    surf = em.outputs[0]
    if alpha < 1.0:
        tr = _n(nt, "ShaderNodeBsdfTransparent")
        mix = _n(nt, "ShaderNodeMixShader")
        mix.inputs[0].default_value = alpha
        nt.links.new(tr.outputs[0], mix.inputs[1])
        nt.links.new(em.outputs[0], mix.inputs[2])
        surf = mix.outputs[0]
    nt.links.new(surf, out.inputs[0])
    if alpha < 1.0:
        m.surface_render_method = "BLENDED"
    _mats[key] = m
    return m


def outline_mat():
    if "outline" in _mats:
        return _mats["outline"]
    m = bpy.data.materials.new("outline")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = _n(nt, "ShaderNodeOutputMaterial")
    em = _n(nt, "ShaderNodeEmission")
    em.inputs[0].default_value = (0.03, 0.02, 0.05, 1)
    nt.links.new(em.outputs[0], out.inputs[0])
    m.use_backface_culling = True
    _mats["outline"] = m
    return m


# ---- geometry builders (all coordinates baked into the mesh, object transform stays identity) ----
def _finish(name, bm, mat, parent, outline, smooth=True):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.data.materials.append(mat)
    if outline:
        ob.data.materials.append(outline_mat())
        mod = ob.modifiers.new("outline", "SOLIDIFY")
        mod.thickness = outline
        mod.offset = 1.0
        mod.use_flip_normals = True
        mod.material_offset = 1
    if parent:
        ob.parent = parent
    return ob


def ell(name, r, c=(0, 0, 0), mat=None, parent=None, outline=0.012, rot=(0, 0, 0), seg=20, ring=14):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=ring, radius=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * r[0], v.co.y * r[1], v.co.z * r[2]))
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Euler(rot).to_matrix())
    bmesh.ops.translate(bm, verts=bm.verts, vec=c)
    return _finish(name, bm, mat, parent, outline)


def box(name, s, c=(0, 0, 0), mat=None, parent=None, outline=0.01, rot=(0, 0, 0), bevel=0.02):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * s[0], v.co.y * s[1], v.co.z * s[2]))
    if bevel:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=2, affect="EDGES")
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Euler(rot).to_matrix())
    bmesh.ops.translate(bm, verts=bm.verts, vec=c)
    return _finish(name, bm, mat, parent, outline, smooth=False)


def cone(name, r1, r2, depth, c=(0, 0, 0), mat=None, parent=None, outline=0.012, rot=(0, 0, 0), seg=24):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r1, radius2=r2, depth=depth)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Euler(rot).to_matrix())
    bmesh.ops.translate(bm, verts=bm.verts, vec=c)
    return _finish(name, bm, mat, parent, outline)


def pivot(name, parent=None, loc=(0, 0, 0)):
    e = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(e)
    e.empty_display_size = 0.05
    e.location = loc
    if parent:
        e.parent = parent
    return e


# ---- camera / lights / render ----
def camera(center_z, height, w, h, yaw=0.0, distance=10.0):
    sc = bpy.context.scene
    cam = bpy.data.cameras.new("cam")
    cam.type = "ORTHO"
    cam.ortho_scale = height
    co = bpy.data.objects.new("cam", cam)
    bpy.context.scene.collection.objects.link(co)
    co.location = (0, -distance, center_z)
    co.rotation_euler = (math.radians(90), 0, 0)
    sc.camera = co
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.resolution_percentage = 100
    cam.sensor_fit = "VERTICAL"
    return co


def sun(name, direction, energy, color=(1, 1, 1), angle=6):
    ld = bpy.data.lights.new(name, "SUN")
    ld.energy = energy
    ld.color = color
    ld.angle = math.radians(angle)
    lo = bpy.data.objects.new(name, ld)
    bpy.context.scene.collection.objects.link(lo)
    lo.rotation_euler = Vector(direction).to_track_quat("-Z", "Y").to_euler()
    return lo


def render(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
