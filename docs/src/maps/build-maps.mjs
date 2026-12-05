import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { map1 } from './map1.mjs';
import { map2 } from './map2.mjs';
const b64 = (f) => readFileSync(new URL('fonts/' + f, import.meta.url)).toString('base64');
const OUT = process.argv[2] || fileURLToPath(new URL('../../how-apollo-works.html', import.meta.url));
const m1 = map1(), m2 = map2();
const W = 1160;
const font = `
@font-face{font-family:"News";src:url(data:font/woff2;base64,${b64('sub-serif.woff2')}) format("woff2");font-weight:200 800;font-style:normal;font-display:block}
@font-face{font-family:"News";src:url(data:font/woff2;base64,${b64('sub-serif-italic.woff2')}) format("woff2");font-weight:200 800;font-style:italic;font-display:block}
@font-face{font-family:"Plex";src:url(data:font/woff2;base64,${b64('sub-sans.woff2')}) format("woff2");font-weight:100 700;font-display:block}
@font-face{font-family:"Plex";src:url(data:font/woff2;base64,${b64('x-sans.woff2')}) format("woff2");font-weight:100 700;unicode-range:U+2190-21BA,U+2264-2265;font-display:block}
@font-face{font-family:"PlexMono";src:url(data:font/woff2;base64,${b64('sub-mono.woff2')}) format("woff2");font-weight:400;font-display:block}
@font-face{font-family:"PlexMono";src:url(data:font/woff2;base64,${b64('x-mono.woff2')}) format("woff2");font-weight:400;unicode-range:U+2190-21BA,U+2264-2265;font-display:block}`;

