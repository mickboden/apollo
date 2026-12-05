"""Layered PBR materials that don't read as CG plastic.

Rules every material here follows (and every new one should):
- roughness is never one number: it varies with a low-frequency breakup plus fine micro-variation;
- there is a micro-surface (orange peel, weave, grain, corrugation) in the bump, never a mirror-flat normal;
- edges and handled areas differ from flats (wear, burnish, dust in crevices) where the object would show it;
- colour is never one flat value: a subtle value/hue drift breaks the CG evenness;
- subsurface/translucency where the real material has it (ceramic glaze, wax, fabric, thin plastic).
"""
import bpy
from . import assets


# ---------- tiny node helpers ----------
class N:
    def __init__(self, mat):
        self.mat = mat
        self.nt = mat.node_tree
        self.nodes = self.nt.nodes
        self.links = self.nt.links
        self._x = -1200

    def new(self, kind, **props):
        n = self.nodes.new(kind)
        n.location = (self._x, len(self.nodes) * -40)
        self._x += 40
        for k, v in props.items():
            if k.startswith('in_'):
                self.set(n, k[3:].replace('_', ' '), v)
            else:
                try: setattr(n, k, v)
                except Exception as e: print('[apollo] node prop', kind, k, e)
        return n

    def set(self, node, sock, value):
        s = node.inputs[sock] if isinstance(sock, int) else _input(node, sock)
        if s is None:
            print(f'[apollo] no input {sock} on {node.bl_idname}'); return
        if hasattr(value, 'bl_idname') or isinstance(value, bpy.types.NodeSocket):
            out = value if isinstance(value, bpy.types.NodeSocket) else value.outputs[0]
            self.links.new(out, s)
        else:
            try: s.default_value = value
            except Exception:
                try: s.default_value = (*value, 1.0) if len(value) == 3 else value
                except Exception as e: print('[apollo] set', sock, e)

    def link(self, a, b):
        self.links.new(a, b)

    # common building blocks ------------------------------------------------
    def coord(self, kind='Object'):
        if not hasattr(self, '_tc'): self._tc = self.new('ShaderNodeTexCoord')
        return self._tc.outputs[kind]

    def noise(self, scale=4.0, detail=4.0, rough=0.55, coord='Object', dims='3D', distortion=0.0, w=None):
        n = self.new('ShaderNodeTexNoise', noise_dimensions=dims)
        self.set(n, 'Scale', scale); self.set(n, 'Detail', detail); self.set(n, 'Roughness', rough)
        if distortion: self.set(n, 'Distortion', distortion)
        if w is not None and dims == '4D': self.set(n, 'W', w)
        self.link(self.coord(coord) if isinstance(coord, str) else coord, n.inputs['Vector'])
        return n

    def voronoi(self, scale=40.0, coord='Object', feature='F1', rand=1.0):
        n = self.new('ShaderNodeTexVoronoi', feature=feature)
        self.set(n, 'Scale', scale); self.set(n, 'Randomness', rand)
        self.link(self.coord(coord) if isinstance(coord, str) else coord, n.inputs['Vector'])
        return n

    def ramp(self, src, stops):
        """stops: [(pos, (r,g,b,a) or float)] — src is a socket or node (first output)."""
        r = self.new('ShaderNodeValToRGB')
        els = r.color_ramp.elements
        while len(els) > 1: els.remove(els[-1])
        for i, (p, c) in enumerate(stops):
            e = els[0] if i == 0 else els.new(p)
            e.position = p
            e.color = (c, c, c, 1) if isinstance(c, (int, float)) else (*c[:3], 1)
        self.link(src if isinstance(src, bpy.types.NodeSocket) else src.outputs[0], r.inputs['Fac'])
        return r

    def math(self, op, a, b=None, clamp=False):
        m = self.new('ShaderNodeMath', operation=op, use_clamp=clamp)
        self.set(m, 0, a)
        if b is not None: self.set(m, 1, b)
        return m

    def mix(self, fac, a, b, blend='MIX', dtype='RGBA'):
        m = self.new('ShaderNodeMix', data_type=dtype, blend_type=blend)
        if dtype == 'RGBA':
            self.set(m, 'Factor', fac); self.set(m, 6, a); self.set(m, 7, b)
            return m.outputs[2]
        else:
            self.set(m, 'Factor', fac); self.set(m, 2, a); self.set(m, 3, b)
            return m.outputs[0]

    def maprange(self, src, fmin, fmax, tmin, tmax):
        m = self.new('ShaderNodeMapRange')
        self.set(m, 'Value', src); self.set(m, 'From Min', fmin); self.set(m, 'From Max', fmax)
        self.set(m, 'To Min', tmin); self.set(m, 'To Max', tmax)
        return m

    def bump(self, height, strength=0.2, distance=0.002, normal=None):
        b = self.new('ShaderNodeBump')
        self.set(b, 'Strength', strength); self.set(b, 'Distance', distance)
        self.set(b, 'Height', height)
        if normal is not None: self.set(b, 'Normal', normal)
        return b

    def image(self, path, non_color=False, coord=None, proj='FLAT', scale=1.0):
        img = bpy.data.images.load(path, check_existing=True)
        if non_color: img.colorspace_settings.name = 'Non-Color'
        t = self.new('ShaderNodeTexImage', projection=proj)
        t.image = img
        if coord is not None or scale != 1.0:
            mp = self.new('ShaderNodeMapping')
            self.set(mp, 'Scale', (scale, scale, scale))
            self.link(coord if isinstance(coord, bpy.types.NodeSocket) else self.coord(coord or 'UV'), mp.inputs['Vector'])
            self.link(mp.outputs[0], t.inputs['Vector'])
        return t

    def out(self, shader):
        o = self.new('ShaderNodeOutputMaterial')
        self.link(shader.outputs[0], o.inputs['Surface'])
        return o


