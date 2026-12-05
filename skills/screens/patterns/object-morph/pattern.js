/* object-morph — one folding object carries the whole section and changes shape with the scroll.
 *
 * A strip of N panels (a concertina: every panel hinged to the next, folds alternating mountain/valley)
 * is posed by one function of scroll progress:
 *   closed stack  →  unfolds into a standing zig-zag (3/4 view)  →  reading: it lies open on a spread
 *   and two-page leaves turn over like pages (the phone shows one page at a time)  →  a last turn lays
 *   the back cover over it and the shut book settles.
 * Every panel is placed with translate3d + rotateY from a 2D hinge chain (x, z, angle), so the shape is
 * physically consistent at every frame. Light per panel comes from its angle (opacity of a shade layer).
 *
 * Usage:
 *   ObjectMorph.init(rootEl, {
 *     beats: { unfold: [0.033, 0.275], read: [0.312, 0.402], travel: [0.365, 0.823], fold: [0.823, 0.958] },
 *     zigzag: 64,            // hinge angle (deg) of the standing zig-zag
 *     onProgress(state) {}   // optional: { p, lens, reading } each rendered frame
 *   })
 * Markup (classes, never data-* markers):
 *   .om > .om-track > .om-stage > [.om-flank.om-flank--a, .om-flank.om-flank--b, .om-world > .om-panel*N]
 *   .om-panel > .om-face.om-front, .om-face.om-back, .om-floor   (shade layers are added by init)
 * Sizes come from the stage box (ResizeObserver); nothing is set up at 0×0; the opening plays on first
 * visibility; under prefers-reduced-motion the root gets .om--static and CSS lays the panels out flat.
 */