const css = `
:root{--paper:#F4F1EA;--paper2:#EDE9DF;--ink:#1D1C19;--ink2:#4C4840;--ink3:#8A8477;--rule:#D3CCBE;--blue:#2A4BB0;--verm:#BF4320;--plan:#9A9385}
*{box-sizing:border-box}
html{background:var(--paper);color:var(--ink);-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
body{margin:0;font:400 16px/1.55 Plex,system-ui,sans-serif}
.wrap{max-width:${W + 112}px;margin:0 auto;padding:72px 56px 96px}
.kicker{font:400 12px/1.4 PlexMono,ui-monospace,monospace;letter-spacing:.08em;text-transform:uppercase;color:var(--ink3);display:flex;gap:24px;flex-wrap:wrap;border-top:1.5px solid var(--ink);padding-top:14px}
h1{font:400 clamp(44px,5.4vw,76px)/1.0 News,Georgia,serif;letter-spacing:-.02em;margin:48px 0 0;max-width:15ch}
h1 em{font-style:italic;color:var(--ink2)}
.dek{font:400 19px/1.55 News,Georgia,serif;color:var(--ink2);max-width:60ch;margin:26px 0 0}
.legend{margin:56px 0 0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:18px 32px;border-top:1px solid var(--rule);padding-top:20px}
.legend div{display:flex;gap:12px;align-items:flex-start;font-size:13.5px;line-height:1.45;color:var(--ink2)}
.legend svg{flex:none;margin-top:3px}
.legend b{color:var(--ink);font-weight:500}
section.map{margin-top:104px}
.maphead{display:grid;grid-template-columns:auto 1fr;column-gap:28px;align-items:baseline;border-top:1.5px solid var(--ink);padding-top:16px;margin-bottom:44px}
.maphead .no{font:400 12px PlexMono,monospace;letter-spacing:.08em;color:var(--ink3);text-transform:uppercase}
.maphead h2{font:400 38px/1.1 News,Georgia,serif;letter-spacing:-.01em;margin:0}
.maphead h2 em{color:var(--ink2)}
svg.map{display:block;width:100%;height:auto;overflow:visible}
.caption{display:grid;grid-template-columns:130px minmax(0,62ch);gap:0;margin-top:40px;border-top:1px solid var(--rule);padding-top:18px}
.caption .lbl{font:400 11px/1.9 PlexMono,monospace;letter-spacing:.08em;text-transform:uppercase;color:var(--ink3)}
.caption p{margin:0;font:400 17px/1.6 News,Georgia,serif;color:var(--ink)}
.notes{margin-top:104px;border-top:1.5px solid var(--ink);padding-top:16px;display:grid;grid-template-columns:130px 1fr;gap:0}
.notes h3{grid-column:1/-1;font:400 28px/1.2 News,Georgia,serif;margin:20px 0 22px}
.notes .lbl{font:400 11px/1.9 PlexMono,monospace;letter-spacing:.08em;text-transform:uppercase;color:var(--ink3)}
.notes ol{margin:0;padding:0;list-style:none;counter-reset:n;columns:2;column-gap:48px}
.notes li{counter-increment:n;break-inside:avoid;font-size:14px;line-height:1.55;color:var(--ink2);margin:0 0 16px;padding-left:28px;position:relative}
.notes li::before{content:counter(n,decimal-leading-zero);position:absolute;left:0;top:2px;font:400 11px PlexMono,monospace;color:var(--ink3)}
.notes code,.caption code,.legend code{font:400 .88em PlexMono,monospace;color:var(--ink)}
footer{margin-top:72px;font:400 12px PlexMono,monospace;color:var(--ink3);letter-spacing:.04em;border-top:1px solid var(--rule);padding-top:14px}
/* svg */
.map text{font-family:Plex,sans-serif}
.map .num{font:400 11px PlexMono,monospace;letter-spacing:.06em;fill:var(--ink3)}
.map .title{font:400 22px News,Georgia,serif;fill:var(--ink);letter-spacing:-.005em}
.map .title-s{font-size:19px}
.map .title-planned{fill:var(--plan);font-style:italic}
.map .body{font-size:13px;fill:var(--ink2)}
.map .ink{fill:var(--ink)}
.map .b,.map tspan.b{font-weight:600;fill:var(--ink)}
.map tspan.it{font-family:News,serif;font-style:italic;font-size:14.5px;fill:var(--ink)}
.map tspan.m{font-family:PlexMono,monospace;font-size:12px;fill:var(--ink)}
.map tspan.blue{fill:var(--blue);font-weight:600}
.map .planned-text{fill:var(--plan)}
.map .note{font-size:12.5px;fill:var(--ink2);font-style:normal}
.map .cmd{font:400 11.5px PlexMono,monospace;fill:var(--ink3)}
.map .roman{font:italic 400 30px News,serif;fill:var(--ink)}
.map .rail{font:400 10.5px PlexMono,monospace;letter-spacing:.12em;fill:var(--ink3)}
.map .cont{font:400 11px PlexMono,monospace;fill:var(--ink3)}
.map .lane{font:400 12px PlexMono,monospace;fill:var(--ink3)}
.map .lane-on{fill:var(--ink)}
.map .lane-ul{stroke:var(--ink);stroke-width:1.5}
.map .track{stroke:var(--rule);stroke-width:1;fill:none}
.map .seg{stroke:var(--ink);stroke-width:2;fill:none}
.map .seg-planned,.map .seg-planned-track{stroke:var(--plan);stroke-width:1.5;stroke-dasharray:5 4;fill:none}
.map .seg-planned-thin{stroke:var(--plan);stroke-width:1;stroke-dasharray:4 3}
.map .dash-arrow{stroke:var(--plan);stroke-width:1;stroke-dasharray:4 3;fill:none}
.map .hair{stroke:var(--rule);stroke-width:1}
.map .chev{stroke:var(--ink);stroke-width:1.3;fill:none;stroke-linecap:round;stroke-linejoin:round}
.map .chev-planned{stroke:var(--plan);stroke-width:1.2;fill:none;stroke-linecap:round;stroke-linejoin:round}
.map .loop{stroke:var(--ink2);stroke-width:1;fill:none}
.map .chev-loop{stroke:var(--ink2);stroke-width:1.2;fill:none;stroke-linecap:round;stroke-linejoin:round}
.map .loop-label{font:italic 400 13px News,serif;fill:var(--ink2)}
.map .mk-blue{fill:var(--blue)}
.map .mk-verm{fill:var(--verm)}
.map .mk-verm-o{fill:none;stroke:var(--verm);stroke-width:1.6;stroke-dasharray:2.2 1.6}
.map .mk-verm-sq{fill:var(--verm)}
.map .tag rect{fill:none;stroke:var(--ink);stroke-width:1}
.map .tag text{font:400 10px PlexMono,monospace;letter-spacing:.04em;fill:var(--ink)}
.map .tag-planned rect{stroke:var(--plan);stroke-dasharray:3 2}
.map .tag-planned text{fill:var(--plan)}
.map .tier-hard{stroke:var(--ink);stroke-width:2.4}
.map .tier-check{stroke:var(--ink);stroke-width:1.2}
.map .tier-adv{stroke:var(--ink3);stroke-width:1;stroke-dasharray:1.5 3}
.map .tier-name{font:400 17px News,serif;fill:var(--ink)}
.map .tier-rule{font-size:12.5px;font-weight:500;fill:var(--ink)}
.map .tier-items{font-size:12.5px;fill:var(--ink2)}
.map .band-rule{stroke:var(--ink);stroke-width:1.5}
.map .band-title{font:400 24px News,serif;fill:var(--ink)}
.map .band-sub{font-size:13px;fill:var(--ink2)}
.map .band-note{font-size:13px;fill:var(--ink2)}
.map .grid{stroke:var(--rule);stroke-width:1}
.map .grid0{stroke:var(--ink3);stroke-width:1}
.map .scale{font:400 10.5px PlexMono,monospace;fill:var(--ink3)}
.map .lane-name{font:400 16px News,serif;fill:var(--ink)}
.map .lane-name-on{font-style:italic}
.map .lane-route{font-size:12.5px;fill:var(--ink2)}
.map .bar{fill:var(--ink)}
.map .bar-move{fill:var(--ink2)}
.map .bar-polish{fill:var(--ink3)}
.map .bar-end{font:400 11px PlexMono,monospace;fill:var(--ink)}
.map .bar-label{font:400 10px PlexMono,monospace;fill:var(--ink3)}
.map .val-blue{fill:none;stroke:var(--blue);stroke-width:1.2}
.map .val-blue-t{font:600 13px Plex,sans-serif;fill:var(--blue)}
.map .val-ink{fill:none;stroke:var(--ink);stroke-width:1.2}
.map .val-ink-t{font:600 13px Plex,sans-serif;fill:var(--ink)}
@media (max-width:1100px){.wrap{padding:48px 32px 72px}.legend{grid-template-columns:repeat(2,minmax(0,1fr))}.notes ol{columns:1}}
`;

