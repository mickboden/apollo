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
PRESET_OPTIONS = {'backdrop': '#c4bfb6', 'key_side': -1, 'hdri': 'studio_small_08', 'wash': 1.0, 'fill': 0.3, 'top': 0.3,
                  'hdri_strength': 0.4}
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


def _strap_path(u, lift=0.003, n=29):
    """A strap across the closed deck at station u: the upper envelope of the section (the overlapping deck
    panels make the raw section double back on itself, so sorting its points gives spikes), from one
    gunwale chine over the top to the other, then a short drop down each upper side."""
    sec = section(u, 1.0)
    segs = list(zip(sec[:-1], sec[1:]))
    half = len(sec) // 2
    # gunwale chines: the hinge between the upper side and the deck on each side
    i_r = half + SEG['bottom'] + SEG['lower'] + SEG['upper']
    i_l = half - (SEG['bottom'] + SEG['lower'] + SEG['upper'])
    yr, yl = sec[i_r][1], sec[i_l][1]
    out = []
    for k in range(n):
        y = yl + (yr - yl) * k / (n - 1)
        zs = []
        for a, b in segs:
            if (a[1] - y) * (b[1] - y) <= 0 and abs(b[1] - a[1]) > 1e-9:
                f = (y - a[1]) / (b[1] - a[1]); zs.append(a[2] + f * (b[2] - a[2]))
        z = max(zs) if zs else sec[i_r][2]
        out.append((sec[half][0], y, z + lift))
    return out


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
    ctx.sheet = M.polypropylene('Twin-wall polypropylene', '#dcdcd6', rough=0.4, corrugation=0.35, flute=0.005, scuffs=0.5, sss=0.15,
                                 crease_attr='crease', flute_lines=0.09, abrasion=0.8, abrasion_height=0.07, handling=0.25)
    M.assign(hull, ctx.sheet)
    black = M.rubber('Trim rubber', '#1b1c1d', 0.55)
    web = M.webbing('Strap webbing', '#202224')
    accent = M.painted('Buckle', '#e0582b', rough=0.38, wear=0.15)
    ctx.rivet_mat = M.metal('Rivet steel', '#9a9c9e', rough=0.35, tarnish='#5a5c5e', tarnish_amount=0.15)
    # stem trims (bow and stern): rubber edge over the joined sheet ends
    ctx.extras = []
    for u0 in (0.004, 0.996):
        sec = section(u0, 1.0)
        half = sec[len(sec) // 2:]
        top = max(range(len(half)), key=lambda i: half[i][2])
        pts = [(p[0], 0.0, p[2]) for p in half[:top + 1]]
        tr = geo.tube('Stem trim', pts, 0.010, 8, smooth_curve=False); tr.data.materials.append(black); tr.parent = root
        # the trim is riveted through both sheet ends every 9 cm, a rivet head on each side
        acc, last = 0.0, Vector(pts[0])
        for q in pts[1:]:
            q = Vector(q); acc += (q - last).length; last = q
            if acc >= 0.09:
                acc = 0.0
                for sy in (-1, 1):
                    rv = geo.lathe('Stem rivet', [(0.0, 0.0), (0.004, 0.0), (0.0037, 0.0014), (0.0024, 0.0025), (0.0, 0.003)], 16)
                    rv.location = (q.x, sy * 0.0095, q.z); rv.rotation_euler = (math.radians(-90 * sy), 0, 0)
                    M.assign(rv, ctx.rivet_mat); rv.parent = root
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
    seat = geo.rounded_box('Seat pad', (0.42, 0.34, 0.045), 0.02, 5, location=(-0.04, 0, 0.055))
    geo.subsurf(seat, 1)
    M.assign(seat, M.foam('Seat foam', '#3b4044')); seat.parent = root
    back = geo.rounded_box('Backband', (0.035, 0.36, 0.17), 0.016, 5, location=(-0.27, 0, 0.17))
    back.rotation_euler = (0, math.radians(-18), 0); geo.subsurf(back, 1)
    M.assign(back, M.foam('Back foam', '#3b4044')); back.parent = root
    # backband straps run forward and down to the hull sides
    bstraps = []
    for sy in (-1, 1):
        bs = geo.tube('Backband strap', [(-0.275, sy * 0.17, 0.2), (-0.2, sy * 0.2, 0.17), (-0.08, sy * 0.215, 0.12)], 0.006, 6)
        bs.data.materials.append(web); bs.parent = root; bstraps.append(bs)
    ctx.seat = [seat, back, *bstraps]
    # straps across the overlapping decks, each with a buckle
    ctx.straps = []
    for u in (0.17, 0.27, 0.72, 0.84):
        pts = _strap_path(u)
        rows = [[(p[0] - 0.0125, p[1], p[2]) for p in pts], [(p[0] + 0.0125, p[1], p[2]) for p in pts]]
        st = geo.loft('Strap', rows); geo.solidify(st, 0.0015, 0.0)
        M.assign(st, web); st.parent = root
        top = max(p[2] for p in pts)
        # the buckle sits on the strap, just off the centreline, flat on the deck
        bp = min(pts, key=lambda p: abs(p[1] - 0.07))
        bk = geo.rounded_box('Buckle', (0.04, 0.05, 0.012), 0.004, 3, location=(bp[0], bp[1], bp[2] + 0.007))
        M.assign(bk, accent); bk.parent = root
        ctx.straps += [st, bk]
        # each strap end tucks under a moulded clip riveted on the gunwale crease
        from mathutils import Matrix
        for a_, b_ in ((pts[2], pts[0]), (pts[-3], pts[-1])):
            a_, b_ = Vector(a_), Vector(b_)
            yd = (b_ - a_).normalized(); xd = Vector((1, 0, 0)); zd = xd.cross(yd).normalized()
            if zd.z < 0: zd = -zd
            pl = geo.rounded_box('Strap clip', (0.04, 0.034, 0.008), 0.003, 3)
            pl.matrix_world = Matrix(((xd.x, yd.x, zd.x, 0), (xd.y, yd.y, zd.y, 0), (xd.z, yd.z, zd.z, 0), (0, 0, 0, 1)))
            pl.location = b_ - yd * 0.012 + zd * 0.003
            M.assign(pl, black); pl.parent = root
            ctx.straps.append(pl)
            for k in (-1, 1):
                rv = geo.lathe('Rivet', [(0.0, 0.0), (0.003, 0.0), (0.0028, 0.001), (0.0018, 0.0019), (0.0, 0.0022)], 16)
                rv.matrix_world = pl.matrix_world.copy()
                rv.location = pl.location + zd * 0.004 + xd * k * 0.012
                M.assign(rv, ctx.rivet_mat); rv.parent = root
                ctx.straps.append(rv)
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
            # portrait: look down the length from off the bow so the whole hull recedes diagonally into depth
            return {'focal': 50, 'fstop': 5.6, 'azimuth': 62, 'elevation': 34, 'fill': 0.86, 'target': c + Vector((0.25, 0, 0))}
        return {'focal': 85, 'fstop': 8.0, 'azimuth': -33, 'elevation': 24, 'fill': 0.84, 'target': c}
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
