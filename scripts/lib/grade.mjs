// One grade for a page's photographs: measure each photo, choose a target from the set and a look, and build
// one colour lookup table (LUT) per photo that moves it toward the target. A set picked from several archives
// reads as collected (one warm, one cool, one saturated); the same light and the same tone curve make it read
// as shot for the page. This is a subtle, shared treatment, not recolouring: white balance moves at most
// MAX_SHIFT in a*/b*, saturation at most ±20 %, and the tone curve keeps the subject's own light.
// Pure: the LUT is built here (testable in Node) and applied in the browser (imagelab.mjs).

// ---- colour math (sRGB D65 <-> CIELAB) ----
const toLin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toSrgb = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
const fLab = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
const fInv = (t) => (t ** 3 > 216 / 24389 ? t ** 3 : (116 * t - 16) / (24389 / 27));
export function rgbToLab([r, g, b]) {
  const R = toLin(r), G = toLin(g), B = toLin(b);
  const X = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047, Y = 0.2126 * R + 0.7152 * G + 0.0722 * B, Z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  const fx = fLab(X), fy = fLab(Y), fz = fLab(Z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}
export function labToRgb([L, a, b]) {
  const fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200;
  const X = fInv(fx) * 0.95047, Y = fInv(fy), Z = fInv(fz) * 1.08883;
  const R = 3.2406 * X - 1.5372 * Y - 0.4986 * Z, G = -0.9689 * X + 1.8758 * Y + 0.0415 * Z, B = 0.0557 * X - 0.204 * Y + 1.057 * Z;
  return [toSrgb(R), toSrgb(G), toSrgb(B)];
}
const inGamut = (rgb) => rgb.every((v) => v >= -1e-4 && v <= 1 + 1e-4);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); const n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : 0; };

// ---- looks: one shared treatment on top of the matching ----
// black/white: where the darkest 2 % and brightest 2 % of each photo land (L*); contrast: S-curve strength;
// sat: chroma multiplier; warmth: b* added everywhere; shadows/highlights: [a*, b*] split tone.
export const LOOKS = {
  natural: { black: 3, white: 97, contrast: 0.08, sat: 1, warmth: 0, shadows: [0, 0], highlights: [0, 0], why: 'matched white balance, saturation and tone; no visible treatment' },
  warm: { black: 5, white: 96, contrast: 0.1, sat: 0.94, warmth: 2.5, shadows: [-0.5, -2], highlights: [1, 4], why: 'late-sun warmth in the highlights, slightly cooler shadows, a touch less saturation (film-like)' },
  cool: { black: 4, white: 97, contrast: 0.1, sat: 0.9, warmth: -2.5, shadows: [-1, -3], highlights: [0, -1], why: 'clean daylight, cool shadows, restrained saturation (Nordic, technical)' },
  matte: { black: 10, white: 94, contrast: 0.03, sat: 0.84, warmth: 1, shadows: [0, 0], highlights: [0, 1.5], why: 'lifted blacks, soft highlights, quiet colour (editorial, print-like)' },
  mono: { black: 4, white: 96, contrast: 0.14, sat: 0, warmth: 0, shadows: [0, 0], highlights: [0, 0], tone: [0.6, 3], why: 'black and white with a faint warm paper tone; only when the direction is monochrome' },
};
export const MAX_SHIFT = 7; // a*/b* units: white balance moves at most this far toward the set
export const STRENGTH = 0.65; // share of the gap to the target that the matching closes

// stats per photo (imagelab.analyse): { L2, L50, L98, a, b, C }  (percentiles of L*, mean a*, b*, chroma)
export function gradeTarget(stats, { look = 'natural' } = {}) {
  if (!LOOKS[look]) throw new Error(`unknown look "${look}" (${Object.keys(LOOKS).join(', ')})`);
  const L = LOOKS[look];
  // Neutral pull: a set's median cast is the target, pulled a third of the way toward neutral, so one very
  // warm photo does not drag the others into its cast.
  return { look, a: median(stats.map((s) => s.a)) * 0.66, b: median(stats.map((s) => s.b)) * 0.66, C: clamp(median(stats.map((s) => s.C)), 8, 32), L50: median(stats.map((s) => s.L50)), ...L };
}

