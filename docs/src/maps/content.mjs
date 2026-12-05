// Everything the page says, drawn from the code. Each node: kind, title (2-6 words), sub (one short line),
// detail (shown in the inspector on click) and src (where it is in the repo).
// kinds: step, decision, agent, judge, gate, store, human

export const BUILT = {
  compose: 'langdock/apollo-compose @ 9a12ff1',
  factory: 'langdock/apollo-pattern-factory @ ec2aa28',
};

// ---------- Map 1: one request, start to hand-over (drawn for New, the longest lane) ----------
export const lanes = [
  { id: 'tweak', name: 'Tweak', min: '5', when: 'One named change in one place.', detail: ['One step (about 15–25%) on one value; the old value kept in a comment.', 'Lint and render the touched area. No critics, one fix loop at most.', 'Hand-over in three lines: old → new value, screenshot, gates.'], src: 'skills/director/references/lanes/tweak.md' },
  { id: 'refine', name: 'Refine', min: '30', when: 'Improve a page, keep its identity.', detail: ['Quick critique, then 2–3 options that each change one axis, rated on the board.', 'Removes the start page’s AI patterns rather than tidying them.', 'Composition-first build, gates, joins pass and self-judge.'], src: 'skills/director/references/lanes/refine.md' },
  { id: 'new', name: 'New', min: '40–42', on: true, when: 'A new page, app, opening, deck or figure.', detail: ['The path drawn on this map.', 'Closed brief (names its move or look): 40 minutes, one direction.', 'Open brief: 42 minutes, best of three first screens first.'], src: 'skills/director/references/lanes/new.md · time.md' },
  { id: 'explore', name: 'Explore', min: '25', when: 'References and directions, no build.', detail: ['About 10 references spanning a real style range, rated on the board.', 'Optional: three concept mockups plus a wild card.', 'Closes with the next step, usually “take it into New”.'], src: 'skills/director/references/lanes/explore.md' },
  { id: 'fix', name: 'Fix', min: '15', when: 'Something is broken.', detail: ['Reproduce with a measurement, find the root cause, fix the cause.', 'Measure again with the same command; render the whole page.', 'One combined critic; at most two fix loops.'], src: 'skills/director/references/lanes/fix.md' },
  { id: 'review', name: 'Review', min: '10', when: 'Critique or audit; report only.', detail: ['Render, lint and motion, then the critics in parallel; never skipped.', 'UX heuristic scores from the screens agent.', 'A structured report; offers the next lane, starts nothing.'], src: 'skills/director/references/lanes/review.md' },
  { id: 'replicate', name: 'Replicate', min: '30', when: 'Rebuild a real UI 1:1.', detail: ['Measure the real thing, rebuild the measured values exactly.', 'Side by side at the same size until no visible difference is left.', 'One combined critic, then one honest twist, only after a yes.'], src: 'skills/director/references/lanes/replicate.md' },
];

