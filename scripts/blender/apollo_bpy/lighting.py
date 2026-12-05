"""Lighting presets built like a real photo set, scaled to the subject.

Each preset takes the subject's bounds (lo, hi Vectors, metres) and returns a dict of what it made.
- product_studio: paper sweep, big soft key with a grid, fill card, twin strip rims, studio HDRI for reflections.
- tabletop_editorial: a real wood tabletop and plaster wall, soft window light from the side through a
  window-frame gobo (the shadow pattern on the wall), warm bounce, interior HDRI.
- outdoor_hdri: a Poly Haven sky/landscape HDRI as light and background with a shadow-catcher ground.
- abstract_hero: dark seamless set, top key, coloured gel rims, a low-gloss floor that holds a reflection.
Contact shadows come from the soft key on a real ground; never fake them with a blob.
"""
import bpy, math
from mathutils import Vector
from . import materials as M, assets, geo


def kelvin(k):
    """Approximate blackbody colour (linear RGB) for a colour temperature."""
    t = k / 100.0
    r = 255 if t <= 66 else 329.698727446 * ((t - 60) ** -0.1332047592)
    g = 99.4708025861 * math.log(t) - 161.1195681661 if t <= 66 else 288.1221695283 * ((t - 60) ** -0.0755148492)
    b = 255 if t >= 66 else (0 if t <= 19 else 138.5177312231 * math.log(t - 10) - 305.0447927307)
    srgb = [max(0, min(255, c)) / 255 for c in (r, g, b)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb)


def _aim(ob, target):
    d = Vector(target) - ob.location
    ob.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()


def area(name, loc, target, size=(1, 1), power=100.0, k=5600, spread=180, shape='RECTANGLE', visible=False):
    li = bpy.data.lights.new(name, 'AREA')
    li.shape = shape; li.size = size[0]; li.size_y = size[1]
    li.energy = power; li.color = kelvin(k)
    try: li.spread = math.radians(spread)
    except Exception: pass
    ob = bpy.data.objects.new(name, li); bpy.context.scene.collection.objects.link(ob)
    ob.location = loc; _aim(ob, target)
    try: ob.visible_camera = visible
    except Exception: pass
    return ob


def point(name, loc, power=40.0, radius=0.02, k=2700):
    li = bpy.data.lights.new(name, 'POINT'); li.energy = power; li.color = kelvin(k)
    li.shadow_soft_size = radius
    ob = bpy.data.objects.new(name, li); bpy.context.scene.collection.objects.link(ob); ob.location = loc
    return ob


def sun(name, direction_to, strength=3.0, angle=2.0, k=5400):
    li = bpy.data.lights.new(name, 'SUN'); li.energy = strength; li.angle = math.radians(angle); li.color = kelvin(k)
    ob = bpy.data.objects.new(name, li); bpy.context.scene.collection.objects.link(ob)
    ob.location = Vector(direction_to) * 5
    _aim(ob, (0, 0, 0))
    return ob


def world_hdri(hdri_id, strength=0.5, rotation=0.0, visible=False, bg=(0.8, 0.8, 0.8), res='2k'):
    """HDRI for light and reflections. visible=False shows a flat bg colour to the camera instead."""
    w = bpy.data.worlds.new('World'); bpy.context.scene.world = w
    try: w.use_nodes = True
    except Exception: pass
    nt = w.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputWorld')
    path = assets.hdri(hdri_id, res) if hdri_id else None
    bgn = nt.nodes.new('ShaderNodeBackground'); bgn.inputs['Strength'].default_value = strength
    if path:
        env = nt.nodes.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(path, check_existing=True)
        tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping')
        mp.inputs['Rotation'].default_value = (0, 0, math.radians(rotation))
        nt.links.new(tc.outputs['Generated'], mp.inputs['Vector']); nt.links.new(mp.outputs[0], env.inputs['Vector'])
        nt.links.new(env.outputs['Color'], bgn.inputs['Color'])
    else:
        bgn.inputs['Color'].default_value = (*bg[:3], 1)
    if visible:
        nt.links.new(bgn.outputs[0], out.inputs['Surface'])
    else:
        lp = nt.nodes.new('ShaderNodeLightPath'); flat = nt.nodes.new('ShaderNodeBackground')
        flat.inputs['Color'].default_value = (*bg[:3], 1); flat.inputs['Strength'].default_value = 1.0
        mix = nt.nodes.new('ShaderNodeMixShader')
        nt.links.new(lp.outputs['Is Camera Ray'], mix.inputs['Fac'])
        nt.links.new(bgn.outputs[0], mix.inputs[1]); nt.links.new(flat.outputs[0], mix.inputs[2])
        nt.links.new(mix.outputs[0], out.inputs['Surface'])
    return w


