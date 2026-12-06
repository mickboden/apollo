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

    def image(self, path, non_color=False, coord=None, proj='FLAT', scale=1.0, rotation=0.0):
        img = bpy.data.images.load(path, check_existing=True)
        if non_color: img.colorspace_settings.name = 'Non-Color'
        t = self.new('ShaderNodeTexImage', projection=proj)
        t.image = img
        if coord is not None or scale != 1.0 or rotation:
            mp = self.new('ShaderNodeMapping')
            self.set(mp, 'Scale', (scale, scale, scale))
            if rotation: self.set(mp, 'Rotation', (0, 0, rotation))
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


def ash_glaze(name='Ash glaze', height=0.27, shoulder=0.62, glaze_line=0.035, clay='#9a9182', speckle='#2e2119',
              speckle_amount=1.0, thin='#7d5434', satin='#8e8a70', green='#5e5f37', thick='#2e2e19', runs=1.0, seed=0.0):
    """Wood-ash stoneware glaze over a speckled buff body, driven by a glaze-thickness field the way a kiln does it:
    ash settles on surfaces facing up (the shoulder), melts and runs down in rivulets that end in beads,
    pools in the throwing rings and breaks thin (toasty amber) on their ridges. Thickness drives colour
    (amber -> oat satin -> green -> deep glassy olive), gloss (thin = satin, thick = glassy), coat, speckle
    show-through and a raised bump. Object origin at the foot; height/shoulder/glaze_line in metres / fraction."""
    m, n = new_material(name)
    obj = n.coord('Object')
    sep = n.new('ShaderNodeSeparateXYZ'); n.link(obj, sep.inputs[0])
    z = sep.outputs['Z']
    geo = n.new('ShaderNodeNewGeometry')
    nz = n.new('ShaderNodeSeparateXYZ'); n.link(geo.outputs['Normal'], nz.inputs[0])
    up = n.maprange(nz.outputs['Z'], 0.15, 0.75, 0.0, 1.0)            # ash lands on what faces the sky
    zs = height * shoulder
    ragged = n.maprange(n.noise(scale=14.0, detail=3, rough=0.6).outputs['Fac'], 0.3, 0.7, -0.018, 0.018)
    zr = n.math('ADD', z, ragged.outputs[0])
    band = n.maprange(zr, zs - 0.05 * height / 0.27, zs, 0.0, 1.0)     # and the shoulder catches most of it
    t_up = n.math('MULTIPLY', up.outputs[0], band.outputs[0])
    t_up = n.math('MULTIPLY', t_up, n.maprange(n.noise(scale=11.0, detail=4, rough=0.6).outputs['Fac'], 0.3, 0.7, 0.62, 1.0).outputs[0])
    # rivulets: noise stretched along Z so each run is one vertical streak; a second stretched noise sets
    # where each run stops, and the glaze piles into a bead just above that point
    mp = n.new('ShaderNodeMapping'); n.set(mp, 'Scale', (95.0, 95.0, 1.5)); n.set(mp, 'Location', (seed, seed * 0.7, 0)); n.link(obj, mp.inputs['Vector'])
    st = n.noise(scale=1.0, detail=2, rough=0.45, coord=mp.outputs[0])
    mask = n.maprange(st.outputs['Fac'], 0.5, 0.62, 0.0, runs)
    mask.interpolation_type = 'SMOOTHERSTEP'  # a run's edge is a rounded meniscus; a hard step bumps into an ink outline
    mp2 = n.new('ShaderNodeMapping'); n.set(mp2, 'Scale', (60.0, 60.0, 0.5)); n.set(mp2, 'Location', (3.1 + seed, 1.7, 0)); n.link(obj, mp2.inputs['Vector'])
    en = n.noise(scale=1.0, detail=1, rough=0.4, coord=mp2.outputs[0])
    end = n.maprange(en.outputs['Fac'], 0.3, 0.7, glaze_line + 0.004, zs - 0.02)
    above = n.math('SUBTRACT', z, end.outputs[0])
    alive = n.maprange(above, -0.004, 0.003, 0.0, 1.0); alive.interpolation_type = 'SMOOTHERSTEP'  # rounded tip
    bead = n.maprange(above, -0.002, 0.016, 1.0, 0.0); bead.interpolation_type = 'SMOOTHSTEP'  # a soft darker tip, not a line
    below_sh = n.maprange(zr, zs + 0.03, zs - 0.01, 0.0, 1.0)
    t_run = n.math('MULTIPLY', n.math('MULTIPLY', mask.outputs[0], alive.outputs[0]),
                   n.math('MULTIPLY', below_sh.outputs[0], n.math('ADD', n.math('MULTIPLY', bead.outputs[0], 0.32), 0.6)))
    # throwing rings: pool in the grooves, break on the ridges (Pointiness; Cycles)
    ridge = n.maprange(geo.outputs['Pointiness'], 0.495, 0.53, -1.0, 1.0)
    pool = n.math('MULTIPLY', ridge.outputs[0], -0.07)
    # glaze line: the dipped edge carries a fat roll of glaze
    wav = n.noise(scale=9.0, detail=2, rough=0.5, distortion=0.3)
    gl = n.math('ADD', glaze_line, n.maprange(wav.outputs['Fac'], 0.3, 0.7, -0.006, 0.006).outputs[0])
    tongue = n.maprange(st.outputs['Fac'], 0.56, 0.66, 0.0, 0.014)   # some runs carry on past the dipped edge
    gl = n.math('SUBTRACT', gl, tongue.outputs[0])
    edge = n.math('SUBTRACT', z, gl)
    glazed = n.maprange(edge, 0.0, 0.0008, 0.0, 1.0)
    roll = n.maprange(edge, 0.0, 0.006, 0.35, 0.0)
    # everywhere the glaze moved a little: fine vertical streaking over a broad thick/thin drift
    mp3 = n.new('ShaderNodeMapping'); n.set(mp3, 'Scale', (150.0, 150.0, 2.5)); n.set(mp3, 'Location', (7.3 + seed, 2.2, 0)); n.link(obj, mp3.inputs['Vector'])
    fine = n.maprange(n.noise(scale=1.0, detail=3, rough=0.55, coord=mp3.outputs[0]).outputs['Fac'], 0.35, 0.68, 0.0, 0.03)
    broad = n.maprange(n.noise(scale=3.0, detail=3, rough=0.6).outputs['Fac'], 0.3, 0.7, 0.24, 0.4)
    base_t = n.math('ADD', broad.outputs[0], n.math('MULTIPLY', fine.outputs[0], below_sh.outputs[0]))
    t = n.math('MAXIMUM', base_t.outputs[0], n.math('MULTIPLY', t_up, 1.0))
    t = n.math('MAXIMUM', t, t_run)
    t = n.math('ADD', t, pool, clamp=True)
    t = n.math('ADD', t, roll.outputs[0], clamp=True)
    ramp = n.ramp(t, [(0.0, hexrgb(thin)), (0.2, hexrgb(satin)), (0.3, hexrgb(satin)), (0.45, hexrgb('#78774f')), (0.66, hexrgb(green)), (0.95, hexrgb(thick))])
    gcol = ramp.outputs['Color']
    # iron speckle in the body: shows through thin glaze, drowns under thick
    v1 = n.voronoi(scale=170, coord='Object'); v2 = n.voronoi(scale=52, coord='Object')
    # sizes vary per spot (the cell's random colour), and spots cluster where the clay was less well wedged
    clus = n.maprange(n.noise(scale=6.0, detail=2).outputs['Fac'], 0.35, 0.65, 0.6, 1.5)
    def thr(v, base):
        sep_c = n.new('ShaderNodeSeparateColor'); n.link(v.outputs['Color'], sep_c.inputs[0])
        k = n.math('MULTIPLY', n.math('ADD', n.math('MULTIPLY', sep_c.outputs[0], 1.3), 0.25), clus.outputs[0])
        return n.math('MULTIPLY', k, base * speckle_amount)
    t1, t2 = thr(v1, 0.11), thr(v2, 0.055)
    spk = n.math('MAXIMUM', n.math('LESS_THAN', v1.outputs['Distance'], t1), n.math('LESS_THAN', v2.outputs['Distance'], t2))
    halo = n.math('MAXIMUM', n.math('LESS_THAN', v1.outputs['Distance'], n.math('MULTIPLY', t1, 2.4)),
                  n.math('LESS_THAN', v2.outputs['Distance'], n.math('MULTIPLY', t2, 2.2)))
    show = n.math('MULTIPLY', spk, n.maprange(t, 0.2, 0.8, 0.95, 0.2).outputs[0])
    # under thicker glaze the iron bleeds into a soft brown halo
    gcol = n.mix(n.math('MULTIPLY', halo, n.maprange(t, 0.3, 0.8, 0.0, 0.35).outputs[0]), gcol, hexrgb('#5a4a2c'))
    gcol = n.mix(show, gcol, hexrgb(speckle))
    # raw foot: buff stoneware, flashed toasty where the kiln flame licked it, same speckle, sandy grit
    cc = _drift(n, hexrgb(clay), 0.12, 7.0)
    flash = n.maprange(n.noise(scale=4.0, detail=3).outputs['Fac'], 0.45, 0.7, 0.0, 0.4)
    cc = n.mix(flash.outputs[0], cc, hexrgb('#9c7a5a'))
    # a warm iron flash just under the glaze edge, where the ash vapour touched the bare clay
    near = n.maprange(n.math('SUBTRACT', z, glaze_line), -0.014, 0.0, 0.0, 0.55)
    cc = n.mix(near.outputs[0], cc, hexrgb('#a0683e'))
    cc = n.mix(n.math('MULTIPLY', spk, 0.9), cc, hexrgb(speckle))
    col = n.mix(glazed.outputs[0], cc, gcol)
    rg = n.maprange(t, 0.18, 0.85, 0.46, 0.05)
    micro = n.maprange(n.noise(scale=160, detail=2).outputs['Fac'], 0.0, 1.0, -0.04, 0.04)
    rg2 = n.math('ADD', rg.outputs[0], micro.outputs[0], clamp=True)
    r = n.mix(glazed.outputs[0], 0.86, rg2, dtype='FLOAT')
    peel = n.noise(scale=380, detail=2, rough=0.5)
    grit = n.noise(scale=1100, detail=1, rough=0.5)
    grog = n.voronoi(scale=420, coord='Object')
    grit_h = n.math('ADD', n.math('MULTIPLY', grit.outputs['Fac'], 0.6), n.math('MULTIPLY', n.math('LESS_THAN', grog.outputs['Distance'], 0.18), 0.5))
    hz = n.math('ADD', t, n.math('MULTIPLY', peel.outputs['Fac'], 0.06))
    h = n.mix(glazed.outputs[0], grit_h, hz, dtype='FLOAT')
    bmp = n.bump(h, strength=0.55, distance=0.0018)
    coat = n.math('MULTIPLY', glazed.outputs[0], n.maprange(t, 0.3, 0.9, 0.05, 0.85).outputs[0])
    p = principled(n, base=col, rough=r, normal=bmp, sss=0.03, sss_radius=(0.4, 0.25, 0.15), sss_scale=0.02,
                   coat=coat, coat_rough=0.05, ior=1.52)
    n.out(p)
    return m


