// Builds docs/how-apollo-works.html: one self-contained page, three views.
// npm run maps  (or: node docs/src/maps/build-maps.mjs <out.html>)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { lanes, m1, m2, details, time, BUILT } from './content.mjs';

const here = (f) => new URL(f, import.meta.url);
const b64 = (f) => readFileSync(here('fonts/' + f)).toString('base64');
const OUT = process.argv[2] || fileURLToPath(here('../../how-apollo-works.html'));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const ICON = {
  step: '<rect x="2.5" y="2.5" width="9" height="9" rx="1" fill="none" stroke="currentColor" stroke-width="1.2"/>',
  decision: '<path d="M7 1.8 12.2 7 7 12.2 1.8 7Z" fill="none" stroke="currentColor" stroke-width="1.2"/>',
  agent: '<circle cx="7" cy="7" r="4.8" fill="none" stroke="currentColor" stroke-width="1.2"/>',
  judge: '<circle cx="7" cy="7" r="4.8" fill="none" stroke="currentColor" stroke-width="1.2"/><circle cx="7" cy="7" r="1.8" fill="currentColor"/>',
  gate: '<path d="M4.8 1.8h4.4l3 3v4.4l-3 3H4.8l-3-3V4.8Z" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M4.6 7h4.8" stroke="currentColor" stroke-width="1.2"/>',
  store: '<ellipse cx="7" cy="3.6" rx="4.6" ry="1.8" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M2.4 3.6v6.8c0 1 2.1 1.8 4.6 1.8s4.6-.8 4.6-1.8V3.6" fill="none" stroke="currentColor" stroke-width="1.2"/>',
  human: '<circle cx="7" cy="4.6" r="2.4" fill="currentColor"/><path d="M2.6 12.4c.5-2.6 2.2-3.8 4.4-3.8s3.9 1.2 4.4 3.8Z" fill="currentColor"/>',
};
const KINDNAME = { step: 'Step', decision: 'Decision', agent: 'Agent', judge: 'Judge (automatic)', gate: 'Gate (automatic)', store: 'Data store', human: 'The person' };
const icon = (k) => `<svg class="ico" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">${ICON[k]}</svg>`;

// every clickable thing registers its inspector data here
const INSPECT = {};
function node(id, d, { k = '', cls = '', extra = '' } = {}) {
  INSPECT[id] = { kind: KINDNAME[d.kind], title: d.title, sub: d.sub, detail: d.detail, src: d.src };
  return `<button type="button" class="n k-${d.kind} ${cls}" id="${id}" data-d="${id}" aria-haspopup="dialog">
<span class="k">${k}${icon(d.kind)}</span><span class="t">${esc(d.title)}</span><span class="s">${esc(d.sub)}</span>${extra}</button>`;
}
const D = (id, opts = {}) => node(id, details[id], opts);
const chip = (s, cls = '') => `<span class="chip ${cls}">${s}</span>`;