export const m1 = {
  rows: [
    { id: 'r1', stage: 'Ask', min: '0',
      node: { kind: 'human', title: 'A request', sub: 'In the person’s own words', detail: ['“A little bigger”, “a new page for our kayak”, “what’s wrong with this?”', 'First a resume check: an unfinished run for the same request continues from its next step.', 'An ambiguous target is restated in one line before anything else.'], src: 'skills/director/SKILL.md §1–2' },
      fan: 'quotes', next: 'one line' },
    { id: 'r2', stage: 'Route', min: '2',
      node: { kind: 'decision', title: 'Pick exactly one lane', sub: '“Lane: New. Say if you meant something else.”', detail: ['Seven lanes, each with its own steps, rigor and time budget.', 'Small but vague (“make it nicer”) is Refine, not Tweak.', 'The run is checkpointed in .design/progress.json after every phase.'], src: 'skills/director/SKILL.md §2, §3a' },
      fan: 'lanes', next: 'lane + brief' },
    { id: 'r3', stage: 'Read', min: '7',
      node: { kind: 'step', title: 'Taste and Direction', sub: 'Profile merged, style read from the brief', detail: ['cli.mjs context merges the taste layers into dials, a never-list, the top reference and lessons; every agent gets it.', 'The Direction: ground, colour, type, tools and one WHY line, checked by cli.mjs direction.', 'The palette comes from a named source and is sampled; an AI-default palette fails.'], src: 'skills/director/SKILL.md §1 · references/style.md' },
      fan: 'taste', next: 'Direction' },
    { id: 'r4', stage: 'Compose', min: '19',
      node: { kind: 'step', title: 'Compose from the library', sub: 'Keep 2–4 patterns, plan one skeleton', detail: ['patterns pick ranks the library by fit and says why the rest can’t share the page.', 'Each kept pattern has one reason tied to the subject; none when none fits. Product UI gets only the quiet ones.', 'One first-screen owner, one or two signature motions, held scroll within 600vh.', 'Adapted deeply: type, palette, imagery, copy, proportions, timing. Never the demo look.'], src: 'skills/director/references/compose.md' },
      fan: 'compose', next: 'the skeleton' },
    { id: 'r5', stage: 'Build', min: '28',
      node: { kind: 'agent', title: 'Specialists build', sub: 'Briefed with taste, contract, Direction', detail: ['Every brief carries the context output, the request, the contract and core task, the Direction and the Patterns line.', 'Specialists never see critic briefs, only the findings to fix.', 'Independent agents run in parallel; lean mode does the work in-thread.', 'Routed to upstream skills when installed: decks → pptx, figures → anatomy, Figma → Figma MCP, images → imagery order, copy → humanizer.'], src: 'skills/director/SKILL.md §5 · references/upstream.md' },
      fan: 'build', next: 'build files' },
    { id: 'r6', stage: 'Measure', min: '32',
      node: { kind: 'gate', title: 'Measured gates', sub: 'Three at a time, in about a minute', detail: ['cli.mjs gates runs the lane’s gates three at a time, then the timing-sensitive ones alone, and records each result.', 'Hard gates block the hand-over. Check gates are fixed or overridden in writing. Advisory gates are judged by eye.', 'No silent overrides: each one needs a written reason and is listed at hand-over.'], src: 'skills/director/references/gates.md · time.md' },
      fan: 'gates', next: 'all pass' },
    { id: 'r7', stage: 'Judge', min: '36',
      node: { kind: 'judge', title: 'Critics and self-judge', sub: 'Fresh eyes, never the build history', detail: ['Critics get screenshots, paths, dials and the contract, never the conversation.', 'New: one combined critic on the final build, alongside the self-judge. “Thorough” or Review: the full panel.', 'The self-judge scores the whole page 1–7 with its top three flaws; one polish loop fixes them.'], src: 'skills/director/SKILL.md §3, §5 · references/gates.md' },
      fan: 'judge', next: 'score + flaws' },
    { id: 'r8', stage: 'Hand over', min: '40',
      node: { kind: 'step', title: 'An honest hand-over', sub: 'Score and flaws first, never buried', detail: ['progress verify fails a missing or failed gate without an override, and any result older than the files.', 'Order: the ask and lane; self-judge score and top three flaws, weakest join, every override; then screenshots, motion, gates, changes.', 'Push or publish only on an explicit go.'], src: 'skills/director/SKILL.md §8' },
      fan: 'handover' },
  ],
  // loops drawn in the left gutter. ch: 0 outer → 2 inner. at: y fraction on the from-node
  loops: [
    { id: 'L-learn', from: 'r8', to: 'r3', ch: 0, at: 0.5, tone: 'human', title: 'learn', sub: 'ratings → a profile layer' },
    { id: 'L-joins', from: 'r7', to: 'r4', ch: 1, at: 0.74, tone: 'auto', title: 'weak join', sub: 'rebuilt from section patterns' },
    { id: 'L-fix', from: 'r6', to: 'r5', ch: 2, at: 0.5, tone: 'auto', title: 'fix loop', sub: 'a gate fails · ≤ 2' },
    { id: 'L-polish', from: 'r7', to: 'r5', ch: 2, at: 0.34, tone: 'auto', title: 'polish loop', sub: 'top three flaws · × 1' },
  ],
};