def _input(node, name):
    for s in node.inputs:
        if s.name == name and s.enabled: return s
    for s in node.inputs:
        if s.name == name: return s
    return None


def new_material(name):
    m = bpy.data.materials.new(name)
    try: m.use_nodes = True
    except Exception: pass
    m.node_tree.nodes.clear()
    return m, N(m)


def principled(n, **kw):
    p = n.new('ShaderNodeBsdfPrincipled')
    names = {
        'base': 'Base Color', 'metal': 'Metallic', 'rough': 'Roughness', 'ior': 'IOR', 'normal': 'Normal',
        'sss': 'Subsurface Weight', 'sss_radius': 'Subsurface Radius', 'sss_scale': 'Subsurface Scale',
        'coat': 'Coat Weight', 'coat_rough': 'Coat Roughness', 'coat_normal': 'Coat Normal',
        'sheen': 'Sheen Weight', 'sheen_rough': 'Sheen Roughness', 'sheen_tint': 'Sheen Tint',
        'trans': 'Transmission Weight', 'spec': 'Specular IOR Level', 'aniso': 'Anisotropic',
        'emit': 'Emission Color', 'emit_strength': 'Emission Strength', 'alpha': 'Alpha',
    }
    for k, v in kw.items():
        n.set(p, names.get(k, k), v)
    return p


def hexrgb(h):
    h = h.lstrip('#')
    srgb = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb]
    return (*lin, 1.0)


def _drift(n, color, amount=0.06, scale=1.5, coord='Object'):
    """Low-frequency value/hue drift so a colour is never perfectly even."""
    nz = n.noise(scale=scale, detail=2, rough=0.5, coord=coord)
    dark = tuple(c * (1 - amount * 2) for c in color[:3])
    light = tuple(min(1, c * (1 + amount)) for c in color[:3])
    return n.mix(nz.outputs['Fac'], dark, light)


