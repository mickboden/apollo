// Generator v2 starting pages for Refine and Fix cases: a competent, designed page (real type pairing, palette,
// grid, hierarchy and copy built from the case's facts), so the result can be judged visually. Round 2 showed
// that a grey placeholder start makes a Fix case unjudgeable: the fix lands, the page still looks unfinished.
// The page is on-template on purpose (it looks like a good theme, not like this brand), so a Refine has room.
// Fix cases keep exactly one planted problem (DEFECTS in axes.mjs). Same case = same page: every choice
// comes from a hash of the case id, never from the generator's random stream.
import { rng, seedOf, pick } from '../lib/rng.mjs';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// Type pairings (Google Fonts) and palettes. Each is a competent, common theme look.
export const LOOKS = [
  { id: 'grotesk', display: 'Inter Tight', text: 'Inter', families: 'Inter+Tight:wght@500;600;700&family=Inter:wght@400;500;600', track: '-0.035em', weight: 650, radius: '14px' },
  { id: 'serif', display: 'Fraunces', text: 'Inter', families: 'Fraunces:opsz,wght@9..144,500;9..144,600&family=Inter:wght@400;500;600', track: '-0.02em', weight: 560, radius: '10px' },
  { id: 'technical', display: 'Space Grotesk', text: 'IBM Plex Sans', families: 'Space+Grotesk:wght@500;600;700&family=IBM+Plex+Sans:wght@400;500;600', track: '-0.03em', weight: 620, radius: '6px' },
  { id: 'rounded', display: 'Manrope', text: 'Manrope', families: 'Manrope:wght@400;500;600;700;800', track: '-0.03em', weight: 750, radius: '20px' },
];
export const PALETTES = [
  { ground: '#F6F7F9', surface: '#FFFFFF', ink: '#14161A', soft: '#5B606B', line: '#E3E6EB', accent: '#2C55E0', onAccent: '#FFFFFF' },
  { ground: '#F4F6F5', surface: '#FFFFFF', ink: '#121715', soft: '#56605B', line: '#DFE5E2', accent: '#0F6E5C', onAccent: '#FFFFFF' },
  { ground: '#F7F7F8', surface: '#FFFFFF', ink: '#17151C', soft: '#5E5A68', line: '#E5E3EA', accent: '#6534D8', onAccent: '#FFFFFF' },
  { ground: '#F5F6F8', surface: '#FFFFFF', ink: '#161616', soft: '#5C5F66', line: '#E2E4E8', accent: '#C2410C', onAccent: '#FFFFFF' },
  { ground: '#F3F5F8', surface: '#FFFFFF', ink: '#0F172A', soft: '#526075', line: '#DCE2EA', accent: '#0E7490', onAccent: '#FFFFFF' },
];

