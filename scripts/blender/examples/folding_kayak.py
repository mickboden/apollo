"""Example product: a 12 ft origami folding kayak cut from one sheet of twin-wall polypropylene (invented
product, real proportions: 3.66 m long, 0.75 m beam, 0.34 m deep, cockpit 0.88 x 0.42 m).

The hull is one developable sheet: every cross section is a chain of panels (bottom, lower side, upper
side, deck) joined at hinge creases. Folding = rotating the hinges, so panel widths stay true while the
flat sheet folds into the boat (the unfold/assembly sequence). Then the coaming drops in, the seat goes in
and the straps close the overlapping deck panels.
"""
import bpy, math
from mathutils import Vector
from apollo_bpy import geo, materials as M, anim

PRESET = 'product-studio'
PRESET_OPTIONS = {'backdrop': '#8f8a82', 'key_side': -1, 'hdri': 'studio_small_08', 'wash': 1.4, 'fill': 0.18}
RENDER = {'look': 'AgX - Medium High Contrast', 'exposure': 0.0}
still_t = 1.0
METER = {'target': 0.75, 'percentile': 0.97}

L, ROWS = 3.66, 150
SEG = {'bottom': 4, 'lower': 6, 'upper': 4, 'deck': 7}
THICK = 0.004


def shape(u):
    """Final panel lengths and absolute angles for the section at u (0 = stern, 1 = bow)."""
    uu = u ** 0.93                                      # widest point slightly aft of centre
    f = max(0.0, math.sin(math.pi * uu))
    fb = f ** 0.85
    bw = 0.17 * fb                                      # half bottom width
    l2 = 0.10 + 0.16 * f ** 0.55                        # lower side
    l3 = 0.17 - 0.04 * f                                # upper side (taller at the ends: the sheer rises)
    a1 = math.radians(6)
    a2 = math.radians(90 - 42 * f ** 0.7)
    a3 = math.radians(90 - 16 * f ** 0.7)
    a4 = math.radians(180 - 9)
    ck = 0.0
    c0, c1 = 0.355, 0.595                               # cockpit from 1.30 m to 2.18 m
    if c0 < u < c1:
        q = (u - (c0 + c1) / 2) / ((c1 - c0) / 2)
        ck = 0.21 * math.sqrt(max(0.0, 1 - q ** 4))
    zk = 0.12 * abs(2 * u - 1) ** 3.0                   # rocker
    return bw, l2, l3, a1, a2, a3, a4, ck, zk


def deck_len(u):
    bw, l2, l3, a1, a2, a3, a4, ck, zk = shape(u)
    y3 = bw * math.cos(a1) + l2 * math.cos(a2) + l3 * math.cos(a3)
    target = ck - 0.035 if ck > 0 else -0.035          # closed decks overlap 35 mm past the centreline
    return max(0.0, (y3 - target) / -math.cos(a4))


def section(u, t):
    """Points (x, y, z) across the section, left deck tip -> keel -> right deck tip, folded by t."""
    bw, l2, l3, a1, a2, a3, a4, ck, zk = shape(u)
    dk = deck_len(u)
    e1 = anim.segment(t, 0.00, 0.55, anim.ease_in_out_cubic)   # chines fold first
    e2 = anim.segment(t, 0.10, 0.68, anim.ease_in_out_cubic)
    e3 = anim.segment(t, 0.30, 0.82, anim.ease_in_out_cubic)   # the deck folds over last
    angs = [a1 * e1, a2 * e1 * 0.5 + a2 * e2 * 0.5, a3 * e2 * 0.6 + a3 * e3 * 0.4, a4 * e3]
    lens = [bw, l2, l3, dk]
    x = (u - 0.5) * L
    z0 = zk * e2
    half = []
    y, z = 0.0, z0
    for (key, n), ang, ln in zip(SEG.items(), angs, lens):
        for i in range(1, n + 1):
            s = ln * i / n
            # a slight belly in the side panels (real sheets bow between creases)
            bow = 0.0
            if key in ('lower', 'upper'):
                bow = -0.006 * math.sin(math.pi * i / n) * e2
            half.append((y + s * math.cos(ang) + bow * math.sin(ang), z + s * math.sin(ang) - bow * math.cos(ang)))
        y, z = y + ln * math.cos(ang), z + ln * math.sin(ang)
    # left deck sits on top of the right where they overlap
    n_deck = SEG['deck']
    right = [(x, py, pz) for py, pz in half]
    left = []
    for i, (py, pz) in enumerate(half):
        lift = 0.0
        if i >= len(half) - n_deck:
            k = (i - (len(half) - n_deck)) / (n_deck - 1)
            lift = THICK * 1.6 * k * e3
        left.append((x, -py, pz + lift))
    pts = list(reversed(left)) + [(x, 0.0, z0)] + right
    # raked stems: near the ends the sheet leans outward with height, so bow and stern overhang the keel
    end = abs(2 * u - 1)
    rake = 0.62 * end ** 7 * e2
    sgn = 1 if u > 0.5 else -1
    return [(px + sgn * rake * (pz - z0), py, pz) for px, py, pz in pts]


