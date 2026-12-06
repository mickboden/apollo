"""Apollo Blender runner: build a product scene and render stills, a scroll-scrub sequence or a GLB.

  blender -b --factory-startup -P scripts/blender/run.py -- --scene my_product.py --mode still --out out/
      [--preset product-studio] [--sizes desktop=2560x1600,phone=780x1400] [--samples 384] [--time-limit 420]
      [--frames 72] [--engine CYCLES|EEVEE] [--progress out/progress.json] [--blend out/scene.blend]
      [--shot '{"azimuth":-20,"elevation":30,"fill":0.3,"target":[1.2,0,0.3]}']  (override the framing: close-up checks)

Modes: still (one image per size), sequence (frames 0001.png… per size, resumable: existing frames are
skipped), glb (bake + export for three.js), blend (just build and save). Writes <out>/render.json with
timings, settings, credits and output paths. Progress goes to --progress after every frame.

A scene file defines build(ctx) and optionally PRESET, PRESET_OPTIONS, shot(ctx, size, mode, t),
animate(ctx, t), stage(ctx, preset_result), realtime(ctx). See scripts/blender/examples/.
"""
import bpy, sys, os, json, time, argparse, importlib.util, types

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from apollo_bpy import core, lighting, camera, anim, geo, assets  # noqa: E402

DEFAULT_SIZES = {
    'still': 'desktop=2880x1800,phone=780x1560',
    'sequence': 'desktop=1600x1000,phone=780x1200',
    'draft': 'desktop=960x600',
}


def parse():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument('--scene', required=True)
    p.add_argument('--mode', default='still', choices=['still', 'sequence', 'glb', 'blend', 'draft'])
    p.add_argument('--out', default='out')
    p.add_argument('--preset')
    p.add_argument('--sizes')
    p.add_argument('--samples', type=int)
    p.add_argument('--time-limit', type=float)
    p.add_argument('--frames', type=int, default=72)
    p.add_argument('--frame-range')  # a:b subset of frames (1-based, inclusive) for parallel or partial runs
    p.add_argument('--engine', default='CYCLES')
    p.add_argument('--progress')
    p.add_argument('--blend')
    p.add_argument('--threads', type=int, default=0)
    p.add_argument('--glb-budget-kb', type=int, default=2500)
    p.add_argument('--texture-size', type=int, default=1024)
    p.add_argument('--option', action='append', default=[])  # key=value passed to the scene as ctx.options
    p.add_argument('--shot')  # JSON merged over the scene's shot(), e.g. '{"azimuth":-20,"fill":0.3}' for close-up checks
    return p.parse_args(argv)


