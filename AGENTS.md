# AGENTS.md

This file is the operating guide for anyone (human or agent) changing **autocolor**. Follow it unless a direct instruction says otherwise.

## What autocolor is

autocolor is a client-only palette generator built with SvelteKit. A palette has between 2 and 16 colours. A palette can be generated in two ways:

- **Auto** samples a curated-feel palette from a statistical prior (`src/lib/prior.json`) that was mined offline from the training cassette (`src/lib/cassette.json`). It samples a _recipe_ (hue families, neutrals, tonal ladder) then repairs the colours with simulated annealing against the prior plus a CIEDE2000 separation term. When some swatches are locked, the recipe and repair condition on them; locks are never mutated. No cassette ships at runtime.
- **Harmony methods** derive colours from a locked anchor or a random starting colour by varying hue, saturation, and value. The methods are Monochromatic, Analogous, Complementary, Split Complementary, Triadic, Tetradic, and Square.

Users can lock individual swatches, add a Lab-midpoint colour between two swatches, remove a swatch, drag to reorder, edit a colour in HSV/hex, copy a hex value, and export the palette as `palette.txt`. State lives in `localStorage` under `autocolor.state.v1`.

## Redesign roadmap

`REDESIGN_ROADMAP.md` is the source of truth for redesign work. Always read it before redesign work, work one requested step at a time, and update it after every step with status, decisions, and verification. The roadmap covers the Figma visual system, design tokens, component kit, state migration, and feature phases; current AGENTS visual-language notes remain valid only where the roadmap has not replaced them yet.

## Stack and constraints

- SvelteKit 3, Svelte 5 runes, TypeScript in strict mode.
- Tailwind CSS 4. Use utility classes for all layout and styling.
- Paraglide JS for every user-facing string.
- bits-ui for menus, popovers, sliders, and tooltips.
- Static output through `@sveltejs/adapter-static`; the app must work on GitHub Pages.
- The project is always named **autocolor**.

## Non-negotiable rules

### Styling

- Use Tailwind utilities first. Do not add component `<style>` blocks.
- Put reusable class strings in `src/lib/ui.ts` rather than repeating long lists.
- Put design tokens (colours, radii, shadows, fonts) in the `@theme` block in `src/routes/layout.css`. Use those tokens (`bg-panel`, `text-ink`, `shadow-md`, etc.) instead of raw hex values when a token exists.
- Keep the existing visual language: white surfaces, a near-black ink, a blue accent, 2px palette gaps, and compact controls. Match the current look rather than restyling.
- Do not introduce a CSS framework or component library beyond Tailwind and bits-ui.

### Text and translations

- Never hard-code user-facing text in a component. Import `m` from `#lib/paraglide/messages.js` and call a message function.
- Add every new key to **all** locale files in `messages/` (`en.json`, `pt.json`, `fr.json`). Keep parameter names identical across locales.
- English is the base locale. Keep `project.inlang/settings.json` and the Paraglide strategy intact unless the hosting story changes.
- SvelteKit 3 has no `$lib` alias. Import project modules through `#lib/...`; the mapping lives in `package.json` and `tsconfig.json`.
- Set `document.documentElement.lang` when the active locale changes; the layout already does this on mount.

### TypeScript

- All application code in `src/` is TypeScript. Do not add `.js` source files.
- Avoid `any`. Prefer explicit domain types from `src/lib/color.ts` (`Hex`, `Rgb`, `Hsv`, `Lab`) and `src/lib/generator.ts` (`Method`, `Tuning`).
- Keep `pnpm check` clean.

### Components and interaction

- Use bits-ui for interactive primitives: `DropdownMenu` for the method menu, `Popover` for the colour editor, `Slider` for palette size, and `Tooltip` for icon buttons.
- Keep icon-only controls labelled with `aria-label` and, where relevant, `aria-pressed`.
- Preserve keyboard behaviour: `Space` generates, `1`–`9` toggle locks, `L` locks all, `U` unlocks all, and `Escape` closes overlays. Do not trigger shortcuts while typing in an input, textarea, select, contenteditable, menu, or dialog.
- Drag and drop uses the native HTML5 API with `text/plain` indices. Keep a non-drag path for every action (buttons and keyboard).

### Hosting

- The site is static. Do not add server-only load functions, form actions, `hooks.server.ts`, or anything that requires a Node server.
- `src/routes/+layout.ts` sets `prerender = true` and `ssr = false`. Keep the app client-rendered so it can be served from any static host.
- GitHub Pages project sites live under `/<repo>/`. Build with `BASE_PATH=/<repo>`; the Vite config applies it through `paths.base`. Do not hard-code asset or link paths that ignore `base`.
- The deploy workflow is `.github/workflows/deploy.yml`. Keep `build/` as the artifact directory.

