// Optional image generation, off by default. A generated picture is a candidate like any other: it goes
// through the same lab checks (size, upscaling, softness, border) and the same fresh-context vision check, and
// it is recorded as `source: generated` with the provider and prompt. Generation never makes the product, a
// person's face or hands, or lettering (imagery.md): the hero-product and portrait slots are refused.
//   APOLLO_IMAGE_PROVIDER   off (default) | openai | command
//   openai:   OPENAI_API_KEY, APOLLO_IMAGE_MODEL (default gpt-image-1)
//   command:  APOLLO_IMAGE_COMMAND, a shell template with {prompt} {out} {width} {height} (any provider's CLI)
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { createHash } from 'node:crypto';

export const GEN_REFUSED_SLOTS = ['hero-product', 'portrait'];
export function genConfig(env = process.env) {
  const provider = String(env.APOLLO_IMAGE_PROVIDER || 'off').toLowerCase();
  if (provider === 'off' || provider === '' || provider === 'none') return { provider: 'off', ok: false, why: 'image generation is off (set APOLLO_IMAGE_PROVIDER=openai with OPENAI_API_KEY, or =command with APOLLO_IMAGE_COMMAND)' };
  if (provider === 'openai') return env.OPENAI_API_KEY ? { provider, ok: true, model: env.APOLLO_IMAGE_MODEL || 'gpt-image-1', key: env.OPENAI_API_KEY } : { provider, ok: false, why: 'APOLLO_IMAGE_PROVIDER=openai needs OPENAI_API_KEY' };
  if (provider === 'command') return env.APOLLO_IMAGE_COMMAND ? { provider, ok: true, command: env.APOLLO_IMAGE_COMMAND } : { provider, ok: false, why: 'APOLLO_IMAGE_PROVIDER=command needs APOLLO_IMAGE_COMMAND (a template with {prompt} {out} {width} {height})' };
  return { provider, ok: false, why: `unknown APOLLO_IMAGE_PROVIDER "${provider}" (off, openai, command)` };
}
const shq = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;
export const fillTemplate = (tpl, v) => tpl.replace(/\{(prompt|out|width|height)\}/g, (_, k) => shq(v[k]));

// A prompt that asks for a photograph, not an illustration, and forbids what generation gets wrong.
export function genPrompt(subject, slot, shot) {
  return `A real documentary photograph: ${subject}. ${shot || ''} Natural light, true colour, sharp focus where it matters, shot on a full-frame camera. No people's faces or hands, no text, letters, logos or watermarks, no frame or border, no illustration or 3D render look.`.replace(/\s+/g, ' ').trim();
}

export async function generate({ subject, slot, shot, out, width = 1536, height = 1024, env = process.env, fetchFn = fetch, run = spawnSync } = {}) {
  if (GEN_REFUSED_SLOTS.includes(slot)) throw new Error(`generation is refused for the ${slot} slot: never generate the product or a person (imagery.md); use a real photo or a 3D render of a real model`);
  const cfg = genConfig(env); if (!cfg.ok) throw new Error(cfg.why);
  const prompt = genPrompt(subject, slot, shot);
  mkdirSync(dirname(out), { recursive: true });
  if (cfg.provider === 'openai') {
    const size = width > height ? '1536x1024' : width < height ? '1024x1536' : '1024x1024';
    const r = await fetchFn('https://api.openai.com/v1/images/generations', { method: 'POST', headers: { authorization: `Bearer ${cfg.key}`, 'content-type': 'application/json' }, body: JSON.stringify({ model: cfg.model, prompt, size, quality: 'high', n: 1 }) });
    if (!r.ok) throw new Error(`openai images: HTTP ${r.status} ${(await r.text()).slice(0, 200)}`);
    const d = await r.json(); const b64 = d.data?.[0]?.b64_json; if (!b64) throw new Error('openai images: no image in the answer');
    writeFileSync(out, Buffer.from(b64, 'base64'));
  } else {
    const p = run('sh', ['-c', fillTemplate(cfg.command, { prompt, out, width, height })], { encoding: 'utf8', timeout: 300000 });
    if (p.status !== 0 || !existsSync(out)) throw new Error(`APOLLO_IMAGE_COMMAND failed (${p.status}): ${(p.stderr || p.stdout || '').slice(0, 300)}`);
  }
  const buf = readFileSync(out);
  return { file: out, buf, prompt, provider: cfg.provider, model: cfg.model || null, id: `gen:${createHash('sha1').update(buf).digest('hex').slice(0, 10)}` };
}
export const genFile = (root, slot) => join(root, '.apollo', 'assets', 'raw', `gen-${slot}-${Date.now()}.png`);
