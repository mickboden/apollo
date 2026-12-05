import { text, lines, line, path, diamond, dot, ring, chev, tag, tagW, esc, rich } from './lib.mjs';

function node(o) {
  const { x, y, w, num, title, body = [], cmd = [], planned, isNew, judge, person } = o;
  let s = '';
  s += line(x, y, x + w, y, planned ? 'seg-planned' : 'seg');
  s += text(x, y + 22, num, 'num');
  let mx = x + num.length * 7.4 + 10;
  if (person) { s += dot(mx, y + 18); mx += 13; }
  if (judge) { s += diamond(mx, y + 18); mx += 13; }
  if (isNew) s += tag(x + w - tagW('new · e7fac66'), y + 18, 'new · e7fac66');
  if (planned) s += tag(x + w - tagW('planned'), y + 18, 'planned', 'tag tag-planned');
  s += text(x, y + 50, title, planned ? 'title title-planned' : 'title');
  let cy = y + 76;
  if (body.length) { s += lines(x, cy, body, 'body', 18); cy += (body.length - 1) * 18; }
  if (o.after) { const r = o.after(x, cy + 10, w); s += r.svg; cy = r.y; }
  if (cmd.length) { cy += 24; s += lines(x, cy, cmd, 'cmd', 16); cy += (cmd.length - 1) * 16; }
  return { svg: s, bottom: cy };
}

function row(y, nodes, x0, x1, roman, label, next) {
  let s = '';
  s += line(x0, y, x1, y, 'track');
  for (let i = 0; i < nodes.length - 1; i++) {
    const a = nodes[i], b = nodes[i + 1];
    s += chev((a.x + a.w + b.x) / 2 + 3, y, 'r');
  }
  let bottom = y;
  for (const n of nodes) { const r = node({ ...n, y }); s += r.svg; bottom = Math.max(bottom, r.bottom); }
  s += text(0, y + 26, roman, 'roman');
  s += text(0, y + 48, label, 'rail');
  if (next) { s += text(x1 + 6, y + 4, next, 'cont'); }
  return { svg: s, bottom };
}

