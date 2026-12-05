"""Geometry helpers for clean, modifier-based modelling: lathes from measured profiles, lofts from cross
sections, rounded boxes, tubes along curves, bevels that catch light, and auto-smooth by angle.

Rules: model at real size in metres; every visible edge gets a bevel (0.5-1.5% of the object's size,
2-3 segments) so it catches a highlight; keep quads so subdivision and bevels stay clean.
"""
import bpy, bmesh, math
from mathutils import Vector, Matrix


def link(obj, collection=None):
    (collection or bpy.context.scene.collection).objects.link(obj)
    return obj


def mesh_object(name, verts, faces, uvs=None, smooth=True, collection=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces])
    if uvs is not None:
        uvl = me.uv_layers.new(name='UVMap')
        for poly in me.polygons:
            for li, vi in zip(poly.loop_indices, poly.vertices):
                uvl.data[li].uv = uvs[vi]
    me.validate(); me.update()
    if smooth:
        for p in me.polygons: p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    return link(ob, collection)


def lathe(name, profile, segments=128, wobble=0.0, seed=0, close_top=False, close_bottom=False, collection=None):
    """Revolve a profile [(radius, z), ...] (bottom to top) around Z. UV in metres: u = around the widest
    circumference, v = arc length up the profile (so woven and printed textures keep real scale).
    wobble (metres) adds a tiny hand-made irregularity (thrown pottery is never a perfect solid of revolution)."""
    import random
    rnd = random.Random(seed)
    phases = [rnd.uniform(0, 6.283) for _ in range(4)]
    verts, uvs, faces = [], [], []
    # arc length for v
    L = [0.0]
    for i in range(1, len(profile)):
        (r0, z0), (r1, z1) = profile[i - 1], profile[i]
        L.append(L[-1] + math.hypot(r1 - r0, z1 - z0))
    rmax = max(r for r, _ in profile) or 0.01
    circ = 2 * math.pi * rmax
    ring = segments
    for i, (r, z) in enumerate(profile):
        for j in range(ring + 1):
            a = 2 * math.pi * j / ring
            w = 0.0
            if wobble:
                w = wobble * (0.6 * math.sin(2 * a + phases[0] + z * 9) + 0.4 * math.sin(3 * a + phases[1] + z * 5))
            rr = max(0.0, r + w * (r > 1e-5))
            verts.append((rr * math.cos(a), rr * math.sin(a), z))
            uvs.append((circ * j / ring, L[i]))
    w = ring + 1
    for i in range(len(profile) - 1):
        for j in range(ring):
            a, b = i * w + j, i * w + j + 1
            faces.append((a, b, b + w, a + w))
    ob = mesh_object(name, verts, faces, uvs, collection=collection)
    # weld the seam (duplicate column for UVs is fine for rendering; merge by distance keeps normals smooth)
    bm = bmesh.new(); bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bm.to_mesh(ob.data); bm.free()
    smooth_by_angle(ob, 40)
    return ob


