// Score caps every Apollo judge applies in code: the blind judge (judge.json), the self-judge (judge-solo.json via
// `polish record --cheap`), the move judge (`move record --cheap`) and critic-bar (`progress bar --cheap`).
//
// Cheap core material (round 10, owner decision): a primitive or "plastic" 3D model, clipart or an icon grid where
// the subject should be shown, or faked or recoloured photos caps the page at 2, however big the idea. In round 10
// the judge preferred the more ambitious page in both A/B orders on two cases (the kayak that "actually unfolds"
// from a box and a plastic banana; the berth board that "reads like a chart" as a grid of identical icons) and the
// owner preferred the cleaner execution each time: execution beats idea.
export const CHEAP_CORE_CAP = 2;
export const CHEAP_CORE_KINDS = ['primitive 3D model', 'plastic 3D model', 'clipart', 'icon grid', 'faked photo', 'recoloured photo'];

// The judge writes what is cheap in plain words ("hull is a plastic banana, bag a box"); empty, null, false, "no",
// "none" or [] mean nothing is cheap.
export function cheapCoreOf(v) {
  if (v == null || v === false) return '';
  if (Array.isArray(v)) return v.map(cheapCoreOf).filter(Boolean).join('; ');
  if (typeof v === 'object') return cheapCoreOf(v.cheapCore);
  const s = String(v).trim();
  return /^(no|none|false|-|n\/a)?$/i.test(s) ? '' : s;
}

// { score, capped, cheap }: the score after the cap (unchanged when nothing is cheap or it is already at or under it).
export function capCheapCore(score, cheap) {
  const n = Number(score); const c = cheapCoreOf(cheap);
  if (!c || !(n > CHEAP_CORE_CAP)) return { score: n, capped: false, cheap: c };
  return { score: CHEAP_CORE_CAP, capped: true, cheap: c };
}
