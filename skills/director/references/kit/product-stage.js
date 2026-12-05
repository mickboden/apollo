// Apollo product stage: a real CC0 model shot like a studio product photograph.
// Three.js 0.187.0 (pinned, libraries.md). One object, a studio HDRI for light and reflections, Khronos PBR
// Neutral tone mapping (true product colour), a soft contact shadow, a long lens and a restrained camera that
// sways a few degrees (or follows a drag) instead of spinning. Transparent canvas: the page's ground is the
// studio sweep. Safe to mount hidden (0×0) and resize; renders only while on screen; still under reduced motion.
//
//   import { mountStage } from './product-stage.js';
//   mountStage(document.querySelector('[data-stage]'), {
//     model: 'https://…/vase.glb',            // .glb or .gltf (with urlMap for Poly Haven glTFs)
//     urlMap: { 'textures/x.jpg': 'https://…' },
//     hdri: 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/studio_small_09_1k.hdr',
//     angle: 25, elevation: 12, fov: 22, fill: 0.74, turn: 8, drag: true,
//     exposure: 1, envRotation: 0, shadow: { darkness: 0.9, blur: 3.2, opacity: 0.7 }, node: null,
//     rim: 0,                                  // a back light that draws the silhouette off a light ground (0.4-1)
//     material: null,                          // a scan's surface, art-directed: { tint: '#c9bfae', roughness: 0.55,
//                                              //   clearcoat: 0.35, clearcoatRoughness: 0.4, envIntensity: 1.2 }
//   });
// material: a scanned object reads as "an old museum scan" when its surface is flat and dry. Tint multiplies the
// albedo (keep its texture, shift it to the brand's glaze or finish), roughness multiplies a roughness map,
// clearcoat adds a thin glaze layer (stoneware, lacquer, varnish) on top of the scan's own maps.
// Credit the model and the HDRI in a comment next to the element, like a photo.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { HorizontalBlurShader } from 'three/addons/shaders/HorizontalBlurShader.js';
import { VerticalBlurShader } from 'three/addons/shaders/VerticalBlurShader.js';

const DRACO = 'https://cdn.jsdelivr.net/npm/three@0.187.0/examples/jsm/libs/draco/gltf/';
export const STAGE_DEFAULTS = { angle: 25, elevation: 12, fov: 22, fill: 0.74, turn: 8, period: 16, drag: true, exposure: 1, envIntensity: 1, envRotation: 0, toneMapping: 'neutral', key: 0.6, rim: 0, material: null, shadow: { darkness: 0.95, blur: 3.2, opacity: 0.72, size: 2.6, res: 512 }, node: null, maxDpr: 2 };

// Art-direct a scan's surface without replacing its maps (see the header): tint, roughness, a clearcoat glaze.
export function restyle(obj, { tint, roughness, clearcoat, clearcoatRoughness = 0.35, envIntensity } = {}) {
  obj.traverse((m) => {
    if (!m.isMesh) return;
    m.material = [].concat(m.material).map((mat) => {
      if (!mat.isMeshStandardMaterial) return mat;
      let x = mat;
      if (clearcoat && !mat.isMeshPhysicalMaterial) {
        x = new THREE.MeshPhysicalMaterial(); THREE.MeshStandardMaterial.prototype.copy.call(x, mat);
        x.defines = { STANDARD: '', PHYSICAL: '' };
      }
      if (tint) x.color.multiply(new THREE.Color(tint));
      if (roughness != null) x.roughness = roughness;
      if (clearcoat) { x.clearcoat = clearcoat; x.clearcoatRoughness = clearcoatRoughness; }
      if (envIntensity != null) x.envMapIntensity = envIntensity;
      x.needsUpdate = true; return x;
    });
    if (m.material.length === 1) m.material = m.material[0];
  });
  return obj;
}

