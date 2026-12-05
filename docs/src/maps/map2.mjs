import { text, lines, line, path, diamond, dot, ring, chev, tag, tagW } from './lib.mjs';

function node(o) {
  const { x, y, w, num, title, body = [], cmd = [], planned, judge, person, small } = o;
  let s = '';
  s += line(x, y, x + w, y, planned ? 'seg-planned' : 'seg');
  s += text(x, y + 22, num, 'num');
  let mx = x + num.length * 7.4 + 10;
  if (person) { s += dot(mx, y + 18); mx += 13; }
  if (judge) { s += diamond(mx, y + 18); mx += 13; }
  if (planned) s += tag(x + w - tagW('planned'), y + 18, 'planned', 'tag tag-planned');
  if (o.tagText) s += tag(x + w - tagW(o.tagText), y + 18, o.tagText, o.tagCls || 'tag');
  s += text(x, y + (small ? 44 : 50), title, (small ? 'title title-s' : 'title') + (planned ? ' title-planned' : ''));
  let cy = y + (small ? 68 : 76);
  if (body.length) { s += lines(x, cy, body, planned ? 'body planned-text' : 'body', 18); cy += (body.length - 1) * 18; }
  if (o.after) { const r = o.after(x, cy + 10, w); s += r.svg; cy = r.y; }
  if (cmd.length) { cy += 24; s += lines(x, cy, cmd, 'cmd', 16); cy += (cmd.length - 1) * 16; }
  return { svg: s, bottom: cy };
}