def raw_clay(name='Raw clay', color='#a8816a'):
    m, n = new_material(name)
    col = _drift(n, hexrgb(color), 0.12, 6.0)
    h = n.noise(scale=700, detail=2)
    p = principled(n, base=col, rough=_rough(n, 0.8, 0.08, 4), normal=n.bump(h, 0.3, 0.0005))
    n.out(p)
    return m


def linen(name='Linen', color='#ece4d6', translucency=0.45, weave=900.0, slub=0.5, asset='rough_linen', tile=0.27, transmit=0.55):
    """Woven linen for lampshades and textiles. Uses a photographed CC0 weave (Poly Haven rough_linen, a
    0.27 m tile; UV in metres) for the normal and roughness with our own colour, slubs as low-frequency
    streaks, sheen, and translucency so a light behind it glows warm and the weave shows backlit.
    Offline it falls back to a soft procedural weave (kept coarse enough not to moire at hero distance)."""
    m, n = new_material(name)
    uv = n.coord('UV')
    maps = assets.texture(asset, maps=('nor_gl', 'Rough', 'Displacement')) if asset else {}
    sl = n.new('ShaderNodeMapping'); n.set(sl, 'Scale', (2.0, 140.0, 1.0)); n.link(uv, sl.inputs['Vector'])
    sln = n.noise(scale=6.0, detail=3, coord=sl.outputs[0])
    slub_v = n.maprange(sln.outputs['Fac'], 0.55, 0.8, 0.0, slub)
    base = _drift(n, hexrgb(color), 0.04, 3.0, coord='UV')
    tint = n.mix(n.math('MULTIPLY', slub_v.outputs[0], 0.5), base, tuple(c * 0.86 for c in hexrgb(color)[:3]))
    dens = None
    if 'nor_gl' in maps:
        nm = n.new('ShaderNodeNormalMap'); n.set(nm, 'Strength', 0.8)
        nn = n.image(maps['nor_gl'], True, coord=uv, scale=1.0 / tile)
        n.link(nn.outputs['Color'], nm.inputs['Color'])
        bmp = n.bump(slub_v.outputs[0], 0.3, 0.0006, normal=nm.outputs[0])
        if 'Displacement' in maps:
            # weave density: where the threads sit tight less light passes
            # (only in the transmitted colour: front-lit, a scan's wrinkle-scale height reads as blotches)
            dens = n.image(maps['Displacement'], True, coord=uv, scale=1.0 / tile)
        rough = 0.88
        if 'Rough' in maps:
            rr = n.image(maps['Rough'], True, coord=uv, scale=1.0 / tile)
            rough = n.maprange(rr.outputs['Color'], 0.0, 1.0, 0.75, 0.98).outputs[0]
    else:
        wa = n.new('ShaderNodeTexWave', wave_type='BANDS', bands_direction='X'); n.set(wa, 'Scale', weave); n.link(uv, wa.inputs['Vector'])
        wb = n.new('ShaderNodeTexWave', wave_type='BANDS', bands_direction='Y'); n.set(wb, 'Scale', weave); n.link(uv, wb.inputs['Vector'])
        n.set(wa, 'Distortion', 2.0); n.set(wb, 'Distortion', 2.0)
        h = n.math('ADD', n.math('MULTIPLY', n.math('MULTIPLY', wa.outputs['Fac'], wb.outputs['Fac']), 0.3), slub_v.outputs[0])
        bmp = n.bump(h, 0.3, 0.0006); rough = 0.9
    p = principled(n, base=tint, rough=rough, normal=bmp, sheen=0.5, sheen_rough=0.4)
    # backlit, the weave and slubs show: thicker threads pass less light (transmit scales how much gets through)
    tcol = tint
    if dens is not None:
        tcol = n.mix(n.maprange(dens.outputs['Color'], 0.15, 0.85, 0.0, 0.6).outputs[0], tint, tuple(c * 0.45 for c in hexrgb(color)[:3]))
    tcol = n.mix(n.math('MULTIPLY', slub_v.outputs[0], 1.2, clamp=True), tcol, tuple(c * 0.5 for c in hexrgb(color)[:3]))
    tcol = n.mix(1.0, tcol, (transmit, transmit, transmit), blend='MULTIPLY')
    tr = n.new('ShaderNodeBsdfTranslucent'); n.set(tr, 'Color', tcol); n.set(tr, 'Normal', bmp)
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


