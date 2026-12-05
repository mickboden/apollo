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
<span class="k">${k}${d.kind === 'human' ? icon('human') : ''}</span><span class="t">${esc(d.title)}</span><span class="s">${esc(d.sub)}</span>${extra}</button>`;
}
const D = (id, opts = {}) => node(id, details[id], opts);
const chip = (s, cls = '') => `<span class="chip ${cls}">${s}</span>`;

// ---------- map 1 fans ----------
// side detail is quiet annotation: a small shape glyph, a name and a count, no box.
// Only the pattern library and the signature move keep boxes: they have edges of their own.
const GK = { step: 'step', decision: 'dec', agent: 'agent', judge: 'judge', gate: 'gate', store: 'store', human: 'human' };
function ann(id, cnt, d = details[id]) {
  INSPECT[id] = { kind: KINDNAME[d.kind], title: d.title, sub: d.sub, detail: d.detail, src: d.src };
  return `<button type="button" class="an k-${d.kind}" id="${id}" data-d="${id}" aria-haspopup="dialog"><i class="gk lg-${GK[d.kind]}" aria-hidden="true"></i><b>${esc(d.title)}</b><span>${cnt}</span></button>`;
}
const AGENTS = {
  kind: 'agent', title: '2 plugin agents', sub: 'screens builds the UI; motion builds the animation',
  detail: [...details['a-screens'].detail.map((t) => 'screens: ' + t), ...details['a-motion'].detail.map((t) => 'motion: ' + t)],
  src: details['a-screens'].src + ' · ' + details['a-motion'].src,
};
const FAN = {
  quotes: () => `<div class="g w100 ann" data-tick><span class="quote">“make the greeting a little bigger”</span><span class="quote">“a new page for our folding kayak”</span><span class="quote">“what’s wrong with this?”</span></div>`,
  lanes: () => {
    const L = lanes.map((l) => {
      INSPECT['lane-' + l.id] = { kind: 'Lane', title: l.name + ' · ' + l.min + ' min', sub: l.when, detail: l.detail, src: l.src };
      return `<button type="button" class="lane${l.on ? ' on' : ''}" data-d="lane-${l.id}"><b>${l.name}</b><span>${l.min}</span></button>`;
    }).join('');
    return `<div class="g w100 ann" data-tick>${L}</div><div class="g w100 lanecap">7 lanes · unattended minutes each · this map follows <b style="font-weight:500;color:var(--ink)">New</b> with a closed brief: 40 min</div>`;
  },
  taste: () => `<div class="g w100 ann" data-tick><span class="ak">reads</span>${ann('st-profile', '4 layers')}${ann('st-bar', '2–3 per type')}${ann('st-principles', 'why moves work')}${ann('h-board', 'Refine, Explore')}</div>`,
  compose: () => `<div class="g c1" data-tick>${D('st-library', { cls: 'sm wide', extra: '<span class="cnt"><span class="nw">15 patterns</span> <span class="nw">· 11 families</span></span>' })}</div>