def load_scene(path):
    spec = importlib.util.spec_from_file_location('apollo_scene', path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def sizes_of(s):
    out = []
    for part in s.split(','):
        name, wh = part.split('=') if '=' in part else (part, part)
        w, h = wh.lower().split('x')
        out.append((name.strip(), int(w), int(h)))
    return out


def main():
    a = parse()
    os.makedirs(a.out, exist_ok=True)
    t0 = time.time()
    core.reset()
    scene_mod = load_scene(os.path.abspath(a.scene))
    opts = dict(kv.split('=', 1) for kv in a.option)
    ctx = types.SimpleNamespace(args=a, mode=a.mode, options=opts, out=a.out, lib=sys.modules['apollo_bpy'])
    kind = {'still': 'still', 'sequence': 'sequence', 'draft': 'draft', 'glb': 'bake', 'blend': 'draft'}[a.mode]
    first = sizes_of(a.sizes or DEFAULT_SIZES.get(a.mode, DEFAULT_SIZES['still']))
    core.setup_render(first[0][1], first[0][2], kind, a.engine, a.samples, a.time_limit, threads=a.threads,
                      **getattr(scene_mod, 'RENDER', {}))
    built = scene_mod.build(ctx) or {}
    ctx.subject = built.get('subject') or [o for o in bpy.context.scene.objects if o.type in ('MESH', 'CURVE')]
    ctx.pivot = built.get('pivot')
    ctx.lo, ctx.hi = geo.bounds(ctx.subject)
    preset = a.preset or getattr(scene_mod, 'PRESET', 'product-studio')
    popts = dict(getattr(scene_mod, 'PRESET_OPTIONS', {}))
    ctx.stage = lighting.PRESETS[preset](ctx.lo, ctx.hi, **popts) if preset != 'none' else {}
    if hasattr(scene_mod, 'stage'): scene_mod.stage(ctx, ctx.stage)
    ctx.cam = camera.make()
    rims = [o for o in (ctx.stage.get('lights') or []) if o.name.startswith('Rim')]
    if rims: lighting.link_to_subject(rims, [ctx.pivot] if ctx.pivot else ctx.subject)
    ctx.meter = getattr(scene_mod, 'METER', None)  # e.g. {'target': 0.6}; None = keep the scene's exposure
    if os.environ.get("APOLLO_BPY_DEBUG"): exec(open(os.environ["APOLLO_BPY_DEBUG"]).read(), {"ctx": ctx, "__name__": "apollo_debug"})
    build_s = time.time() - t0
    report = {'scene': os.path.basename(a.scene), 'mode': a.mode, 'preset': preset, 'engine': a.engine,
              'blender': bpy.app.version_string, 'build_seconds': round(build_s, 1), 'outputs': [],
              'subject_bounds_m': [list(ctx.lo), list(ctx.hi)]}

    def shoot(size_name, w, h, t=0.0):
        sc = bpy.context.scene
        sc.render.resolution_x, sc.render.resolution_y = w, h
        s = scene_mod.shot(ctx, size_name, a.mode, t) if hasattr(scene_mod, 'shot') else {}
        if a.shot:
            s = {**s, **json.loads(a.shot)}
            if 'target' in s and not hasattr(s['target'], 'x'):
                from mathutils import Vector; s['target'] = Vector(s['target'])
        cam = ctx.cam
        cam.data.lens = s.get('focal', 85); cam.data.dof.aperture_fstop = s.get('fstop', 8)
        cam.data.dof.use_dof = s.get('fstop', 8) > 0
        if 'location' in s:
            cam.location = s['location']; camera.look_at(cam, s.get('target', (ctx.lo + ctx.hi) / 2))
            cam.data.dof.focus_distance = s.get('focus', (cam.location - (ctx.lo + ctx.hi) / 2).length)
            cam.data.shift_x, cam.data.shift_y = s.get('shift', (0, 0))
        else:
            camera.frame(cam, ctx.lo, ctx.hi, s.get('azimuth', -35), s.get('elevation', 14), s.get('fill', 0.75),
                         shift=s.get('shift', (0, 0)), target=s.get('target'), focus=s.get('focus'))

    def _dbg(): print("[apollo] cam", tuple(round(x,3) for x in ctx.cam.location), "lens", ctx.cam.data.lens, "bounds", tuple(ctx.lo), tuple(ctx.hi))

    def metered(t=None):
        if ctx.meter and a.engine == 'CYCLES':
            report.setdefault('exposure', {})[f'{t}'] = core.meter(ctx.subject, ctx.cam, **ctx.meter)

    if a.mode in ('still', 'draft'):
        for name, w, h in first:
            shoot(name, w, h)
            metered(name)
            if hasattr(scene_mod, 'animate') and 'still_t' in dir(scene_mod): scene_mod.animate(ctx, scene_mod.still_t)
            _dbg()
            path = os.path.abspath(os.path.join(a.out, f'{name}.png'))
            core.write_progress(a.progress, {'mode': a.mode, 'size': name, 'state': 'rendering', 'path': path})
            secs = core.render_to(path)
            report['outputs'].append({'size': name, 'width': w, 'height': h, 'path': path, 'seconds': round(secs, 1),
                                      'samples': bpy.context.scene.cycles.samples})
            print(f'[apollo] {name} {w}x{h} rendered in {secs:.1f}s -> {path}')
    elif a.mode == 'sequence':
        n = a.frames
        lo_f, hi_f = (1, n)
        if a.frame_range: lo_f, hi_f = (int(x) for x in a.frame_range.split(':'))
        for name, w, h in first:
            d = os.path.abspath(os.path.join(a.out, f'frames-{name}')); os.makedirs(d, exist_ok=True)
            times = []
            if ctx.meter:  # meter once on the end state so exposure never flickers between frames
                mt = getattr(scene_mod, 'METER_T', 1.0)
                if hasattr(scene_mod, 'animate'): scene_mod.animate(ctx, mt)
                shoot(name, w, h, mt); metered(f'{name}@{mt}')
            for f in range(lo_f, hi_f + 1):
                path = os.path.join(d, f'{f:04d}.png')
                if os.path.exists(path) and os.path.getsize(path) > 0: continue
                t = (f - 1) / max(1, n - 1)
                if hasattr(scene_mod, 'animate'): scene_mod.animate(ctx, t)
                shoot(name, w, h, t)
                secs = core.render_to(path); times.append(secs)
                done = len([x for x in os.listdir(d) if x.endswith('.png')])
                core.write_progress(a.progress, {'mode': 'sequence', 'size': name, 'frame': f, 'frames': n, 'done': done,
                                                 'last_seconds': round(secs, 1), 'avg_seconds': round(sum(times) / len(times), 1)})
                print(f'[apollo] {name} frame {f}/{n} {secs:.1f}s', flush=True)
            report['outputs'].append({'size': name, 'width': w, 'height': h, 'dir': d, 'frames': n,
                                      'seconds': round(sum(times), 1), 'avg_frame_seconds': round(sum(times) / len(times), 1) if times else None,
                                      'samples': bpy.context.scene.cycles.samples, 'skipped_existing': len(times) == 0})
    elif a.mode == 'glb':
        from apollo_bpy import export
        objs = scene_mod.realtime(ctx) if hasattr(scene_mod, 'realtime') else ctx.subject
        r = export.glb(objs, os.path.join(a.out, 'model.glb'), texture_size=a.texture_size, budget_kb=a.glb_budget_kb,
                       progress=a.progress)
        report['outputs'].append(r)
    if a.blend or a.mode == 'blend':
        bp = os.path.abspath(a.blend or os.path.join(a.out, 'scene.blend'))
        bpy.ops.wm.save_as_mainfile(filepath=bp, compress=True)
        report['outputs'].append({'blend': bp})
    report['credits'] = sorted(set(assets.CREDITS))
    report['total_seconds'] = round(time.time() - t0, 1)
    rp = os.path.join(a.out, 'render.json')
    prev = {}
    if os.path.exists(rp):
        try: prev = json.load(open(rp))
        except Exception: prev = {}
    runs = prev.get('runs', []) + [report]
    with open(rp, 'w') as f: json.dump({'runs': runs, **report}, f, indent=1)
    core.write_progress(a.progress, {'mode': a.mode, 'state': 'done', 'total_seconds': report['total_seconds']})
    print('[apollo] done', json.dumps({k: report[k] for k in ('mode', 'total_seconds')}))


if __name__ == '__main__':
    try:
        main()
    except Exception:
        import traceback; traceback.print_exc(); sys.exit(1)
