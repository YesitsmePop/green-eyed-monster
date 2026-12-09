# Probe: check the engine enum, render a lit cube to a PNG. Run via art/scripts/blender.ps1-style command in docs.
import bpy, sys, os
sc = bpy.context.scene
engines = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items]
print("VERSION", bpy.app.version_string, "ENGINES", engines)
eevee = [e for e in engines if 'EEVEE' in e][0]
sc.render.engine = eevee
sc.render.film_transparent = True
sc.view_settings.view_transform = 'Standard'
print("VIEW TRANSFORMS", [v.identifier for v in bpy.types.ColorManagedViewSettings.bl_rna.properties['view_transform'].enum_items])
bpy.ops.mesh.primitive_cube_add()
cube = bpy.context.object
mat = bpy.data.materials.new("m"); mat.use_nodes = True
bsdf = mat.node_tree.nodes.get("Principled BSDF")
print("BSDF INPUTS", [i.name for i in bsdf.inputs][:30])
cube.data.materials.append(mat)
bpy.ops.object.light_add(type='SUN', location=(3, -3, 5))
bpy.ops.object.camera_add(location=(0, -8, 0), rotation=(1.5708, 0, 0))
sc.camera = bpy.context.object
sc.camera.data.type = 'ORTHO'; sc.camera.data.ortho_scale = 4
sc.render.resolution_x = sc.render.resolution_y = 128
sc.render.filepath = os.path.abspath("art/renders/probe.png")
bpy.ops.render.render(write_still=True)
print("DONE", os.path.exists(sc.render.filepath))