<div class="g c3 selfloop" data-tick data-self>${D('n-move', { cls: 'sm wide', extra: '<span class="cnt">scored alone</span><span class="loopnote auto">' + LOOPICO + '<span>rebuilt until 5, then joins Compose</span></span>' })}</div>`,
  build: () => `<div class="g w100 ann" data-tick>${ann('a-agents', 'screens · motion', AGENTS)}</div>`,
  gates: () => `<div class="g w100 ann" data-tick><span class="ak">in order</span>${ann('g-hard', '6')}${ann('g-check', '5')}${ann('g-adv', '4 checks')}</div>`,
  judge: () => `<div class="g w100 ann" data-tick>${ann('j-critics', '7')}${ann('j-self', 'scores 1–7')}${ann('j-joins', 'per stretch')}</div>`,
  handover: () => `<div class="g w100 ann" data-tick><span class="ak">in this order</span><span class="ord">${[
    'Ask, lane', 'Score, flaws', 'Shots, motion', 'Gates', 'What’s next',
  ].map((s, i) => `<span>${i ? '<em>→</em>' : ''}<i>${i + 1}</i>${s}</span>`).join('')}</span></div>`,
};
// these node kinds are set by the content; gates sub-tiers show as gates
details['g-check'].kind = 'gate'; details['g-adv'].kind = 'gate';

const LOOPICO = '<svg class="lico" width="11" height="11" viewBox="0 0 12 12" aria-hidden="true"><path d="M9.5 4.2A4 4 0 1 0 10 7" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><path d="M10.2 1.6v2.9H7.3" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const LOOPNOTE = {
  r6: [['auto', '↺ a gate fails: fix loop back to Build, ≤ 2']],
  r7: [['auto', '↺ top three flaws: one polish loop in Build'], ['auto', '↺ weak join: rebuilt in Compose']],
  r8: [['auto', '↺ ratings and corrections: saved to a profile layer (Read)']],
};
const FEED_IN = new Set(['r3', 'r4']); // rows whose fan feeds the node (data in)

function map1() {
  const rows = m1.rows.map((r, i) => {
    const idx = String(i + 1).padStart(2, '0');
    const notes = (LOOPNOTE[r.id] || []).map(([t, s]) => `<span class="loopnote ${t}">${LOOPICO}<span>${esc(s.replace(/^↺ /, ''))}</span></span>`).join('');
    const prevMin = i ? m1.rows[i - 1].min : null;
    const mins = i ? `<span class="min-m">&nbsp;· <span class="mw">min </span>${prevMin}–${r.min}<span class="mw2"> min</span></span>` : '';
    const n = node(r.id, r.node, { k: `<span>${idx} · ${r.stage}${mins}</span>`, extra: notes + (i ? '<i class="prog" aria-hidden="true"></i>' : '') });
    return `<div class="row" data-row="${r.id}"${i ? ` data-a="${prevMin}" data-b="${r.min}" data-stage="${esc(r.stage)}"` : ''}${r.next ? ` data-next="${esc(r.next)}"` : ''}${FEED_IN.has(r.id) ? ' data-in' : ''}>
${n}<div class="fan${r.fan === 'compose' ? ' grid3' : ''}">${FAN[r.fan]()}</div></div>`;
  }).join('\n');
  return `<div class="m1" id="m1">${rows}</div>`;
}

// phone only: map 2's loops back become notes on the node instead of rails at the screen edge
const LOOPNOTE2 = {
  next: ['auto', 'next round: back to 01'],
  calib: ['auto', 'calibration files → 03’s judges'],
  princ: ['feed', 'read by 10, the next run'],
  spot: ['human', 'samples 5 from Auto-admit; sends back new bars'],
};
const note2 = (id) => LOOPNOTE2[id] ? `<span class="loopnote ${LOOPNOTE2[id][0]}">${LOOPICO}<span>${esc(LOOPNOTE2[id][1])}</span></span>` : '';
function map2() {
  const ring = m2.ring.map((d) => node(d.id, d, { k: `<span><b>${d.no.padStart(2, '0')}</b><span class="kw">&nbsp;· ${KINDNAME[d.kind].replace(/ \(automatic\)/, '')}</span></span>`, cls: '', extra: note2(d.id) }).replace('class="n', `style="grid-area:${d.id}" class="n`)).join('\n');
  const SCALE = `<div class="scale" style="grid-area:scale" aria-label="Auto-admit thresholds"><div class="gt">auto-admit · judge score</div>
<div class="sbar">${[1, 2, 3, 4, 5, 6, 7].map((v) => `<span class="${v < 4 ? 'z0' : v === 4 ? 'z1' : 'z2'}">${v}</span>`).join('')}</div>
<div class="slab"><span style="grid-column:1/4">dropped</span><span style="grid-column:4/5;text-align:center">candidate</span><span style="grid-column:5/8;text-align:right">kept</span></div></div>`;
  const fac = m2.factory.map((d) => node(d.id, d, { k: `<span class="kw">${KINDNAME[d.kind].replace(/ \(automatic\)/, '')}</span>`, cls: 'sm', extra: note2(d.id) }).replace('class="n', `style="grid-area:${d.id}" class="n`)).join('\n');
  return `<div class="m2" id="m2">${ring}
<div class="fac" id="fac"><div class="ft"><span><b>Pattern factory</b><i class="fdot"> · </i>between rounds, unattended, in batches</span></div>${fac}${SCALE}</div></div>`;
}

