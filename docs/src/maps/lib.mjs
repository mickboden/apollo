export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// inline markup: `code` -> mono, **b** -> strong, _i_ -> serif italic, [[blue]] -> judge blue, {{v}} -> vermilion
export function rich(s) {
  let out = '';
  const re = /`([^`]+)`|\*\*([^*]+)\*\*|\[\[([^\]]+)\]\]|\{\{([^}]+)\}\}|__([^_]+)__/g;
  let last = 0, m;
  while ((m = re.exec(s))) {
    out += esc(s.slice(last, m.index));
    if (m[1]) out += `<tspan class="m">${esc(m[1])}</tspan>`;
    else if (m[2]) out += `<tspan class="b">${esc(m[2])}</tspan>`;
    else if (m[3]) out += `<tspan class="blue">${esc(m[3])}</tspan>`;
    else if (m[4]) out += `<tspan class="verm">${esc(m[4])}</tspan>`;
    else if (m[5]) out += `<tspan class="it">${esc(m[5])}</tspan>`;
    last = re.lastIndex;
  }
  return out + esc(s.slice(last));
}
export const text = (x, y, s, cls = '', attrs = '') => `<text x="${x}" y="${y}" class="${cls}" ${attrs}>${rich(s)}</text>`;
export function lines(x, y, arr, cls, lh) {
  return `<text class="${cls}" x="${x}" y="${y}">${arr.map((l, i) => `<tspan x="${x}" ${i ? `dy="${lh}"` : ''}>${rich(l) || ' '}</tspan>`).join('')}</text>`;
}
export const line = (x1, y1, x2, y2, cls = 'rule') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${cls}"/>`;
export const path = (d, cls = 'rule', extra = '') => `<path d="${d}" class="${cls}" ${extra}/>`;
// small markers
export const diamond = (x, y, r = 4.2, cls = 'mk-blue') => `<path d="M${x} ${y - r}L${x + r} ${y}L${x} ${y + r}L${x - r} ${y}Z" class="${cls}"/>`;
export const dot = (x, y, r = 4, cls = 'mk-verm') => `<circle cx="${x}" cy="${y}" r="${r}" class="${cls}"/>`;
export const ring = (x, y, r = 4, cls = 'mk-verm-o') => `<circle cx="${x}" cy="${y}" r="${r}" class="${cls}"/>`;
// arrowhead chevron pointing in direction (dx,dy) at point x,y
export function chev(x, y, dir = 'r', cls = 'chev', s = 5) {
  const d = { r: `M${x - s} ${y - s}L${x} ${y}L${x - s} ${y + s}`, l: `M${x + s} ${y - s}L${x} ${y}L${x + s} ${y + s}`, d: `M${x - s} ${y - s}L${x} ${y}L${x + s} ${y - s}`, u: `M${x - s} ${y + s}L${x} ${y}L${x + s} ${y + s}` }[dir];
  return `<path d="${d}" class="${cls}"/>`;
}
export function tag(x, y, label, cls = 'tag') {
  const w = label.length * 6.3 + 12;
  return `<g class="${cls}"><rect x="${x}" y="${y - 10}" width="${w}" height="15" rx="7.5"/><text x="${x + w / 2}" y="${y + 1}" text-anchor="middle">${esc(label)}</text></g>`;
}
export const tagW = (label) => label.length * 6.3 + 12;