// ---------- map 1 fans ----------
const FAN = {
  quotes: () => `<div class="g"><div class="gt">said, for example</div><div class="chips" style="gap:10px">
<span class="quote">“make the greeting a little bigger”</span><span class="quote">“a new page for our folding kayak”</span><span class="quote">“what’s wrong with this?”</span></div></div>`,
  lanes: () => {
    const L = lanes.map((l) => {
      INSPECT['lane-' + l.id] = { kind: 'Lane', title: l.name + ' · ' + l.min + ' min', sub: l.when, detail: l.detail, src: l.src };
      return `<button type="button" class="lane${l.on ? ' on' : ''}" data-d="lane-${l.id}"><b>${l.name}</b><span>${l.min} min</span></button>`;
    }).join('');
    return `<div class="g w100" data-tick><div class="lanes">${L}</div><div class="lanecap">unattended budget per lane · this map follows <b style="font-weight:500;color:var(--ink)">New</b> with a closed brief: 40 min</div></div>`;
  },
  taste: () => `
<div class="g w100 gframe" data-tick><div class="gt">read before anything is built</div><div class="frow">
<div class="g w-s">${D('st-profile', { cls: 'k-store sm wide', extra: `<span class="stack"><span>base taste</span><span>personal</span><span>brand</span><span>project</span></span>` })}</div>
<div class="g w-s" style="display:flex;flex-direction:column;gap:12px">${D('st-bar', { cls: 'sm wide', extra: '<span class="cnt">2–3 per artifact type</span>' })}${D('st-principles', { cls: 'sm wide', extra: '<span class="cnt">why each move works</span>' })}</div>
<div class="g" style="flex:0 1 170px">${D('h-board', { cls: 'sm wide', extra: '<span class="cnt">Refine, Explore</span>' })}</div></div></div>`,
  compose: () => {
    const fams = ['Openings', 'Scroll stories', '3D and objects', 'Type-led', 'Photo treatments', 'Product imagery', 'Sections between', 'Product UI', 'Posters, editorial', 'Micro-interactions', 'Page skeletons'];
    return `<div class="g w-a" data-tick>${D('st-library', { cls: 'sm wide', extra: `<span class="fams">${fams.map((f) => `<span>${f}</span>`).join('')}</span>` })}</div>
<div class="g w-b selfloop" data-tick data-self>${D('n-move', { cls: 'sm wide' })}</div>`;
  },
  build: () => `<div class="g" data-tick style="flex:0 1 auto"><div class="gt">plugin agents</div><div style="display:flex;gap:10px;flex-wrap:wrap">${D('a-screens', { cls: 'sm' })}${D('a-motion', { cls: 'sm' })}</div></div>`,
  gates: () => `<div class="g w100" data-tick><div class="tiers">
<div class="tier">${D('g-hard', { cls: 'sm wide k-gate', extra: '<span class="cnt">6 gates</span>' })}</div>
<div class="tier">${D('g-check', { cls: 'sm wide', extra: '<span class="cnt">5 gates</span>' })}</div>
<div class="tier">${D('g-adv', { cls: 'sm wide', extra: '<span class="cnt">4 checks</span>' })}</div>
</div></div>`,
  judge: () => `<div class="g pair" data-tick>${D('j-critics', { cls: 'sm wide', extra: '<span class="cnt">7 critics</span>' })}${D('j-self', { cls: 'sm wide', extra: '<span class="cnt">scores 1–7</span>' })}${D('j-joins', { cls: 'sm wide', extra: '<span class="cnt">per stretch</span>' })}</div>`,
  handover: () => `<div class="g w100" data-tick><div class="steps">${[
    ['1', 'The ask, the lane'], ['2', 'Score, top three flaws, overrides'], ['3', 'Screenshots, motion'], ['4', 'Gates, one line each'], ['5', 'What changed, next'],
  ].map(([i, s]) => `<span><i>${i}</i>${s}</span>`).join('')}</div></div>`,
};
// these node kinds are set by the content; gates sub-tiers show as gates
details['g-check'].kind = 'gate'; details['g-adv'].kind = 'gate';

const LOOPICO = '<svg class="lico" width="11" height="11" viewBox="0 0 12 12" aria-hidden="true"><path d="M9.5 4.2A4 4 0 1 0 10 7" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><path d="M10.2 1.6v2.9H7.3" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const LOOPNOTE = {
  r6: [['auto', '↺ a gate fails: fix loop back to Build, ≤ 2']],
  r7: [['auto', '↺ top three flaws: one polish loop in Build'], ['auto', '↺ weak join: rebuilt in Compose']],
  r8: [['human', '↺ ratings and corrections: saved to a profile layer (Read)']],
};
const FEED_IN = new Set(['r3', 'r4']); // rows whose fan feeds the node (data in)

function map1() {
  const rows = m1.rows.map((r, i) => {
    const idx = String(i + 1).padStart(2, '0');
    const notes = (LOOPNOTE[r.id] || []).map(([t, s]) => `<span class="loopnote ${t}">${LOOPICO}<span>${esc(s.replace(/^↺ /, ''))}</span></span>`).join('');
    const prevMin = i ? m1.rows[i - 1].min : null;
    const mins = i ? `<span class="min-m">&nbsp;· <span class="mw">min </span>${prevMin}–${r.min}</span>` : '';
    const n = node(r.id, r.node, { k: `<span>${idx} · ${r.stage}${mins}</span>`, extra: notes });
    return `<div class="row" data-row="${r.id}"${r.next ? ` data-next="${esc(r.next)}"` : ''}${FEED_IN.has(r.id) ? ' data-in' : ''}>
${n}<div class="fan${r.fan === 'compose' ? ' gap-l' : ''}">${FAN[r.fan]()}</div></div>`;
  }).join('\n');
  return `<div class="m1" id="m1">${rows}</div>`;
}

