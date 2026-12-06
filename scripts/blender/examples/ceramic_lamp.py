"""Example product: a thrown stoneware table lamp with a linen shade (invented product, real proportions).

Base 30 cm tall, 22 cm wide (a wheel-thrown ovoid with throwing rings, an unglazed foot, an oat glaze that
breaks toasty over the rings), brass socket and harp, tapered linen drum 38 cm across, braided cord.
Sequence: day turns to evening while the camera drifts round; the lamp comes on (scroll-scrub story).
"""
import bpy, math
from mathutils import Vector
from apollo_bpy import geo, materials as M, lighting as L, anim

PRESET = 'tabletop-editorial'
PRESET_OPTIONS = {'wood': 'white_oak_veneer', 'wall': 'white_stucco', 'wall_tint': '#e4ddd3', 'sun_k': 4600,
                  'wall_distance': 0.62, 'table_scale': 1.6,
                  # quarter-sawn white oak, a 0.5 m scan: grain turned to run along the table, colour pulled to neutral
                  'wood_opts': {'scale': 2.0, 'rotation': math.pi / 2, 'saturation': 0.78, 'value': 0.95, 'coat': 0.3, 'coat_rough': 0.22}}
still_t = 1.0  # the hero still: blue hour, the lamp carries the room


def catmull(points, per=8):
    out = []
    P = [points[0]] + points + [points[-1]]
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for s in range(per):
            t = s / per
            out.append(tuple(0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t
                                    + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t ** 3) for k in range(2)))
    out.append(points[-1])
    return out