def _rough(n, base, spread=0.12, scale=3.0, micro=0.04, coord='Object'):
    """Roughness = base ± spread (broad breakup) ± micro (fine)."""
    broad = n.noise(scale=scale, detail=3, rough=0.6, coord=coord)
    fine = n.noise(scale=scale * 40, detail=2, rough=0.5, coord=coord)
    a = n.maprange(broad.outputs['Fac'], 0.3, 0.7, base - spread, base + spread)
    b = n.maprange(fine.outputs['Fac'], 0.0, 1.0, -micro, micro)
    return n.math('ADD', a.outputs[0], b.outputs[0], clamp=True)


# ---------- the material library ----------

def ceramic_glaze(name='Ceramic glaze', color='#d9cfbd', speckle='#5b4636', speckle_amount=0.5, rough=0.32,
                  clay='#a8816a', glaze_line=0.18, drip=0.05, pooling='#8f7a62', height=0.3):
    """Stoneware with a satin glaze: iron speckle, glaze thinning on ridges (breaking), pooling darker in
    grooves, a wavy glaze line above an unglazed foot of raw clay (rougher, warmer, no coat), orange-peel
    bump and a little subsurface. glaze_line and drip are in metres of object height (object origin at the foot)."""
    m, n = new_material(name)
    obj = n.coord('Object')
    sep = n.new('ShaderNodeSeparateXYZ'); n.link(obj, sep.inputs[0])
    # glaze boundary: z above glaze_line + wavy drips
    wav = n.noise(scale=7.0, detail=3, rough=0.6, coord='Object', distortion=0.4)
    dripn = n.maprange(wav.outputs['Fac'], 0.35, 0.75, -drip, drip)
    edge = n.math('ADD', sep.outputs['Z'], dripn.outputs[0])
    glazed = n.math('GREATER_THAN', edge, glaze_line)
    # pointiness: breaking on ridges, pooling in grooves (Cycles only; EEVEE reads 0.5)
    geo = n.new('ShaderNodeNewGeometry')
    ridge = n.maprange(geo.outputs['Pointiness'], 0.49, 0.53, 0.0, 1.0)
    base = _drift(n, hexrgb(color), 0.05, 2.5)
    pool_amt = n.math('MULTIPLY', n.math('SUBTRACT', 1.0, ridge.outputs[0], clamp=True), 0.35)
    gl = n.mix(pool_amt, base, hexrgb(pooling))
    brk = n.mix(n.math('MULTIPLY', ridge.outputs[0], 0.7), gl, hexrgb(clay))
    # speckle: iron spots in two sizes
    v1 = n.voronoi(scale=110, coord='Object'); v2 = n.voronoi(scale=38, coord='Object')
    s1 = n.math('LESS_THAN', v1.outputs['Distance'], 0.08 * speckle_amount)
    s2 = n.math('LESS_THAN', v2.outputs['Distance'], 0.045 * speckle_amount)
    spk = n.math('MAXIMUM', s1, s2)
    glaze_col = n.mix(spk, brk, hexrgb(speckle))
    clay_col = _drift(n, hexrgb(clay), 0.1, 9.0)
    grit = n.voronoi(scale=260, coord='Object')
    clay_col2 = n.mix(n.math('LESS_THAN', grit.outputs['Distance'], 0.12), clay_col, tuple(c * 0.6 for c in hexrgb(clay)[:3]))
    col = n.mix(glazed, clay_col2, glaze_col)
    r_glaze = _rough(n, rough, 0.07, 3.0, 0.03)
    r = n.mix(glazed, 0.82, r_glaze, dtype='FLOAT')
    # orange peel + throwing marks + clay grit
    peel = n.noise(scale=420, detail=2, rough=0.5)
    grit_h = n.noise(scale=900, detail=1, rough=0.5)
    h = n.mix(glazed, grit_h.outputs['Fac'], peel.outputs['Fac'], dtype='FLOAT')
    bmp = n.bump(h, strength=0.18, distance=0.0006)
    p = principled(n, base=col, rough=r, normal=bmp, sss=0.04, sss_radius=(0.4, 0.25, 0.15), sss_scale=0.02,
                   coat=n.math('MULTIPLY', glazed, 0.18), coat_rough=0.22, ior=1.52)
    n.out(p)
    return m


