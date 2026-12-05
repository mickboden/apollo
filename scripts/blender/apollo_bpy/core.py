"""Render settings and budgets. Cycles on CPU with OpenImageDenoise and the AgX view transform by default."""
import bpy, os, time, json, math
from mathutils import Vector

# Budgets per job kind (samples are adaptive maxima; the time limit stops a frame early on slow machines).
BUDGETS = {
    'draft':    {'samples': 48,  'threshold': 0.05,  'time_limit': 40},
    'still':    {'samples': 384, 'threshold': 0.01,  'time_limit': 420},
    'sequence': {'samples': 64,  'threshold': 0.03,  'time_limit': 45},
    'bake':     {'samples': 64,  'threshold': 0.0,   'time_limit': 0},
}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.unit_settings.system = 'METRIC'
    sc.unit_settings.scale_length = 1.0
    return sc


def setup_render(width, height, kind='still', engine='CYCLES', samples=None, time_limit=None, transparent=False,
                 look='AgX - Medium High Contrast', exposure=0.0, threads=0):
    sc = bpy.context.scene
    b = dict(BUDGETS.get(kind, BUDGETS['still']))
    if samples: b['samples'] = int(samples)
    if time_limit is not None: b['time_limit'] = float(time_limit)
    r = sc.render
    r.resolution_x, r.resolution_y, r.resolution_percentage = int(width), int(height), 100
    r.film_transparent = transparent
    r.use_persistent_data = kind == 'sequence'
    if threads:
        r.threads_mode = 'FIXED'; r.threads = int(threads)
    if engine == 'CYCLES':
        r.engine = 'CYCLES'
        c = sc.cycles
        c.device = 'CPU'
        c.samples = b['samples']
        c.use_adaptive_sampling = b['threshold'] > 0
        if b['threshold'] > 0: c.adaptive_threshold = b['threshold']
        c.time_limit = b['time_limit']
        c.use_denoising = True
        c.denoiser = 'OPENIMAGEDENOISE'
        try: c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'; c.denoising_prefilter = 'ACCURATE'
        except Exception: pass
        # Firefly control without flattening the look: clamp only indirect light, blur sharp caustic paths.
        c.sample_clamp_direct = 0.0
        c.sample_clamp_indirect = 4.0
        c.blur_glossy = 0.6
        c.caustics_reflective = False
        c.caustics_refractive = False
        c.max_bounces = 10; c.diffuse_bounces = 4; c.glossy_bounces = 4; c.transmission_bounces = 8
        c.transparent_max_bounces = 8
        try: c.use_light_tree = True
        except Exception: pass
    else:
        r.engine = 'BLENDER_EEVEE'
        try: sc.eevee.taa_render_samples = min(b['samples'], 128)
        except Exception: pass
        try: sc.eevee.use_raytracing = True
        except Exception: pass
    v = sc.view_settings
    v.view_transform = 'AgX'
    try: v.look = look
    except TypeError: v.look = 'None'
    v.exposure = exposure
    sc.display_settings.display_device = 'sRGB'
    r.image_settings.file_format = 'PNG'
    r.image_settings.color_mode = 'RGBA' if transparent else 'RGB'
    r.image_settings.color_depth = '8'
    return b


def render_to(path):
    """Render the current frame to path (PNG). Returns seconds."""
    sc = bpy.context.scene
    sc.render.filepath = path
    t = time.time()
    bpy.ops.render.render(write_still=True)
    return time.time() - t


def write_progress(path, data):
    if not path: return
    data = dict(data); data['updated'] = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
    tmp = path + '.tmp'
    with open(tmp, 'w') as f: json.dump(data, f, indent=1)
    os.replace(tmp, path)


def meter(subject_objs, cam, target=0.62, percentile=0.96, size=200, samples=12, clamp=(-6.0, 6.0)):
    """Spot-meter the subject like a photographer: a tiny preview render, the luminance at a high percentile
    inside the subject's screen box, then the exposure that puts it at `target` (scene-linear, before AgX).
    White products stop blowing out and dark ones stop sinking, whatever the preset's light levels.
    Returns the exposure set (EV)."""
    import tempfile
    from bpy_extras.object_utils import world_to_camera_view
    from . import geo
    sc = bpy.context.scene
    r = sc.render
    keep = (r.resolution_x, r.resolution_y, sc.cycles.samples, sc.cycles.time_limit, r.image_settings.file_format,
            r.image_settings.color_depth, r.filepath, sc.view_settings.exposure, r.use_persistent_data)
    ar = r.resolution_x / r.resolution_y
    r.resolution_x, r.resolution_y = (size, max(8, int(size / ar))) if ar >= 1 else (max(8, int(size * ar)), size)
    sc.cycles.samples = samples; sc.cycles.time_limit = 0
    r.image_settings.file_format = 'OPEN_EXR'; r.image_settings.color_depth = '32'
    sc.view_settings.exposure = 0.0
    path = os.path.join(tempfile.gettempdir(), f'apollo-meter-{os.getpid()}.exr')
    r.filepath = path
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(path)
    w, h = img.size
    px = list(img.pixels)
    lo, hi = geo.bounds(subject_objs)
    corners = [world_to_camera_view(sc, cam, Vector((x, y, z))) for x in (lo.x, hi.x) for y in (lo.y, hi.y) for z in (lo.z, hi.z)]
    x0 = max(0, int(min(c.x for c in corners) * w)); x1 = min(w, int(max(c.x for c in corners) * w) + 1)
    y0 = max(0, int(min(c.y for c in corners) * h)); y1 = min(h, int(max(c.y for c in corners) * h) + 1)
    lum = []
    for y in range(y0, y1):
        for x in range(x0, x1):
            i = (y * w + x) * 4
            lum.append(0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2])
    bpy.data.images.remove(img)
    try: os.remove(path)
    except OSError: pass
    (r.resolution_x, r.resolution_y, sc.cycles.samples, sc.cycles.time_limit, r.image_settings.file_format,
     r.image_settings.color_depth, r.filepath, _, r.use_persistent_data) = keep
    if not lum: return keep[7]
    lum.sort()
    p = max(1e-4, lum[min(len(lum) - 1, int(len(lum) * percentile))])
    ev = max(clamp[0], min(clamp[1], math.log2(target / p)))
    sc.view_settings.exposure = ev
    print(f'[apollo] meter: subject p{int(percentile * 100)} luminance {p:.3f} -> exposure {ev:+.2f} EV')
    return ev