const css = (L, P) => `
  :root { --ground: ${P.ground}; --surface: ${P.surface}; --ink: ${P.ink}; --soft: ${P.soft}; --line: ${P.line}; --accent: ${P.accent}; --on-accent: ${P.onAccent}; --r: ${L.radius}; --display: '${L.display}', system-ui, sans-serif; --text: '${L.text}', system-ui, sans-serif; }
  *, *::before, *::after { box-sizing: border-box; }
  body { margin: 0; font: 16px/1.6 var(--text); background: var(--ground); color: var(--ink); -webkit-font-smoothing: antialiased; }
  a { color: inherit; }
  .wrap { max-width: 1200px; margin: 0 auto; padding: 0 32px; }
  header.site { position: sticky; top: 0; z-index: 5; background: color-mix(in srgb, var(--ground) 88%, transparent); backdrop-filter: saturate(1.4); border-bottom: 1px solid var(--line); }
  header.site .wrap { display: flex; align-items: center; justify-content: space-between; gap: 24px; min-height: 68px; }
  .brand { display: flex; align-items: center; gap: 10px; font: ${L.weight} 19px/1 var(--display); letter-spacing: ${L.track}; text-decoration: none; }
  .mark { display: grid; place-items: center; width: 30px; height: 30px; border-radius: calc(var(--r) / 2); background: var(--accent); color: var(--on-accent); font-size: 15px; }
  header nav { display: flex; align-items: center; gap: 28px; font-size: 15px; }
  header nav a { text-decoration: none; color: var(--soft); padding: 8px 0; }
  header nav a:hover { color: var(--ink); }
  .btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 46px; padding: 0 22px; border-radius: 999px; border: 1px solid transparent; background: var(--accent); color: var(--on-accent); font: 600 15px/1 var(--text); text-decoration: none; cursor: pointer; transition: background-color 150ms ease, transform 150ms ease; }
  .btn:hover { background: color-mix(in srgb, var(--accent) 86%, black); }
  .btn:active { transform: scale(.97); }
  .btn:focus-visible, header nav a:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }
  .btn.ghost { background: transparent; color: var(--ink); border-color: var(--line); }
  .btn.ghost:hover { background: var(--surface); }
  .eyebrow { margin: 0 0 18px; font: 600 13px/1.2 var(--text); letter-spacing: .08em; text-transform: uppercase; color: var(--accent); }
  .hero { display: grid; grid-template-columns: 1.1fr .9fr; gap: 56px; align-items: center; padding: 88px 0 72px; }
  .hero h1 { margin: 0 0 22px; font: ${L.weight} clamp(40px, 5.4vw, 72px)/1.02 var(--display); letter-spacing: ${L.track}; text-wrap: balance; }
  .hero .lede { margin: 0 0 32px; max-width: 34em; font-size: 19px; color: var(--soft); text-wrap: pretty; }
  .actions { display: flex; flex-wrap: wrap; gap: 12px; }
  .meta { display: flex; flex-wrap: wrap; gap: 10px 28px; margin: 36px 0 0; padding: 0; list-style: none; font-size: 14px; color: var(--soft); }
  .meta li::before { content: ''; display: inline-block; width: 6px; height: 6px; margin-right: 10px; border-radius: 50%; background: var(--accent); vertical-align: middle; }
  .media { position: relative; min-height: 420px; border-radius: calc(var(--r) * 1.6); background: var(--accent); color: var(--on-accent); padding: 36px; display: flex; flex-direction: column; justify-content: space-between; gap: 28px; overflow: hidden; }
  .media::after { content: ''; position: absolute; inset: 0; background-image: linear-gradient(color-mix(in srgb, var(--on-accent) 14%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--on-accent) 14%, transparent) 1px, transparent 1px); background-size: 48px 48px; pointer-events: none; }
  .media > * { position: relative; z-index: 1; }
  .media .initial { font: ${L.weight} 168px/1 var(--display); letter-spacing: -0.06em; opacity: .95; margin: -0.12em 0 0; }
  .media ol { margin: 0; padding: 0; list-style: none; display: grid; gap: 12px; }
  .media li { display: flex; gap: 14px; align-items: baseline; padding-top: 12px; border-top: 1px solid color-mix(in srgb, var(--on-accent) 30%, transparent); font-size: 17px; }
  .media li span { font: 600 13px/1 var(--text); opacity: .7; min-width: 22px; }
  .media .caption { margin: 0; font-size: 14px; opacity: .8; }
  section.band { padding: 80px 0; border-top: 1px solid var(--line); }
  .section-head { display: flex; justify-content: space-between; align-items: end; gap: 32px; margin-bottom: 40px; }
  .section-head h2 { margin: 0; max-width: 18em; font: ${L.weight} clamp(28px, 3.2vw, 42px)/1.1 var(--display); letter-spacing: ${L.track}; text-wrap: balance; }
  .section-head p { margin: 0; max-width: 26em; color: var(--soft); }
  .grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; }
  .card { background: var(--surface); border: 1px solid var(--line); border-radius: var(--r); padding: 28px; display: flex; flex-direction: column; gap: 10px; min-width: 0; }
  .card .num { font: 600 13px/1 var(--text); color: var(--accent); letter-spacing: .06em; }
  .card h3 { margin: 4px 0 0; font: 600 21px/1.25 var(--display); letter-spacing: -0.01em; }
  .card p { margin: 0; color: var(--soft); font-size: 15px; }
  .card .price { font: ${L.weight} 44px/1 var(--display); letter-spacing: ${L.track}; margin: 8px 0 4px; }
  .card .price small { font: 500 15px/1 var(--text); color: var(--soft); letter-spacing: 0; }
  .card ul { margin: 6px 0 14px; padding: 0; list-style: none; display: grid; gap: 8px; font-size: 15px; }
  .card ul li::before { content: '✓'; color: var(--accent); margin-right: 10px; font-weight: 700; }
  .card.featured { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); }
  .card .btn { margin-top: auto; align-self: flex-start; }
  .steps { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 40px; counter-reset: s; margin: 0; padding: 0; list-style: none; }
  .steps li { counter-increment: s; border-top: 2px solid var(--ink); padding-top: 18px; }
  .steps li::before { content: counter(s, decimal-leading-zero); display: block; font: 600 13px/1 var(--text); color: var(--soft); margin-bottom: 14px; }
  .steps h3 { margin: 0 0 8px; font: 600 20px/1.3 var(--display); }
  .steps p { margin: 0; color: var(--soft); font-size: 15px; }
  .cta { margin: 0 0 80px; border-radius: calc(var(--r) * 1.6); background: var(--ink); color: var(--ground); padding: 56px; display: flex; justify-content: space-between; align-items: center; gap: 32px; }
  .cta h2 { margin: 0; font: ${L.weight} clamp(28px, 3.4vw, 44px)/1.1 var(--display); letter-spacing: ${L.track}; max-width: 16em; text-wrap: balance; }
  .cta .btn { background: var(--ground); color: var(--ink); }
  footer.site { border-top: 1px solid var(--line); padding: 28px 0 44px; color: var(--soft); font-size: 14px; }
  footer.site .wrap { display: flex; justify-content: space-between; align-items: center; gap: 24px; flex-wrap: wrap; }
  footer.site nav { display: flex; gap: 24px; }
  footer.site a { text-decoration: none; display: inline-block; padding: 12px 0; }
  .app { display: grid; grid-template-columns: 240px minmax(0, 1fr); min-height: 100vh; }
  .app aside.nav { border-right: 1px solid var(--line); background: var(--surface); padding: 24px 16px; display: flex; flex-direction: column; gap: 4px; }
  .app aside.nav .brand { margin: 0 8px 24px; }
  .app aside.nav a { display: block; padding: 10px 12px; border-radius: 10px; text-decoration: none; color: var(--soft); font-size: 15px; }
  .app aside.nav a.brand { display: flex; color: var(--ink); padding: 0; }
  .app aside.nav a[aria-current] { background: var(--ground); color: var(--ink); font-weight: 600; }
  .app main { padding: 0 40px 56px; min-width: 0; }
  .app .hero { padding: 48px 0 40px; grid-template-columns: 1.3fr .7fr; }
  .app .hero h1 { font-size: clamp(34px, 4vw, 52px); }
  .app .media { min-height: 260px; }
  .feed { margin: 0; padding: 0; list-style: none; background: var(--surface); border: 1px solid var(--line); border-radius: var(--r); }
  .feed li { display: flex; justify-content: space-between; gap: 16px; padding: 16px 22px; border-top: 1px solid var(--line); font-size: 15px; }
  .feed li:first-child { border-top: 0; }
  .feed li span { color: var(--soft); white-space: nowrap; }
  .poster-date { font: ${L.weight} clamp(56px, 9vw, 128px)/1 var(--display); letter-spacing: -0.05em; margin: 0; }
  #rows { margin: 0; padding: 0; list-style: none; display: grid; grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); gap: 1px; background: var(--line); border: 1px solid var(--line); border-radius: var(--r); overflow: hidden; font-size: 13px; }
  #rows li { padding: 6px 12px; background: var(--surface); color: var(--soft); white-space: nowrap; }
  @media (max-width: 900px) {
    .hero, .app .hero { grid-template-columns: 1fr; gap: 36px; padding: 56px 0 48px; }
    .grid, .steps { grid-template-columns: 1fr; }
    .section-head, .cta { flex-direction: column; align-items: flex-start; }
    .app { grid-template-columns: 1fr; }
    .app aside.nav { flex-direction: row; flex-wrap: wrap; align-items: center; padding: 12px 16px; border-right: 0; border-bottom: 1px solid var(--line); }
    .app aside.nav .brand { margin: 0 16px 0 0; }
    .app main { padding: 0 20px 40px; }
  }
  @media (max-width: 640px) {
    .wrap { padding: 0 20px; }
    header nav a:not(.btn) { display: none; }
    .media { min-height: 320px; padding: 28px; }
    .media .initial { font-size: 120px; }
    .cta { padding: 36px 28px; }
  }
  @media (prefers-reduced-motion: reduce) { .btn { transition: none; } }`;