const lg = (svg, html) => `<div><svg width="36" height="14" viewBox="0 0 36 14">${svg}</svg><span>${html}</span></div>`;
const legend = `<div class="legend map">
${lg('<line x1="0" y1="7" x2="36" y2="7" class="seg"/>', '<b>Built.</b> In the code at <code>e7fac66</code>, the head of <code>langdock/apollo-compose</code>.')}
${lg('<line x1="0" y1="7" x2="36" y2="7" class="seg-planned"/>', '<b>Planned.</b> Being built on another branch, or written down but not yet in code.')}
${lg('<g class="tag"><rect x="1" y="1" width="34" height="12" rx="6"/></g>', '<b>New.</b> Built in <code>e7fac66</code>; not yet tried in a blind round.')}
${lg('<line x1="0" y1="7" x2="36" y2="7" class="track"/><path d="M15 2L20 7L15 12" class="chev"/>', '<b>Flow.</b> A thin line carries the work along; a curve marks a loop back.')}
${lg('<path d="M18 2.5L22.5 7L18 11.5L13.5 7Z" class="mk-blue"/>', '<b>A blind judge scores here.</b> In the rater, blue is the judge’s value.')}
${lg('<circle cx="18" cy="7" r="4.5" class="mk-verm"/>', '<b>A person acts here.</b> Asks, rates, decides or says go.')}
${lg('<circle cx="18" cy="7" r="4.5" class="mk-verm-o"/>', '<b>Where the person is meant to step back,</b> once the judge has earned it.')}
${lg('<line x1="0" y1="4" x2="36" y2="4" class="tier-hard"/><line x1="0" y1="10" x2="36" y2="10" class="tier-adv"/>', '<b>Gate weight.</b> Heavy rule: blocks. Dotted: advice only.')}
</div>`;

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>How Apollo works, and how it improves</title>
<style>${font}${css}</style></head>
<body><div class="wrap">
<div class="kicker"><span>Apollo · system maps</span><span>As built at e7fac66 · langdock/apollo-compose</span><span>5 December 2026</span></div>
<h1>How Apollo works, <em>and how it gets better</em></h1>
<p class="dek">Two maps, drawn from the code rather than from intentions. The first follows one request to its hand-over. The second follows the eval loop that decides what Apollo changes next. Anything not yet in the code is dashed.</p>
${legend}