def raw_clay(name='Raw clay', color='#a8816a'):
    m, n = new_material(name)
    col = _drift(n, hexrgb(color), 0.12, 6.0)
    h = n.noise(scale=700, detail=2)
    p = principled(n, base=col, rough=_rough(n, 0.8, 0.08, 4), normal=n.bump(h, 0.3, 0.0005))
    n.out(p)
    return m


def linen(name='Linen', color='#ece4d6', translucency=0.45, weave=900.0, slub=0.5):
    """Woven linen for lampshades and textiles: weave bump from two crossed wave textures on UV, slubs
    (thicker threads) as low-frequency streaks, sheen, and translucency so a light behind it glows warm."""
    m, n = new_material(name)
    uv = n.coord('UV')
    wa = n.new('ShaderNodeTexWave', wave_type='BANDS', bands_direction='X'); n.set(wa, 'Scale', weave); n.link(uv, wa.inputs['Vector'])
    wb = n.new('ShaderNodeTexWave', wave_type='BANDS', bands_direction='Y'); n.set(wb, 'Scale', weave); n.link(uv, wb.inputs['Vector'])
    n.set(wa, 'Distortion', 2.0); n.set(wb, 'Distortion', 2.0)
    weave_h = n.math('MULTIPLY', wa.outputs['Fac'], wb.outputs['Fac'])
    # slubs: stretched noise along the weft
    sl = n.new('ShaderNodeMapping'); n.set(sl, 'Scale', (2.0, 140.0, 1.0)); n.link(uv, sl.inputs['Vector'])
    sln = n.noise(scale=6.0, detail=3, coord=sl.outputs[0])
    slub_v = n.maprange(sln.outputs['Fac'], 0.55, 0.8, 0.0, slub)
    h = n.math('ADD', weave_h, slub_v.outputs[0])
    base = _drift(n, hexrgb(color), 0.04, 3.0, coord='UV')
    tint = n.mix(slub_v.outputs[0], base, tuple(c * 0.86 for c in hexrgb(color)[:3]))
    bmp = n.bump(h, 0.6, 0.0006)
    p = principled(n, base=tint, rough=0.9, normal=bmp, sheen=0.5, sheen_rough=0.4)
    tr = n.new('ShaderNodeBsdfTranslucent'); n.set(tr, 'Color', tint); n.set(tr, 'Normal', bmp)
    mx = n.new('ShaderNodeMixShader'); n.set(mx, 0, translucency)
    n.link(p.outputs[0], mx.inputs[1]); n.link(tr.outputs[0], mx.inputs[2])
    n.out(mx)
    return m


def metal(name='Brass', color='#c9a46a', rough=0.28, tarnish='#6e5a3a', tarnish_amount=0.25, brushed=False, smudge=0.4):
    """Metal with tarnish in crevices (AO), fingerprint-like smudges in the roughness and optional brushing."""
    m, n = new_material(name)
    ao = n.new('ShaderNodeAmbientOcclusion'); n.set(ao, 'Distance', 0.01)
    crev = n.math('SUBTRACT', 1.0, ao.outputs['AO'], clamp=True)
    tn = n.noise(scale=30, detail=4)
    t_amt = n.math('MULTIPLY', n.math('ADD', crev, n.math('MULTIPLY', tn.outputs['Fac'], 0.3)), tarnish_amount * 2, clamp=True)
    col = n.mix(t_amt, _drift(n, hexrgb(color), 0.04, 5.0), hexrgb(tarnish))
    sm = n.noise(scale=14, detail=6, rough=0.7, distortion=1.5)
    smr = n.maprange(sm.outputs['Fac'], 0.45, 0.75, 0.0, smudge * 0.25)
    r = n.math('ADD', _rough(n, rough, 0.05, 8.0, 0.03), smr.outputs[0], clamp=True)
    r = n.math('ADD', r, n.math('MULTIPLY', t_amt, 0.25), clamp=True)
    kw = {}
    if brushed:
        mp = n.new('ShaderNodeMapping'); n.set(mp, 'Scale', (1.0, 1.0, 300.0)); n.link(n.coord('Object'), mp.inputs['Vector'])
        br = n.noise(scale=40, detail=2, coord=mp.outputs[0])
        kw = {'normal': n.bump(br, 0.08, 0.0003), 'aniso': 0.6}
    p = principled(n, base=col, metal=1.0, rough=r, **kw)
    n.out(p)
    return m


