"""Real-time export: bake the procedural look into textures and write a compact GLB for three.js.

Procedural Cycles materials don't survive glTF, so every object is flattened to a mesh, grouped by
surface type (dielectric, metal, emissive, glass), UV-unwrapped, and its look is baked into one texture
set per group: albedo (baked from each material's Base Color input via an emission pass, with a share of baked ambient occlusion, so contact shadows survive in a plain
three.js scene), roughness and a tangent-space normal map that keeps the shader bump detail. The GLB
uses Draco geometry and WebP textures; the Node side can repack it with gltfpack (meshopt, KTX2).
"""
import bpy, bmesh, os, time, math
from . import core

GROUPS = ('dielectric', 'metal', 'emissive', 'glass')


def _principled(mat):
    if not mat or not mat.use_nodes: return None
    for nd in mat.node_tree.nodes:
        if nd.type == 'BSDF_PRINCIPLED': return nd
    return None


def _value(nd, name, default=0.0):
    try:
        s = nd.inputs[name]
        return s.default_value if not s.is_linked else default
    except Exception:
        return default


def classify(mat):
    """Which bake group a material belongs to."""
    if mat is None: return 'dielectric'
    nodes = mat.node_tree.nodes if mat.use_nodes else []
    if any(nd.type == 'EMISSION' for nd in nodes): return 'emissive'
    p = _principled(mat)
    if p is None: return 'dielectric'
    if _value(p, 'Emission Strength', 0.0) > 1.0 and not p.inputs['Emission Strength'].is_linked: return 'emissive'
    if _value(p, 'Transmission Weight', 0.0) > 0.5: return 'glass'
    if _value(p, 'Metallic', 0.0) > 0.5 or p.inputs['Metallic'].is_linked and 'metal' in mat.name.lower(): return 'metal'
    if any(k in mat.name.lower() for k in ('brass', 'steel', 'alumin', 'chrome', 'copper', 'metal')): return 'metal'
    return 'dielectric'


def _flatten(objs):
    """Evaluated copies of the objects (modifiers, curves, text applied) in world space, one mesh each."""
    dg = bpy.context.evaluated_depsgraph_get()
    col = bpy.data.collections.new('Apollo realtime')
    bpy.context.scene.collection.children.link(col)
    seen, out = set(), []
    stack = list(objs)
    while stack:
        o = stack.pop()
        if o.name in seen: continue
        seen.add(o.name)
        stack.extend(o.children)
        if o.type not in ('MESH', 'CURVE', 'FONT', 'SURFACE', 'META') or o.hide_render: continue
        ev = o.evaluated_get(dg)
        try: me = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg)
        except TypeError: me = bpy.data.meshes.new_from_object(ev)
        if not me or not len(me.polygons): continue
        me.transform(o.matrix_world)
        cp = bpy.data.objects.new(o.name + ' rt', me)
        col.objects.link(cp)
        out.append(cp)
    return col, out


def _split_by_group(objs):
    """Split each mesh's faces by the bake group of their material, then join per group."""
    by = {g: [] for g in GROUPS}
    for o in objs:
        mats = list(o.data.materials)
        groups = {i: classify(m) for i, m in enumerate(mats)} or {0: 'dielectric'}
        uniq = set(groups.values())
        if len(uniq) == 1:
            by[uniq.pop()].append(o); continue
        for g in uniq:
            cp = o.copy(); cp.data = o.data.copy(); o.users_collection[0].objects.link(cp)
            bm = bmesh.new(); bm.from_mesh(cp.data)
            kill = [f for f in bm.faces if groups.get(f.material_index, 'dielectric') != g]
            bmesh.ops.delete(bm, geom=kill, context='FACES')
            bm.to_mesh(cp.data); bm.free()
            by[g].append(cp)
        bpy.data.objects.remove(o)
    joined = {}
    for g, lst in by.items():
        if not lst: continue
        bpy.ops.object.select_all(action='DESELECT')
        for o in lst: o.select_set(True)
        bpy.context.view_layer.objects.active = lst[0]
        if len(lst) > 1: bpy.ops.object.join()
        ob = bpy.context.view_layer.objects.active
        ob.name = f'apollo_{g}'
        joined[g] = ob
    return joined


