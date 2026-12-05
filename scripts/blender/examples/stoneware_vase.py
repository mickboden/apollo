"""Example product: a wheel-thrown stoneware bottle vase with a wood-ash glaze (invented product, real proportions).

31 cm tall, 18 cm across the belly: a trimmed foot ring, an ovoid belly, a high shoulder, a narrow neck and a
rolled lip. Speckled buff body left raw below a dipped glaze line; the ash glaze collects on the shoulder,
runs down in rivulets that end in beads, pools green in the throwing rings and breaks amber on their ridges.
The throwing rings are a true spiral (one pitch per turn, uneven pitch and depth), not stacked circles.
Set: an oak table against a limewashed wall, late-morning sun through a window.
Sequence: the camera drifts round as the sun moves, so the light rakes across the rings and the runs.
"""
import bpy, math
from mathutils import Vector
from apollo_bpy import geo, materials as M, anim

PRESET = 'tabletop-editorial'
PRESET_OPTIONS = {'wood': 'white_oak_veneer', 'wall': 'white_stucco', 'wall_tint': '#e3dbcf', 'sun_k': 5000,
                  'wall_distance': 0.5, 'table_scale': 1.7,
                  'wood_opts': {'scale': 2.0, 'rotation': math.pi / 2, 'saturation': 0.75, 'value': 0.97, 'coat': 0.25, 'coat_rough': 0.25}}
still_t = 0.35
H = 0.307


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


def resample(prof, step=0.0011):
    """Even arc-length spacing so the spiral rings get enough rows everywhere on the wall."""
    out = [prof[0]]
    acc = 0.0
    for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
        seg = math.hypot(r1 - r0, z1 - z0)
        if seg == 0: continue
        d = step - acc
        while d <= seg:
            f = d / seg; out.append((r0 + (r1 - r0) * f, z0 + (z1 - z0) * f)); d += step
        acc = seg - (d - step)
    out.append(prof[-1])
    return out


def build(ctx):
    root = bpy.data.objects.new('Vase', None); bpy.context.scene.collection.objects.link(root)
    key = [(0.0, 0.004), (0.035, 0.004), (0.039, 0.0005), (0.045, 0.0), (0.0485, 0.003), (0.0495, 0.009), (0.0478, 0.015),
           (0.052, 0.022), (0.064, 0.040), (0.077, 0.070), (0.0858, 0.105), (0.0892, 0.135), (0.0862, 0.163), (0.0765, 0.19),
           (0.058, 0.212), (0.040, 0.228), (0.028, 0.242), (0.0225, 0.256), (0.0213, 0.272), (0.0222, 0.288), (0.0255, 0.298),
           (0.0274, 0.3035), (0.0268, 0.3068), (0.0238, 0.3072), (0.0206, 0.3035), (0.0186, 0.294), (0.0176, 0.275), (0.0162, 0.255),
           (0.008, 0.24), (0.0, 0.238)]
    prof = resample(catmull(key, 12))
    vase = geo.lathe('Vase body', prof, segments=224, wobble=0.0014, seed=11)
    # spiral throwing rings, pushed radially per vertex: phase climbs one pitch per revolution
    me = vase.data
    for v in me.vertices:
        x, y, z = v.co
        r = math.hypot(x, y)
        if r < 0.03 or not (0.024 < z < 0.25): continue
        a = math.atan2(y, x)
        pitch = 0.0105 + 0.0028 * math.sin(z * 31.0 + 0.4)
        # the rib smoothed some zones almost flat; elsewhere the fingers left soft, uneven rings
        zone = 0.12 + 0.88 * (0.5 + 0.5 * math.sin(z * 15.0 + 0.6 + 0.8 * math.sin(a + z * 6))) ** 3
        depth = (0.0001 + 0.00006 * math.sin(z * 19.0 + 1.1) + 0.00006 * math.sin(a * 2 + z * 40)) * zone
        ph = 2 * math.pi * (z / pitch) + a + 2.2 * math.sin(z * 23.0 + 0.3) + 1.1 * math.sin(z * 61.0)  # uneven spacing
        sw = math.sin(ph)
        k = depth * (sw + 0.35 * math.sin(2 * ph + 0.8))
        k *= min(1, (z - 0.024) / 0.015) * min(1, (0.25 - z) / 0.015)
        f = (r + k) / r
        v.co.x, v.co.y = x * f, y * f
    me.update()
    vase.rotation_euler = (math.radians(0.7), math.radians(-0.5), 0)
    geo.subsurf(vase, 1)
    M.assign(vase, M.ash_glaze('Ash glaze', height=H, shoulder=0.6, glaze_line=0.052, runs=1.0))
    vase.parent = root
    return {'subject': [vase], 'pivot': root}


def _set_time(ctx, t):
    """t moves the sun: it swings ~10 degrees round and drops a little, so the window patch slides across the wall
    and the light rakes the rings at a changing angle. Exposure and white balance stay those of daylight."""
    sc = bpy.context.scene
    sun = sc.objects.get('Window sun')
    if sun:
        if 'base_rot' not in sun: sun['base_rot'] = list(sun.rotation_euler)
        b = sun['base_rot']
        e = anim.ease_in_out_sine(t)
        sun.rotation_euler = (b[0] + math.radians(anim.lerp(-3, 4, e)), b[1], b[2] + math.radians(anim.lerp(-7, 7, e)))
    vs = sc.view_settings
    try:
        vs.use_white_balance = True; vs.white_balance_temperature = 5500; vs.white_balance_tint = -3.0
    except Exception:
        pass
    vs.exposure = -0.75


def animate(ctx, t):
    _set_time(ctx, t)


def shot(ctx, size, mode, t=0.0):
    c = Vector((0, 0.0, 0.155))
    if mode in ('still', 'draft'):
        _set_time(ctx, still_t)
        if size == 'phone':
            return {'focal': 70, 'fstop': 5.6, 'azimuth': -18, 'elevation': 9, 'fill': 0.46, 'target': c + Vector((0, 0, 0.01))}
        return {'focal': 85, 'fstop': 5.6, 'azimuth': -22, 'elevation': 9, 'fill': 0.8, 'shift': (0.15, 0.0), 'target': c}
    e = anim.ease_in_out_sine(t)
    az = anim.lerp(-42, -6, e)
    el = anim.lerp(15, 8, e)
    fill = anim.lerp(0.66, 0.78, e) if size != 'phone' else anim.lerp(0.5, 0.58, e)
    return {'focal': 85 if size != 'phone' else 70, 'fstop': 4.0, 'azimuth': az, 'elevation': el, 'fill': fill, 'target': c}


def realtime(ctx):
    """The GLB: the vase alone."""
    _set_time(ctx, still_t)
    return [ctx.pivot]