export function mountStage(el, options = {}) {
  const o = { ...STAGE_DEFAULTS, ...options, shadow: { ...STAGE_DEFAULTS.shadow, ...(options.shadow || {}) } };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, o.maxDpr));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = o.toneMapping === 'agx' ? THREE.AgXToneMapping : o.toneMapping === 'aces' ? THREE.ACESFilmicToneMapping : THREE.NeutralToneMapping;
  renderer.toneMappingExposure = o.exposure;
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', opacity: '0', transition: 'opacity .7s cubic-bezier(.2,.7,.2,1)', touchAction: o.drag ? 'pan-y' : 'auto' });
  if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
  el.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(o.fov, 1, 0.01, 100);
  const key = new THREE.DirectionalLight(0xffffff, o.key); key.position.set(-2, 4, 3); scene.add(key);
  if (o.rim) { const rim = new THREE.DirectionalLight(0xffffff, o.rim); rim.position.set(2.5, 2.2, -3.5); scene.add(rim); }
  const root = new THREE.Group(); scene.add(root);

  // ---- contact shadow (depth from below, blurred twice), rendered once: the object does not move ----
  const S = o.shadow; const shadowGroup = new THREE.Group(); scene.add(shadowGroup);
  const rt = new THREE.WebGLRenderTarget(S.res, S.res); rt.texture.generateMipmaps = false;
  const rtBlur = new THREE.WebGLRenderTarget(S.res, S.res); rtBlur.texture.generateMipmaps = false;
  const planeGeo = new THREE.PlaneGeometry(S.size, S.size).rotateX(Math.PI / 2);
  const shadowPlane = new THREE.Mesh(planeGeo, new THREE.MeshBasicMaterial({ map: rt.texture, opacity: S.opacity, transparent: true, depthWrite: false }));
  shadowPlane.renderOrder = 1; shadowPlane.scale.y = -1; shadowGroup.add(shadowPlane);
  const blurPlane = new THREE.Mesh(planeGeo); blurPlane.visible = false; shadowGroup.add(blurPlane);
  const shadowCam = new THREE.OrthographicCamera(-S.size / 2, S.size / 2, S.size / 2, -S.size / 2, 0, 1.2); shadowCam.rotation.x = Math.PI / 2; shadowGroup.add(shadowCam);
  const depthMat = new THREE.MeshDepthMaterial(); depthMat.userData.darkness = { value: S.darkness };
  depthMat.onBeforeCompile = (sh) => { sh.uniforms.darkness = depthMat.userData.darkness; sh.fragmentShader = `uniform float darkness;\n${sh.fragmentShader.replace('gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );', 'gl_FragColor = vec4( vec3( 0.0 ), ( 1.0 - fragCoordZ ) * darkness );')}`; };
  depthMat.depthTest = false; depthMat.depthWrite = false;
  const hBlur = new THREE.ShaderMaterial(HorizontalBlurShader); hBlur.depthTest = false;
  const vBlur = new THREE.ShaderMaterial(VerticalBlurShader); vBlur.depthTest = false;
  const blur = (amount) => {
    blurPlane.visible = true;
    blurPlane.material = hBlur; hBlur.uniforms.tDiffuse.value = rt.texture; hBlur.uniforms.h.value = amount / 256;
    renderer.setRenderTarget(rtBlur); renderer.render(blurPlane, shadowCam);
    blurPlane.material = vBlur; vBlur.uniforms.tDiffuse.value = rtBlur.texture; vBlur.uniforms.v.value = amount / 256;
    renderer.setRenderTarget(rt); renderer.render(blurPlane, shadowCam);
    blurPlane.visible = false;
  };
  const renderShadow = () => {
    const keep = scene.background; scene.background = null; shadowPlane.visible = false;
    scene.overrideMaterial = depthMat; const clear = renderer.getClearAlpha(); renderer.setClearAlpha(0);
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, shadowCam); scene.overrideMaterial = null;
    blur(S.blur); blur(S.blur * 0.4);
    renderer.setRenderTarget(null); renderer.setClearAlpha(clear); shadowPlane.visible = true; scene.background = keep;
  };

  // ---- camera: long lens, slight high angle, sway or drag, framed to fill ----
  let radius = 3, target = new THREE.Vector3(0, 0.5, 0), size = new THREE.Vector3(1, 1, 1), az = o.angle, drag = 0, dragV = 0, t0 = performance.now();
  const frame = () => {
    const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return false;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    // Distance so the object fills `fill` of the frame height, and never more than 86 % of its width.
    const vfov = THREE.MathUtils.degToRad(o.fov); const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect);
    const dh = (size.y / o.fill) / 2 / Math.tan(vfov / 2), dw = (Math.max(size.x, size.z) / 0.86) / 2 / Math.tan(hfov / 2);
    radius = Math.max(dh, dw) + Math.max(size.x, size.z) / 2;
    camera.near = radius / 50; camera.far = radius * 10; camera.updateProjectionMatrix();
    return true;
  };
  const place = (now) => {
    const sway = reduce ? 0 : o.turn * Math.sin(((now - t0) / 1000) * (2 * Math.PI / o.period));
    const a = THREE.MathUtils.degToRad(az + sway + drag), e = THREE.MathUtils.degToRad(o.elevation);
    camera.position.set(target.x + radius * Math.cos(e) * Math.sin(a), target.y + radius * Math.sin(e), target.z + radius * Math.cos(e) * Math.cos(a));
    camera.lookAt(target);
  };

  let ready = false, visible = true, raf = 0, shown = false;
  const draw = (now = performance.now()) => {
    if (!ready || !frame()) return;
    if (!dragging) { drag += dragV; dragV *= 0.92; drag *= 0.985; }
    place(now); renderer.render(scene, camera);
    if (!shown) { shown = true; canvas.style.opacity = '1'; el.dataset.stageReady = ''; el.dispatchEvent(new CustomEvent('stage:ready')); o.onReady?.(); }
  };
  const loop = (now) => { raf = 0; draw(now); if (visible && !document.hidden && (!reduce || dragging || Math.abs(dragV) > 0.01)) raf = requestAnimationFrame(loop); };
  const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };

  // ---- drag: horizontal only, limited, eases back toward the sway ----
  let dragging = false, lastX = 0;
  if (o.drag) {
    canvas.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; canvas.setPointerCapture(e.pointerId); kick(); });
    canvas.addEventListener('pointermove', (e) => { if (!dragging) return; const dx = e.clientX - lastX; lastX = e.clientX; dragV = dx * 0.25; drag = Math.max(-70, Math.min(70, drag + dx * 0.35)); kick(); });
    const up = () => { dragging = false; kick(); };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  }

  new ResizeObserver(() => { if (ready) { frame(); draw(); kick(); } }).observe(el);
  new IntersectionObserver((es) => { visible = es.some((x) => x.isIntersecting); if (visible) kick(); }).observe(el);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });

  // ---- load: HDRI + model, then fit, shadow, fade in ----
  const manager = new THREE.LoadingManager();
  if (o.urlMap) manager.setURLModifier((u) => { for (const [k, v] of Object.entries(o.urlMap)) if (u.endsWith(k)) return v; return u; });
  const gl = new GLTFLoader(manager); const draco = new DRACOLoader(); draco.setDecoderPath(DRACO); gl.setDRACOLoader(draco);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const done = Promise.all([new HDRLoader(manager).loadAsync(o.hdri), gl.loadAsync(o.model)]).then(([hdr, gltf]) => {
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    scene.environment = pmrem.fromEquirectangular(hdr).texture; hdr.dispose(); pmrem.dispose();
    scene.environmentIntensity = o.envIntensity; scene.environmentRotation.y = THREE.MathUtils.degToRad(o.envRotation);
    let obj = gltf.scene;
    if (o.node) { const n = obj.getObjectByName(o.node); if (n) { n.removeFromParent(); obj = new THREE.Group(); obj.add(n); n.position.set(0, 0, 0); } }
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    obj.traverse((m) => { if (m.isMesh) { for (const mat of [].concat(m.material)) { for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) if (mat[k]) mat[k].anisotropy = maxAniso; } } });
    if (o.material) restyle(obj, o.material);
    // Fit: bottom on the floor, centred, tallest side = 1 unit.
    const box = new THREE.Box3().setFromObject(obj); const s = new THREE.Vector3(); box.getSize(s);
    const k = 1 / Math.max(s.x, s.y, s.z); obj.scale.setScalar(k);
    const b2 = new THREE.Box3().setFromObject(obj); const c = new THREE.Vector3(); b2.getCenter(c);
    obj.position.set(-c.x, -b2.min.y, -c.z); root.add(obj);
    const fin = new THREE.Box3().setFromObject(root); fin.getSize(size);
    target = new THREE.Vector3(0, size.y * 0.5, 0);
    shadowCam.far = Math.max(0.6, size.y * 0.9); shadowCam.updateProjectionMatrix();
    ready = true; renderer.compile(scene, camera); renderShadow(); frame(); draw(); kick();
    return { size, renderer, scene, camera };
  });
  done.catch((e) => { el.dataset.stageError = String(e?.message || e); el.dispatchEvent(new CustomEvent('stage:error', { detail: e })); });
  return { ready: done, renderer, scene, camera, redraw: () => draw(), dispose: () => { cancelAnimationFrame(raf); renderer.dispose(); canvas.remove(); } };
}