// The planted problems, as overrides on the designed page. Same symptoms as generator v1.
const DEFECT_CSS = {
  stutter: `
  .panel { position: fixed; top: 0; bottom: 0; width: 380px; left: 100%; z-index: 10; background: var(--surface); padding: 32px; box-shadow: 0 0 60px rgba(0,0,0,.18); transition: left 700ms ease, width 700ms ease; }
  .panel h2 { margin: 0 0 12px; font: 600 24px/1.2 var(--display); }
  .open .panel { left: calc(100% - 428px); }`,
  'phone-overflow': `
  .facts { display: flex; gap: 16px; min-width: 980px; margin: 0 0 56px; }
  .facts span { white-space: nowrap; background: var(--surface); border: 1px solid var(--line); border-radius: 999px; padding: 10px 18px; font-size: 15px; }
  .hero h1 { white-space: nowrap; }`,
  'contrast-targets': `
  body { color: #A3A6AD; }
  .hero .lede, .card p, .steps p, footer.site, .section-head p { color: #C9CBD0; }
  .btn { min-height: 18px; padding: 0 6px; font-size: 11px; background: color-mix(in srgb, var(--accent) 45%, white); }
  .btn.ghost { color: #B5B8BE; }
  header nav a { font-size: 11px; color: #BFC2C7; padding: 0; }`,
  overlap: `
  .hero { position: relative; display: block; min-height: 460px; }
  .hero .copy { position: absolute; left: 0; top: 64px; width: 700px; z-index: 1; }
  .hero h1 { font-size: 60px; }
  .hero .media { position: absolute; right: 0; top: 40px; width: 46%; min-height: 380px; }
  @media (max-width: 640px) { .hero .copy { position: static; width: auto; } .hero .media { position: static; width: 100%; margin-top: 40px; } .hero h1 { font-size: 40px; } }`,
};