function timeView() {
  const max = 80;
  const pct = (m) => (m / max * 100).toFixed(3) + '%';
  const P = time.plan.map(([name, m], i) => ({ n: i + 1, name, a: i ? time.plan[i - 1][1] : 0, b: m }));
  const total = P[P.length - 1].b;
  // the plan: outlined, numbered steps; the client moves a label outside (with a leader) when it does not fit
  const segs = P.map((q) => `<i class="seg" data-n="${q.n}" style="left:${pct(q.a)};width:calc(${pct(q.b - q.a)} - 2px)"><span class="si"><b>${q.n}</b><span class="nm"> ${q.name}</span><span class="rg"> ${q.a}–${q.b}</span></span></i>
<span class="sout" data-n="${q.n}"><b>${q.n}</b> ${q.name} <span>${q.a}–${q.b}</span></span>`).join('');
  const vlist = P.map((q) => `<span class="pr"><span class="pt"><i class="pb" style="left:${pct(total)}"></i><i style="left:${pct(q.a)};width:${pct(q.b - q.a)}"></i><span class="pl" style="left:calc(${pct(q.b)} + 6px)"><b>${q.n}</b> ${q.name} <em>${q.a}–${q.b}</em></span></span></span>`).join('');
  const plan = `<div class="trow"><div class="lab"><b>The plan</b><span>New, closed brief</span></div>
<div class="track plan"><div class="pbar">${segs}</div><span class="bv pend" style="left:calc(${pct(total)} + 8px)">${total} <span>min budget</span></span>
<div class="pv" aria-label="The plan, minutes per step">${vlist}<span class="pax"><span>0</span><span style="position:absolute;left:${pct(total)};transform:translateX(-50%)">${total}</span><span>${max} min</span></span></div></div></div>`;
  const rounds = time.rounds.map((r) => {
    const r9 = r.label === 'Round 9';
    // percentages inside the bar are of the bar's own width; the range runs through the bar's centre
    const inb = (m) => (m / r.apollo * 100).toFixed(3) + '%';
    const wh = '';
    const who = r.range ? `<i class="whisk rng" style="left:${pct(r.range[0])};width:${pct(r.range[1] - r.range[0])}"></i>` : '';
    const pol = r9 ? `<i class="polish" style="left:${inb(r.apollo - 31)};width:${inb(31)}"></i>` : '';
    const after = r.range ? r.range[1] : r.apollo;
    const note = r9 ? `<i class="lead" style="left:${pct(r.apollo - 31 / 2)}"></i><span class="tnote" style="left:${pct(r.apollo - 31)}">Hatched: 31 minutes of polish loops. The score moved once in&nbsp;12&nbsp;loops.</span>` : '';
    return `<div class="trow${r9 ? ' r9' : ''}${r.range ? ' rg' : ''}"><div class="lab"><b>${r.label}</b><span>measured, mean<br>per page</span></div>
<div class="track"><i class="bud" style="left:${pct(40)}"></i>
<i class="bar1" style="width:${pct(r.apollo)}">${pol}${wh}${r9 ? '' : `<span class="in">${r.apollo}</span>`}</i>${who}<span class="bv a${r.range ? ' rg' : ''}" style="left:calc(${pct(after)} + 8px)">${r9 ? `<b>${r.apollo}</b> ` : ''}<span class="nm">Apollo</span>${r.range ? `<span class="nm"> · </span>range ${r.range[0]}–${r.range[1]}` : ''}</span>
<i class="bar1 base" style="width:${pct(r.base)}"><span class="in">${r.base}</span></i><span class="bv b" style="left:calc(${pct(r.base)} + 8px)"><span class="nm">no Apollo</span></span>
${note}</div></div>`;
  }).join('');
  const ticks = [0, 10, 20, 30, 40, 50, 60, 70, 80].map((m) => `<span style="left:${pct(m)}">${m}</span>`).join('');
  return `<div class="tkeys"><span><i class="kp"></i>planned step</span><span><i style="background:var(--ink)"></i>Apollo</span><span><i style="background:#BDBCB6"></i>same model, no Apollo</span><span><i style="background:repeating-linear-gradient(135deg,var(--ink) 0 3px,#6A6A70 3px 6px)"></i>polish loops</span><span><i class="kw"></i>range across pages</span><span><i style="width:0;border-left:1px dashed #9A9AA0;height:12px;border-radius:0"></i>40-minute budget</span></div>
${plan}${rounds}<div class="axis">${ticks}<span class="unit">minutes per page</span></div>`;
}

