# autocolor

A small, client-only palette generator. It builds palettes of two to sixteen colours either from a learned statistical prior trained on an internal palette corpus, or from classic colour harmonies, and lets you lock, reorder, edit, and copy the result.

## How Auto works

Auto no longer looks up a palette at runtime. Instead:

1. **Offline training** mines an internal, non-distributed palette corpus
   (`CASSETTE_PATH` or a gitignored `data-local/cassette.json`) for compact
   statistical motifs — hue-family count and spacing, tonal ladder, neutral
   placement, chroma-by-lightness, hue co-occurrence — and commits them as
   `src/lib/data/prior.json`.
2. **Runtime generation** samples a _recipe_ from that prior (how many hue
   families, how many neutrals, which tones), instantiates colours in Oklch, and
   runs a short simulated-annealing repair pass against the prior plus a
   CIEDE2000 separation term.

The training corpus never ships to the browser; only the small prior does. A set
novelty rate (8%) widens the recipe so the generator is not a strict
interpolation of the training data.

Set `AUTO_NOVELTY` in `src/lib/generate/auto/tuning.ts` to change the novelty rate.

## Stack

- SvelteKit 3 with Svelte 5 runes
- TypeScript (strict)
- Tailwind CSS 4
- Paraglide JS for translations
- bits-ui for accessible primitives
- Vitest for tests
- `@sveltejs/adapter-static` for static output

## Getting started

```sh
pnpm install
pnpm dev
```

Open the printed local URL. The app runs entirely in the browser; there is no server-side state.

## Scripts

```sh
pnpm dev       # development server
pnpm build     # production build into build/
pnpm preview   # preview the production build
pnpm generate  # compile messages into generated Paraglide modules
pnpm check     # generate, sync, and run Svelte/TypeScript diagnostics
pnpm lint      # Prettier and ESLint checks
pnpm format    # format the repository
pnpm test      # Vitest node and browser component tests
pnpm test:e2e  # build once for the root path, then Playwright E2E
pnpm test:e2e:base # build once for /autocolor, then the base-path smoke test
pnpm prior     # rebuild src/lib/data/prior.json from the local training corpus
pnpm check:prior # verify the prior matches the local corpus (skipped if absent)
pnpm eval:prior # held-out fidelity report in evaluation/report.html
```

## Verification

Use one profile for the final gate on the candidate being landed:

```sh
pnpm verify -- --profile code     # check, lint, Vitest
pnpm verify -- --profile ui       # above, build, full root E2E and base-path smoke
pnpm verify -- --profile hosting  # above with full base-path E2E
```

Add `--prior` to include `pnpm check:prior` and `--base <ref>` to record the
comparison base (defaults to `redesign`). The command fails fast, prints one
status line per gate with the full log path, and writes a JSON manifest under
`/tmp/opencode/verify/` recording the commit, Git tree, base, worktree state,
profile, environment and results. Use focused tests while iterating and the
applicable profile once on the candidate you are landing.

## Deploying to GitHub Pages

The project builds to a static site. Set `BASE_PATH` to the repository path when the site is served from a project page:

```sh
BASE_PATH=/autocolor pnpm build
```

Leave `BASE_PATH` unset for a user or custom-domain site served from `/`. The included GitHub Actions workflow sets `BASE_PATH` from the repository name automatically.

## Project layout

```text
src/lib/color/          colour conversions, CIEDE2000, picker, contrast, names
src/lib/generate/       seeded RNG, statistics, Auto and harmony generation
src/lib/palette/        palette-level structural metrics and operations
src/lib/state/          persisted state, theme, overlay and surface context
src/lib/ui/             geometry, motion, controls and dropdown mechanics
src/lib/browser/        clipboard, download and keyboard shortcuts
src/lib/data/prior.json learned statistical prior (generated)
data-local/             private training corpus (gitignored, not distributed)
src/lib/components/     UI components
src/lib/paraglide/      generated message functions and runtime
src/routes/+page.svelte app state, persistence, shortcuts
tests/                  Vitest specs (run by pnpm test)
e2e/                    Playwright end-to-end and visual specs
scripts/                verification runner, offline prior trainer and evaluation
messages/               translation files (en, pt, fr)
```

## Keyboard shortcuts

- `Space` — generate a new palette
- `1`–`9` — toggle the lock on that swatch
- `L` — lock every swatch
- `U` — unlock every swatch
- `Escape` — close the open menu, editor, or tooltip