export function map1() {
  const X0 = 130, X1 = 1160;
  let s = '';
  // rail spine
  const rows = [];
  let y = 18;

  // Row I · Read
  const lanes = ['Tweak', 'Refine', 'New', 'Explore', 'Fix', 'Review', 'Replicate'];
  const r1 = row(y, [
    { x: X0, w: 200, num: '01', person: true, title: 'The request',
      body: ['A person asks in their own', 'words: “a little bigger”, “a', 'new page for our kayak”.', 'Ambiguous target: restated', 'in one line first.'],
      cmd: ['progress show  · resume check'] },
    { x: 354, w: 244, num: '02', title: 'One lane of seven',
      body: ['Said in one line: “Lane: New.', 'Say if you meant something', 'else.” Each lane has its own', 'steps, checks and time.'],
      after: (x, yy) => {
        let g = '', cx = x, cyy = yy + 14;
        lanes.forEach((l, i) => {
          const w = l.length * 6.9 + 4;
          if (cx + w > x + 244) { cx = x; cyy += 19; }
          g += `<text x="${cx}" y="${cyy}" class="${l === 'New' ? 'lane lane-on' : 'lane'}">${l}</text>`;
          if (l === 'New') g += line(cx, cyy + 4, cx + w - 4, cyy + 4, 'lane-ul');
          cx += w + 10;
        });
        g += text(x, cyy + 22, 'Drawn here: New, the full path.', 'note');
        return { svg: g, y: cyy + 22 };
      },
      cmd: ['progress start --lane new'] },
    { x: 622, w: 258, num: '03', title: 'Taste profile',
      body: ['Base taste, then the personal,', 'brand and project layers, merged', 'into one context that briefs', 'every agent: dials, never-list,', 'top reference, lessons.'],
      after: (x, yy, w) => {
        let g = line(x, yy + 12, x + w, yy + 12, 'seg-planned-thin');
        g += text(x, yy + 32, '`principles.md`: why each pattern', 'body planned-text');
        g += text(x, yy + 50, 'works, read on every job', 'body planned-text');
        g += tag(x + w - tagW('planned'), yy + 46, 'planned', 'tag tag-planned');
        return { svg: g, y: yy + 50 };
      },
      cmd: ['context'] },
    { x: 904, w: 256, num: '04', title: 'Direction',
      body: ['Style decided from this brief,', 'never a house look: ground,', 'colour, type, tools and one', 'WHY line. The palette is', 'sampled from a named source.'],
      after: (x, yy) => {
        let g = dot(x + 4, yy + 25, 3.6) + text(x + 14, yy + 29, 'With a person there: dials and', 'body');
        g += text(x + 14, yy + 47, 'references rated on the board.', 'body');
        return { svg: g, y: yy + 47 };
      },
      cmd: ['direction  · palette sample'] },
  ], X0, X1, 'I', 'READ', '');
  s += r1.svg;

  y = r1.bottom + 64;
  const r2 = row(y, [
    { x: X0, w: 238, num: '05', title: 'Patterns: pick, plan',
      body: ['2–4 proven patterns that serve', 'the subject, each with a reason;', 'none when none fits. Product UI:', 'only micro-motion or panel-stack.', 'One first-screen owner, at most', 'two signature motions, pins', 'budgeted per story beat.'],
      after: (x, yy) => ({ svg: text(x, yy + 26, 'Library: 15 patterns, 13 kept', 'note'), y: yy + 26 }),
      cmd: ['patterns pick  · patterns compose'] },
    { x: 392, w: 238, num: '06', isNew: true, title: 'Assets, on disk first',
      body: ['Real CC0 photos (Openverse,', 'Wikimedia), models, HDRIs and', 'textures (Poly Haven, Khronos);', 'fonts saved locally; searches', 'cached 7 days. A real picture', 'for every variant, never one', 'stock image recoloured.'],
      cmd: ['assets search  · assets font'] },
    { x: 654, w: 262, num: '07', isNew: true, judge: true, title: 'Signature move first',
      body: ['The move the brief names, built', 'alone as a demo on the real', 'material and judged alone until', 'it scores 5. A 12-minute box;', 'then it joins the page and is', 'offered to the library.'],
      after: (x, yy) => ({ svg: lines(x, yy + 26, ['Open brief: three first screens', 'judged first; the best is built.'], 'note', 17), y: yy + 43 }),
      cmd: ['move start · move record', 'patterns offer'] },
    { x: 940, w: 220, num: '08', title: 'Build',
      body: ['Specialists build: __screens__ for', 'UI, __motion__ for animation.', 'Each pattern adapted deeply —', 'type, palette, imagery, copy,', 'proportions, timing — and the', 'joining sections built to the', 'same bar. Never the demo look.'],
      cmd: ['agents/screens · agents/motion'] },
  ], X0, X1, 'II', 'COMPOSE', '');
  s += r2.svg;

  y = r2.bottom + 64;
  // gates tiers
  const tiers = (x, yy, w) => {
    const T = [
      ['Hard', 'blocks the hand-over', 'flow · mount · scroll · render · imagery · patterns', 'tier-hard'],
      ['Check', 'fix it, or override in writing', 'first screen · density · finish · style · palette', 'tier-check'],
      ['Advisory', 'by eye; never a reason to go plain', 'scenes · signature · opening jank · quiet pass', 'tier-adv'],
    ];
    let g = '', cy = yy + 4;
    for (const [n, rule, items, cls] of T) {
      g += line(x, cy, x + w, cy, cls);
      g += text(x, cy + 19, n, 'tier-name');
      g += text(x + 76, cy + 19, rule, 'tier-rule');
      g += text(x + 76, cy + 37, items, 'tier-items');
      cy += 52;
    }
    g += text(x, cy + 8, '↺ a failure goes back to the build: at most 2 fix loops', 'note');
    return { svg: g, y: cy + 8 };
  };
  const polishLoop = (x, yy) => {
    // drawn loop glyph
    return { svg: '', y: yy };
  };
  const r3 = row(y, [
    { x: X0, w: 352, num: '09', title: 'Gates on the rendered page', body: [], after: tiers, cmd: ['gates <page> --lane new --record  · in parallel'] },
    { x: 506, w: 200, num: '10', judge: true, title: 'Bar check, one critic',
      body: ['critic-bar sets the page next', 'to two best-in-class references;', 'a fail buys a craft loop (≤ 2).', 'One combined critic for slop,', 'motion, break and contract;', 'the full panel on “thorough”.'],
      cmd: ['bar compare'] },
    { x: 730, w: 210, num: '11', judge: true, isNew: false, title: 'Self-judge, joins',
      body: ['A fresh blind judge scores the', 'whole page 1–7 and names its', 'top three flaws. A second one', 'scores each stretch below the', 'first screen; under 4 fails,', 'and caps the page.'],
      after: (x, yy, w) => ({ svg: tag(x, yy + 22, 'joins: new · e7fac66'), y: yy + 22 }),
      cmd: ['polish record  · joins record'] },
    { x: 962, w: 198, num: '12', title: 'One polish loop',
      body: ['Fixes exactly those three', 'flaws, below the fold too.', 'A second loop only if the', 'score rose. Flat score: stop.', 'Score fell: restore the best', 'snapshot.'],
      cmd: ['polish verify'] },
  ], X0, X1, 'III', 'PROVE', '');
  s += r3.svg;
  // polish loop arc: from 12 back to 11, above the track
  {
    s += path(`M ${1010} ${y - 8} C ${1000} ${y - 44}, ${900} ${y - 44}, ${890} ${y - 9}`, 'loop');
    s += chev(890, y - 8, 'd', 'chev-loop', 4);
    s += text(950, y - 40, 'judge again', 'loop-label', 'text-anchor="middle"');
  }

  y = r3.bottom + 64;
  // Row IV · hand-over
  const cols = [
    ['1', 'What was asked, and the lane.'],
    ['2', 'The judge’s score and three flaws first; every override with its reason; any bar or brief-fit miss.'],
    ['3', 'Screenshots at phone and desktop; flipbooks for the motion that matters.'],
    ['4', 'Gates, one line each, hard ones first; minutes taken.'],
    ['5', 'Runs locally. Push only on an explicit go.'],
  ];
  const r4 = row(y, [
    { x: X0, w: 720, num: '13', person: true, title: 'The honest hand-over',
      after: (x, yy) => {
        let g = '';
        const cw = 136;
        cols.forEach(([n, t], i) => {
          const cx = x + i * (cw + 10);
          g += text(cx, yy + 2, n, 'num');
          // wrap t into ~22 chars
          const words = t.split(' '); const out = []; let cur = '';
          for (const wd of words) { if ((cur + ' ' + wd).trim().length > 22) { out.push(cur.trim()); cur = wd; } else cur += ' ' + wd; }
          out.push(cur.trim());
          g += lines(cx, yy + 22, out, 'body', 18);
        });
        return { svg: g, y: yy + 22 + 4 * 18 };
      },
      cmd: ['progress verify  · no gate missing, failed or stale; overrides listed'] },
    { x: 874, w: 286, num: '14', person: true, title: 'Learn',
      body: ['Ratings, corrections and', '“always / never” go to the right', 'layer (personal, brand, project)', 'and feed the taste profile, 03.'],
      cmd: ['learn --layer'] },
  ], X0, X1, 'IV', 'HAND OVER', '');
  s += r4.svg;
  y = r4.bottom + 70;

  // ---- time band
  const T0 = y;
  s += line(0, T0, X1, T0, 'band-rule');
  s += text(0, T0 + 32, 'Time per lane', 'band-title');
  s += text(0, T0 + 52, 'Unattended budget in minutes; each tick is the minute a step is due. Planned, not yet measured.', 'band-sub');
  const BX = 600, BW = X1 - BX, maxM = 45, px = BW / maxM;
  const L = [
    ['New, closed brief', 'the path above', [['load', 2], ['direction', 7], ['move', 19], ['build', 28], ['gates', 32], ['polish', 36], ['hand-over', 40]], true],
    ['New, open brief', 'three first screens judged before the move', [['load', 2], ['direction', 6], ['3 screens', 10], ['move', 20], ['build', 28], ['gates', 33], ['polish', 38], ['hand-over', 42]], '3 screens'],
    ['Refine', 'critique, options on one axis, build, the same gates', [['load', 3], ['direction', 6], ['build', 16], ['gates', 21], ['polish', 26], ['hand-over', 30]]],
    ['Replicate', 'capture, match exactly, side by side, one critic', [['load', 1], ['capture', 5], ['build', 20], ['gates', 27], ['hand-over', 30]]],
    ['Explore', 'references and concepts on the board; no build', [['load', 2], ['direction', 6], ['first screens', 20], ['hand-over', 25]]],
    ['Fix', 'measure, root cause, fix, measure again, one critic', [['load', 1], ['diagnose', 4], ['build', 9], ['gates', 12], ['hand-over', 15]]],
    ['Review', 'render, the full critic panel, a report; no fixes', [['load', 1], ['gates', 8], ['hand-over', 10]]],
    ['Tweak', 'one value, one step; lint and render; three lines', [['build', 3], ['hand-over', 5]]],
  ];
  // scale
  let sy = T0 + 96;
  const gb = sy + L.length * 30 - 6;
  for (let m = 0; m <= maxM; m += 5) {
    const xx = BX + m * px;
    s += line(xx, sy - 22, xx, gb, m === 0 ? 'grid0' : 'grid');
    s += text(xx, gb + 16, m === maxM ? '45 min' : String(m), 'scale', 'text-anchor="middle"');
  }
  L.forEach(([name, route, steps, labels], i) => {
    const ry = sy + 10 + i * 30;
    s += text(0, ry + 5, name, i < 2 ? 'lane-name lane-name-on' : 'lane-name');
    s += text(180, ry + 5, route, 'lane-route');
    let prev = 0;
    steps.forEach(([nm, m], j) => {
      const xa = BX + prev * px + (j ? 0.5 : 0), xb = BX + m * px - 0.5;
      const cls = 'bar';
      s += `<rect x="${xa}" y="${ry - 4}" width="${Math.max(1, xb - xa)}" height="8" class="${cls}"/>`;
      prev = m;
    });
    s += text(BX + prev * px + 8, ry + 4, String(prev), 'bar-end');
    if (labels) {
      let p2 = 0;
      steps.forEach(([nm, m], j) => {
        const only = typeof labels === 'string' ? labels === nm : true;
        const last = j === steps.length - 1, prev2 = j === steps.length - 2;
        const xx = last ? BX + m * px : prev2 ? BX + p2 * px + 2 : BX + (p2 + m) / 2 * px;
        if (only && m - p2 >= 3) s += text(xx, ry - 9, nm, 'bar-label', `text-anchor="${last ? 'end' : prev2 ? 'start' : 'middle'}"`);
        p2 = m;
      });
    }
  });
  const ny = gb + 52;
  s += lines(0, ny, [
    '**Behind?** Cut in this order: advisory passes, then re-checks of untouched gates, then the polish loop.',
    '**Never cut** the hard gates, the first self-judge or the honest hand-over. At twice the estimate: stop and ask.',
  ], 'band-note', 19);
  s += lines(BX, ny, ['Round 9 measured 69 minutes a page for Apollo,', '25 without it. Round 10 measures these budgets.'], 'band-note', 19);
  const H = ny + 40;
  return { svg: s, h: H };
}