def wood_pbr(name='Oak', asset='oak_veneer_01', scale=1.0, rough_bias=0.0, tint=None, coord='UV'):
    """Photographed Poly Haven wood (CC0). Falls back to a procedural grain when offline."""
    maps = assets.texture(asset)
    m, n = new_material(name)
    if not maps:
        return _wood_procedural(m, n)
    c = n.coord(coord)
    diff = n.image(maps['Diffuse'], coord=c, scale=scale)
    col = diff.outputs['Color']
    if tint:
        tm = n.mix(0.35, col, hexrgb(tint), blend='MULTIPLY'); col = tm
    kw = {}
    if 'Rough' in maps:
        rr = n.image(maps['Rough'], True, coord=c, scale=scale)
        kw['rough'] = n.math('ADD', rr.outputs['Color'], rough_bias, clamp=True) if rough_bias else rr.outputs['Color']
    if 'nor_gl' in maps:
        nm = n.new('ShaderNodeNormalMap'); nn = n.image(maps['nor_gl'], True, coord=c, scale=scale)
        n.link(nn.outputs['Color'], nm.inputs['Color']); kw['normal'] = nm
    p = principled(n, base=col, coat=0.15, coat_rough=0.35, **kw)
    n.out(p)
    return m


def _wood_procedural(m, n):
    mp = n.new('ShaderNodeMapping'); n.set(mp, 'Scale', (1, 1, 12)); n.link(n.coord('Object'), mp.inputs['Vector'])
    w = n.new('ShaderNodeTexWave', wave_type='RINGS'); n.set(w, 'Scale', 6); n.set(w, 'Distortion', 8); n.set(w, 'Detail', 6)
    n.link(mp.outputs[0], w.inputs['Vector'])
    col = n.ramp(w.outputs['Fac'], [(0.0, hexrgb('#8a6440')), (0.6, hexrgb('#b48a5c')), (1.0, hexrgb('#6e4a2c'))])
    p = principled(n, base=col.outputs[0], rough=_rough(n, 0.5, 0.1), normal=n.bump(w.outputs['Fac'], 0.1, 0.001))
    n.out(p)
    return m


def plaster_pbr(name='Plaster wall', asset='plastered_wall_02', scale=1.0, tint='#e9e2d6', coord='UV'):
    maps = assets.texture(asset)
    m, n = new_material(name)
    c = n.coord(coord)
    if not maps:
        col = _drift(n, hexrgb(tint), 0.05, 2.0)
        p = principled(n, base=col, rough=0.9, normal=n.bump(n.noise(scale=80, detail=6), 0.2, 0.002))
        n.out(p); return m
    diff = n.image(maps['Diffuse'], coord=c, scale=scale)
    # desaturate and tint so the wall carries the page's palette, not the scan's
    hsv = n.new('ShaderNodeHueSaturation'); n.set(hsv, 'Saturation', 0.2); n.set(hsv, 'Color', diff.outputs['Color'])
    col = n.mix(1.0, hsv.outputs[0], hexrgb(tint), blend='MULTIPLY')
    kw = {}
    if 'nor_gl' in maps:
        nm = n.new('ShaderNodeNormalMap'); n.set(nm, 'Strength', 0.7); nn = n.image(maps['nor_gl'], True, coord=c, scale=scale)
        n.link(nn.outputs['Color'], nm.inputs['Color']); kw['normal'] = nm
    p = principled(n, base=col, rough=0.92, **kw)
    n.out(p)
    return m