def sweep(name, width, depth, height, radius, color='#e7e3dc', z=0.0, y_back=None):
    """A seamless cyclorama: floor running back into a curved wall (UV in metres)."""
    yb = y_back if y_back is not None else depth * 0.5
    prof = []
    yf = -depth * 0.5
    prof.append((yf, z))
    steps = 40
    y0 = yb - radius
    prof.append((y0, z))
    for i in range(1, steps + 1):
        a = (math.pi / 2) * i / steps
        prof.append((y0 + radius * math.sin(a), z + radius * (1 - math.cos(a))))
    prof.append((yb, z + height))
    secs = []
    for x in (-width / 2, width / 2):
        secs.append([(x, y, zz) for (y, zz) in prof])
    ob = geo.loft(name, secs)
    for p in ob.data.polygons: p.use_smooth = True
    M.assign(ob, M.backdrop(name, color))
    return ob


def _size(lo, hi):
    c = (lo + hi) / 2
    r = max((hi - lo).length / 2, 0.05)
    return c, r


def product_studio(lo, hi, backdrop='#e6e2db', key_k=5600, rim_k=6500, hdri='studio_small_08', key_side=-1,
                   intensity=1.0, key_power=None, fill=0.12, top=0.12, rim=0.35, hdri_strength=0.12, wash=0.5):
    c, r = _size(lo, hi)
    floor = lo.z
    sw = sweep('Sweep', r * 40, r * 16, r * 14, r * 3.6, backdrop, z=floor, y_back=r * 4.6)
    s = intensity
    kp = key_power or 9.0 * (r / 0.3) ** 2
    # key: a large softbox close to the subject (about 1.5 subject-diameters away) so light falls off across
    # flat panels and the set darkens away from the product, like a real studio; flagged by its spread
    key = area('Key softbox', (c.x + key_side * r * 0.85, c.y - r * 1.3, c.z + r * 1.4), c, (r * 1.6, r * 0.75), kp * s, key_k, spread=55)
    fill = area('Fill', (c.x - key_side * r * 2.5, c.y - r * 2.0, c.z + r * 0.5), c, (r * 2.5, r * 2.5), kp * fill * s, key_k, spread=90)
    # rims: tall strips at the sides, slightly behind, aimed across the subject and flagged so they don't wash the set
    rim_l = area('Rim strip L', (c.x - r * 1.9, c.y + r * 0.9, c.z + r * 0.5), c, (r * 0.2, r * 1.6), kp * rim * s, rim_k, spread=28)
    rim_r = area('Rim strip R', (c.x + r * 1.9, c.y + r * 1.0, c.z + r * 0.6), c, (r * 0.2, r * 1.6), kp * rim * 0.8 * s, rim_k, spread=28)
    top = area('Top', (c.x, c.y + r * 0.3, c.z + r * 2.2), c, (r * 1.4, r * 1.0), kp * top * s, key_k, spread=50)
    # background wash: a soft glow on the sweep behind the subject for separation (doesn't touch the subject)
    # background wash: a soft pool of light on the sweep behind the subject for separation. It hangs high and
    # points almost straight down, so its emitting plane never slices the floor into a hard line in frame,
    # and light linking keeps it off the subject
    wash = area('Backdrop wash', (c.x + r * 0.2, c.y + r * 2.4, floor + r * 2.6), (c.x + r * 0.2, c.y + r * 3.4, floor + r * 0.4),
                (r * 4.0, r * 1.5), kp * wash * s, key_k, spread=180)
    try: wash.visible_glossy = False
    except Exception: pass
    link_to_subject([wash], [sw], name='Set (wash only)')
    world_hdri(hdri, hdri_strength * s, rotation=40, visible=False, bg=tuple(x * 0.25 for x in M.hexrgb(backdrop)[:3]))
    return {'backdrop': sw, 'lights': [key, fill, rim_l, rim_r, top, wash], 'radius': r, 'center': c}


