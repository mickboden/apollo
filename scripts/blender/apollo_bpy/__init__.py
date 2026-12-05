"""Apollo's Blender library: scene set-up, materials, studio lighting presets, cameras, animation and export.

Run inside Blender (blender -b -P scripts/blender/run.py -- ...). Every helper is plain bpy; nothing here
needs an add-on. A product scene is a small Python file with build(ctx) (and optionally animate(ctx, t)
and cameras(ctx)) that uses these helpers; see scripts/blender/examples/ and the blender agent brief.
"""
from . import core, materials, lighting, camera, anim, geo, assets  # noqa: F401