def build(ctx):
    root = bpy.data.objects.new('Lamp', None); bpy.context.scene.collection.objects.link(root)
    # --- ceramic base: measured profile, resampled, throwing rings, tiny hand wobble
    key = [(0.0, 0.0), (0.056, 0.0), (0.063, 0.002), (0.066, 0.008), (0.064, 0.013), (0.068, 0.018), (0.082, 0.035),
           (0.098, 0.065), (0.108, 0.10), (0.111, 0.135), (0.107, 0.17), (0.096, 0.205), (0.078, 0.236), (0.058, 0.258),
           (0.043, 0.272), (0.037, 0.282), (0.0375, 0.290), (0.040, 0.296), (0.037, 0.300), (0.024, 0.301), (0.014, 0.300)]
    prof = catmull(key, 10)
    rings = []
    for r, z in prof:
        if 0.03 < z < 0.27:
            # throwing rings: uneven pitch and depth, like fingers pulling the wall up
            pitch = 0.0115 + 0.003 * math.sin(z * 37.0)
            k = (0.00032 + 0.00018 * math.sin(z * 23.0 + 0.7)) * math.sin(z * 2 * math.pi / pitch + 1.3) + 0.00008 * math.sin(z * 2 * math.pi / 0.0041)
            r += k * min(1, (z - 0.03) / 0.02) * min(1, (0.27 - z) / 0.02)
        rings.append((r, z))
    base = geo.lathe('Ceramic base', rings, segments=160, wobble=0.0016, seed=7)
    base.rotation_euler = (math.radians(0.6), math.radians(-0.4), 0)  # thrown pots never stand dead plumb
    geo.subsurf(base, 1)
    M.assign(base, M.ceramic_glaze('Oat glaze', color='#c9b79b', speckle='#3d2a1e', speckle_amount=0.7, rough=0.36,
                                   clay='#94654a', pooling='#7c5c40', glaze_line=0.034, drip=0.014))
    base.parent = root
    # --- brass socket, switch, harp, finial
    brass = M.metal('Aged brass', '#c7a266', rough=0.3, tarnish='#5d4a2e', tarnish_amount=0.3)
    sock = geo.lathe('Socket', catmull([(0.0, 0.300), (0.015, 0.300), (0.016, 0.304), (0.0135, 0.309), (0.0135, 0.316),
                                         (0.0165, 0.318), (0.0165, 0.352), (0.0155, 0.356), (0.010, 0.357), (0.0, 0.357)], 4), 64)
    M.assign(sock, brass); sock.parent = root
    knob = geo.lathe('Switch knob', [(0.0, 0.0), (0.0045, 0.0), (0.0048, 0.002), (0.0048, 0.011), (0.0042, 0.013), (0.0, 0.013)], 32)
    knob.location = (0.0165, 0, 0.334); knob.rotation_euler = (0, math.radians(90), 0)
    M.assign(knob, brass); knob.parent = root
    # bulb (frosted globe) and its glow
    bulb = geo.lathe('Bulb', catmull([(0.0, 0.357), (0.012, 0.358), (0.014, 0.37), (0.028, 0.392), (0.031, 0.41),
                                       (0.027, 0.43), (0.015, 0.442), (0.0, 0.445)], 6), 48)
    ctx.bulb_mat = M.emissive('Bulb glow', (1.0, 0.72, 0.42), 0.0)
    M.assign(bulb, ctx.bulb_mat); bulb.parent = root
    bulb.visible_shadow = False  # the point light sits inside the globe; an opaque emitter would swallow it
    # harp: a U of 3 mm brass rod from the socket to the top of the shade
    harp_pts = [(-0.05, 0, 0.345), (-0.07, 0, 0.40), (-0.06, 0, 0.50), (-0.02, 0, 0.535), (0.0, 0, 0.538), (0.02, 0, 0.535),
                (0.06, 0, 0.50), (0.07, 0, 0.40), (0.05, 0, 0.345)]
    harp = geo.tube('Harp', harp_pts, 0.0016, 8); harp.data.materials.append(brass); harp.parent = root
    fin = geo.lathe('Finial', catmull([(0.0, 0.538), (0.006, 0.538), (0.010, 0.545), (0.011, 0.552), (0.007, 0.559), (0.0, 0.561)], 4), 48)
    M.assign(fin, brass); fin.parent = root
    # --- tapered linen drum with bound rims
    sh_lo, sh_hi, r_lo, r_hi = 0.335, 0.545, 0.19, 0.135
    pts = [(r_lo + (r_hi - r_lo) * i / 30, sh_lo + (sh_hi - sh_lo) * i / 30) for i in range(31)]
    shade = geo.lathe('Shade', pts, 192, wobble=0.0004, seed=3)
    # a single surface, not a solidified shell: Translucent BSDF only takes light through ONE surface, so a
    # two-skinned shade blocks the bulb from the outer skin (it renders dull with faceted bands)
    ctx.linen = M.linen('Linen shade', '#e6dccb', translucency=0.45, weave=520, slub=1.0, transmit=0.3)
    M.assign(shade, ctx.linen); shade.parent = root
    tape = M.linen('Rim tape', '#ddd2bf', translucency=0.2, weave=1400)
    for z, rr in ((sh_lo, r_lo), (sh_hi, r_hi)):
        rim = geo.lathe('Rim', [(rr - 0.0015 + 0.0028 * math.sin(math.pi * i / 10) * 0.8 + 0.0016 * (1 - math.cos(math.pi * i / 10)) * 0, z - 0.004 + 0.008 * i / 10)
                                 for i in range(11)], 192)
        geo.solidify(rim, 0.0025, 0.0); M.assign(rim, tape); rim.parent = root
    # spider: three thin arms from the top ring to the harp top
    for k in range(3):
        a = k * 2 * math.pi / 3 + 0.5
        arm = geo.tube('Spider', [(0.004 * math.cos(a), 0.004 * math.sin(a), 0.5385), (r_hi * math.cos(a) * 0.98, r_hi * math.sin(a) * 0.98, sh_hi - 0.002)], 0.0011, 6, smooth_curve=False)
        arm.data.materials.append(brass); arm.parent = root
    # --- braided cord leaving the foot at the back and running off along the table
    cord_pts = [(0.0, 0.05, 0.008), (0.0, 0.068, 0.0045), (0.025, 0.10, 0.0045), (0.12, 0.10, 0.0045), (0.21, 0.06, 0.0045),
                (0.30, 0.05, 0.0045), (0.36, 0.10, 0.0045), (0.40, 0.20, 0.0045), (0.52, 0.27, 0.0045), (0.9, 0.33, 0.0045),
                (1.15, 0.50, 0.0045), (1.35, 0.585, 0.0045), (1.8, 0.60, 0.0045), (2.4, 0.605, 0.0045)]  # to the wall, out of frame
    cord = geo.tube('Cord', cord_pts, 0.0042, 10)
    # strain relief where the cord leaves the foot: a short tapered rubber sleeve
    sr = geo.lathe('Strain relief', [(0.0, 0.0), (0.0068, 0.0), (0.0066, 0.004), (0.0056, 0.012), (0.0049, 0.02), (0.0, 0.02)], 24)
    sr.location = (0.0, 0.052, 0.0062); sr.rotation_euler = (math.radians(-80), 0, 0)
    M.assign(sr, M.rubber('Strain relief rubber', '#2b2622', 0.6)); sr.parent = root
    cm, n = M.new_material('Braided cord')
    mp = n.new('ShaderNodeMapping'); n.set(mp, 'Scale', (1, 1, 1)); n.link(n.coord('UV'), mp.inputs['Vector'])
    w = n.new('ShaderNodeTexWave', wave_type='BANDS', bands_direction='DIAGONAL'); n.set(w, 'Scale', 260); n.link(n.coord('Object'), w.inputs['Vector'])
    n.out(M.principled(n, base=M.hexrgb('#3a332c'), rough=0.7, sheen=0.5, normal=n.bump(w.outputs['Fac'], 0.5, 0.0006)))
    cord.data.materials.append(cm); cord.parent = root
    # inside the shade: the light
    ctx.lamp_light = L.point('Bulb light', (0, 0, 0.405), 0.0, 0.028, 2600)
    subject = [base, sock, knob, bulb, harp, fin, shade]
    return {'subject': subject, 'pivot': root}


