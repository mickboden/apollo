# Apollo

An all-in-one design plugin for Claude Code. One user-facing skill (the Director) reads a design request, picks a lane (Tweak, Refine, New, Explore, Fix, Review, Replicate), briefs specialist agents with the user's stacked taste profile, and only hands over work that passed measured gates (slop lint + critic, render matrix, motion measurement, break, contract).

## Folder map

| Path | What it is |
|---|---|
| `.claude-plugin/` | Plugin manifest and a one-plugin local marketplace for installing |
| `skills/director/` | The entry skill and its references (base taste, slop list, motion standard, lanes…) |
| `skills/screens/` | Screens core, a modified fork of Impeccable 4.7.0 (Apache-2.0) |
| `skills/screens/patterns/` | The pattern library: one folder per pattern (demo.html, pattern.css, pattern.js, assets/, README.md, pattern.json); `cli.mjs patterns`, `scripts/lib/patterns.mjs` |
| `agents/` | Specialist and critic agents (including `blender`, the Blender specialist, and `critic-3d`, the 3D vision critic) |
| `scripts/cli.mjs` | Zero-dependency Node CLI (`--help` lists all). Run state: doctor, progress, context, profile, project, learn, migrate, locate, privacy. Direction and compose: bar, direction, style, variety, palette, assets, patterns (pick, offer, add, gate), move (the signature move, built first and judged alone). Gates: gates (the lane's gates in parallel), lint, render, motion, mount, scroll, first-screen, density, finish, flow, imagery, change, handmade, scenes, signature. Judging: polish (best of 3, judged polish loops, restore, verify), joins (every stretch below the first screen, judged). 3D: blender (doctor, render, sequence, export, check, install, mcp). Boards: board, eval-deck |
| `scripts/lib/` | One module per command (`commands/<name>.mjs`) and the shared libraries: `progress.mjs` (run state, gates, move and joins records, verify), `polish.mjs`, `patterns.mjs`, `timebudget.mjs`, `cdp.mjs` (Chrome), `blender.mjs` (find and run Blender, encode, budgets), `render3d.mjs` (the 3D gate's pixel metrics) |
| `scripts/blender/` | The Blender side: `run.py` (headless runner: stills, resumable sequences, GLB), `apollo_bpy/` (render settings and budgets, geometry, PBR materials, lighting presets, camera, animation, bake + GLB export), `examples/` (scene files: folding kayak, ceramic lamp); see `skills/director/references/blender.md` |
| `board/` | Local rating board (♥ / ✕ / 1–5 / note) |
| `evals/` | Fixed regression cases (`claude plugin eval` + blind rounds), the creative case generator (`evals/creative/`), the blind HTML rater (`evals/rater.mjs`), the pattern gallery (`evals/pattern-gallery.mjs`), static A/B sheets and the results ledger (`evals/ledger/`); see `evals/README.md` |
| `profiles/example/` | A fictional public sample profile |

## Run

- Tests: `npm test` (= `node --test "test/**/*.test.mjs"`) (Node ≥22; Chrome tests skip when Chrome is missing)
- CLI help: `node scripts/cli.mjs --help`

## Rules

- **Privacy:** no private names, companies, emails, private URLs or home paths in package files. Private profiles live in `~/.design-profiles/` (or `$APOLLO_PROFILES_DIR`). Run `node scripts/cli.mjs privacy .` before any publish.
- **Licences:** never copy text from unlicensed skills; write our own words. Impeccable-derived files keep the NOTICE.
- Run `npm test` and `node scripts/cli.mjs privacy .` before every commit.
