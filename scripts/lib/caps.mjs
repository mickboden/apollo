// Score caps every Apollo judge applies in code: the blind judge (judge.json), the self-judge (judge-solo.json via
// `polish record --cheap`), the move judge (`move record --cheap`) and critic-bar (`progress bar --cheap`).
//
// Cheap core material (round 10, owner decision): a primitive or "plastic" 3D model, clipart or an icon grid where
// the subject should be shown, faked or stand-in photos, or a recolour that comes out muddy or unnatural caps the page
// at 2, however big the idea. Real, licensed photos with one consistent grade are not cheap (narrowed after the
// round-10 re-score, where one sepia grade over real photos was capped and the owner gave that page 3 and the win). In round 10
// the judge preferred the more ambitious page in both A/B orders on two cases (the kayak that "actually unfolds"
// from a box and a plastic banana; the berth board that "reads like a chart" as a grid of identical icons) and the
// owner preferred the cleaner execution each time: execution beats idea.
export const CHEAP_CORE_CAP = 2;
export const CHEAP_CORE_KINDS = ['primitive 3D model', 'plastic 3D model', 'clipart', 'icon grid', 'faked photo', 'stand-in photo', 'muddy recolour'];

// The judge writes what is cheap in plain words ("hull is a plastic banana, bag a box"); empty, null, false, "no",
// "none" or [] mean nothing is cheap.
export function cheapCoreOf(v) {
  if (v == null || v === false) return '';
  if (Array.isArray(v)) return v.map(cheapCoreOf).filter(Boolean).join('; ');
  if (typeof v === 'object') return cheapCoreOf(v.cheapCore);
  const s = String(v).trim();
  return /^(no|none|false|-|n\/a)?$/i.test(s) ? '' : s;
}

// At an equal score a capped page loses to an uncapped one (execution beats idea): 'A', 'B' or null.
// A side counts as capped when it carries cheap core material, whether or not its score had to come down.
export function uncappedAtEqual(a, b) {
  const ca = !!(a.capped || cheapCoreOf(a.cheapCore)), cb = !!(b.capped || cheapCoreOf(b.cheapCore));
  if (a.score !== b.score || ca === cb) return null;
  return ca ? 'B' : 'A';
}

// { score, capped, cheap }: the score after the cap (unchanged when nothing is cheap or it is already at or under it).
export function capCheapCore(score, cheap) {
  const n = Number(score); const c = cheapCoreOf(cheap);
  if (!c || !(n > CHEAP_CORE_CAP)) return { score: n, capped: false, cheap: c };
  return { score: CHEAP_CORE_CAP, capped: true, cheap: c };
}