export const details = {
  // fan-out items with their own inspector entry
  'st-profile': { kind: 'store', title: 'Taste profile', sub: 'Four stacked layers', detail: ['Base taste (in the package), then personal, brand and project layers; the nearer layer wins.', 'Private layers live outside the package, in the person’s profile folder.', 'Corrections and “always / never” are saved to the right layer with cli.mjs learn.'], src: 'skills/director/references/profiles.md' },
  'st-bar': { kind: 'store', title: 'Bar references', sub: 'Two or three per artifact type', detail: ['cli.mjs bar <type> names best-in-class references for the artifact type.', 'Specialists write the moves to borrow and one ownable move into the contract’s Bar section.', 'critic-bar later puts the build next to two of them.'], src: 'skills/director/references/bar/README.md' },
  'st-principles': { kind: 'store', title: 'principles.md', sub: 'Why each library move works', detail: ['Collected from every pattern’s “Why it works”: the principle, the surprise, the generic version it beats.', 'Read on every New and Refine job, with or without a pattern.', 'When no pattern fits: name the subject’s own physics, pick two or three principles, design one non-default move.'], src: 'skills/screens/patterns/principles.md (pattern-factory branch)' },
  'h-board': { kind: 'human', title: 'The board', sub: 'The person picks between options', detail: ['Refine and Explore put truly different options on a local rating board (♥ / ✕ / 1–5 / note).', 'In a Refine round each option changes one axis.', 'Mixed picks are normal and go into the contract.'], src: 'skills/director/SKILL.md §6 · references/board.md' },
  'st-library': { kind: 'store', title: 'Pattern library', sub: '15 patterns in 11 families', detail: ['Every folder with a pattern.json is in the library; nothing is picked by hand-written name.', 'Each pattern carries a composition contract: root, slots, tokens, per-brand changes, motion, budget, layout.', 'The taxonomy has 127 slots in 11 families; 20 are filled so far.', 'Families: openings, scroll stories, 3D and objects, type-led, photo treatments, product imagery, sections between, product UI, posters and editorial, micro-interactions, page skeletons.'], src: 'skills/screens/patterns/ · TAXONOMY.md' },
  'n-move': { kind: 'judge', title: 'Signature move first', sub: 'Built alone, judged alone to 5', detail: ['The brief’s own core move starts from a library pattern rated 5 or kept at 4 (patterns pick --move).', 'A parallel move builder starts it at minute 2; it has a 12-minute box.', 'A fresh judge scores it alone; it joins the page at 5. A move built from scratch is offered to the library at 5.'], src: 'skills/director/references/lanes/new.md §4b · compose.md' },
  'a-screens': { kind: 'agent', title: 'screens', sub: 'Web, app and native UI', detail: ['Builds from the built-in screens core (a modified Impeccable fork) plus base taste.', 'Reads upstream UI skills when installed; base taste wins any conflict.'], src: 'agents/screens.md · skills/screens/' },
  'a-motion': { kind: 'agent', title: 'motion', sub: 'Animation, transitions, openings', detail: ['Follows the motion standard: motion only where it serves the subject, works everywhere or not at all.', 'Pinned GSAP, ScrollTrigger, Lenis and Three.js versions.'], src: 'agents/motion.md · references/motion-standard.md' },
  'g-hard': { kind: 'gate', title: 'Hard gates', sub: 'Block the hand-over', detail: ['flow (the core task walked on a phone), mount (hidden 0×0 start, resize), scroll (reveals fire at 1440/1024/390), render basics, imagery, the patterns gate.', 'Flow and minimal-diff are never overridden; duplicate ids, a library loaded twice and two Lenis are refused.'], src: 'skills/director/references/gates.md · compose.md §6' },
  'g-check': { kind: 'gate', title: 'Check gates', sub: 'Fix, or override in writing', detail: ['first screen (dated-slide), density (overload), finish, lint fails, style and palette (default-palette), change --structure on a Refine.'], src: 'skills/director/references/gates.md' },
  'g-adv': { kind: 'gate', title: 'Advisory', sub: 'Judged by eye', detail: ['scenes, signature (timid), the opening on a slow laptop, dim photos, lint warnings, the quiet pass on showcase and story pages.', 'Never a reason to strip a page plain.'], src: 'skills/director/SKILL.md §3' },
  'j-critics': { kind: 'agent', title: 'Critics', sub: 'Isolated from the build', detail: ['critic-slop (AI tells), critic-motion, critic-break (worst-case data, zoom), critic-contract, critic-core-task (a cold 390 read), critic-tone, critic-bar (next to two references).', 'A failed bar check buys a craft loop: composition, type, imagery.'], src: 'agents/critic-*.md' },
  'j-self': { kind: 'judge', title: 'Self-judge', sub: 'Solo, fresh context, 1–7', detail: ['A blind judge sees only the page, the request and the core task (cli.mjs judge-brief).', 'Scores on the rater’s scale and names the top three flaws.', 'One polish loop; a flat score stops it, a score that fell is restored, never handed over.'], src: 'agents/judge.md · lanes/new.md 7b' },
  'j-joins': { kind: 'judge', title: 'Joins judge', sub: 'Every stretch below the fold', detail: ['Scores each stretch below the first screen on its own: a page scores at most one above its weakest stretch.', 'Under 4 fails; under 3 is never overridden: rebuilt from section patterns or cut.'], src: 'skills/director/references/compose.md §5' },
};