const STUTTER_JS = `<script>
  const list = document.getElementById('rows');
  for (let i = 0; i < 300; i++) { const li = document.createElement('li'); li.textContent = 'No. ' + (1000 + i); list.append(li); }
  document.getElementById('open').addEventListener('click', () => {
    document.body.classList.add('open');
    let n = 0;
    const t = setInterval(() => { for (const li of list.children) li.style.width = li.offsetWidth + 'px'; if (++n > 14) clearInterval(t); }, 40);
  });
</script>`;

// Short real lines built from the case facts. No placeholder text anywhere.
function lines({ name, domain, audience }) {
  const c = domain.content;
  const blurbs = [
    `Kept up to date by the ${name} team, so you always see where things stand.`,
    `Written for ${audience}, in plain words, with nothing you have to look up.`,
    `Everything you need to know before you ${domain.action}.`,
  ];
  return {
    action: cap(domain.action),
    cards: c.map((x, i) => ({ h: cap(x), p: blurbs[i % blurbs.length] })),
    steps: [
      { h: 'Tell us what you need', p: `A short form, two minutes at most. ${name} replies the same day.` },
      { h: 'We confirm the details', p: `You get a clear answer on timing and cost before anything starts.` },
      { h: 'It gets done', p: `You can ${domain.action} and follow every step from here.` },
    ],
  };
}

const header = (name, initial, navItems, action) => `<header class="site"><div class="wrap">
    <a class="brand" href="#"><span class="mark" aria-hidden="true">${initial}</span>${name}</a>
    <nav aria-label="Main">${navItems.map((n) => `<a href="#">${esc(n)}</a>`).join('')}<a class="btn" href="#">${esc(action)}</a></nav>
  </div></header>`;

const footer = (name) => `<footer class="site"><div class="wrap"><span>© 2026 ${name}</span><nav aria-label="Footer"><a href="#">About</a><a href="#">Contact</a><a href="#">Privacy</a></nav></div></footer>`;