function map2() {
  const ring = m2.ring.map((d) => node(d.id, d, { k: `<span><b>${d.no.padStart(2, '0')}</b><span class="kw">&nbsp;· ${KINDNAME[d.kind].replace(/ \(automatic\)/, '')}</span></span>`, cls: '', extra: '' }).replace('class="n', `style="grid-area:${d.id}" class="n`)).join('\n');
  const SCALE = `<div class="scale" style="grid-area:scale" aria-label="Auto-admit thresholds"><div class="gt">auto-admit · judge score</div>
<div class="sbar">${[1, 2, 3, 4, 5, 6, 7].map((v) => `<span class="${v < 4 ? 'z0' : v === 4 ? 'z1' : 'z2'}">${v}</span>`).join('')}</div>
<div class="slab"><span style="grid-column:1/4">dropped</span><span style="grid-column:4/5;text-align:center">candidate</span><span style="grid-column:5/8;text-align:right">kept</span></div></div>`;
  const fac = m2.factory.map((d) => node(d.id, d, { k: `<span class="kw">${KINDNAME[d.kind].replace(/ \(automatic\)/, '')}</span>`, cls: 'sm', extra: '' }).replace('class="n', `style="grid-area:${d.id}" class="n`)).join('\n');
  return `<div class="m2" id="m2">${ring}
<div class="fac" id="fac"><div class="ft"><span><b>Pattern factory</b> · between rounds, unattended</span><span class="fb">in batches</span></div>${fac}${SCALE}</div></div>`;
}

function timeView() {
  const max = 80;
  const pct = (m) => (m / max * 100).toFixed(3) + '%';
  let prev = 0;
  const segs = time.plan.map(([name, m], i) => {
    const s = `<i class="seg" style="left:${pct(prev)};width:${pct(m - prev)};background:${i % 2 ? '#4A4A52' : 'var(--ink)'}"></i>
<span class="seglab ${i % 2 ? 'dn' : 'up'}" style="left:${pct(prev)}">${name} <span style="color:var(--ink3)">${prev}–${m}</span></span>`;
    prev = m; return s;
  }).join('');
  const plan = `<div class="trow"><div class="lab"><b>The plan</b><span>New, closed brief · minutes per step</span></div>
<div class="track" style="--h:64px"><div style="position:absolute;left:0;right:0;top:22px;height:18px">${segs}
<span class="bv" style="left:calc(${pct(40)} + 8px)">40 <span>min budget</span></span></div><div class="seglist">${time.plan.map(([name, m], i) => `<span><i style="background:${i % 2 ? '#4A4A52' : 'var(--ink)'}"></i>${name} <b>${i ? time.plan[i - 1][1] : 0}–${m}</b></span>`).join('')}</div></div></div>`;
  const rounds = time.rounds.map((r) => {
    const wh = r.range ? `<i class="whisk" style="left:${pct(r.range[0])};width:${pct(r.range[1] - r.range[0])};top:25px"></i>` : '';
    const pol = r.label === 'Round 9' ? `<i class="polish" style="left:${pct(69 - 31)};width:${pct(31)};top:3px"></i>` : '';
    return `<div class="trow"><div class="lab"><b>${r.label}</b><span>measured, mean per page</span></div>
<div class="track" style="--h:${r.label === 'Round 9' ? 74 : 58}px"><i class="bud" style="left:${pct(40)}"></i>
<i class="bar1" style="top:3px;width:${pct(r.apollo)}"></i>${pol}${wh}<span class="bv" style="top:3px;left:calc(${pct(r.range ? r.range[1] : r.apollo)} + 8px)">${r.apollo} <span>Apollo${r.range ? ` · range ${r.range[0]}–${r.range[1]}` : ''}</span></span>
<i class="bar1 base" style="top:29px;width:${pct(r.base)}"></i><span class="bv" style="top:29px;left:calc(${pct(r.base)} + 8px)">${r.base} <span>no Apollo</span></span>
${r.label === 'Round 9' ? `<span class="tnote" style="position:absolute;top:52px;left:${pct(46)}">↑ hatched: 31 min of polish loops; the score moved once in 12</span>` : ''}
</div></div>`;
  }).join('');
  const ticks = [0, 10, 20, 30, 40, 50, 60, 70, 80].map((m) => `<span style="left:${pct(m)}">${m}</span>`).join('');
  return `<div class="tkeys"><span><i style="background:var(--ink)"></i>Apollo</span><span><i style="background:#BDBCB6"></i>same model, no Apollo</span><span><i style="background:repeating-linear-gradient(135deg,var(--ink) 0 3px,#55555B 3px 6px)"></i>polish loops</span><span><i style="width:0;border-left:1px dashed #9A9AA0;height:12px;border-radius:0"></i>40-minute budget</span></div>
${plan}${rounds}<div class="axis">${ticks}</div><div class="tkeys" style="margin-top:8px;color:var(--ink3);font-family:var(--mono);font-size:10.5px">minutes per page</div>`;
}