// ---------- Map 2: how Apollo improves ----------
export const m2 = {
  ring: [
    { id: 'cases', kind: 'store', no: '1', title: 'Two tracks of cases', sub: '8 fixed · fresh creative each round', detail: ['Regression: 8 fixed cases, never edited, Apollo against its own earlier rounds.', 'Creative A/B: fresh cases from a seeded generator (17 artifact types, about 40 odd domains), Apollo against no Apollo.', 'Prompts give facts only; concept and direction are left to the designer.'], src: 'evals/README.md · evals/creative/generate.mjs' },
    { id: 'runs', kind: 'step', no: '2', title: 'Blind runs', sub: 'Both arms, same prompt, unattended', detail: ['run-blind.mjs runs both arms; collect.mjs gathers the pages.', 'Markers only one arm writes are stripped from the judged copies.', 'Run notes that describe a concept stay out of the repository until the owner has rated.'], src: 'evals/run-blind.mjs · collect.mjs' },
    { id: 'prefill', kind: 'judge', no: '3', title: 'Judge pre-fills', sub: 'One fresh judge per case', detail: ['Spawned with no parent context so it can never learn the sides.', 'Looks at 1440, 1024 and 390: opening frames, the full scroll, the core task clicked through.', 'Writes winner, both weak, 1–7 per side, chips, would-ship and a note.'], src: 'evals/SELF-IMPROVING-LOOP.md · agents/judge.md · judge-look.mjs' },
    { id: 'rate', kind: 'human', no: '4', title: 'Owner rates, blind', sub: 'Live pages in one HTML rater', detail: ['One self-contained rater per round: live pages, blind A/B, Space flips, side by side, 1440 / 1024 / 390, a Before view on Fix.', 'Judge values show in blue; the owner keeps or changes them. Only confirmed values count.', 'The export text is pasted back.'], src: 'evals/rater.mjs · evals/rater/app.html' },
    { id: 'score', kind: 'step', no: '5', title: 'Score and ledger', sub: 'Key revealed, judge measured', detail: ['rater.mjs score reveals the key and tallies wins, both weak, ship and means per scale.', 'It also measures the judge against the owner: winner agreement, score error, signed bias, chip overlap.', 'One line per round in evals/ledger/*.jsonl.'], src: 'evals/rater.mjs · evals/ledger/' },
    { id: 'calib', kind: 'judge', no: '6', title: 'Calibrate the judge', sub: 'Owner scores become examples', detail: ['Each rated round becomes evals/judge-calibration/round-N.json, read by every later judge and critic-bar.', 'Bias above +0.75 or more than two missed winners: the misses are named in agents/judge.md.', 'Judge-only rounds need two rated rounds at 85% winners, error ≤ 0.75, bias ≤ +0.5. Not reached yet.'], src: 'evals/SELF-IMPROVING-LOOP.md · evals/lib/judge.mjs' },
    { id: 'fixes', kind: 'step', no: '7', title: 'Fixes and new rules', sub: 'Each miss traced to its cause', detail: ['A miss is traced to a rule, a step, a gate or a missing ability, and fixed there.', 'A blind round runs after each ability milestone, not only at the end.'], src: 'evals/SELF-IMPROVING-LOOP.md · project AGENTS.md' },
    { id: 'tests', kind: 'gate', no: '8', title: 'Tests and privacy', sub: 'Then pushed to a work branch', detail: ['npm test with Chrome, then cli.mjs privacy before every commit.', 'Work goes on a langdock/ branch; never main, never a force-push.'], src: 'AGENTS.md' },
    { id: 'merge', kind: 'human', no: '9', title: 'Owner test-runs it', sub: 'Nothing merges before that', detail: ['Nothing is merged until the owner has test-run it.'], src: 'project AGENTS.md' },
    { id: 'next', kind: 'step', no: '10', title: 'Apollo’s next run', sub: 'Picks from the library, reads principles.md', detail: ['The next version of Apollo builds the next round’s pages.', 'It picks from the library and reads principles.md on every New and Refine.'], src: 'skills/director/references/compose.md' },
  ],
  factory: [
    { id: 'scout', kind: 'store', title: 'Scout queue', sub: 'Gaps first, moves from real jobs', detail: ['patterns scout ranks the queue by coverage gaps.', 'Sources: the owner’s reference list, public galleries (CC0 / MIT only), and signature moves a self-judge gave 5 alone in real jobs.'], src: 'skills/screens/patterns/FACTORY.md §11 · scout-queue.json' },
    { id: 'fbuild', kind: 'agent', title: 'Build to spec', sub: 'In staging, two presets, real material', detail: ['One SPEC.md per pattern: the gap, the move in one sentence, real CC0 material, two contrasting presets, AI-look traps.', 'Scaffolded outside the library so the library stays green.', 'Phone designed, 60 fps at 4× CPU, mounts hidden then shown, reduced motion readable.'], src: 'FACTORY.md §2–4 · scripts/lib/factory-template/' },
    { id: 'fjudge', kind: 'judge', title: 'Verify, then judge', sub: 'Machine checks, fresh judge 1–7', detail: ['patterns verify: validation, the checklist, then per preset mount, opening and scroll in Chrome. All green first.', 'A fresh judge that has not seen the build scores contact sheets at 1440 / 1024 / 390.', 'Its error on patterns is about 0.5 against the owner.'], src: 'FACTORY.md §5–6' },
    { id: 'admit', kind: 'decision', title: 'Auto-admit', sub: 'Generic, surprise and novelty checks', detail: ['Gates, then the generic check (any AI-look signal drops it), the surprise criterion (a 5 needs a named non-default decision), novelty (too close becomes a variant).', 'Thresholds in admit.json: kept at 5+, candidate at 4, dropped below with the reason.'], src: 'FACTORY.md §7 · scripts/lib/admit.mjs' },
    { id: 'lib', kind: 'store', title: 'Pattern library', sub: '15 patterns · 127 slots', detail: ['Admitted patterns are copied in; the index, TAXONOMY.md and principles.md are regenerated.', '11 families, from openings to whole-page skeletons; 20 of 127 slots filled.'], src: 'skills/screens/patterns/' },
    { id: 'princ', kind: 'store', title: 'principles.md', sub: 'Why each move works', detail: ['Every pattern’s principle, its surprise and the generic version it beats.', 'Read on every New and Refine, so Apollo can invent a move when no pattern fits.'], src: 'skills/screens/patterns/principles.md' },
    { id: 'spot', kind: 'human', title: 'Owner spot checks', sub: 'About 5 per batch, in the gallery', detail: ['A seeded sample of about five patterns per batch, judge scores pre-filled in blue.', 'Confirmed scores are written into pattern.json (5+ kept, 4 candidate, below 4 leaves) and into the judge’s calibration.', 'Judge minus owner above 0.5 over three batches raises the thresholds to 6 and 5.'], src: 'FACTORY.md §8–9' },
  ],
};

// ---------- View 3: minutes ----------
export const time = {
  plan: [ // New, closed brief: step done by minute
    ['route', 2], ['read', 7], ['compose', 19], ['build', 28], ['measure', 32], ['judge', 36], ['hand over', 40],
  ],
  rounds: [
    { label: 'Round 10', apollo: 36, range: [25, 43], base: 16, note: 'composition-first, one polish loop' },
    { label: 'Round 9', apollo: 69, base: 25, note: 'polish loops took about 31 min; the judge’s score moved once in 12 loops' },
  ],
};
