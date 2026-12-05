// Time budget per lane and the time check. Round 9: Apollo took 69 active minutes a page against 25 for
// the same model without it, and the extra 44 minutes bought little: four of five pages were judged 3 at the
// first full build and stayed 3 through 12 more judge loops (one page went 2 → 3). Most of the time went to
// polish loops that never moved the score (~31 min a page), best-of-3 first screens with proofs (~14 min) and
// gates run one after another and re-run around false alarms (~8 min).
// A plan is a list of phases with the minute each should be done by (cumulative), for an unattended run.
// `progress time` compares the elapsed minutes with the plan and says what to cut.

// Phase names the Director records with `progress add --phase`, mapped onto the plan's steps.
export const PHASE_ALIASES = {
  load: 'load', start: 'load', context: 'load',
  brief: 'direction', direction: 'direction', dials: 'direction', references: 'direction', assets: 'direction', refs: 'direction',
  patterns: 'direction', compose: 'direction', 'pick-patterns': 'direction', plan: 'direction',
  move: 'move', signature: 'move', 'signature-move': 'move', skeleton: 'direction',
  stretches: 'stretches', 'stretch-judge': 'stretches', rebuild: 'rebuild', restock: 'rebuild',
  concepts: 'first-screen', 'first-screen': 'first-screen', first: 'first-screen', pick: 'first-screen', diagnose: 'diagnose', capture: 'capture',
  contract: 'build', build: 'build', fix: 'build', edit: 'build', adapt: 'build', join: 'build',
  gates: 'gates', gate: 'gates', joins: 'gates', 'self-judge': 'gates', judge: 'gates', compare: 'gates', render: 'gates', review: 'gates',
  polish: 'polish', 'fix-loop': 'polish', 'craft-loop': 'polish', 'polish-loop': 'polish', loop: 'polish',
  handover: 'handover', 'hand-over': 'handover', 'handed-over': 'handover', board: 'handover',
};

// [step, done by minute]. New is split by the brief: open (no core move, scene or style named: best of 3 first
// screens, built in parallel, picked by a fast judge) or closed (the request names its core move or look: one
// direction, its signature move built first as a standalone demo and judged alone, then the page). The 12-minute
// move box (lanes/new.md §4b) raised New to 40 (closed) and 42 (open) after the compose proof, 2026-12-05.
export const LANE_PLANS = {
  'New:closed': [['load', 2], ['direction', 7], ['move', 19], ['build', 28], ['gates', 32], ['polish', 36], ['handover', 40]],
  'New:open': [['load', 2], ['direction', 6], ['first-screen', 10], ['move', 20], ['build', 28], ['gates', 33], ['polish', 38], ['handover', 42]],
  // Landing and editorial pages start from a rated whole-page skeleton and pass only when every stretch scores 5 at
  // 1440, 1024 and 390 on a fresh judge (owner direction, 2026-12-05: narrow and deep). More time where it buys
  // quality: a stretch judge pass and rebuild loops from stock; the real minutes are reported, not hidden.
  'New:skeleton': [['load', 2], ['direction', 8], ['move', 20], ['build', 32], ['gates', 38], ['stretches', 46], ['rebuild', 58], ['handover', 60]],
  Refine: [['load', 3], ['direction', 6], ['build', 16], ['gates', 21], ['polish', 26], ['handover', 30]],
  Explore: [['load', 2], ['direction', 6], ['first-screen', 20], ['handover', 25]],
  Fix: [['load', 1], ['diagnose', 4], ['build', 9], ['gates', 12], ['handover', 15]],
  Replicate: [['load', 1], ['capture', 5], ['build', 20], ['gates', 27], ['handover', 30]],
  Tweak: [['build', 3], ['handover', 5]],
  Review: [['load', 1], ['gates', 8], ['handover', 10]],
};

// The two page kinds that start from a whole-page skeleton (owner direction, 2026-12-05), by artifact type.
export const PAGE_KINDS = {
  landing: ['landing', 'landing-page', 'brand', 'product', 'product-landing', 'launch', 'brand-landing', 'site', 'marketing'],
  editorial: ['editorial', 'portfolio', 'story', 'scroll-story', 'longread', 'long-read', 'magazine', 'journal'],
};
export function pageKind(type) {
  const t = String(type || '').toLowerCase();
  return Object.keys(PAGE_KINDS).find((k) => PAGE_KINDS[k].includes(t)) || null;
}

export function planFor(lane, { open = false, kind = null } = {}) {
  if (lane === 'New' && kind) return LANE_PLANS['New:skeleton'];
  if (lane === 'New') return LANE_PLANS[open ? 'New:open' : 'New:closed'];
  return LANE_PLANS[lane] || null;
}
export const budgetFor = (lane, opts) => { const p = planFor(lane, opts); return p ? p[p.length - 1][1] : null; };

// What to drop when behind, in order. Never dropped: the hard gates, the first self-judge, the hand-over's
// honest score and flaws.
export const CUT_ORDER = [
  'advisory passes (scenes, signature, opening jank on a busy machine) skipped',
  'check gates only on what the last change touched',
  'no polish loop: hand over the judged build with its three flaws',
  'no re-judge: restore the last judged snapshot (`polish restore`) and list the unfixed flaws in the hand-over',
];

// The time check: where the run is against its plan, and what to do about it.
export function timeCheck(state, { now = new Date().toISOString() } = {}) {
  if (!state) return null;
  const elapsed = Math.max(0, (new Date(now) - new Date(state.startedAt)) / 60000);
  const plan = planFor(state.lane, { open: !!state.open, kind: state.kind || null }) || [];
  const budget = state.budgetMin ?? budgetFor(state.lane, { open: !!state.open, kind: state.kind || null });
  const step = PHASE_ALIASES[String(state.phase || '').toLowerCase()] || null;
  let idx = plan.findIndex(([s]) => s === step);
  // The phase just recorded is done; the next step is due by its own minute.
  const next = idx >= 0 ? plan[Math.min(idx + 1, plan.length - 1)] : plan.find(([, by]) => by > elapsed) || plan[plan.length - 1];
  const doneBy = idx >= 0 ? plan[idx][1] : null;
  const scale = budget && plan.length ? budget / plan[plan.length - 1][1] : 1; // a custom --budget stretches the plan
  const due = doneBy != null ? doneBy * scale : null;
  let status = 'on-track'; let advice;
  if (budget && elapsed > budget) {
    status = 'over';
    advice = `over the ${budget} min budget: finish what is in hand and hand over the best judged snapshot. Cut, in order: ${CUT_ORDER.join('; ')}`;
  } else if (due != null && elapsed > due + 2) {
    status = 'behind';
    const late = Math.round(elapsed - due);
    advice = `${late} min behind the plan (${step} was due by minute ${Math.round(due)}). Take it from the later steps: ${CUT_ORDER.slice(0, late > 6 ? 3 : 1).join('; ')}`;
  } else advice = next ? `on track; next: ${next[0]} by minute ${Math.round(next[1] * scale)}` : 'on track';
  return { lane: state.lane, open: !!state.open, elapsed: Math.round(elapsed), budget, step, due: due != null ? Math.round(due) : null, status, advice, plan: plan.map(([s, by]) => [s, Math.round(by * scale)]) };
}

export const formatTime = (t) => t ? `time: ${t.elapsed} of ${t.budget ?? '?'} min (${t.status}) - ${t.advice}` : 'time: no run in progress';