def triangles(ob):
    return sum(len(p.vertices) - 2 for p in ob.data.polygons)


def _decimate(ob, max_tris):
    t = triangles(ob)
    if t <= max_tris: return t
    m = ob.modifiers.new('budget', 'DECIMATE'); m.ratio = max(0.05, max_tris / t)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.modifier_apply(modifier=m.name)
    return triangles(ob)


def _unwrap(ob, margin=0.004):
    """Add a 'bake' UV atlas as the active (bake target) layer. The scene's own UVs stay the active RENDER
    layer while baking, because UV-driven procedurals (weave, flutes, print) must be evaluated on the
    modelling UVs, not on the atlas; _finish_uvs swaps the atlas in afterwards."""
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    uvs = ob.data.uv_layers
    for uv in list(uvs)[1:]: uvs.remove(uv)
    if len(uvs): uvs[0].active_render = True
    bake = uvs.new(name='bake')
    uvs.active = bake
    if len(uvs) == 1: bake.active_render = True
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(55), island_margin=margin, area_weight=0.6, scale_to_bounds=False)
    try: bpy.ops.uv.pack_islands(margin=margin, rotate=True)
    except Exception: pass
    bpy.ops.object.mode_set(mode='OBJECT')


def _finish_uvs(ob):
    """After baking: the atlas becomes the only UV layer (what the baked textures and glTF use)."""
    uvs = ob.data.uv_layers
    bake = uvs.get('bake')
    if bake is None: return
    for uv in [u for u in uvs if u.name != 'bake']: uvs.remove(uv)
    bake = uvs.get('bake'); bake.active_render = True; uvs.active = bake; bake.name = 'UVMap'


def _bake(ob, kind, size, samples, non_color):
    img = bpy.data.images.new(f'{ob.name}_{kind.lower()}', size, size, alpha=False, float_buffer=False)
    if non_color: img.colorspace_settings.name = 'Non-Color'
    for m in ob.data.materials:
        if m is None or not m.use_nodes: continue
        nt = m.node_tree
        nd = nt.nodes.get('apollo_bake') or nt.nodes.new('ShaderNodeTexImage')
        nd.name = 'apollo_bake'; nd.image = img
        for x in nt.nodes: x.select = False
        nd.select = True; nt.nodes.active = nd
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    sc = bpy.context.scene
    sc.cycles.samples = samples
    b = sc.render.bake
    b.margin = 8; b.use_clear = True
    kw = {'type': kind, 'margin': 8, 'use_clear': True}
    if kind == 'DIFFUSE':
        b.use_pass_direct = False; b.use_pass_indirect = False; b.use_pass_color = True
        kw.update(pass_filter={'COLOR'})
    if kind == 'NORMAL':
        kw.update(normal_space='TANGENT')
    bpy.ops.object.bake(**kw)
    return img