def polypropylene(name='Polypropylene', color='#e8e6e1', rough=0.42, corrugation=0.0, flute=0.006, scuffs=0.4, sss=0.12, crease_attr=None):
    """Thin plastic sheet (folding boats, packaging, cases): satin with broad roughness breakup, faint
    translucency, optional twin-wall corrugation (flute pitch in metres along UV v), scuffs and fine
    scratches that only show in the highlight, a little dirt in the creases."""
    m, n = new_material(name)
    uv = n.coord('UV')
    sep = n.new('ShaderNodeSeparateXYZ'); n.link(uv, sep.inputs[0])
    col = _drift(n, hexrgb(color), 0.035, 1.2)
    sc_n = n.noise(scale=6, detail=8, rough=0.7, distortion=0.6)
    sc_mask = n.maprange(sc_n.outputs['Fac'], 0.58, 0.72, 0.0, scuffs)
    scr = n.new('ShaderNodeMapping'); n.set(scr, 'Scale', (1.0, 60.0, 1.0)); n.link(n.coord('Object'), scr.inputs['Vector'])
    scrn = n.noise(scale=30, detail=1, coord=scr.outputs[0])
    scratches = n.maprange(scrn.outputs['Fac'], 0.68, 0.72, 0.0, 0.12)
    r = n.math('ADD', _rough(n, rough, 0.08, 2.2, 0.03), sc_mask.outputs[0], clamp=True)
    r = n.math('ADD', r, scratches.outputs[0], clamp=True)
    ao = n.new('ShaderNodeAmbientOcclusion'); n.set(ao, 'Distance', 0.05)
    dirt = n.math('MULTIPLY', n.math('SUBTRACT', 1.0, ao.outputs['AO'], clamp=True), 0.5)
    col2 = n.mix(dirt, col, tuple(c * 0.55 for c in hexrgb(color)[:3]))
    crease = None
    if crease_attr:
        at = n.new('ShaderNodeAttribute', attribute_name=crease_attr)
        crease = n.maprange(at.outputs['Fac'], 0.82, 0.97, 0.0, 1.0)
        col2 = n.mix(n.math('MULTIPLY', crease.outputs[0], 0.35), col2, tuple(c * 0.62 for c in hexrgb(color)[:3]))
        r = n.math('ADD', r, n.math('MULTIPLY', crease.outputs[0], 0.2), clamp=True)
    h = n.noise(scale=500, detail=2)
    hh = h.outputs['Fac']
    if corrugation:
        mp = n.math('MULTIPLY', sep.outputs['Y'], 1.0 / flute)
        sn = n.math('SINE', n.math('MULTIPLY', mp, 6.28318))
        hh = n.math('ADD', n.math('MULTIPLY', sn, corrugation), n.math('MULTIPLY', h.outputs['Fac'], 0.3))
    # oil-canning: thin sheet is never dead flat between creases
    wav = n.noise(scale=2.2, detail=2, rough=0.5)
    hh = n.math('ADD', hh, n.math('MULTIPLY', wav.outputs['Fac'], 6.0))
    if crease is not None:
        hh = n.math('SUBTRACT', hh, n.math('MULTIPLY', crease.outputs[0], 1.5))
    bmp = n.bump(hh, 0.25, 0.0004)
    p = principled(n, base=col2, rough=r, normal=bmp, sss=sss, sss_radius=(0.6, 0.6, 0.55), sss_scale=0.004, ior=1.49)
    n.out(p)
    return m


def webbing(name='Webbing', color='#1d1e20', weave=2200.0):
    """Nylon webbing and straps: tight twill weave on UV, sheen, slightly fuzzy."""
    m, n = new_material(name)
    uv = n.coord('UV')
    mp = n.new('ShaderNodeMapping'); n.set(mp, 'Rotation', (0, 0, 0.785)); n.link(uv, mp.inputs['Vector'])
    w = n.new('ShaderNodeTexWave', wave_type='BANDS', bands_direction='X'); n.set(w, 'Scale', weave); n.link(mp.outputs[0], w.inputs['Vector'])
    col = _drift(n, hexrgb(color), 0.08, 4.0)
    p = principled(n, base=col, rough=0.62, normal=n.bump(w.outputs['Fac'], 0.3, 0.0003), sheen=0.6, sheen_rough=0.35)
    n.out(p)
    return m