<section class="map" id="map-1">
<div class="maphead"><span class="no">Map 1</span><h2>From a request <em>to a hand-over</em></h2></div>
<svg class="map" viewBox="-4 0 ${W + 8} ${m1.h}" role="img" aria-label="Map 1: how Apollo turns a request into a hand-over">${m1.svg}</svg>
<div class="caption"><span class="lbl">In short</span><p>A request goes into one of seven lanes; the path drawn is New, the longest. Apollo reads the person’s taste, decides a style from this brief, picks proven patterns to build from and gets real pictures on disk before any page code. The brief’s own signature move is built and judged alone first; specialists then build the page. Measured gates, a bar check and a blind self-judge decide whether it is good enough, one polish loop fixes the judge’s top three flaws, and the hand-over opens with the score and the flaws, not with praise.</p></div>
</section>

<section class="map" id="map-2">
<div class="maphead"><span class="no">Map 2</span><h2>The loop <em>that makes it better</em></h2></div>
<svg class="map" viewBox="-4 0 ${W + 8} ${m2.h}" role="img" aria-label="Map 2: the self-improving eval loop">${m2.svg}</svg>
<div class="caption"><span class="lbl">In short</span><p>Every round, Apollo and a no-Apollo baseline get the same fresh briefs; fixed cases compare Apollo with its earlier self. A blind judge fills in the rater first, and the owner confirms or corrects every value; those corrections recalibrate the judge and critic-bar, and the misses become fixes and new abilities before the next round. Inside the loop the pattern library grows from rater-kept patterns and from signature moves that scored well on real pages. The factory and scouting that would let it grow without the owner are still planned.</p></div>
</section>

<section class="notes">
<span class="lbl" style="grid-column:1/-1">Accuracy</span>
<h3>Where the code and the docs disagree</h3>
<span></span>
<ol>
<li>The signature move first, judged joins, real imagery before the build and pins per story beat were briefed as planned, but <code>e7fac66</code> builds them (<code>move</code>, <code>joins</code>, <code>recolored-variant</code>, <code>pin-slow</code>), so they are drawn solid and tagged new. Round 10 is pinned to <code>0a18b12</code> and does not use them.</li>
<li>The <code>progress</code> help text still says New takes 36 or 40 minutes; the code (<code>timebudget.mjs</code>), SKILL.md and time.md say 40 or 42.</li>
<li>SELF-IMPROVING-LOOP.md says a bias above +0.5 also blocks judge-only rounds; <code>judgeOnlyAllowed()</code> checks only winner agreement and score error. Spot checks and “every third round in full” are written down but not coded.</li>
<li>SELF-IMPROVING-LOOP.md’s “where the judge stands” stops at the round-8 re-anchor and still lists the “start at 3” rule that judge.md has since dropped. The ledger has rounds 8 and 9.</li>
<li>The fixed-case ledger (<code>evals/ledger/regression.jsonl</code>) is empty: every round scored since the ledger began is on the creative track.</li>
<li>The project notes say writing-column was rated 4 and kept; its <code>pattern.json</code> still says candidate, scored by the judge.</li>
<li>Gallery verdicts are read by <code>pattern-gallery.mjs read</code> but written into <code>pattern.json</code> by hand. The library README already states “judge 5+ is kept before the rater looks”; nothing admits patterns on its own yet.</li>
<li>The repo’s AGENTS.md folder map and CLI list predate the pattern library and the <code>gates</code>, <code>polish</code>, <code>move</code> and <code>joins</code> commands.</li>
</ol>
</section>
<footer>Sources: skills/director (SKILL.md, lanes, compose, gates, time, contract) · agents · skills/screens/patterns · scripts/cli.mjs · evals (README, SELF-IMPROVING-LOOP, rater, ledger, judge-calibration).</footer>
</div></body></html>`;
mkdirSync(OUT.replace(/\/[^/]+$/, ''), { recursive: true });
writeFileSync(OUT, html);
console.log(OUT, (html.length / 1024).toFixed(0) + ' KB', 'm1', m1.h, 'm2', m2.h);