const legend = `<div class="legend" aria-label="Legend">
<span class="lgg"><span class="lgh">Boxes</span><span class="li"><i class="lg-step"></i>Step</span><span class="li"><i class="lg-dec"></i>Decision</span><span class="li"><i class="lg-agent"></i>Agent</span><span class="li"><i class="lg-judge"></i>Judge</span>
<span class="li"><i class="lg-gate"></i>Gate</span><span class="li"><i class="lg-store"></i>Data store</span><span class="li"><i class="lg-human"></i>The person</span>
</span><span class="sep"></span><span class="lgg"><span class="lgh">Lines</span><span class="li"><i class="lg-line"></i>Forward</span><span class="li"><i class="lg-auto"></i>Loop or feedback</span><span class="li"><i class="lg-hum"></i>Needs a person</span><span class="li"><i class="lg-feed"></i>Reads from</span></span></div>`;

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
<div class="vhead"><div><span class="no">01 · One request</span><h2>How Apollo works</h2><p>Drawn for a New page, the longest lane. Other lanes skip steps: Tweak goes straight to a one-step change and two checks; Review stops at a report.</p></div><span class="hint"><button type="button" class="play" id="play"><i aria-hidden="true">▶</i> Run the 40 minutes</button><span class="hk">click a box · Esc closes</span></span></div>
${legend}<div class="panel"><div class="panel-in">${M1}</div></div>
</section>

<section class="view" id="improves">
<div class="vhead"><div><span class="no">02 · Between jobs</span><h2>How Apollo improves</h2><p>Every round is blind. A judge does the first pass, the owner confirms or corrects it, and the corrections calibrate the judge. Inside the loop, the pattern factory grows the library unattended.</p></div><span class="hint">click a box for its detail</span></div>
${legend}<div class="panel"><div class="panel-in">${M2}</div></div>
<div class="owner-strip"><span class="lbl">The owner’s part</span><ol><li>Rates each blind round<i class="sep">&nbsp;· </i><span>live pages, about an hour</span></li><li>Spot-checks about 5 patterns a batch<i class="sep">&nbsp;· </i><span>recalibrates the pattern judge</span></li><li>Test-runs before anything merges</li></ol></div>
</section>

<section class="view" id="time">
<div class="vhead"><div><span class="no">03 · Minutes</span><h2>Where a page’s time goes</h2><p>Round 9 spent most of its time in polish loops that barely moved the score. The plan now protects the build and allows one polish loop.</p></div><span class="hint">round 10 from the run notes</span></div>
<div class="panel" style="background-image:none"><div class="tv">${TV}</div></div>
</section>

<footer><span>Drawn from <code>${BUILT.compose}</code> and <code>${BUILT.factory}</code></span><span>Regenerate: <code>npm run maps</code></span></footer>
</div>
<div class="clock" id="clock" aria-hidden="true"><span class="cm"><b id="cmin">0</b> min</span><span class="cs" id="cstage">Route</span><i class="cb"><u id="cbar"></u><s></s></i><span class="ct">of 40</span></div>
<aside class="insp" id="insp" role="dialog" aria-live="polite" aria-label="Detail"><i class="ptr" aria-hidden="true"></i><div class="ik"><span id="ik"></span><span class="nav"><button class="x" id="ipv" type="button" aria-label="Previous step">← prev</button><button class="x" id="inx" type="button" aria-label="Next step">next →</button><button class="x" id="ix" type="button">close<span class="esc"> · esc</span></button></span></div><h3 id="it"></h3><p class="is" id="is"></p><ul id="il"></ul><div class="src" id="isrc"></div></aside>
<script>const INSPECT=${JSON.stringify(INSPECT)};
${js}</script>
</body></html>`;
writeFileSync(OUT, html);
console.log(`wrote ${OUT} (${(html.length / 1024).toFixed(0)} KB)`);