## Architecture map

| Path                                    | Responsibility                                                                            |
| --------------------------------------- | ----------------------------------------------------------------------------------------- |
| `src/lib/color.ts`                      | Hex/RGB/HSV/Lab/Oklab conversions, CIEDE2000 distance, mix, luminance, gamut mapping      |
| `src/lib/stats.ts`                      | Seeded PRNG (mulberry32), Gaussian/Gamma/Dirichlet samplers, quantiles                    |
| `src/lib/palette.ts`                    | Palette-level structural metrics (hue families, neutrals, tonal range, separation)        |
| `src/lib/generator.ts`                  | Method constants, tuning defaults, Auto dispatch, harmony generation                      |
| `src/lib/auto/`                         | Runtime Auto generator: prior loader, recipe sampler, energy, annealing, tuning, defaults |
| `src/lib/prior.json`                    | Learned statistical prior (generated by `pnpm prior`)                                     |
| `src/lib/cassette.ts`                   | Typed import of the training corpus (script/test-only)                                    |
| `tests/`                                | Vitest specs for colour, stats, palette, generator, and Auto (`#lib` imports)             |
| `src/lib/cassette.json`                 | Training source palettes (rows of hex strings)                                            |
| `src/lib/methods.ts`                    | Translated method labels and menu hints                                                   |
| `src/lib/ui.ts`                         | Shared Tailwind class strings                                                             |
| `src/lib/components/Topbar.svelte`      | Brand, method menu, Generate button                                                       |
| `src/lib/components/Swatch.svelte`      | One colour column, tool stack, drag/drop, add bubble, editor anchor                       |
| `src/lib/components/ColorEditor.svelte` | SV pad, hue bar, hex input, preview, readout                                              |
| `src/lib/components/Bottombar.svelte`   | Palette size slider, lock/unlock/export, status line                                      |
| `src/lib/components/ToolButton.svelte`  | Tooltip-wrapped icon button                                                               |
| `src/lib/components/Icon.svelte`        | Inline SVG icon set                                                                       |
| `src/lib/icons.ts`                      | Name union for the icon set                                                               |
| `src/routes/layout.css`                 | Tailwind import and `@theme` design tokens                                                |
| `src/routes/+page.svelte`               | Palette state, persistence, generation, copy/export, shortcuts                            |
| `scripts/build-prior.ts`                | CLI: rebuild `src/lib/prior.json` from the training cassette                              |
| `scripts/evaluate-prior.ts`             | CLI: held-out fidelity report in `evaluation/report.html`                                 |

## Behaviour details to preserve

- Generation must not mutate locked swatches. `generate()` returns the same slots it receives, with free slots filled.
- Auto samples from the bundled prior (`src/lib/prior.json`); with locks it conditions the recipe and repair on them. Auto does not require a cassette.
- Harmony methods keep their existing hue-offset behaviour.
- The cassette is a training corpus only. It must not appear in the runtime import graph or in `build/`.
- Adding a colour inserts the Lab midpoint (`mixHex(left, right, 0.5)`) and is capped at 16 slots. Removing is blocked at 2 slots.
- Reordering moves the colour and its lock together.
- Copy uses the Clipboard API with a legacy `execCommand` fallback. Hex values are copied uppercase with a leading `#`.
- Export downloads newline-separated uppercase hex values as `palette.txt`.
- Status messages clear their error styling after four seconds but keep the text visible.
- Respect `prefers-reduced-motion`; transitions are disabled globally.

## Commands

Run from the repository root with pnpm:

```sh
pnpm dev
pnpm check
pnpm lint
pnpm format
pnpm test
pnpm build
pnpm prior        # rebuild src/lib/prior.json from the training cassette
pnpm check:prior  # fail if the committed prior is stale
pnpm eval:prior   # held-out fidelity report in evaluation/report.html
```

Before considering work finished, run `pnpm check`, `pnpm lint`, and `pnpm build`. If you change colour math or generation, add or update a Vitest test. If you change the cassette or the trainer, run `pnpm prior` and commit the refreshed `src/lib/prior.json`.

## Commits

Use Conventional Commits only. Examples:

```text
feat: add keyboard palette size controls
fix: keep locks aligned when removing a swatch
chore: refresh dependencies
docs: explain GitHub Pages base path
```

Keep commits focused. Do not mix formatting-only changes with behaviour changes when you can avoid it.
