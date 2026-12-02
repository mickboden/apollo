// Stacking profile layers: base → personal → brands (project order) → project. Last layer wins per dial.
import { existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { parseFrontmatter } from './frontmatter.mjs';

const PLUGIN_ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');

export const DIAL_OPTIONS = {
  creativity: [1, 2, 3, 4, 5],
  colour: ['brand-exact', 'neutral-accent', 'two-tone', 'expressive', 'dark-stage'],
  motion: ['still', 'calm', 'expressive', 'showcase'],
  density: ['sparse', 'balanced', 'dense'],
  type: ['system', 'brand', 'editorial'],
  imagery: ['ui-only', 'real-photos', 'stylised', '3d'],
  output: ['mockup', 'prototype', 'production'],
};

// Words people (and the Director) write for a dial value. Round 6: the night-train brief asked for
// "cinematic", the CLI did not know it, fell back to calm and judged a scroll story by calm limits.
// A synonym maps to its value; anything else is an error, never a silent fallback.
export const DIAL_SYNONYMS = {
  motion: {
    cinematic: 'showcase', journey: 'showcase', 'scroll story': 'showcase', 'scroll-story': 'showcase', scrollytelling: 'showcase',
    'scroll-driven': 'showcase', filmic: 'showcase', immersive: 'showcase', theatrical: 'showcase', spectacle: 'showcase',
    lively: 'expressive', playful: 'expressive', springy: 'expressive', bold: 'expressive',
    quiet: 'calm', subtle: 'calm', soft: 'calm', exact: 'calm', none: 'still', static: 'still',
  },
};

// The dial value a written value means: { value } for a known value or a synonym (with `from`), or
// { error } naming the allowed values.
export function normaliseDial(k, v) {
  if (!Object.hasOwn(DIAL_OPTIONS, k)) return { error: `unknown dial ${k} (dials: ${Object.keys(DIAL_OPTIONS).join(', ')})` };
  if (DIAL_OPTIONS[k].includes(v)) return { value: v };
  const key = String(v ?? '').trim().toLowerCase();
  if (DIAL_OPTIONS[k].includes(key)) return { value: key, from: v };
  const syn = DIAL_SYNONYMS[k]?.[key];
  if (syn) return { value: syn, from: v };
  const hints = Object.entries(DIAL_SYNONYMS[k] || {}).filter(([, to]) => to === 'showcase').map(([w]) => w).slice(0, 4);
  return { error: `invalid dial value ${k}: ${v} (allowed: ${DIAL_OPTIONS[k].join(', ')}${hints.length ? `; ${hints.join(', ')} mean showcase` : ''})` };
}

export const BASE_DIALS = Object.freeze({
  creativity: 3, colour: 'neutral-accent', motion: 'calm', density: 'balanced', type: 'brand', imagery: 'real-photos', output: 'prototype',
});

export function profilesRoot(env = process.env) {
  if (env.APOLLO_PROFILES_DIR) return env.APOLLO_PROFILES_DIR;
  return join(env.HOME || homedir(), '.design-profiles');
}

const readLessons = (dir) => {
  const p = join(dir, 'lessons.md');
  if (!existsSync(p)) return [];
  return readFileSync(p, 'utf8').split('\n').filter((l) => l.startsWith('- ')).map((l) => l.slice(2).trim());
};

const asList = (v) => (Array.isArray(v) ? v : v ? [v] : []).map(String);

export function loadContext({ projectDir, root = profilesRoot() } = {}) {
  const notices = [];
  const errors = [];
  const dials = { ...BASE_DIALS };
  const never = new Set();
  let topReference = null;
  const layers = [{ kind: 'base', name: 'base taste', path: join(PLUGIN_ROOT, 'skills/director/references/base-taste.md'), body: 'Base taste: see skills/director/references/base-taste.md.', lessons: [] }];

  const apply = (kind, name, file, dir) => {
    const { data, body, error } = parseFrontmatter(readFileSync(file, 'utf8'));
    if (error) notices.push(`${kind} "${name}": front-matter could not be read (${error}); its dials and never-list were ignored`);
    for (const [k, v] of Object.entries(data.dials && typeof data.dials === 'object' ? data.dials : {})) {
      const n = normaliseDial(k, v);
      if (n.error) { errors.push(`${kind} "${name}": ${n.error}`); continue; }
      if (n.from !== undefined) notices.push(`${kind} "${name}": ${k}: ${n.from} read as ${n.value}`);
      dials[k] = n.value;
    }
    asList(data.never).forEach((n) => never.add(n));
    if (typeof data.topReference === 'string' && data.topReference.trim()) topReference = data.topReference.trim();
    layers.push({ kind, name, path: file, body: body.trim(), lessons: readLessons(dir) });
    return data;
  };

  const personal = join(root, 'personal/profile.md');
  if (existsSync(personal)) apply('personal', 'personal', personal, dirname(personal));
  else notices.push(`no personal profile at ${personal}; using base taste only (create one with: profile init personal)`);

  let project = null;
  const projectFile = projectDir ? join(projectDir, '.design/project.md') : null;
  if (projectFile && existsSync(projectFile)) {
    project = parseFrontmatter(readFileSync(projectFile, 'utf8'));
    for (const b of asList(project.data.brands)) {
      const f = join(root, 'brands', b, 'profile.md');
      if (existsSync(f)) apply('brand', b, f, dirname(f));
      else notices.push(`brand "${b}" not found at ${f}`);
    }
    apply('project', projectDir.split('/').filter(Boolean).pop(), projectFile, dirname(projectFile));
  }
  return { dials, layers, never: [...never], topReference, notices, errors };
}

export function renderContextMarkdown(ctx) {
  const out = ['# Design context', '', 'Layers stack base → personal → brand → project; later layers override earlier ones.', '', '## Dials', ''];
  for (const [k, v] of Object.entries(ctx.dials)) out.push(`- ${k}: ${v}`);
  out.push('', '## Top reference', '', ctx.topReference || '(none set)', '', '## Never-list', '', ctx.never.length ? ctx.never.map((n) => `- ${n}`).join('\n') : '(empty)', '', '## Layers', '');
  for (const l of ctx.layers) {
    out.push(`## ${l.kind}: ${l.name}`, '', l.body || '(empty)', '');
    if (l.lessons.length) out.push('Lessons:', ...l.lessons.slice(-20).map((x) => `- ${x}`), '');
  }
  if (ctx.errors?.length) out.push('## Errors', '', ...ctx.errors.map((n) => `- ${n}`), '');
  if (ctx.notices.length) out.push('## Notices', '', ...ctx.notices.map((n) => `- ${n}`), '');
  return out.join('\n');
}