def tabletop_editorial(lo, hi, wood='oak_veneer_01', wall='white_stucco', wall_tint='#e6ddcf', sun_k=4700,
                       gobo=True, hdri='white_home_studio', intensity=1.0, wall_distance=None, table_scale=1.0,
                       sun_dir=(-0.82, -0.32, 0.42), wood_opts=None):
    c, r = _size(lo, hi)
    floor = lo.z
    tw, td, th = r * 9 * table_scale, r * 5 * table_scale, 0.035
    bpy.ops.mesh.primitive_cube_add(size=1, location=(c.x, c.y + r * 0.8, floor - th / 2))
    table = bpy.context.active_object; table.name = 'Tabletop'; table.scale = (tw, td, th)
    bpy.ops.object.transform_apply(scale=True)
    geo.bevel(table, 0.003, 3, angle=None)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.cube_project(cube_size=1.0); bpy.ops.object.mode_set(mode='OBJECT')
    M.assign(table, M.wood_pbr('Table wood', wood, **({'scale': 1.0} | (wood_opts or {}))))
    wd = wall_distance or r * 2.6
    bpy.ops.mesh.primitive_plane_add(size=1, location=(c.x, c.y + wd, floor + r * 4))
    wallo = bpy.context.active_object; wallo.name = 'Wall'; wallo.scale = (r * 20, r * 10, 1); wallo.rotation_euler = (math.radians(90), 0, 0)
    bpy.ops.object.transform_apply(scale=True, rotation=True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.cube_project(cube_size=1.5); bpy.ops.object.mode_set(mode='OBJECT')
    M.assign(wallo, M.plaster_pbr('Wall plaster', wall, tint=wall_tint))
    # floor below table so bounce isn't black
    s = intensity
    sn = sun('Window sun', sun_dir, 6.5 * s, angle=0.8, k=sun_k)
    made = [table, wallo]
    if gobo:
        # the window's light patch lands on the wall just behind and beside the subject, so the subject and
        # its cast shadow sit inside the patch (the classic editorial still life)
        target = Vector((c.x + r * 0.35, c.y + wd * 0.55, floor + r * 0.8))
        made.append(_window_gobo(sn, target, r))
    win = area('Window soft', (c.x - r * 4.5, c.y - r * 0.5, c.z + r * 1.6), c, (r * 3.0, r * 4.0), 40 * (r / 0.3) ** 2 * s, 6500, spread=120)
    bounce = area('Warm bounce', (c.x + r * 3.5, c.y - r * 2.5, c.z + r * 0.2), c, (r * 3, r * 3), 10 * (r / 0.3) ** 2 * s, 3600, spread=150)
    world_hdri(hdri, 0.15 * s, rotation=120, visible=False, bg=M.hexrgb(wall_tint))
    return {'table': table, 'wall': wallo, 'lights': [sn, win, bounce], 'radius': r, 'center': c, 'made': made}


def _window_gobo(sun_ob, target, r):
    """A window frame (4 panes + mullions) between the sun and the set, out of camera view; casts the
    soft shadow pattern on the wall and table."""
    d = sun_ob.rotation_euler.to_quaternion() @ Vector((0, 0, 1))  # towards the sun
    centre = target + d.normalized() * r * 9
    pane_w, pane_h, bar = r * 1.5, r * 2.0, r * 0.09
    import bmesh
    me = bpy.data.meshes.new('Gobo'); bm = bmesh.new()
    def box(x0, y0, x1, y1):
        vs = [bm.verts.new((x, y, 0)) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
        bm.faces.new(vs)
    W, H = pane_w * 2 + bar * 3, pane_h * 2 + bar * 3
    box(-W / 2 - r * 4, -H / 2 - r * 4, -W / 2, H / 2 + r * 4)
    box(W / 2, -H / 2 - r * 4, W / 2 + r * 4, H / 2 + r * 4)
    box(-W / 2, H / 2, W / 2, H / 2 + r * 4)
    box(-W / 2, -H / 2 - r * 4, W / 2, -H / 2)
    box(-bar / 2, -H / 2, bar / 2, H / 2)
    box(-W / 2, -bar / 2, W / 2, bar / 2)
    box(-W / 2, -H / 2, -W / 2 + bar, H / 2); box(W / 2 - bar, -H / 2, W / 2, H / 2)
    box(-W / 2, H / 2 - bar, W / 2, H / 2); box(-W / 2, -H / 2, W / 2, -H / 2 + bar)
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new('Window gobo', me); bpy.context.scene.collection.objects.link(ob)
    ob.location = centre
    ob.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    ob.rotation_euler.rotate_axis('Z', math.radians(8))
    try:
        ob.visible_camera = False; ob.visible_glossy = False; ob.visible_diffuse = False
    except Exception: pass
    mat, n = M.new_material('Gobo black'); n.out(M.principled(n, base=(0, 0, 0, 1), rough=1.0))
    M.assign(ob, mat)
    return ob


def outdoor_hdri(lo, hi, hdri='kloofendal_48d_partly_cloudy_puresky', strength=1.0, rotation=0.0):
    c, r = _size(lo, hi)
    bpy.ops.mesh.primitive_plane_add(size=r * 40, location=(c.x, c.y, lo.z))
    g = bpy.context.active_object; g.name = 'Shadow catcher'
    try: g.is_shadow_catcher = True
    except Exception: pass
    world_hdri(hdri, strength, rotation, visible=True)
    return {'ground': g, 'radius': r, 'center': c}


def abstract_hero(lo, hi, ground='#141414', gel_a='#ff7a3c', gel_b='#3c7aff', floor_rough=0.25, intensity=1.0):
    c, r = _size(lo, hi)
    sw = sweep('Dark sweep', r * 16, r * 16, r * 8, r * 3, ground, z=lo.z, y_back=r * 4)
    fm, n = M.new_material('Dark floor')
    n.out(M.principled(n, base=M.hexrgb(ground), rough=M._rough(n, floor_rough, 0.1, 1.5), spec=0.5))
    M.assign(sw, fm)
    s = intensity
    kp = 90.0 * (r / 0.3) ** 2 * s
    key = area('Top key', (c.x - r * 0.5, c.y - r * 0.8, c.z + r * 3.4), c, (r * 2.4, r * 1.4), kp, 5600, spread=60)
    a = area('Gel A', (c.x - r * 2.6, c.y + r * 1.6, c.z + r * 0.6), c, (r * 0.4, r * 3), kp * 0.8, 6500, spread=45)
    a.data.color = M.hexrgb(gel_a)[:3]
    b = area('Gel B', (c.x + r * 2.6, c.y + r * 1.8, c.z + r * 0.8), c, (r * 0.4, r * 3), kp * 0.8, 6500, spread=45)
    b.data.color = M.hexrgb(gel_b)[:3]
    world_hdri(None, 0.0, visible=False, bg=(0, 0, 0))
    return {'backdrop': sw, 'lights': [key, a, b], 'radius': r, 'center': c}


PRESETS = {
    'product-studio': product_studio,
    'tabletop-editorial': tabletop_editorial,
    'outdoor-hdri': outdoor_hdri,
    'abstract-hero': abstract_hero,
}


def link_to_subject(lights, subject_objs, name='Subject (light linked)'):
    """Light linking (Cycles): these lights only light the subject, like flagged strip lights in a studio,
    so rims sculpt edges without throwing hot streaks on the set."""
    col = bpy.data.collections.get(name) or bpy.data.collections.new(name)
    if col.name not in bpy.context.scene.collection.children:
        try: bpy.context.scene.collection.children.link(col)
        except RuntimeError: pass
    for o in subject_objs:
        for d in [o] + list(o.children_recursive):
            if d.name not in col.objects: col.objects.link(d)
    for li in lights:
        try: li.light_linking.receiver_collection = col
        except Exception as e: print('[apollo] light linking unavailable:', e)
    return col