def wood_pbr(name='Oak', asset='oak_veneer_01', scale=1.0, rough_bias=0.0, tint=None, coord='UV', rotation=0.0,
             saturation=1.0, value=1.0, coat=0.15, coat_rough=0.35):
    """Photographed Poly Haven wood (CC0). Falls back to a procedural grain when offline.
    scale = UV metres per texture tile inverse (UV in metres: scale = 1 / tile size in metres, from the asset's
    real dimensions; e.g. white_oak_veneer is a 0.5 m tile -> scale 2.0). rotation (radians) turns the grain
    to run along the board. saturation/value pull a scan's colour back to neutral (scans and AgX both push
    orange). coat: a satin clearcoat that reflects the scene softly."""
    maps = assets.texture(asset)
    m, n = new_material(name)
    if not maps:
        return _wood_procedural(m, n)
    c = n.coord(coord)
    diff = n.image(maps['Diffuse'], coord=c, scale=scale, rotation=rotation)
    col = diff.outputs['Color']
    if saturation != 1.0 or value != 1.0:
        hsv = n.new('ShaderNodeHueSaturation'); n.set(hsv, 'Saturation', saturation); n.set(hsv, 'Value', value)
        n.set(hsv, 'Color', col); col = hsv.outputs[0]
    if tint:
        tm = n.mix(0.35, col, hexrgb(tint), blend='MULTIPLY'); col = tm
    kw = {}
    if 'Rough' in maps:
        rr = n.image(maps['Rough'], True, coord=c, scale=scale, rotation=rotation)
        kw['rough'] = n.math('ADD', rr.outputs['Color'], rough_bias, clamp=True) if rough_bias else rr.outputs['Color']
    if 'nor_gl' in maps:
        nm = n.new('ShaderNodeNormalMap'); nn = n.image(maps['nor_gl'], True, coord=c, scale=scale, rotation=rotation)
        n.link(nn.outputs['Color'], nm.inputs['Color']); kw['normal'] = nm
    # the satin finish wears unevenly: coat roughness drifts
    cr = _rough(n, coat_rough, 0.12, 3.0, 0.03)
    p = principled(n, base=col, coat=coat, coat_rough=cr, **kw)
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


