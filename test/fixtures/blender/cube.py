"""Smallest scene for the runner smoke test: a bevelled cube on the abstract preset."""
import bpy
from apollo_bpy import geo, materials as M

PRESET = 'none'


def build(ctx):
    ob = geo.rounded_box('Cube', (0.1, 0.1, 0.1), 0.008) if hasattr(geo, 'rounded_box') else None
    if ob is None:
        bpy.ops.mesh.primitive_cube_add(size=0.1, location=(0, 0, 0.05)); ob = bpy.context.active_object
    mat, n = M.new_material('Grey')
    n.out(M.principled(n, base=M.hexrgb('#888888'), rough=0.5))
    ob.data.materials.append(mat)
    sun = bpy.data.lights.new('Sun', 'SUN'); so = bpy.data.objects.new('Sun', sun); bpy.context.scene.collection.objects.link(so)
    return {'subject': [ob]}


def shot(ctx, size, mode, t=0.0):
    return {'focal': 50, 'fstop': 0, 'azimuth': -30 + 40 * t, 'elevation': 20, 'fill': 0.6}