const legend = `<div class="legend" aria-label="Legend">
<span class="lgh">Boxes</span><span class="li"><i class="lg-step"></i>Step</span><span class="li"><i class="lg-dec"></i>Decision</span><span class="li"><i class="lg-agent"></i>Agent</span><span class="li"><i class="lg-judge"></i>Judge</span>
<span class="li"><i class="lg-gate"></i>Gate</span><span class="li"><i class="lg-store"></i>Data store</span><span class="li"><i class="lg-human"></i>The person</span>
<span class="sep"></span><span class="lgh">Lines</span><span class="li"><i class="lg-line"></i>Main path</span><span class="li"><i class="lg-auto"></i>Unattended</span><span class="li"><i class="lg-hum"></i>Needs a person</span><span class="li"><i class="lg-feed"></i>Reads from</span></div>`;

const font = `
@font-face{font-family:"Plex";src:url(data:font/woff2;base64,${b64('sub-sans.woff2')}) format("woff2");font-weight:100 700;font-display:swap}
@font-face{font-family:"Plex";src:url(data:font/woff2;base64,${b64('x-sans.woff2')}) format("woff2");font-weight:100 700;unicode-range:U+2190-21BA,U+2264-2265;font-display:swap}
@font-face{font-family:"PlexMono";src:url(data:font/woff2;base64,${b64('sub-mono.woff2')}) format("woff2");font-weight:400;font-display:swap}
@font-face{font-family:"PlexMono";src:url(data:font/woff2;base64,${b64('x-mono.woff2')}) format("woff2");font-weight:400;unicode-range:U+2190-21BA,U+2264-2265;font-display:swap}`;

const css = readFileSync(here('page.css'), 'utf8');
const js = readFileSync(here('client.js'), 'utf8');
const M1 = map1(), M2 = map2(), TV = timeView();

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>How Apollo works, and how it improves</title>
<style>${font}
${css}</style></head>
<body><div class="wrap">
<header class="top">
<div class="bar"><span>Apollo · system maps</span><span>Drawn from the code · 5 Dec 2026</span></div>
<div class="hero"><h1>How Apollo works,<br><span>and how it improves</span></h1>
<p class="dek">One request from its first line to an honest hand-over, then the loop that decides what Apollo changes next. <b>Click any box</b> for its detail and the file it comes from.</p></div>
<nav class="toc"><a href="#works"><span class="no">01</span><b>How Apollo works</b><span>Eight steps, four loops back</span></a><a href="#improves"><span class="no">02</span><b>How Apollo improves</b><span>Blind rounds and the pattern factory</span></a><a href="#time"><span class="no">03</span><b>Where a page’s time goes</b><span>Plan against measured minutes</span></a></nav>
</header>

<section class="view" id="works">
<div class="vhead"><div><span class="no">01 · One request</span><h2>How Apollo works</h2><p>Drawn for a New page, the longest lane. Other lanes skip steps: Tweak goes straight to a one-step change and two checks; Review stops at a report.</p></div><span class="hint">click a box · Esc closes</span></div>
<div class="panel"><div class="panel-in">${M1}</div></div>${legend}
</section>

<section class="view" id="improves">
<div class="vhead"><div><span class="no">02 · Between jobs</span><h2>How Apollo improves</h2><p>Every round is blind. A judge does the first pass, the owner confirms or corrects it, and the corrections calibrate the judge. Inside the loop, the pattern factory grows the library unattended.</p></div><span class="hint">orange = needs the owner</span></div>
<div class="panel"><div class="panel-in">${M2}</div></div>
<div class="owner-strip"><span class="lbl">The owner’s part</span><ol><li>Rates each blind round <span>· live pages, about an hour</span></li><li>Spot-checks about 5 patterns a batch <span>· recalibrates the pattern judge</span></li><li>Test-runs before anything merges</li></ol></div>
${legend}
</section>

<section class="view" id="time">
<div class="vhead"><div><span class="no">03 · Minutes</span><h2>Where a page’s time goes</h2><p>Round 9 spent most of its time in polish loops that barely moved the score. The plan now protects the build and allows one polish loop.</p></div><span class="hint">round 10 from the run notes</span></div>
<div class="panel" style="background-image:none"><div class="tv">${TV}</div></div>
</section>

<footer><span>Drawn from <code>${BUILT.compose}</code> and <code>${BUILT.factory}</code></span><span>Regenerate: <code>npm run maps</code></span></footer>
</div>
<aside class="insp" id="insp" role="dialog" aria-live="polite" aria-label="Detail"><div class="ik"><span id="ik"></span><button class="x" id="ix" type="button">close · esc</button></div><h3 id="it"></h3><p class="is" id="is"></p><ul id="il"></ul><div class="src" id="isrc"></div></aside>
<script>const INSPECT=${JSON.stringify(INSPECT)};
${js}</script>
</body></html>`;
writeFileSync(OUT, html);
console.log(`wrote ${OUT} (${(html.length / 1024).toFixed(0)} KB)`);