def polypropylene(name='Polypropylene', color='#e8e6e1', rough=0.42, corrugation=0.0, flute=0.006, scuffs=0.4, sss=0.12,
                  crease_attr=None, flute_lines=0.0, abrasion=0.0, abrasion_height=0.06, handling=0.0):
    """Thin plastic sheet (folding boats, packaging, cases): satin with broad roughness breakup, faint
    translucency, optional twin-wall corrugation (flute pitch in metres along UV v), scuffs and fine
    scratches that only show in the highlight, a little dirt in the creases.

    flute_lines: twin-wall sheet shows its internal ribs through the skin as faint darker, glossier lines
    (0.04-0.1 reads at hero distance). abrasion: grey drag marks on the lowest abrasion_height metres
    (keel and chines of a boat). handling: faint greyish smudges in a band (UV v near the sheet edges,
    where hands go)."""
    m, n = new_material(name)
    uv = n.coord('UV')
    sep = n.new('ShaderNodeSeparateXYZ'); n.link(uv, sep.inputs[0])
    obj = n.new('ShaderNodeSeparateXYZ'); n.link(n.coord('Object'), obj.inputs[0])
    col = _drift(n, hexrgb(color), 0.05, 1.2)
    # a second, larger drift: sheet stock is never one even white (slight yellow/cool shifts across a sheet)
    big = n.noise(scale=0.6, detail=1, rough=0.4)
    col = n.mix(n.maprange(big.outputs['Fac'], 0.35, 0.65, 0.0, 0.5).outputs[0], col,
                tuple(c * k for c, k in zip(hexrgb(color)[:3], (0.97, 0.975, 0.95))))
    sc_n = n.noise(scale=6, detail=8, rough=0.7, distortion=0.6)
    sc_mask = n.maprange(sc_n.outputs['Fac'], 0.58, 0.72, 0.0, scuffs)
    scr = n.new('ShaderNodeMapping'); n.set(scr, 'Scale', (1.0, 60.0, 1.0)); n.link(n.coord('Object'), scr.inputs['Vector'])
    scrn = n.noise(scale=30, detail=1, coord=scr.outputs[0])
    scratches = n.maprange(scrn.outputs['Fac'], 0.68, 0.72, 0.0, 0.12)
    r = n.math('ADD', _rough(n, rough, 0.1, 2.2, 0.04), sc_mask.outputs[0], clamp=True)
    r = n.math('ADD', r, scratches.outputs[0], clamp=True)
    ao = n.new('ShaderNodeAmbientOcclusion'); n.set(ao, 'Distance', 0.05)
    dirt = n.math('MULTIPLY', n.math('SUBTRACT', 1.0, ao.outputs['AO'], clamp=True), 0.5)
    col2 = n.mix(dirt, col, tuple(c * 0.55 for c in hexrgb(color)[:3]))
    if abrasion:
        # drag marks: long streaks along the length (object X), only low on the hull, broken up by noise
        st = n.new('ShaderNodeMapping'); n.set(st, 'Scale', (0.6, 40.0, 40.0)); n.link(n.coord('Object'), st.inputs['Vector'])
        stn = n.noise(scale=3.0, detail=6, rough=0.65, coord=st.outputs[0])
        low = n.maprange(obj.outputs['Z'], abrasion_height * 0.25, abrasion_height, 1.0, 0.0)
        brk = n.noise(scale=4.0, detail=3)
        am = n.math('MULTIPLY', n.math('MULTIPLY', low.outputs[0], n.maprange(stn.outputs['Fac'], 0.45, 0.7, 0.0, 1.0).outputs[0]),
                    n.maprange(brk.outputs['Fac'], 0.35, 0.6, 0.2, 1.0).outputs[0])
        am = n.math('MULTIPLY', am, abrasion, clamp=True)
        col2 = n.mix(am, col2, (0.42, 0.41, 0.39))
        r = n.math('ADD', r, n.math('MULTIPLY', am, 0.35), clamp=True)
    if handling:
        hn = n.noise(scale=9.0, detail=4, rough=0.6)
        hm = n.math('MULTIPLY', n.maprange(hn.outputs['Fac'], 0.55, 0.75, 0.0, handling).outputs[0], 1.0, clamp=True)
        col2 = n.mix(hm, col2, (0.5, 0.49, 0.46))
        r = n.math('ADD', r, n.math('MULTIPLY', hm, -0.12), clamp=True)
    crease = None
    if crease_attr:
        at = n.new('ShaderNodeAttribute', attribute_name=crease_attr)
        crease = n.maprange(at.outputs['Fac'], 0.82, 0.97, 0.0, 1.0)
        col2 = n.mix(n.math('MULTIPLY', crease.outputs[0], 0.35), col2, tuple(c * 0.62 for c in hexrgb(color)[:3]))
        r = n.math('ADD', r, n.math('MULTIPLY', crease.outputs[0], 0.2), clamp=True)
    h = n.noise(scale=500, detail=2)
    hh = h.outputs['Fac']
    if corrugation or flute_lines:
        mp = n.math('MULTIPLY', sep.outputs['Y'], 1.0 / flute)
        sn = n.math('SINE', n.math('MULTIPLY', mp, 6.28318))
        if corrugation:
            hh = n.math('ADD', n.math('MULTIPLY', sn, corrugation), n.math('MULTIPLY', h.outputs['Fac'], 0.3))
        if flute_lines:
            # the rib under the skin: a narrow line each pitch, slightly darker (more wall = less light through)
            # and a touch glossier; its strength wanders so it reads as structure, not a printed stripe
            line = n.maprange(sn, 0.82, 1.0, 0.0, 1.0)
            wander = n.noise(scale=1.5, detail=2)
            lm = n.math('MULTIPLY', line.outputs[0], n.maprange(wander.outputs['Fac'], 0.3, 0.7, 0.5, 1.0).outputs[0])
            col2 = n.mix(n.math('MULTIPLY', lm, flute_lines), col2, tuple(c * 0.72 for c in hexrgb(color)[:3]))
            r = n.math('SUBTRACT', r, n.math('MULTIPLY', lm, 0.08), clamp=True)
    # oil-canning: thin sheet is never dead flat between creases; plus orange-peel micro texture
    wav = n.noise(scale=2.2, detail=2, rough=0.5)
    hh = n.math('ADD', hh, n.math('MULTIPLY', wav.outputs['Fac'], 6.0))
    peel = n.noise(scale=900, detail=1)
    hh = n.math('ADD', hh, n.math('MULTIPLY', peel.outputs['Fac'], 0.25))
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