const cardsHtml = (cards) => cards.map((c, i) => `<article class="card"><span class="num">${String(i + 1).padStart(2, '0')}</span><h3>${esc(c.h)}</h3><p>${esc(c.p)}</p></article>`).join('\n        ');
const stepsHtml = (steps) => steps.map((s) => `<li><h3>${esc(s.h)}</h3><p>${esc(s.p)}</p></li>`).join('');
const mediaList = (domain) => `<ol>${domain.content.map((x, i) => `<li><span>${String(i + 1).padStart(2, '0')}</span>${esc(cap(x))}</li>`).join('')}</ol>`;

// Per artifact: the hero copy, the media panel and the sections, so the page is recognisably that kind of page.
function body(artifact, ctx) {
  const { name, initial, domain, brand, quirk, audience, l, defect } = ctx;
  const stutterBtn = defect === 'stutter' ? ' <button id="open" class="btn ghost" type="button">Open details</button>' : '';
  const overlapCaption = `<p class="caption">${esc(cap(domain.content[0]))} at ${name}</p>`;
  const facts = defect === 'phone-overflow' ? `<div class="facts">${domain.content.map((c) => `<span>${esc(cap(c))}</span>`).join('')}<span>${esc(l.action)}</span></div>` : '';
  const rows = defect === 'stutter' ? `<section class="band"><div class="section-head"><h2>The archive</h2><p>Every record so far, oldest first.</p></div><ul id="rows"></ul></section>` : '';
  const hero = (eyebrow, h1, lede, media) => `<section class="hero">
      <div class="copy"><p class="eyebrow">${esc(eyebrow)}</p><h1>${esc(h1)}</h1><p class="lede">${esc(lede)}</p>
        <p class="actions"><a class="btn" href="#">${esc(l.action)}</a> <a class="btn ghost" href="#how">How it works</a>${stutterBtn}</p>
        <ul class="meta">${domain.content.map((c) => `<li>${esc(cap(c))}</li>`).join('')}</ul></div>
      <div class="media">${media}</div>
    </section>`;
  const how = `<section class="band" id="how"><div class="section-head"><h2>How it works</h2><p>Three steps, start to finish.</p></div><ol class="steps">${stepsHtml(l.steps)}</ol></section>`;
  const cta = `<section class="cta"><h2>Ready to ${esc(domain.action)}?</h2><a class="btn" href="#">${esc(l.action)}</a></section>`;
  const offer = `<section class="band"><div class="section-head"><h2>What ${name} offers</h2><p>For ${esc(audience)}, and anyone else who asks.</p></div><div class="grid">
        ${cardsHtml(l.cards)}
      </div></section>`;
  // The poster's date is its big figure, so it gets no initial.
  const panel = (inner, { mark = true } = {}) => `${mark ? `<div class="initial" aria-hidden="true">${initial}</div>` : ''}${defect === 'overlap' ? overlapCaption : inner}`;
  switch (artifact.id) {
    case 'app-home': {
      const greet = `<section class="hero">
      <div class="copy"><p class="eyebrow">Today</p><h1>Good morning</h1><p class="lede">Here is what is happening at ${name} today: ${esc(domain.content.join(', '))}.</p>
        <p class="actions"><a class="btn" href="#">${esc(l.action)}</a>${stutterBtn}</p></div>
      <div class="media">${defect === 'overlap' ? overlapCaption : `<p class="caption">Since yesterday</p>${mediaList(domain)}`}</div>
    </section>`;
      const feed = `<section class="band"><div class="section-head"><h2>Latest activity</h2><p>The last five updates across ${name}.</p></div><ul class="feed">${domain.content.map((x) => `${cap(x)}: updated`).concat(['Weekly summary sent to the team', 'Two new messages from members']).map((x, i) => `<li>${esc(x)}<span>${8 + i}:${i % 2 ? '45' : '10'}</span></li>`).join('')}</ul></section>`;
      return { app: true, main: `${facts}${greet}<section class="band"><div class="section-head"><h2>Your overview</h2><p>Updated a few minutes ago.</p></div><div class="grid">${cardsHtml(l.cards)}</div></section>${feed}${rows}` };
    }
    case 'pricing': {
      const plans = [['Basic', 9, 'For trying it out'], ['Standard', 29, 'For most people'], ['Pro', 79, 'For heavy use']];
      const planCards = plans.map(([p, n, who], i) => `<article class="card${i === 1 ? ' featured' : ''}"><span class="num">${esc(who)}</span><h3>${p}</h3><p class="price">€${n} <small>/ month</small></p><ul>${domain.content.slice(0, i + 1).map((x) => `<li>${esc(cap(x))}</li>`).join('')}<li>Cancel any time</li></ul><a class="btn${i === 1 ? '' : ' ghost'}" href="#">Choose ${p}</a></article>`).join('\n        ');
      return { main: `${hero(`${domain.field} · pricing`, `Simple pricing from ${brand.name}`, `${brand.premise} Pick a plan, change it whenever you like.`, panel(`<p class="caption">Every plan includes</p>${mediaList(domain)}`))}${facts}<section class="band"><div class="section-head"><h2>Plans</h2><p>Billed monthly, prices include VAT.</p></div><div class="grid">
        ${planCards}
      </div></section>${how}${rows}${cta}` };
    }
    case 'product-page':
      return { main: `${hero(`${name} · ${domain.field}`, `${brand.name} Signature`, `€49 · in stock · ships in two days. ${brand.premise}`, panel(`<p class="caption">What is included</p>${mediaList(domain)}`))}${facts}${offer}${how}${rows}${cta}` };
    case 'event-poster':
      return { main: `${hero(`${name} open day`, `Saturday 14 June`, `10:00 to 16:00. ${brand.premise} Come and see for yourself; ${audience} especially welcome.`, panel(`<p class="poster-date">14.06</p>${mediaList(domain)}`, { mark: false }))}${facts}<section class="band"><div class="section-head"><h2>Programme</h2><p>Free entry, no booking needed for the morning.</p></div><div class="grid">
        ${cardsHtml(l.cards)}
      </div></section>${rows}${cta}` };
    default:
      return { main: `${hero(domain.field, `${cap(domain.action)}, without the hassle`, `${brand.premise} ${quirk}`, panel(mediaList(domain)))}${facts}${offer}${how}${rows}${cta}` };
  }
}

