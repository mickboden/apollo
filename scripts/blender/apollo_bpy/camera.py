"""Cameras like a photographer's: real focal lengths on a full-frame sensor, the subject framed by its
bounding sphere, focus on the subject with a real f-stop.

Product hero: 70-105 mm, f/5.6-f/11 (the product sharp, the set falling off). Editorial tabletop: 50-85 mm,
f/2.8-f/4 so the background softens. Detail macro: 100 mm, f/4-f/8. Wide establishing: 35 mm. Never the
default 50 mm at f/∞ with everything pin-sharp; that is the CG look.
"""
import bpy, math
from mathutils import Vector


def make(name='Camera', focal=85, fstop=8.0, sensor=36.0):
    cd = bpy.data.cameras.new(name); cd.lens = focal; cd.sensor_width = sensor; cd.sensor_fit = 'AUTO'
    cd.dof.use_dof = fstop > 0; cd.dof.aperture_fstop = fstop or 16
    cd.clip_start = 0.01; cd.clip_end = 500
    ob = bpy.data.objects.new(name, cd); bpy.context.scene.collection.objects.link(ob)
    bpy.context.scene.camera = ob
    return ob


def frame(cam, lo, hi, azimuth=-35, elevation=14, fill=0.78, aspect=None, shift=(0, 0), target=None, focus=None):
    """Place cam so the subject's bounds fill `fill` of the frame's shorter side. azimuth 0 = front (-Y),
    negative = from the left; elevation in degrees above the subject centre."""
    sc = bpy.context.scene
    if aspect is None: aspect = sc.render.resolution_x / sc.render.resolution_y
    c = Vector(target) if target is not None else (lo + hi) / 2
    size = hi - lo
    cd = cam.data
    # half field of view on the shorter side
    sensor_short = cd.sensor_width if aspect < 1 else cd.sensor_width / aspect
    fov_short = 2 * math.atan(sensor_short / (2 * cd.lens))
    az, el = math.radians(azimuth), math.radians(elevation)
    view = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
    # projected extent of the box onto the image plane (approx: max over corners)
    right = Vector((0, 0, 1)).cross(-view).normalized() if abs(view.z) < 0.99 else Vector((1, 0, 0))
    up = (-view).cross(right).normalized()
    corners = [Vector((x, y, z)) for x in (lo.x, hi.x) for y in (lo.y, hi.y) for z in (lo.z, hi.z)]
    w = max(abs((p - c).dot(right)) for p in corners) * 2
    h = max(abs((p - c).dot(up)) for p in corners) * 2
    depth = max(abs((p - c).dot(view)) for p in corners)
    need_short = (h if aspect >= 1 else w) / fill
    need_long = (w if aspect >= 1 else h) / fill
    fov_long = 2 * math.atan(math.tan(fov_short / 2) * (aspect if aspect >= 1 else 1 / aspect))
    dist = max(need_short / 2 / math.tan(fov_short / 2), need_long / 2 / math.tan(fov_long / 2)) + depth
    cam.location = c + view * dist
    cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cd.shift_x, cd.shift_y = shift
    cd.dof.focus_distance = focus if focus else (dist - depth * 0.35)
    return dist


def look_at(cam, target):
    cam.rotation_euler = (Vector(target) - cam.location).to_track_quat('-Z', 'Y').to_euler()