def _us():
    return [0.004 + 0.992 * (0.5 - 0.5 * math.cos(math.pi * i / (ROWS - 1))) ** 1.0 for i in range(ROWS)]


def _hull_points(t):
    pts = []
    for u in _us(): pts += section(u, t)
    return pts


def _hinge_columns():
    cols, i = [], 0
    for n in SEG.values():
        i += n; cols.append(i)
    half = sum(SEG.values())
    right = [half + c for c in cols[:-1]]
    left = [half - c for c in cols[:-1]]
    return set(right + left)


def _crease_attribute(ob, ncols):
    """A 'crease' point attribute (1 on hinge columns) the sheet material turns into scored fold lines."""
    hinges = _hinge_columns()
    me = ob.data
    at = me.attributes.new('crease', 'FLOAT', 'POINT')
    at.data.foreach_set('value', [1.0 if (i % ncols) in hinges else 0.0 for i in range(len(me.vertices))])


def build(ctx):
    root = bpy.data.objects.new('Kayak', None); bpy.context.scene.collection.objects.link(root)
    secs = [section(u, 1.0) for u in _us()]
    hull = geo.loft('Hull', secs, smooth=True)
    hull.parent = root
    _crease_attribute(hull, len(secs[0]))
    geo.solidify(hull, THICK, 0.0)
    b = geo.bevel(hull, 0.0035, 2, angle=18)
    geo.smooth_by_angle(hull, 22)
    ctx.hull = hull
    ctx.sheet = M.polypropylene('Twin-wall polypropylene', '#d9d6cf', rough=0.34, corrugation=0.35, flute=0.0045, scuffs=0.5, sss=0.15, crease_attr='crease')
    M.assign(hull, ctx.sheet)
    black = M.rubber('Trim rubber', '#1b1c1d', 0.55)
    web = M.webbing('Strap webbing', '#202224')
    accent = M.painted('Buckle', '#e0582b', rough=0.38, wear=0.15)
    # stem trims (bow and stern): rubber edge over the joined sheet ends
    ctx.extras = []
    for u0 in (0.004, 0.996):
        sec = section(u0, 1.0)
        half = sec[len(sec) // 2:]
        top = max(range(len(half)), key=lambda i: half[i][2])
        pts = [(p[0], 0.0, p[2]) for p in half[:top + 1]]
        tr = geo.tube('Stem trim', pts, 0.010, 8, smooth_curve=False); tr.data.materials.append(black); tr.parent = root
    # coaming: a stadium-shaped rim on the cockpit edge
    us = [u for u in _us() if 0.36 < u < 0.59]
    ring = []
    for u in us:
        p = section(u, 1.0)[-1]; ring.append((p[0], p[1] - 0.006, p[2] + 0.012))
    for u in reversed(us):
        p = section(u, 1.0)[0]; ring.append((p[0], p[1] + 0.006, p[2] + 0.012))
    ring.append(ring[0])
    co = geo.tube('Coaming', ring, 0.014, 10); co.data.materials.append(black); co.parent = root
    ctx.coaming = co
    # seat: foam pad + backrest
    seat = geo.rounded_box('Seat pad', (0.40, 0.36, 0.05), 0.018, 4, location=(0.15, 0, 0.06))
    M.assign(seat, M.foam('Seat foam', '#2f3337')); seat.parent = root
    back = geo.rounded_box('Backrest', (0.06, 0.34, 0.26), 0.02, 4, location=(-0.08, 0, 0.19))
    back.rotation_euler = (0, math.radians(-14), 0)
    M.assign(back, M.foam('Back foam', '#2f3337')); back.parent = root
    ctx.seat = [seat, back]
    # straps across the overlapping decks, each with a buckle
    ctx.straps = []
    for u in (0.17, 0.27, 0.72, 0.84):
        sec = section(u, 1.0)
        n_deck = SEG['deck'] + SEG['upper'] // 2
        pts = [(p[0], p[1], p[2] + 0.006) for p in sec[:n_deck]] + [(sec[len(sec) // 2][0], 0, max(p[2] for p in sec) + 0.009)] + \
              [(p[0], p[1], p[2] + 0.006) for p in sec[-n_deck:]]
        pts = sorted(pts, key=lambda p: p[1])
        rows = [[(p[0] - 0.0125, p[1], p[2]) for p in pts], [(p[0] + 0.0125, p[1], p[2]) for p in pts]]
        st = geo.loft('Strap', rows); geo.solidify(st, 0.0015, 0.0)
        M.assign(st, web); st.parent = root
        top = max(p[2] for p in sec)
        bk = geo.rounded_box('Buckle', (0.04, 0.05, 0.012), 0.004, 3, location=(sec[0][0], 0.07, top + 0.014))
        M.assign(bk, accent); bk.parent = root
        ctx.straps += [st, bk]
    # deck bungee on the bow deck: a zig-zag of 5 mm shock cord through eight small eyelets
    zig = []
    for i, u in enumerate([0.62 + 0.012 * k for k in range(9)]):
        sec = section(u, 1.0)
        top = max(p[2] for p in sec)
        y = 0.12 * (1 if i % 2 else -1)
        idx = min(range(len(sec)), key=lambda j: abs(sec[j][1] - y))
        zig.append((sec[idx][0], y, sec[idx][2] + 0.008))
    bg = geo.tube('Bungee', zig, 0.0028, 8); bg.data.materials.append(black); bg.parent = root
    ctx.straps.append(bg)
    # carry handles: webbing loops through the stems with a moulded grip
    for u0, sgn in ((0.035, -1), (0.965, 1)):
        sec = section(u0, 1.0)
        top = max(sec, key=lambda p: p[2])
        x, z = top[0], top[2]
        loop = [(x - sgn * 0.02, 0.0, z + 0.004), (x + sgn * 0.05, 0.0, z + 0.03), (x + sgn * 0.11, 0.0, z + 0.02),
                (x + sgn * 0.12, 0.0, z - 0.03), (x + sgn * 0.08, 0.0, z - 0.06)]
        hl = geo.tube('Handle loop', loop, 0.006, 8); hl.data.materials.append(web); hl.parent = root
        grip = geo.lathe('Grip', [(0.0, -0.03), (0.011, -0.03), (0.013, -0.025), (0.013, 0.025), (0.011, 0.03), (0.0, 0.03)], 24)
        grip.location = (x + sgn * 0.105, 0.0, z + 0.022); grip.rotation_euler = (math.radians(90), 0, 0)
        M.assign(grip, black); grip.parent = root
        ctx.straps += [hl, grip]
    # printed wordmark and capacity line on the near side panel (real products carry print), wrapped onto the sheet
    ctx.decals = []
    from mathutils import Matrix
    ink, dn = M.new_material('Print ink')
    dn.out(M.principled(dn, base=M.hexrgb('#26282a'), rough=0.55))
    for txt, u, size, seg_off in (('FOLD 12', 0.72, 0.075, 3), ('MAX 120 KG   3.66 M   PP 5 MM', 0.3, 0.02, 2)):
        sec = section(u, 1.0)
        half = len(sec) // 2
        i = half - (SEG['bottom'] + seg_off)          # the -y side, the side the hero camera sees
        p0, p1, mid = Vector(sec[i + 1]), Vector(sec[i - 1]), Vector(sec[i])
        d = (p1 - p0).normalized()
        nrm = Vector((0.0, d.z, -d.y)).normalized()
        if nrm.y > 0: nrm = -nrm
        X = Vector((1, 0, 0)); Y = nrm.cross(X).normalized(); Z = nrm
        cu = bpy.data.curves.new('Decal', 'FONT'); cu.body = txt; cu.size = size; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'
        cu.resolution_u = 4
        ob = bpy.data.objects.new('Decal ' + txt[:6], cu); bpy.context.scene.collection.objects.link(ob)
        ob.matrix_world = Matrix(((X.x, Y.x, Z.x, 0), (X.y, Y.y, Z.y, 0), (X.z, Y.z, Z.z, 0), (0, 0, 0, 1)))
        ob.location = mid + nrm * 0.04   # start well outside, then project inward onto the outer skin
        cu.materials.append(ink)
        # a flat text object can't follow the faceted panels, so turn it into a finely subdivided mesh and
        # shrinkwrap it onto the hull surface (it stays wrapped while the hull mesh animates)
        bpy.context.view_layer.update()
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
        mw = ob.matrix_world.copy()
        bpy.data.objects.remove(ob)
        import bmesh
        bm = bmesh.new(); bm.from_mesh(me)
        bmesh.ops.triangulate(bm, faces=bm.faces[:])
        bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=4, use_grid_fill=True)
        bm.to_mesh(me); bm.free()
        ob = bpy.data.objects.new('Decal ' + txt[:6], me); bpy.context.scene.collection.objects.link(ob)
        ob.matrix_world = mw
        me.materials.append(ink)
        sw = ob.modifiers.new('wrap', 'SHRINKWRAP'); sw.target = hull
        # project along the decal's own -Z (towards the hull) so it lands on the first, outer skin; nearest-point
        # snapping can pick the inner face of the solidified sheet and bury the letters
        sw.wrap_method = 'PROJECT'; sw.use_project_z = True; sw.use_negative_direction = True
        sw.use_positive_direction = False; sw.offset = 0.0012
        ctx.decals.append(ob)
    ctx.extras = [co, *ctx.seat, *ctx.straps]
    for o in ctx.extras:
        o['rest_z'] = o.location.z
    subject = [hull]
    return {'subject': subject, 'pivot': root}


def animate(ctx, t):
    me = ctx.hull.data
    pts = _hull_points(t)
    flat = [c for p in pts for c in p]
    me.vertices.foreach_set('co', flat)
    me.update()
    # assembly: the coaming drops in, the seat goes in, the straps close the deck
    def place(objs, a, b, drop):
        e = anim.segment(t, a, b, anim.ease_out_cubic)
        for o in objs:
            o.hide_render = t < a
            o.location.z = o['rest_z'] + drop * (1 - e)
    place([ctx.coaming], 0.80, 0.92, 0.35)
    place(ctx.seat, 0.86, 0.95, 0.30)
    place(ctx.straps, 0.92, 1.0, 0.06)
    for d in getattr(ctx, 'decals', []): d.hide_render = t < 0.84


def shot(ctx, size, mode, t=1.0):
    c = Vector((0.0, 0.0, 0.17))
    if mode in ('still', 'draft'):
        animate(ctx, still_t)
        if size == 'phone':
            return {'focal': 85, 'fstop': 8.0, 'azimuth': -58, 'elevation': 42, 'fill': 0.66, 'target': c}
        return {'focal': 85, 'fstop': 8.0, 'azimuth': -33, 'elevation': 15, 'fill': 0.84, 'target': c}
    e = anim.ease_in_out_sine(t)
    el = anim.lerp(58, 16, anim.segment(t, 0.0, 0.85, anim.ease_in_out_sine))
    az = anim.lerp(-14, -36, e)
    fill = anim.lerp(0.78, 0.84, e)
    if size == 'phone':
        az = anim.lerp(-40, -58, e); fill = anim.lerp(0.66, 0.66, e)
        el = anim.lerp(64, 42, anim.segment(t, 0.0, 0.85, anim.ease_in_out_sine))
    return {'focal': 85 if size != 'phone' else 70, 'fstop': 8.0, 'azimuth': az, 'elevation': el, 'fill': fill, 'target': c}


def realtime(ctx):
    """The assembled kayak for the three.js stage: hull, coaming, seat, straps, print."""
    animate(ctx, 1.0)
    return [ctx.pivot] + list(getattr(ctx, 'decals', []))