def _bake_socket(ob, socket, size, samples, non_color):
    """Bake what a Principled input (Base Color, Roughness, ...) evaluates to, by routing its source into an
    Emission shader and baking EMIT. A DIFFUSE colour bake goes black on metals (metallic=1 has no diffuse)
    and picks up the wrong lobe on mixed shaders (linen = principled + translucent); EMIT reads the input
    itself. Several samples average fine procedural patterns instead of aliasing them into streaks."""
    restore = []
    for m in ob.data.materials:
        if m is None or not m.use_nodes: continue
        nt = m.node_tree
        out = next((nd for nd in nt.nodes if nd.type == 'OUTPUT_MATERIAL' and nd.is_active_output), None) or \
            next((nd for nd in nt.nodes if nd.type == 'OUTPUT_MATERIAL'), None)
        if out is None: continue
        p = _principled(m)
        em = nt.nodes.new('ShaderNodeEmission'); em.name = 'apollo_emit'
        em.inputs['Strength'].default_value = 1.0
        src = p.inputs.get(socket) if p else None
        if src is not None and src.is_linked:
            nt.links.new(src.links[0].from_socket, em.inputs['Color'])
        elif src is not None:
            v = src.default_value
            em.inputs['Color'].default_value = (v[0], v[1], v[2], 1.0) if hasattr(v, '__len__') else (v, v, v, 1.0)
        else:
            em.inputs['Color'].default_value = (0.5, 0.5, 0.5, 1.0) if socket == 'Roughness' else (0.8, 0.8, 0.8, 1.0)
        prev = out.inputs['Surface'].links[0].from_socket if out.inputs['Surface'].is_linked else None
        nt.links.new(em.outputs[0], out.inputs['Surface'])
        restore.append((nt, out, prev, em))
    try:
        img = _bake(ob, 'EMIT', size, samples, non_color)
    finally:
        for nt, out, prev, em in restore:
            if prev is not None: nt.links.new(prev, out.inputs['Surface'])
            nt.nodes.remove(em)
    return img


def _rebuild_material(ob, group, imgs, ao_mix=0.55):
    m = bpy.data.materials.new(f'{ob.name}_baked'); m.use_nodes = True
    nt = m.node_tree; L = nt.links
    p = nt.nodes['Principled BSDF']
    def tex(img, x, y):
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; t.location = (x, y); return t
    base = tex(imgs['DIFFUSE'], -700, 300)
    if 'AO' in imgs:
        ao = tex(imgs['AO'], -700, 0)
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'
        mix.inputs['Factor'].default_value = ao_mix
        L.new(base.outputs['Color'], mix.inputs['A']); L.new(ao.outputs['Color'], mix.inputs['B'])
        L.new(mix.outputs['Result'], p.inputs['Base Color'])
    else:
        L.new(base.outputs['Color'], p.inputs['Base Color'])
    if 'ROUGHNESS' in imgs:
        r = tex(imgs['ROUGHNESS'], -700, -300); L.new(r.outputs['Color'], p.inputs['Roughness'])
    if 'NORMAL' in imgs:
        n = tex(imgs['NORMAL'], -700, -600); nm = nt.nodes.new('ShaderNodeNormalMap')
        L.new(n.outputs['Color'], nm.inputs['Color']); L.new(nm.outputs['Normal'], p.inputs['Normal'])
    p.inputs['Metallic'].default_value = 1.0 if group == 'metal' else 0.0
    ob.data.materials.clear(); ob.data.materials.append(m)
    return m


def _bake_ao_texture_for_mix(img):
    # glTF has no slot for "AO multiplied into albedo", so fold it into the albedo pixels before export
    return img


def _fold_ao(albedo, ao, amount):
    a = list(albedo.pixels); o = list(ao.pixels)
    for i in range(0, len(a), 4):
        f = (1 - amount) + amount * o[i]
        a[i] *= f; a[i + 1] *= f; a[i + 2] *= f
    albedo.pixels = a


def _simple_material(ob, group):
    """Emissive and glass parts keep a flat glTF material instead of a bake."""
    src = ob.data.materials[0] if ob.data.materials else None
    m = bpy.data.materials.new(f'{ob.name}_rt'); m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    if group == 'emissive':
        col = (1.0, 0.72, 0.42, 1)
        p.inputs['Base Color'].default_value = col
        p.inputs['Emission Color'].default_value = col; p.inputs['Emission Strength'].default_value = 4.0
    else:
        p.inputs['Base Color'].default_value = (0.95, 0.95, 0.95, 1)
        p.inputs['Roughness'].default_value = 0.3; p.inputs['Transmission Weight'].default_value = 1.0
    ob.data.materials.clear(); ob.data.materials.append(m)