(function () {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const seg = (p, a, b) => clamp((p - a) / (b - a));
  const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2); // in-out cubic
  const out = (t) => 1 - Math.pow(1 - t, 3);
  const RAD = Math.PI / 180;

  function init(root, opts = {}) {
    const o = Object.assign({
      beats: { unfold: [0.033, 0.275], read: [0.312, 0.402], travel: [0.365, 0.823], fold: [0.823, 0.958] },
      zigzag: 64, closed: 179.2, thickness: 7.5, idle: 1, onProgress: null,
    }, opts);
    const stage = root.querySelector('.om-stage');
    const track = root.querySelector('.om-track');
    const world = root.querySelector('.om-world');
    const panels = [...root.querySelectorAll('.om-panel')];
    const flankA = root.querySelector('.om-flank--a');
    const flankB = root.querySelector('.om-flank--b');
    const N = panels.length;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');

    // shade layers (light from the panel's angle) — added here so markup stays clean
    const shades = panels.map((el) => {
      const f = el.querySelector('.om-front'), b = el.querySelector('.om-back');
      const mk = (face) => { const s = document.createElement('i'); s.className = 'om-shade'; s.setAttribute('aria-hidden', 'true'); face.appendChild(s); return s; };
      const mkS = (face) => { const s = document.createElement('i'); s.className = 'om-sheen'; s.setAttribute('aria-hidden', 'true'); face.appendChild(s); return s; };
      return { f: mk(f), b: mk(b), sf: mkS(f), fe: f, be: b, fv: null, bv: null };
    });
    // the shut book's page block: two edge planes on the cover, standing back through the stack
    // (cheaper than drawing every buried leaf, which is hidden while the book is shut)
    for (const side of ['l', 'r']) { const e = document.createElement('i'); e.className = 'om-edge om-edge--' + side; e.setAttribute('aria-hidden', 'true'); panels[0].appendChild(e); }
    const flags = { reading: null, hero: null, shut: null }, vars = {};
    // custom properties on the root restyle the whole subtree: write only when the value changes
    const setVar = (k, v) => { if (vars[k] !== v) { vars[k] = v; root.style.setProperty(k, v); } };
    const setT = (el, v) => { if (el._omT !== v) { el._omT = v; el.style.transform = v; } };
    const setO = (el, v) => { if (el._omO !== v) { el._omO = v; el.style.opacity = v; } };
    const flag = (k, cls, on) => { if (flags[k] !== on) { flags[k] = on; root.classList.toggle(cls, on); } };

    let M = null;            // metrics
    let target = 0, prog = 0, lastT = 0, raf = 0;
    let openT0 = -1, openDone = false, idling = false, onScreen = true;
    let ptr = { x: 0, y: 0 }, ptrT = { x: 0, y: 0 };
    let trackTop = 0, trackLen = 1;

    function measure() {
      const W = stage.clientWidth, H = stage.clientHeight;
      if (!W || !H) return false;
      const phone = W < 640 || W / H < 0.9;   // narrow or portrait: one page at a time, words above/below
      // reading size of one panel
      // reading size of one page: the phone reads one page at a time, wider screens a two-page spread
      let h = phone ? Math.min(H * 0.62, W * 0.74 / 0.58) : Math.min(H * 0.72, W * 0.42 / 0.58);
      const w = Math.round(h * 0.58); h = Math.round(h);
      const heroH = phone ? Math.min(H * 0.5, W * 0.7 / 0.58) : H * 0.56;
      M = {
        W, H, w, h, phone,
        sHero: heroH / h, sEnd: (phone ? heroH : H * 0.66) / h,
        // 3/4 view: the strip's axis recedes to the right by this angle (its mean direction is zigzag/2)
        view: (phone ? 62 : 13) - o.zigzag / 2,
        readRy: phone ? 0 : -4,    // a slight angle on the open book so the turning pages show depth
        // how the open spread stands: wide screens hold it a little cupped toward you (+), the phone
        // bends it back like a screen (−) so the page you are not reading recedes, whole, beside it
        open: phone ? -68 : 16,
        heroRy: phone ? -15 : -22,
        // reading lens c (in pages): rests on spreads [1,2] [3,4] [5,6] (c = 2, 4, 6) on wide screens, on
        // single pages 1..6 (c = 1.5 … 6.5) on the phone; a page turn lasts L of c, after a flat stretch h0
        c0: phone ? 1.5 : 2, c1: phone ? N - 1.5 : N - 2, step: phone ? 1 : 2,
        cEnd: phone ? N - 0.5 : N, h0: phone ? 0.5 : 0, L: phone ? 1 : 2,
        fx: phone ? 0.94 : 0.92, fy0: phone ? -0.4 : -0.41, fy1: phone ? 0.33 : 0.36,
        persp: phone ? 1100 : 1700,
      };
      // zig-zag fit: projected width of the standing strip
      fitZig(phone ? 0.9 : 0.84);
      root.classList.toggle('om--narrow', phone);
      root.classList.toggle('om--compact', w < 262);   // very small object: drop the long lines
      root.style.setProperty('--om-w', w + 'px');
      fitFlanks();
      root.style.setProperty('--om-h', h + 'px');
      root.style.setProperty('--om-depth', ((N - 1) * Math.pow(o.closed / 180, 6) * o.thickness).toFixed(1) + 'px');
      stage.style.perspective = M.persp + 'px';
      const r = track.getBoundingClientRect();
      trackTop = r.top + scrollY; trackLen = Math.max(1, track.offsetHeight - H);
      return true;
    }

    // the flank words must fit beside the closed book (wide) or across the stage (phone)
    function fitFlanks() {
      for (const f of [flankA, flankB]) f.style.fontSize = '';
      const room = M.phone ? M.W * 0.92 : M.W / 2 - ((M.w * M.sHero) / 2 + M.W * 0.075) - M.W * 0.03;
      const wd = Math.max(flankA.scrollWidth, flankB.scrollWidth);
      if (wd > room && wd > 0) {
        const fs = parseFloat(getComputedStyle(flankA).fontSize) * room / wd;
        for (const f of [flankA, flankB]) f.style.fontSize = fs.toFixed(1) + 'px';
      }
    }

    // Fit the standing zig-zag: project its corners exactly as CSS will (rotateY, rotateX, scale,
    // perspective) and find the scale and offset that frame it at `share` of the stage width.
    function fitZig(share) {
      M.sZig = 1; M.zx = 0; M.zy = 0; M.fit = false;
      // the phone frames the near half of the standing strip; the far end recedes out of the frame
      M.zn = M.phone ? 3 : N;
      const S = pose(o.beats.unfold[1], 9);
      M.fit = true;
      const ca = Math.cos(S.ry * RAD), sa = Math.sin(S.ry * RAD), cb = Math.cos(S.rx * RAD), sb = Math.sin(S.rx * RAD);
      const pts = [];
      for (const q of S.P.slice(0, M.zn)) for (const u of [0, M.w]) for (const v of [-M.h / 2, M.h / 2]) {
        const X = q.x - S.ax + u * Math.cos(q.phi * RAD), Z = q.z - S.az - u * Math.sin(q.phi * RAD);
        const x1 = X * ca + Z * sa, z1 = -X * sa + Z * ca;
        pts.push([x1, v * cb - z1 * sb, v * sb + z1 * cb]);
      }
      const box = (sc) => {
        let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
        for (const [x, y, z] of pts) { const k = M.persp / (M.persp - z * sc); a = Math.min(a, x * sc * k); b = Math.max(b, x * sc * k); c = Math.min(c, y * sc * k); d = Math.max(d, y * sc * k); }
        return [a, b, c, d];
      };
      let lo = 0.05, hi = 1;
      for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2, [a, b, c, d] = box(m); if (b - a <= M.W * share && d - c <= M.H * (M.phone ? 0.6 : 0.7)) lo = m; else hi = m; }
      const [a, b, c, d] = box(lo);
      M.sZig = lo; M.zx = -(a + b) / 2; M.zy = -(c + d) / 2 + M.H * 0.02;
    }

    function fitScale(P, ax, az, rx, ry, sc, tx, ty, np = P.length) {
      const ca = Math.cos(ry * RAD), sa = Math.sin(ry * RAD), cb = Math.cos(rx * RAD), sb = Math.sin(rx * RAD);
      const d = M.H * 0.04, X0 = -M.W * M.fx / 2, X1 = M.W * M.fx / 2, Y0 = M.H * M.fy0, Y1 = M.H * M.fy1;
      const pts = FP; let n = 0;
      for (let j = 0; j < np; j++) {
        const q = P[j], cq = Math.cos(q.phi * RAD), sq = Math.sin(q.phi * RAD);
        for (const u of [0, M.w]) {
          const X = q.x - ax + u * cq, Z = q.z - az - u * sq, x1 = X * ca + Z * sa, z1 = -X * sa + Z * ca;
          for (const v of [-M.h / 2, M.h / 2]) { pts[n++] = x1; pts[n++] = v * cb - z1 * sb; pts[n++] = v * sb + z1 * cb; }
        }
      }
      M._pts = n;
      const ok = (s) => {
        for (let i = 0; i < n; i += 3) {
          const k = M.persp / (M.persp - pts[i + 2] * s), xs = (tx + pts[i] * s) * k, ys = (ty + pts[i + 1] * s + d) * k - d;
          if (xs < X0 || xs > X1 || ys < Y0 || ys > Y1) return false;
        }
        return true;
      };
      if (ok(sc)) return sc;
      let lo = 0.04, hi = sc;
      for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (ok(m)) lo = m; else hi = m; }
      return lo;
    }
    const FP = new Float64Array(N * 12);
    // horizontal centre of the projected object (corners from the last fitScale/boxX projection)
    function boxX(P, ax, az, rx, ry, sc, tx, np = P.length) {
      fitScale(P, ax, az, rx, ry, 1e-6, tx, 0, np);   // fills FP (scale tiny = always fits, returns at once)
      let a = 1e9, b = -1e9;
      for (let i = 0; i < M._pts; i += 3) { const k = M.persp / (M.persp - FP[i + 2] * sc), xs = (tx + FP[i] * sc) * k; a = Math.min(a, xs); b = Math.max(b, xs); }
      return (a + b) / 2;
    }

    // ---- pose of the whole object for scroll progress p and opening time ot (s) ----
    function pose(p, ot) {
      const B = o.beats;
      const uu = seg(p, ...B.unfold), eu = ease(uu);
      // the camera leads the folds on the phone (it turns to the 3/4 view early, so the half-open strip
      // never has to shrink to fit the narrow frame); hinge 0 decides when the book stops being shut
      const ec = M.phone ? ease(clamp(uu * 1.4)) : eu, shutU = 1 - ease(clamp(uu * 2));
      const er = ease(seg(p, ...B.read));
      const et = ease(seg(p, ...B.travel));
      const ef = ease(seg(p, ...B.fold));
      // the lens travels page by page and rests on each one (stepped, eased between steps)
      const steps = (M.c1 - M.c0) / M.step, cr = steps * seg(p, ...B.travel), fl = Math.floor(cr);
      const c = M.c0 + M.step * Math.min(steps, fl + ss(0.07, 0.93, cr - fl));
      // closing: one more turn lays the back cover over the last spread, and the book is shut again
      const cc = lerp(c, M.cEnd, ef);
      // between turns the book never stands still: a slow drift follows the raw scroll (± about 2°)
      const drift = 0.5 * Math.sin(Math.PI * 2 * cr) * er * (1 - ef);

      // opening (no scroll): the book turns toward you and breathes once, its folds fanning open behind
      // the cover and closing again (0–2.8 s). The poster frame (ot = 0) is the settled pose.
      const land = clamp(ot / 2.8);
      const turn = Math.sin(Math.PI * ease(clamp(ot / 2.6))) * (1 - eu);
      const peek = Math.sin(Math.PI * ease(clamp((ot - 0.3) / 2.5))) * (1 - eu);
      // idle (closed, on screen): a slow sway, and the cover breathes open a little every cycle
      const idle = ss(2.2, 3.4, ot) * ((1 - eu) + ef) * o.idle;
      const sw = (ot - 2.2) * (Math.PI * 2 / 7.5);
      const breath = idle * (1 - eu) * Math.pow(Math.sin(sw * 0.5), 2);

      // hinge angles
      const A = [];
      for (let k = 0; k < N - 1; k++) {
        // the folds open one after another from the cover back (each over half the unfold), so every
        // fold reads on its own instead of the whole strip springing open at once
        const stagger = clamp((uu - (k / (N - 2)) * 0.5) / 0.5);
        let a = lerp(o.closed, o.zigzag, ease(stagger));
        // reading, as a concertina book is really read: it lies open on one spread (an odd hinge flat),
        // read pages piled on the left, the rest on the right; a turn closes that hinge while the next
        // odd one opens, so the two-page leaf between them turns over like a page and both piles stay put
        const tg = k % 2 ? lerp(M.open, o.closed, clamp((Math.abs(k + 1 - cc) - M.h0) / M.L)) : o.closed;
        a = lerp(a, tg, er);
        a -= k === 0 ? 16 * peek + 10 * breath : (12 - k * 1.2) * peek;
        A.push(a);
      }
      // chain: panel i pose (x, z, phi) — left edge at (x,z), direction phi
      const P = [{ x: 0, z: 0, phi: 0 }];
      for (let k = 0; k < N - 1; k++) {
        const q = P[k], s = k % 2 === 0 ? 1 : -1;
        const a = A[k], th = Math.pow(a / 180, 6) * o.thickness; const sg = a < 0 ? -s : s;
        const hx = q.x + M.w * Math.cos(q.phi * RAD), hz = q.z - M.w * Math.sin(q.phi * RAD);
        const nx = Math.sin(q.phi * RAD), nz = Math.cos(q.phi * RAD);
        P.push({ x: hx - sg * nx * th, z: hz - sg * nz * th, phi: q.phi + s * a });
      }
      const at = (i, f) => { const q = P[i]; return { x: q.x + M.w * f * Math.cos(q.phi * RAD), z: q.z - M.w * f * Math.sin(q.phi * RAD) }; };

      // anchors: stack → bounding box → lens point → last panel
      let minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9;
      for (let i = 0; i < (M.zn || N); i++) for (const f of [0, 1]) { const e = at(i, f); minx = Math.min(minx, e.x); maxx = Math.max(maxx, e.x); minz = Math.min(minz, e.z); maxz = Math.max(maxz, e.z); }
      const stack = at(0, 0.5);
      const box = { x: (minx + maxx) / 2, z: (minz + maxz) / 2 };
      // while reading only the turning leaf moves; the camera locks to page 1 (the bottom of the left
      // pile). Wide screens frame the spine; the phone frames the left or the right page.
      const pl = at(1, 0.5), spine = at(1, 1), phR = (P[1].phi - M.open) * RAD;
      const pr = { x: spine.x + 0.5 * M.w * Math.cos(phR), z: spine.z - 0.5 * M.w * Math.sin(phR) };
      const u = (((cc - M.c0) % 2) + 2) % 2, side = M.phone ? (u <= 1 ? u : 2 - u) : 0.5;
      let lp = M.phone ? { x: lerp(pl.x, pr.x, side), z: lerp(pl.z, pr.z, side) } : spine;
      lp = { x: lerp(lp.x, pl.x, ef), z: lerp(lp.z, pl.z, ef) };
      const lensPhi = P[1].phi - M.open * side * (1 - ef);

      let ax = lerp(stack.x, box.x, ec), az = lerp(stack.z, box.z, ec);
      ax = lerp(ax, lp.x, er); az = lerp(az, lp.z, er);

      let ry = lerp(180 - o.closed + M.heroRy, M.view, ec);         // the cover faces front
      ry = lerp(ry, -lensPhi + M.readRy, er) + (-M.heroRy - M.readRy) * ef;   // ends on the back cover
      let rx = lerp(8, 15, ec); rx = lerp(rx, 4, er); rx = lerp(rx, 8, ef);
      let sc = lerp(M.sHero, M.sZig, ec); sc = lerp(sc, 1, er); sc = lerp(sc, M.sEnd, ef);
      // opening tilt (poster frame = settled book), then a slow idle sway while the book is closed
      ry += drift * (M.phone ? 4 : 5); rx -= drift * 1.5;
      rx += turn * 5 + Math.sin(sw * 0.5) * 2.2 * idle; ry += turn * -18 + Math.sin(sw) * 7 * idle;
      const ty = turn * -0.02 * M.H + Math.sin(sw * 0.5 + 1) * 0.006 * M.H * idle;
      // pointer tilt only while the object is closed
      const pw = (1 - eu) + ef;
      ry += ptr.x * 22 * pw; rx += -ptr.y * 12 * pw;
      const tx = M.zx * ec * (1 - er) * (1 - ef), ty2 = ty + M.zy * ec * (1 - er) * (1 - ef);
      // the camera never lets the object leave the frame: if any corner would cross the frame at this
      // scale, it eases back to the largest scale that fits (exact projection, as CSS will draw it)
      // while reading it also keeps the open book centred (the phone's bent spread is lopsided)
      let tx2 = tx;
      if (M.fit !== false) {
        // the phone's standing strip is centred on its near half (zw), the open book on itself (cen)
        const cen = er * (1 - ef), zw = M.phone ? clamp(uu * 4) * (1 - er) * (1 - ef) : 0;
        const centre = (s) => {
          for (let it = 0; it < 2; it++) {
            let d = 0;
            if (cen > 0) d += boxX(P, ax, az, rx, ry, s, tx2) * cen;
            if (zw > 0) d += boxX(P, ax, az, rx, ry, s, tx2, M.zn) * zw;
            tx2 -= d;
          }
        };
        centre(sc);
        sc = zw > 0 ? lerp(fitScale(P, ax, az, rx, ry, sc, tx2, ty2), fitScale(P, ax, az, rx, ry, sc, tx2, ty2, M.zn), zw) : fitScale(P, ax, az, rx, ry, sc, tx2, ty2);
        centre(sc);
      }
      return { P, A, ax, az, rx, ry, sc, tx: tx2, ty: ty2, uu, eu, shutU, er, et, ef, c: cc, land, raw: M.c0 + M.step * cr };
    }

    function render(now) {
      if (!M) return;
      const ot = openT0 < 0 ? 0 : (now - openT0) / 1000;
      const S = pose(prog, ot);
      world.style.transform = `translate3d(${S.tx.toFixed(2)}px,${S.ty.toFixed(2)}px,0) scale3d(${S.sc.toFixed(4)},${S.sc.toFixed(4)},${S.sc.toFixed(4)}) rotateX(${S.rx.toFixed(3)}deg) rotateY(${S.ry.toFixed(3)}deg)`;
      const hh = M.h / 2;
      for (let i = 0; i < N; i++) {
        const q = S.P[i];
        setT(panels[i], `translate3d(${(q.x - S.ax).toFixed(2)}px,${-hh}px,${(q.z - S.az).toFixed(2)}px) rotateY(${q.phi.toFixed(3)}deg)`);
        // light from front-left, slightly above
        const psi = (q.phi + S.ry) * RAD;
        const lf = Math.cos(psi + 0.6), lb = -Math.cos(psi + 0.6);
        setO(shades[i].f, (0.62 * Math.pow(1 - clamp(lf * 0.5 + 0.5), 0.8)).toFixed(2));
        setO(shades[i].b, (0.55 * (1 - clamp(lb * 0.5 + 0.5))).toFixed(2));
        // faces turned away, or buried inside the closed stack, are hidden outright (cheap, and keeps
        // their text out of the accessibility and hit-testing picture)
        const closedness = Math.max(Math.min(1 - S.eu, S.shutU), S.ef), top = S.ef > 0.5 ? N - 1 : 0;
        const buried = closedness > 0.985 && i !== top;
        const fv = !buried && Math.cos(psi) > -0.2, bv = !buried && Math.cos(psi) < 0.2;   // backs carry no text
        if (fv !== shades[i].fv) { shades[i].fv = fv; shades[i].fe.style.visibility = fv ? '' : 'hidden'; }
        if (bv !== shades[i].bv) { shades[i].bv = bv; shades[i].be.style.visibility = bv ? '' : 'hidden'; }
        setO(shades[i].sf, (Math.pow(clamp(Math.cos(psi + 0.35)), 24) * 0.22 * (1 - S.er * (1 - S.ef))).toFixed(3));
      }
      // flanking words: emerge on the opening, slide out with the unfold, return at the end
      // they make way as soon as the first folds open (the folds lead the camera through the unfold)
      const away = clamp(Math.max(S.eu, ease(clamp(S.uu * 1.4))) * (1 - S.ef) + (1 - S.ef) * S.er);
      const fin = clamp((ot - 0.15) / 0.85), fo = out(fin);
      if (M.phone) {
        const d = (M.h * M.sHero) / 2 + M.H * 0.02 + away * M.H * 0.12;
        setT(flankA, `translate3d(0,${(-d + (1 - fo) * 40).toFixed(1)}px,0)`);
        setT(flankB, `translate3d(0,${(d - (1 - fo) * 40).toFixed(1)}px,0)`);
      } else {
        const d = (M.w * M.sHero) / 2 + M.W * 0.075 + away * M.W * 0.06;
        setT(flankA, `translate3d(${(-d + (1 - fo) * 60).toFixed(1)}px,0,0)`);
        setT(flankB, `translate3d(${(d - (1 - fo) * 60).toFixed(1)}px,0,0)`);
      }
      const fop = (fo * (1 - ss(0.02, 0.4, away))).toFixed(3); setO(flankA, fop); setO(flankB, fop);
      flag('reading', 'om--reading', S.er * (1 - S.ef) > 0.01);
      flag('shut', 'om--shut', Math.max(Math.min(1 - S.eu, S.shutU), S.ef) > 0.985);
      flag('hero', 'om--hero', S.eu < 0.99);
      setVar('--om-reading', (S.er * (1 - S.ef)).toFixed(2));
      setVar('--om-hero', (1 - S.eu).toFixed(2));
      setVar('--om-cue', (1 - ss(0, 0.16, S.eu)).toFixed(2));
      if (o.onProgress) {
        // the page(s) open in front of you: one on the phone, a spread elsewhere
        const pg = M.phone ? [clamp(Math.round(S.c - 0.5), 1, N - 2)] : [clamp(Math.round(S.c / 2) * 2, 2, N - 2) - 1, clamp(Math.round(S.c / 2) * 2, 2, N - 2)];
        o.onProgress({ p: prog, lens: S.c, pages: pg, reading: S.er * (1 - S.ef), state: S });
      }
      if (ot > 2.9) openDone = true;
      // the idle sway keeps the closed book alive while it is on screen
      idling = !!o.idle && ot > 2.2 && onScreen && ((1 - S.eu) + S.ef) > 0.001;
    }

    function readScroll() { target = clamp((scrollY - trackTop) / trackLen); }

    function frame(now) {
      raf = 0;
      const dt = lastT ? Math.min(0.05, (now - lastT) / 1000) : 0.016; lastT = now;
      // scroll is smoothed (τ 0.085 s); through the unfold a little more (τ up to 0.16 s), so even a fast
      // flick shows the folds open one by one
      const B = o.beats, inU = ss(B.unfold[0] - 0.02, B.unfold[0] + 0.02, prog) * (1 - ss(B.unfold[1] - 0.02, B.unfold[1] + 0.03, prog));
      const k = 1 - Math.exp(-dt / (0.085 + 0.075 * inU));
      prog += (target - prog) * k;
      if (Math.abs(target - prog) < 0.00015) prog = target;
      ptr.x += (ptrT.x - ptr.x) * k * 0.7; ptr.y += (ptrT.y - ptr.y) * k * 0.7;
      render(now);
      const moving = prog !== target || Math.abs(ptrT.x - ptr.x) > 0.001 || Math.abs(ptrT.y - ptr.y) > 0.001 || (openT0 >= 0 && (!openDone || idling));
      if (moving) raf = requestAnimationFrame(frame); else lastT = 0;
    }
    const kick = () => { if (!raf && M && !reduce.matches) raf = requestAnimationFrame(frame); };

    // the opening waits for the face to load (or 400 ms) and an idle frame, so it never stutters on set-up
    let openArmed = false;
    function startOpening() {
      if (openT0 >= 0 || openArmed || !M) return;
      openArmed = true;
      const go = () => requestAnimationFrame(() => { if (openT0 < 0) { openT0 = performance.now(); kick(); } });
      const fonts = document.fonts ? document.fonts.ready : Promise.resolve();
      Promise.race([fonts, new Promise((r) => setTimeout(r, 400))]).then(() => (window.requestIdleCallback ? requestIdleCallback(go, { timeout: 150 }) : setTimeout(go, 30)));
    }

    function setStatic(on) {
      root.classList.toggle('om--static', on);
      if (on) {
        cancelAnimationFrame(raf); raf = 0;
        world.style.transform = ''; panels.forEach((p) => { p.style.transform = ''; p._omT = undefined; });
        shades.forEach((sh) => { sh.fe.style.visibility = sh.be.style.visibility = ''; sh.fv = sh.bv = null; });
        [flankA, flankB].forEach((f) => { f.style.transform = ''; f.style.opacity = ''; f.style.fontSize = ''; f._omT = f._omO = undefined; });
      }
    }

    function onResize() {
      if (reduce.matches) { setStatic(true); return; }
      if (!measure()) return;
      readScroll(); prog = target;
      render(performance.now());
      if (document.visibilityState === 'visible') startOpening();
      kick();
    }

    const io = new IntersectionObserver((es) => { onScreen = es[es.length - 1].isIntersecting; if (onScreen) kick(); });
    io.observe(stage);
    const ro = new ResizeObserver(onResize);
    ro.observe(stage);
    ro.observe(document.documentElement);
    const onScroll = () => { if (!M || reduce.matches) return; readScroll(); kick(); };
    const onVis = () => { if (document.visibilityState === 'visible') onResize(); };
    const onPtr = (e) => {
      if (!M || M.phone || reduce.matches || e.pointerType !== 'mouse') return;
      ptrT.x = (e.clientX / innerWidth - 0.5) * 2; ptrT.y = (e.clientY / innerHeight - 0.5) * 2; kick();
    };
    const onReduce = () => { setStatic(reduce.matches); if (!reduce.matches) onResize(); };
    addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onVis);
    addEventListener('pointermove', onPtr, { passive: true });
    reduce.addEventListener?.('change', onReduce);
    if (reduce.matches) setStatic(true);
    else onResize();
    if (document.fonts) document.fonts.ready.then(() => { if (M && !reduce.matches) fitFlanks(); });
    return {
      refresh: onResize,
      // removes every listener and observer; the markup keeps its last pose
      destroy() {
        ro.disconnect(); io.disconnect(); cancelAnimationFrame(raf); raf = 0; M = null;
        removeEventListener('scroll', onScroll); removeEventListener('pointermove', onPtr);
        document.removeEventListener('visibilitychange', onVis); reduce.removeEventListener?.('change', onReduce);
      },
    };
  }

  window.ObjectMorph = { init };
})();