def loft(name, sections, closed=False, uv_scale=(1.0, 1.0), collection=None, smooth=True):
    """Skin a list of cross sections (each a list of 3D points, same count) into a quad mesh.
    UV: u along the sections (arc length), v across each section (arc length, metres) so textures keep
    real scale."""
    rows = len(sections); cols = len(sections[0])
    verts, uvs, faces = [], [], []
    ulen = [0.0]
    for i in range(1, rows):
        a = Vector(sections[i - 1][cols // 2]); b = Vector(sections[i][cols // 2])
        ulen.append(ulen[-1] + (b - a).length)
    for i, sec in enumerate(sections):
        acc = 0.0
        for j, p in enumerate(sec):
            if j: acc += (Vector(p) - Vector(sec[j - 1])).length
            verts.append(tuple(p)); uvs.append((ulen[i] * uv_scale[0], acc * uv_scale[1]))
    for i in range(rows - 1):
        for j in range(cols - (0 if closed else 1)):
            j2 = (j + 1) % cols
            faces.append((i * cols + j, i * cols + j2, (i + 1) * cols + j2, (i + 1) * cols + j))
    return mesh_object(name, verts, faces, uvs, smooth=smooth, collection=collection)


def rounded_box(name, size, radius=0.004, segments=3, location=(0, 0, 0), collection=None):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=location)
    ob = bpy.context.active_object; ob.name = name
    ob.scale = size
    bpy.ops.object.transform_apply(scale=True)
    bevel(ob, radius, segments, angle=None)
    for p in ob.data.polygons: p.use_smooth = True
    if collection: _move(ob, collection)
    return ob


def tube(name, points, radius=0.003, resolution=8, collection=None, smooth_curve=True):
    """A cable, cord, bungee or rod: a bevelled curve through points."""
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'
    cu.bevel_depth = radius; cu.bevel_resolution = resolution // 2; cu.use_fill_caps = True
    sp = cu.splines.new('NURBS' if smooth_curve else 'POLY')
    sp.points.add(len(points) - 1)
    for p, q in zip(sp.points, points): p.co = (*q, 1.0)
    if smooth_curve: sp.order_u = min(4, len(points)); sp.use_endpoint_u = True
    ob = bpy.data.objects.new(name, cu)
    link(ob, collection)
    return ob


def bevel(ob, width, segments=3, angle=30, harden=True):
    m = ob.modifiers.new('Bevel', 'BEVEL')
    m.width = width; m.segments = segments
    m.limit_method = 'ANGLE' if angle else 'NONE'
    if angle: m.angle_limit = math.radians(angle)
    try: m.harden_normals = harden
    except Exception: pass
    m.miter_outer = 'MITER_ARC'
    return m


def solidify(ob, thickness, offset=-1.0):
    m = ob.modifiers.new('Solidify', 'SOLIDIFY'); m.thickness = thickness; m.offset = offset
    m.use_even_offset = True
    return m


def subsurf(ob, levels=2, render=None):
    m = ob.modifiers.new('Subsurf', 'SUBSURF'); m.levels = levels; m.render_levels = render or levels
    return m


def smooth_by_angle(ob, degrees=35):
    me = ob.data
    for p in me.polygons: p.use_smooth = True
    try:
        bpy.context.view_layer.objects.active = ob
        ob.select_set(True)
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(degrees))
        ob.select_set(False)
    except Exception:
        try: me.set_sharp_from_angle(angle=math.radians(degrees))
        except Exception: pass


def apply_all(ob):
    bpy.context.view_layer.objects.active = ob
    for m in list(ob.modifiers):
        try: bpy.ops.object.modifier_apply(modifier=m.name)
        except Exception as e: print('[apollo] apply', m.name, e)


def to_mesh(ob):
    """Convert curves/text to mesh (for export)."""
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.convert(target='MESH')
    ob.select_set(False)
    return bpy.context.view_layer.objects.active


def parent(child, par):
    child.parent = par
    return child


def bounds(objs):
    """World-space bounds of the evaluated geometry (modifiers and curve bevels included)."""
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    lo = Vector((1e9, 1e9, 1e9)); hi = Vector((-1e9, -1e9, -1e9)); any_ = False
    for o in objs:
        if o.type not in ('MESH', 'CURVE', 'FONT'): continue
        oe = o.evaluated_get(dg)
        try: me = oe.to_mesh()
        except Exception: me = None
        if not me: continue
        mw = oe.matrix_world
        for v in me.vertices:
            p = mw @ v.co; any_ = True
            lo.x, lo.y, lo.z = min(lo.x, p.x), min(lo.y, p.y), min(lo.z, p.z)
            hi.x, hi.y, hi.z = max(hi.x, p.x), max(hi.y, p.y), max(hi.z, p.z)
        oe.to_mesh_clear()
    if not any_: return Vector((0, 0, 0)), Vector((0, 0, 0))
    return lo, hi


def _move(ob, col):
    for c in ob.users_collection: c.objects.unlink(ob)
    col.objects.link(ob)