export function pickLook(id) {
  const r = rng(seedOf(`fixture:${id}`));
  return { look: pick(r, LOOKS), palette: pick(r, PALETTES) };
}

export function fixtureHtmlV2({ id, artifact, brand, domain, defect, quirk = '', audience = '' }) {
  const { look, palette } = pickLook(id || brand.name);
  const name = esc(brand.name);
  const initial = esc(brand.name.charAt(0).toUpperCase());
  const l = lines({ name: brand.name, domain, audience: audience || domain.audiences[0] });
  const b = body(artifact, { name, initial, domain, brand, quirk, audience: audience || domain.audiences[0], l, defect });
  if (defect === 'overlap' && artifact.id !== 'landing') b.main = b.main.replace(/<h1>([^<]*)<\/h1>/, (m, h) => `<h1>${h}: ${esc(domain.action)}</h1>`);
  const navItems = domain.content.slice(0, 2).map(cap).concat(['About']);
  const stutter = defect === 'stutter';
  const page = b.app
    ? `<div class="app"><aside class="nav"><a class="brand" href="#"><span class="mark" aria-hidden="true">${initial}</span>${name}</a><a href="#" aria-current="page">Home</a>${navItems.map((n) => `<a href="#">${esc(n)}</a>`).join('')}</aside>
  <main>${b.main}</main></div>`
    : `${header(name, initial, navItems, l.action)}
  <main class="wrap">
    ${b.main}
  </main>
  ${footer(name)}`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${name} · ${esc(artifact.label)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${look.families}&display=swap">
<style>${css(look, palette)}${DEFECT_CSS[defect] || ''}
</style></head>
<body>
  ${page}
  ${stutter ? `<aside class="panel"><h2>Details</h2><p>More about ${esc(domain.content[0])} at ${name}.</p></aside>` : ''}
${stutter ? STUTTER_JS : ''}</body></html>
`;
}