export function map2() {
  let s = '';
  const T = 18, LX = 18, RX = 1150;
  // ---- top row
  const top = [
    { x: 44, w: 244, num: '01', title: 'Cases',
      after: (x, yy) => {
        let g = '';
        g += text(x, yy + 4, '**Fresh each round**', 'body ink');
        g += lines(x, yy + 22, ['Apollo against no Apollo. Seeded', 'generator: 17 artifact types,', '~40 odd domains, invented brands,', 'facts only. Sites, motion, 3D and', 'posters, as well as product UI.'], 'body', 18);
        g += text(x, yy + 22 + 5 * 18 + 10, '**Fixed**', 'body ink');
        g += lines(x, yy + 22 + 6 * 18 + 10, ['Apollo against its earlier self:', '8 cases, never edited. No round', 'in that ledger yet.'], 'body', 18);
        return { svg: g, y: yy + 22 + 8 * 18 + 10 };
      },
      cmd: ['creative/generate.mjs --seed'] },
    { x: 312, w: 236, num: '02', title: 'Blind runs',
      body: ['Both arms get the same prompt', 'and run unattended. Markers', 'only Apollo writes are stripped', 'from the judged copies. Run', 'notes stay out of the repo', 'until the rater has rated.'],
      cmd: ['run-blind.mjs · collect.mjs'] },
    { x: 572, w: 262, num: '03', judge: true, title: 'Blind judge pre-fills',
      body: ['One fresh judge per case, told', 'nothing about the sides. It uses', 'both pages at 1440, 1024 and', '390: the opening, the full scroll,', 'the core task clicked through.', 'Winner, both weak, 1–7, chips,', 'would-ship, a note. It reads', 'every calibration file first.'],
      cmd: ['agents/judge.md · judge-look.mjs'] },
    { x: 858, w: 282, num: '04', person: true, title: 'The rater',
      body: ['One self-contained page a round:', 'live pages, blind A/B, Space flips,', 'side by side, 1440 · 1024 · 390,', 'a Before view on Fix and Refine.'],
      after: (x, yy, w) => {
        let g = '';
        const chip = (cx, cy, val, cls, label) => `<g><rect x="${cx}" y="${cy - 14}" width="26" height="20" rx="3" class="${cls}"/><text x="${cx + 13}" y="${cy + 1}" text-anchor="middle" class="${cls}-t">${val}</text></g>` + text(cx + 36, cy + 1, label, 'body');
        g += chip(x, yy + 24, '4', 'val-blue', '[[blue]]: the judge’s value');
        g += chip(x, yy + 52, '3', 'val-ink', '**black**: the rater confirmed or');
        g += text(x + 36, yy + 70, 'changed it. Only black counts.', 'body');
        g += lines(x, yy + 98, ['Per side: a 1–7 score, issue chips,', 'would-ship. Ship calls stay human.'], 'body', 18);
        return { svg: g, y: yy + 116 };
      },
      cmd: ['rater.mjs build --prefill'] },
  ];
  let topBottom = 0;
  s += line(44, T, 1140, T, 'track');
  for (let i = 0; i < top.length - 1; i++) s += chev((top[i].x + top[i].w + top[i + 1].x) / 2 + 3, T, 'r');
  for (const n of top) { const r = node({ ...n, y: T }); s += r.svg; topBottom = Math.max(topBottom, r.bottom); }

  // ---- centre: pattern library loop
  const C = topBottom + 92;
  s += text(44, C - 34, 'INSIDE THE LOOP · THE PATTERN LIBRARY', 'rail');
  const inner = [
    { x: 160, w: 210, num: 'a', person: true, small: true, title: 'Pattern gallery',
      body: ['The rater scores each pattern', 'live, 1–7, keep or drop.', 'Last pass: mean about 4.6.'], cmd: ['pattern-gallery.mjs'] },
    { x: 394, w: 214, num: 'b', small: true, title: 'Library',
      body: ['15 patterns: 13 kept (rater 4–5),', '2 candidates. The rater’s score', 'always beats the judge’s.'], cmd: ['skills/screens/patterns/'] },
    { x: 632, w: 200, num: 'c', small: true, title: 'Pages compose',
      body: ['Every New and Refine page', 'starts from 2–4 of them', '(map 1, step 05).'], cmd: ['patterns pick'] },
    { x: 856, w: 230, num: 'd', judge: true, small: true, title: 'Moves offered back',
      body: ['A signature move judged 5 alone', 'is offered; never auto-picked', 'until the rater scores it (a).'], cmd: ['patterns offer · patterns add'] },
  ];
  s += line(160, C, 1086, C, 'track');
  for (let i = 0; i < inner.length - 1; i++) s += chev((inner[i].x + inner[i].w + inner[i + 1].x) / 2 + 3, C, 'r');
  let innerBottom = 0;
  for (const n of inner) { const r = node({ ...n, y: C }); s += r.svg; innerBottom = Math.max(innerBottom, r.bottom); }
  // return arc d -> a, above the inner row
  s += path(`M 1086 ${C} C 1112 ${C}, 1112 ${C - 22}, 1086 ${C - 22} L 160 ${C - 22} C 140 ${C - 22}, 136 ${C - 8}, 148 ${C - 2}`, 'loop');
  s += chev(150, C - 1, 'r', 'chev-loop', 4);
  s += chev(620, C - 22, 'l', 'chev-loop', 4);

  // planned row
  const P = innerBottom + 58;
  const planned = [
    { x: 160, w: 210, num: '', planned: true, small: true, title: 'Continuous scouting', body: ['Finds moves worth a pattern,', 'from the reference sources.'] },
    { x: 394, w: 214, num: '', planned: true, small: true, title: 'Pattern factory', body: ['Batches. Judge 5+ and the gates:', 'kept; 4: candidate. Novelty,', 'generic and surprise checks.'] },
    { x: 632, w: 200, num: '', planned: true, small: true, title: 'principles.md', body: ['Why each pattern works,', 'read on every job, so a page', 'can invent when none fits.'] },
    { x: 856, w: 230, num: '', planned: true, small: true, title: 'Spot checks', body: ['The owner rates about 5 a', 'batch; the misses recalibrate', 'the pattern judge.'] },
  ];
  let pBottom = 0;
  s += line(160, P, 370, P, 'seg-planned-track');
  s += chev(382, P, 'r', 'chev-planned');
  for (const n of planned) { const r = node({ ...n, y: P, num: '' }); s += r.svg; pBottom = Math.max(pBottom, r.bottom); }
  // factory -> library (up), library -> principles, spot checks -> gallery judge
  s += path(`M 500 ${P - 8} L 500 ${innerBottom + 14}`, 'dash-arrow');
  s += chev(500, innerBottom + 14, 'u', 'chev-planned', 4);
  s += path(`M 600 ${innerBottom + 14} C 620 ${innerBottom + 30}, 640 ${P - 30}, 660 ${P - 8}`, 'dash-arrow');
  s += chev(660, P - 9, 'd', 'chev-planned', 4);

  // ---- bottom row (reads right to left)
  const B = pBottom + 92;
  // racetrack sides
  s += path(`M 1140 ${T} L ${RX - 10} ${T} Q ${RX} ${T} ${RX} ${T + 10} L ${RX} ${B - 10} Q ${RX} ${B} ${RX - 10} ${B} L 1140 ${B}`, 'track');
  s += chev(RX, (T + B) / 2, 'd');
  s += path(`M 44 ${B} L ${LX + 10} ${B} Q ${LX} ${B} ${LX} ${B - 10} L ${LX} ${T + 10} Q ${LX} ${T} ${LX + 10} ${T} L 44 ${T}`, 'track');
  s += chev(LX, (T + B) / 2, 'u');
  s += `<text class="rail" transform="translate(${LX - 7} ${(T + B) / 2 + 60}) rotate(-90)">NEXT ROUND</text>`;

  const bottom = [
    { x: 870, w: 270, num: '05', title: 'Score, ledger',
      body: ['The key is revealed and tallied.', 'One ledger line per round, with', 'its scale (1–5 until round 5, then', '1–7). Judge against rater: winner', 'agreement, score error, bias,', 'chip overlap. New chips join', 'the rater’s list.'],
      cmd: ['rater.mjs score  → ledger/*.jsonl'] },
    { x: 436, w: 410, num: '06', judge: true, title: 'Calibrate the judges',
      body: ['The rater’s confirmed values become a calibration', 'file the next judges and critic-bar read first.'],
      after: (x, yy, w) => {
        const R = [
          ['Tighten the judge', 'bias over +0.75, or 3+ of 7 winners missed'],
          ['critic-bar void', 'when over 1 point above the judge'],
          ['Judge-only rounds', 'two rated rounds: 85% winners, error ≤ 0.75'],
          ['Now, round 9', 'winners 3 of 5, error 0.50, bias +0.10: locked'],
        ];
        let g = '', cy = yy + 10;
        R.forEach(([a, b], i) => {
          g += line(x, cy, x + w, cy, 'hair');
          g += text(x, cy + 18, a, i === 3 ? 'body ink b' : 'body ink');
          g += text(x + 124, cy + 18, b, 'body');
          cy += 27;
        });
        g += line(x, cy, x + w, cy, 'hair');
        g += line(x, cy + 18, x + 16, cy + 18, 'seg-planned-thin');
        g += text(x + 24, cy + 22, 'Rater spot checks recalibrating the judge', 'body planned-text');
        g += tag(x + w - tagW('planned'), cy + 18, 'planned', 'tag tag-planned');
        return { svg: g, y: cy + 22 };
      },
      cmd: ['evals/judge-calibration/round-N.json'] },
    { x: 44, w: 368, num: '07', title: 'Fixes and new abilities',
      body: ['Every miss is traced to a rule or a step and', 'fixed on its own branch, tests first; the judge’s', 'misses are named in its brief. Abilities so far:', 'a stricter judge, speed and time budgets,', 'composition first, the signature move first,', 'judged joins. After each milestone: a new round.'],
      after: (x, yy) => ({ svg: dot(x + 4, yy + 21, 3.6) + text(x + 14, yy + 25, 'The owner test-runs it before anything merges.', 'body'), y: yy + 25 }),
      cmd: ['langdock/* branches · npm test · privacy'] },
  ];
  s += line(44, B, 1140, B, 'track');
  for (let i = 0; i < bottom.length - 1; i++) { const a = bottom[i + 1], b = bottom[i]; s += chev((a.x + a.w + b.x) / 2 - 3, B, 'l'); }
  let bBottom = 0;
  for (const n of bottom) { const r = node({ ...n, y: B }); s += r.svg; bBottom = Math.max(bBottom, r.bottom); }

  // ---- human strip
  const H = bBottom + 74;
  s += line(0, H, 1160, H, 'band-rule');
  s += text(0, H + 32, 'Where the human is', 'band-title');
  const col = (x, mk, head, body) => mk + text(x + 16, H + 74, head, 'body ink b') + lines(x + 16, H + 96, body, 'body', 18);
  s += col(0, dot(6, H + 70), 'Now', ['Rates every round in full, confirming', 'each pre-filled value (04). Rates the', 'pattern gallery (a). Decides what is', 'built next and test-runs it (07).']);
  s += col(400, ring(406, H + 70), 'Meant to step back', ['Judge-only rounds once the judge clears', 'the bar twice running: two random cases', 'spot-checked, every third round in full.', 'The library grows by itself; about 5', 'patterns a batch spot-checked.']);
  s += col(800, `<rect x="${800}" y="${H + 64}" width="12" height="12" class="mk-verm-sq"/>`, 'Never handed off', ['Ship calls. A page the judge would ship', 'goes to the rater before it is called', 'shippable.']);
  return { svg: s, h: H + 96 + 4 * 18 + 30 };
}