def glb(objs, path, texture_size=1024, budget_kb=2500, max_tris=110000, progress=None, samples=64, ao=True,
        draco=True, image_format='WEBP'):
    t0 = time.time()
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'
    col, flat = _flatten(objs)
    groups = _split_by_group(flat)
    # bakes see the whole scene: the source objects sit exactly where their copies are (coincident faces
    # turn the AO bake into binary blotches) and the set (wall, table) darkens it, so only the copies render
    keep = set(groups.values())
    hidden = [o for o in sc.objects if o not in keep and not o.hide_render]
    for o in hidden: o.hide_render = True
    # contact-scale AO: a few percent of the product's size, not the world default of 10 m
    pts = [ob.matrix_world @ v.co for ob in keep for v in ob.data.vertices]
    diag = (max(p.x for p in pts) - min(p.x for p in pts)) ** 2 + (max(p.y for p in pts) - min(p.y for p in pts)) ** 2 + \
        (max(p.z for p in pts) - min(p.z for p in pts)) ** 2 if pts else 1.0
    world = sc.world
    ao_dist = world.light_settings.distance if world else None
    if world: world.light_settings.distance = max(0.005, 0.05 * diag ** 0.5)
    info = {'groups': {}, 'textures': []}
    for g, ob in groups.items():
        core.write_progress(progress, {'mode': 'glb', 'state': f'baking {g}', 'elapsed': round(time.time() - t0, 1)})
        tris = _decimate(ob, max_tris)
        if g in ('emissive', 'glass'):
            _simple_material(ob, g); info['groups'][g] = {'triangles': tris}; continue
        size = texture_size if g == 'dielectric' else max(256, texture_size // 2)
        _unwrap(ob)
        imgs = {}
        tb = time.time()
        imgs['DIFFUSE'] = _bake_socket(ob, 'Base Color', size, 32, False)
        imgs['ROUGHNESS'] = _bake_socket(ob, 'Roughness', size, 16, True)
        imgs['NORMAL'] = _bake(ob, 'NORMAL', size, 4, True)
        if ao:
            a = _bake(ob, 'AO', size, samples, True)
            _fold_ao(imgs['DIFFUSE'], a, 0.4)
        _finish_uvs(ob)
        _rebuild_material(ob, g, imgs)
        for k, im in imgs.items(): info['textures'].append({'group': g, 'map': k.lower(), 'size': size})
        info['groups'][g] = {'triangles': tris, 'bake_seconds': round(time.time() - tb, 1)}
    for o in hidden: o.hide_render = False
    if world and ao_dist is not None: world.light_settings.distance = ao_dist
    bpy.ops.object.select_all(action='DESELECT')
    for ob in groups.values(): ob.select_set(True)
    kw = dict(filepath=os.path.abspath(path), export_format='GLB', use_selection=True, export_apply=True,
              export_yup=True, export_image_format=image_format, export_materials='EXPORT', export_cameras=False,
              export_lights=False)
    if draco:
        kw.update(export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
                  export_draco_position_quantization=14, export_draco_normal_quantization=10,
                  export_draco_texcoord_quantization=12)
    try:
        bpy.ops.export_scene.gltf(**kw)
    except (TypeError, RuntimeError) as e:  # older exporters or a build without Draco
        print('[apollo] gltf export retry without draco/webp:', e)
        for k in list(kw):
            if k.startswith('export_draco') or k == 'export_image_format': kw.pop(k)
        bpy.ops.export_scene.gltf(**kw)
        draco = False
    kb = os.path.getsize(path) / 1024
    tris = sum(v['triangles'] for v in info['groups'].values())
    out = {'glb': os.path.abspath(path), 'kb': round(kb), 'triangles': tris, 'draco': draco,
           'image_format': image_format, 'texture_size': texture_size, 'groups': info['groups'],
           'budget_kb': budget_kb, 'within_budget': kb <= budget_kb, 'seconds': round(time.time() - t0, 1)}
    print(f'[apollo] glb {kb:.0f} KB, {tris} tris, {out["seconds"]}s -> {path}' + ('' if out['within_budget'] else '  OVER BUDGET'))
    return out