// Parameters for one photo: how far its white balance, saturation and tone move.
export function gradeParams(s, t, { strength = STRENGTH } = {}) {
  const cap = (v) => clamp(v, -MAX_SHIFT, MAX_SHIFT);
  const da = cap((t.a - s.a) * strength), db = cap((t.b - s.b) * strength);
  const satMatch = s.C > 1 ? clamp((t.C / s.C) ** (0.7 * strength / 0.65), 0.8, 1.2) : 1;
  // Midtone: move the median L* halfway (by strength) to the set's median, at most 8 units.
  const mid = clamp((t.L50 - s.L50) * strength * 0.5, -8, 8);
  return { da: +da.toFixed(2), db: +db.toFixed(2), sat: +(satMatch * t.sat).toFixed(3), black: s.L2, white: s.L98, tBlack: t.black, tWhite: t.white, mid: +mid.toFixed(2), L50: s.L50, contrast: t.contrast, warmth: t.warmth, shadows: t.shadows, highlights: t.highlights, tone: t.tone || null, mono: t.sat === 0 };
}

// L* through the tone curve: levels (black/white points), a midtone shift that fades at the ends, an S-curve.
export function toneL(L, p) {
  const span = Math.max(10, p.white - p.black);
  // Levels only pull the ends in as far as the look asks; never stretch a soft photo by more than 25 %.
  const gain = clamp((p.tWhite - p.tBlack) / span, 0.8, 1.25);
  let y = p.tBlack + (L - p.black) * gain;
  const x0 = clamp(y / 100, 0, 1);
  y += p.mid * 4 * x0 * (1 - x0);
  let x = clamp(y / 100, 0, 1);
  x = x - p.contrast * Math.sin(2 * Math.PI * x) / (2 * Math.PI);
  return clamp(x * 100, 0, 100);
}

export function gradeLab([L, a, b], p) {
  const L2 = toneL(L, p);
  const w = L2 / 100;
  let A, B;
  if (p.mono) { A = p.tone ? p.tone[0] : 0; B = p.tone ? p.tone[1] * (0.3 + 0.7 * w) : 0; }
  else {
    // White balance applies fully in the midtones and fades toward pure black and white (they stay neutral).
    const wb = Math.min(1, 4 * w * (1 - w) + 0.25);
    A = (a + p.da * wb) * p.sat; B = (b + (p.db + p.warmth) * wb) * p.sat;
    const ws = (1 - w) ** 2, wh = w ** 2;
    A += p.shadows[0] * ws + p.highlights[0] * wh; B += p.shadows[1] * ws + p.highlights[1] * wh;
  }
  return [L2, A, B];
}

// Bring an out-of-gamut colour back: a small overshoot (the tone curve lifting a saturated colour past the
// gamut edge) is clipped, which keeps its saturation; a large one lowers chroma (keeps lightness and hue).
function toGamut(lab) {
  let rgb = labToRgb(lab); if (inGamut(rgb)) return rgb;
  if (Math.max(-Math.min(...rgb), Math.max(...rgb) - 1) <= 0.25) return rgb.map((v) => clamp(v, 0, 1));
  let lo = 0, hi = 1;
  for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; const c = labToRgb([lab[0], lab[1] * m, lab[2] * m]); if (inGamut(c)) lo = m; else hi = m; }
  rgb = labToRgb([lab[0], lab[1] * lo, lab[2] * lo]);
  return rgb.map((v) => clamp(v, 0, 1));
}

// A size³ LUT (R fastest), values 0..255, for the browser to apply with trilinear interpolation.
export const LUT_SIZE = 33;
export function buildLut(p, size = LUT_SIZE) {
  const out = new Uint8Array(size ** 3 * 3); let o = 0;
  for (let bi = 0; bi < size; bi++) for (let gi = 0; gi < size; gi++) for (let ri = 0; ri < size; ri++) {
    const rgb = toGamut(gradeLab(rgbToLab([ri / (size - 1), gi / (size - 1), bi / (size - 1)]), p));
    out[o++] = Math.round(rgb[0] * 255); out[o++] = Math.round(rgb[1] * 255); out[o++] = Math.round(rgb[2] * 255);
  }
  return out;
}

// Spread of a set (the numbers imagery's mixed-grade reads): max − min of mean b* and of mean C*.
export function spread(stats) {
  const r = (k) => { const v = stats.map((s) => s[k]); return v.length ? +(Math.max(...v) - Math.min(...v)).toFixed(1) : 0; };
  return { b: r('b'), C: r('C'), a: r('a'), L50: r('L50') };
}

// Predicted stats after grading (mean shift and chroma scale; the browser re-measures the real result).
export function predict(s, p) {
  if (p.mono) return { ...s, a: p.tone ? p.tone[0] : 0, b: p.tone ? p.tone[1] * 0.65 : 0, C: p.tone ? Math.hypot(...p.tone) * 0.7 : 0, L50: toneL(s.L50, p) };
  return { ...s, a: (s.a + p.da) * p.sat, b: (s.b + p.db + p.warmth) * p.sat, C: s.C * p.sat, L50: toneL(s.L50, p) };
}