def _set_time(ctx, t):
    """t: 0 = bright afternoon (sun patch through the window), 1 = blue hour with the lamp carrying the room.
    The sun patch fades out, the window turns to a dim cool fill about two stops under the lamp, the lamp
    comes on, and the white balance follows the lamp so it reads warm, not orange."""
    from apollo_bpy.lighting import kelvin
    lamp_on = anim.segment(t, 0.35, 0.7, anim.ease_in_out_sine)
    dusk = anim.segment(t, 0.15, 1.0, anim.ease_in_out_sine)
    ctx.lamp_light.data.energy = 70.0 * lamp_on
    for n in ctx.bulb_mat.node_tree.nodes:
        if n.type == 'EMISSION': n.inputs['Strength'].default_value = 6.0 * lamp_on
    sc = bpy.context.scene
    factors = {'Window sun': 1.0 - 1.0 * dusk, 'Window soft': 1.0 - 0.7 * dusk, 'Warm bounce': 1.0 - 0.94 * dusk}
    for name, f in factors.items():
        ob = sc.objects.get(name)
        if not ob: continue
        if 'base_energy' not in ob: ob['base_energy'] = ob.data.energy
        ob.data.energy = ob['base_energy'] * f
        ob.hide_render = f <= 0.001
    sun = sc.objects.get('Window sun')
    if sun: sun.data.color = kelvin(anim.lerp(5000, 3200, dusk))
    win = sc.objects.get('Window soft')
    if win: win.data.color = kelvin(anim.lerp(6500, 10000, dusk))  # blue hour skylight
    w = sc.world
    if w and 'Background' in w.node_tree.nodes:
        bg = w.node_tree.nodes['Background']
        if 'base' not in w: w['base'] = bg.inputs['Strength'].default_value
        bg.inputs['Strength'].default_value = w['base'] * (1 - 0.9 * dusk)
    vs = sc.view_settings
    try:
        vs.use_white_balance = True
        vs.white_balance_temperature = anim.lerp(5600, 4500, dusk)
        vs.white_balance_tint = anim.lerp(10.0, -26.0, dusk)  # 10 = daylight; lower pulls the magenta out of a cool fill on a warm wall
    except Exception:
        pass
    sc.view_settings.exposure = -0.6 + 0.1 * dusk


def animate(ctx, t):
    _set_time(ctx, t)


def shot(ctx, size, mode, t=0.0):
    c = Vector((0, 0.0, 0.27))
    if mode in ('still', 'draft'):
        _set_time(ctx, still_t)
        if size == 'phone':
            return {'focal': 70, 'fstop': 4.0, 'azimuth': -24, 'elevation': 8, 'fill': 0.62, 'target': c + Vector((0, 0, 0.0))}
        return {'focal': 85, 'fstop': 4.0, 'azimuth': -28, 'elevation': 9, 'fill': 0.78, 'shift': (0.14, 0.0), 'target': c}
    # sequence: a slow orbit and push-in, eased like a dolly operator
    e = anim.ease_in_out_sine(t)
    az = anim.lerp(-46, -8, e)
    el = anim.lerp(12, 6, e)
    fill = anim.lerp(0.7, 0.8, e) if size != 'phone' else anim.lerp(0.58, 0.66, e)
    return {'focal': 85 if size != 'phone' else 70, 'fstop': 4.0, 'azimuth': az, 'elevation': el, 'fill': fill, 'target': c}


def realtime(ctx):
    """What goes into the GLB: the whole lamp (base, brass, shade, bulb), lit, without the cord."""
    _set_time(ctx, 1.0)
    cord = bpy.data.objects.get('Cord')
    if cord: cord.hide_render = True
    # the slub streaks are sub-millimetre across: an atlas texel can't hold them and they alias into blotches,
    # so the real-time shade keeps the scanned weave (normal, roughness) and drops the slubs from the colour
    shade = bpy.data.objects.get('Shade')
    if shade: M.assign(shade, M.linen('Linen shade rt', '#e6dccb', translucency=0.45, weave=520, slub=0.0, transmit=0.3))
    return [ctx.pivot]