def rubber(name='Rubber', color='#18191a', rough=0.7):
    m, n = new_material(name)
    col = _drift(n, hexrgb(color), 0.1, 3.0)
    h = n.noise(scale=800, detail=2)
    dust = n.noise(scale=20, detail=4)
    dmask = n.maprange(dust.outputs['Fac'], 0.6, 0.75, 0.0, 0.15)
    col2 = n.mix(dmask, col, (0.3, 0.29, 0.27))
    p = principled(n, base=col2, rough=_rough(n, rough, 0.08, 6.0), normal=n.bump(h, 0.2, 0.0003), spec=0.35)
    n.out(p)
    return m


def foam(name='EVA foam', color='#3a3d40'):
    m, n = new_material(name)
    v = n.voronoi(scale=900)
    col = _drift(n, hexrgb(color), 0.06, 3.0)
    p = principled(n, base=col, rough=0.85, normal=n.bump(v.outputs['Distance'], 0.25, 0.0004), sss=0.05, sss_scale=0.002)
    n.out(p)
    return m


def painted(name='Paint', color='#2b2f33', rough=0.45, coat=0.0, wear=0.3, undercoat='#9a9a96'):
    """Painted / powder-coated metal or wood: orange peel, edge wear through to undercoat on convex edges."""
    m, n = new_material(name)
    geo = n.new('ShaderNodeNewGeometry')
    nz = n.noise(scale=60, detail=6, rough=0.7)
    edge = n.math('ADD', n.maprange(geo.outputs['Pointiness'], 0.52, 0.62, 0.0, 1.0).outputs[0], n.math('MULTIPLY', nz.outputs['Fac'], 0.6))
    worn = n.math('GREATER_THAN', n.math('MULTIPLY', edge, wear * 1.6), 0.75)
    col = n.mix(worn, _drift(n, hexrgb(color), 0.04, 3.0), hexrgb(undercoat))
    peel = n.noise(scale=350, detail=2)
    p = principled(n, base=col, rough=n.mix(worn, _rough(n, rough, 0.06, 4.0), 0.3, dtype='FLOAT'),
                   metal=n.math('MULTIPLY', worn, 0.8), normal=n.bump(peel, 0.12, 0.0004), coat=coat, coat_rough=0.1)
    n.out(p)
    return m


def backdrop(name='Paper sweep', color='#e7e3dc', rough=0.85, grain=0.08):
    """Seamless paper sweep: matte, a faint paper fibre, a soft value drift so the falloff looks photographic."""
    m, n = new_material(name)
    col = _drift(n, hexrgb(color), grain * 0.4, 0.6)
    fib = n.noise(scale=300, detail=4)
    p = principled(n, base=col, rough=rough, normal=n.bump(fib, 0.05, 0.0005), spec=0.3)
    n.out(p)
    return m


def emissive(name='Filament', color=(1.0, 0.62, 0.28), strength=20.0):
    m, n = new_material(name)
    e = n.new('ShaderNodeEmission'); n.set(e, 'Color', (*color[:3], 1)); n.set(e, 'Strength', strength)
    n.out(e)
    return m


def frosted_glass(name='Frosted glass', rough=0.35, tint=(1, 1, 1)):
    m, n = new_material(name)
    p = principled(n, base=(*tint[:3], 1), trans=1.0, rough=rough, ior=1.5)
    n.out(p)
    return m


def assign(obj, mat, slot=None):
    if slot is None:
        obj.data.materials.clear(); obj.data.materials.append(mat)
    else:
        while len(obj.data.materials) <= slot: obj.data.materials.append(mat)
        obj.data.materials[slot] = mat
    return obj
