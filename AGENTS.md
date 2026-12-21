# AGENTS.md

This file is the operating guide for anyone (human or agent) changing **autocolor**. Follow it unless a direct instruction says otherwise.

## What autocolor is

autocolor is a client-only palette generator built with SvelteKit. A palette has between 2 and 16 colours. A palette can be generated in two ways:

- **Auto** samples a curated-feel palette from a statistical prior (`src/lib/prior.json`) that was mined offline from the training cassette (`src/lib/cassette.json`). It samples a _recipe_ (hue families, neutrals, tonal ladder) then repairs the colours with simulated annealing against the prior plus a CIEDE2000 separation term. When some swatches are locked, the recipe and repair condition on them; locks are never mutated. No cassette ships at runtime.
- **Harmony methods** derive colours from a locked anchor or a random starting colour by varying hue, saturation, and value. The methods are Monochromatic, Analogous, Complementary, Split Complementary, Triadic, Tetradic, and Square.

Users can lock individual swatches, add a Lab-midpoint colour between two swatches, remove a swatch, drag to reorder, edit a colour in HSV/hex, copy a hex value, and export the palette as `palette.txt`. State lives in `localStorage` under `autocolor.state.v2` (legacy `autocolor.state.v1` is migrated on load).

## Redesign roadmap

`REDESIGN_ROADMAP.md` is the source of truth for redesign work. Always read it before redesign work, work one requested step at a time, and update it after every step with status, decisions, and verification. The roadmap covers the Figma visual system, design tokens, component kit, state migration, and feature phases; current AGENTS visual-language notes remain valid only where the roadmap has not replaced them yet.

## Stack and constraints

- SvelteKit 3, Svelte 5 runes, TypeScript in strict mode.
- Tailwind CSS 4 for layout, spacing, sizing, typography, grid, and simple state variants. Plain CSS (no Sass or other preprocessor) for design tokens and material recipes.
- Paraglide JS for every user-facing string.
- **Culori** (`culori`, tree-shaken `culori/fn` mode registrations) is the colour engine; trust its colour science. CMYK is a small custom converter (see roadmap).
- Editable numeric inputs use `inputmode="numeric"` (mobile numeric keypad); digits only, leading `-` for signed ranges only.
- bits-ui for menus, popovers, sliders, dialogs, and tooltips.
- Lucide Svelte (`@lucide/svelte`) icons, imported per icon directly from `@lucide/svelte/icons/<name>`.
- Static output through `@sveltejs/adapter-static`; the app must work on GitHub Pages.
- The project is always named **autocolor**.

## Non-negotiable rules

### Styling

- Use Tailwind utilities for layout, spacing, sizing, typography, grid, and simple state variants in markup.
- Material recipes (glass fills, strokes/shine, blur, shadows, ink, hover/disabled/transition wiring) live in CSS, keyed by a semantic class and `data-*` attributes (e.g. `.material-trigger[data-variant='glass']`). Never express material recipes as `[--material-*:...]` arbitrary-property strings in TypeScript.
- Design tokens live in `src/lib/styles/tokens.css` (the `:root`/theme/overlay blocks, `@theme` and `@property` declarations); material recipes live in `src/lib/styles/materials.css`; motion keyframes and `motion-*` utilities live in `src/lib/styles/motion.css`; `src/routes/layout.css` imports them and keeps base/global rules only. Use those tokens instead of raw hex values when a token exists; never invent per-component glass values.
- Stateful variant selection (open/closed, hover, disabled, size, tone, variant) is driven by `data-*` attributes set in the component and styled in CSS. Do not map boolean state to class strings in TypeScript (e.g. `open ? inClass : outClass`) — pass `data-state`/`data-open` and let CSS pick the rule.
- `src/lib/ui.ts` holds only `cn()` (class-name joining) and a small number of layout-only constants. No material recipes, no legacy aliases, no dead exports.
- Component `<style>` blocks are allowed for genuinely bespoke, self-contained visuals (e.g. the SV colour pad, swatch silhouette). Keep them scoped, small, and free of user-facing side effects.
- The visual system is defined by `REDESIGN_ROADMAP.md` and its Figma Style tokens (light/dark app themes, swatch-overlay tone, glass materials, 8px palette gaps). The old "white surfaces, blue accent, 2px gaps" look is superseded.
- Do not introduce a CSS framework, preprocessor, or component library beyond Tailwind and bits-ui.
- **Semantic recipe classes in `materials.css` must stay inside `@layer components`.** Unlayered CSS wins over Tailwind's `@layer utilities` regardless of specificity, so an unlayered `.material-dialog { @apply material; }` silently overrides `fixed`/layout utilities on the same element (this hid the dialog content behind its overlay in Step 1.1a). Utilities must keep winning on the element, exactly as they did when recipes were Tailwind class strings.
- **Never repurpose a `data-*` attribute owned by bits-ui.** bits-ui `RadioItem` owns `data-state` for checked/unchecked; writing open/closed into it broke both checked state and the shared `material` hover/open selector (every row lit up as hovered). Use a distinct attribute (`data-open`) for motion on a bits-ui element. Check the bits-ui state source before assigning `data-state`/`data-open`/`data-checked`.
- **A refactor must preserve the old rendered result.** When moving Tailwind recipes from `ui.ts` to CSS, changing `data-*` motion wiring, or moving a component, diff against the pre-refactor code (`git show <ref>:path`) and the Figma frame — keep the same element structure, flex sizing (`flex-1 basis-0 max-w-*`), wrapper presence, typography classes, icon stroke widths, label text, and motion keyframes/timings. Do not "tidy" layout wrappers, labels, or typography while touching structure; unrelated visual changes are regressions even if the roadmap mentions the file. Check `/kit`, `/notch`, and the main page in light and dark before claiming done, and add a component/visual test for anything you move.

### Icons

- Use `@lucide/svelte`; import each icon directly from `@lucide/svelte/icons/<name>` (tree-shaken). Do not create a generic icon wrapper/component around Lucide, and do not write hand-rolled SVG icon sets.
- If a Figma glyph has no Lucide equivalent, use the closest Lucide match, or inline the specific SVG directly in the one component that needs it — never build a shared icon component.
- Use the custom `GlassTooltip` for icon-only control hints; never native `title` tooltips.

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

- Use bits-ui for interactive primitives: `DropdownMenu` for menus/format selector, `Popover` where a floating panel is needed, `Slider` for sliders, `Dialog` for dialogs, and `Tooltip` for icon buttons. The new Color Picker is an in-swatch `View=Color Picker` component, not a popover.
- Keep icon-only controls labelled with `aria-label` and, where relevant, `aria-pressed`.
- Preserve keyboard behaviour: `Space` generates, `1`–`9` toggle locks, `L` locks all, `U` unlocks all, and `Escape` closes overlays. Do not trigger shortcuts while typing in an input, textarea, select, contenteditable, menu, or dialog.
- Drag and drop uses the native HTML5 API with `text/plain` indices. Keep a non-drag path for every action (buttons and keyboard).

### Testing

- **Tests are the source of truth for behaviour. Never move the goalposts.** If a test fails and the test correctly asserts the intended behaviour, fix the code — never edit, weaken, skip, or delete the test to make it pass. Only change a test when the intended behaviour itself changes, and say so explicitly.
- **Do not re-test library colour science.** Culori is trusted for conversions/CIEDE2000/gamut/contrast; our tests cover our own rules (hex input normalisation, format strings, clamping/revert, locks, invariants, UI behaviour).
- **Use TDD for pure logic** (colour math, stats, palette operations, state schema/migration, shortcuts, contrast, colorblind simulation, tweaks, shades, colour names): write the failing test first, then implement.
- **Component behaviour tests** use the existing Vitest browser project (`tests/**/*.svelte.spec.ts`, Chromium via Playwright): interactions, keyboard paths, focus/Escape handling, accessible names.
- **End-to-end tests** use Playwright Test against the real static build: load, generate, lock, add/remove/reorder, edit, copy/export, persistence/migration, theme/overlay, language switch, reduced motion, base-path build, and no-cassette-in-build smoke checks.
- **Visual snapshots** cover the swatch cards, kit, and key views in light and dark themes (deterministic: fixed colours/viewport, no random generation). Update a snapshot only for an intentional visual change, never to mask a bug.
- **Accessibility:** axe checks run in Phase 7 QA across major views and themes.
- Test files use `.spec.ts` (no mixed `.test.ts`). Tests import project modules through `#lib/...`. Assert behaviour and CSS token/recipe contracts, not brittle implementation string details.
- A11y and visual regressions must be fixed in code, not by adjusting assertions.

### Hosting

- The site is static. Do not add server-only load functions, form actions, `hooks.server.ts`, or anything that requires a Node server.
- `src/routes/+layout.ts` sets `prerender = true` and `ssr = false`. Keep the app client-rendered so it can be served from any static host.
- GitHub Pages project sites live under `/<repo>/`. Build with `BASE_PATH=/<repo>`; the Vite config applies it through `paths.base`. Do not hard-code asset or link paths that ignore `base`.
- The deploy workflow is `.github/workflows/deploy.yml`. Keep `build/` as the artifact directory.

## Architecture map

| Path                                    | Responsibility                                                                                         |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `src/lib/color.ts`                      | Culori-backed colour conversions/formatting/parsing, CIEDE2000 distance, mix, luminance, gamut mapping |
| `src/lib/stats.ts`                      | Seeded PRNG (mulberry32), Gaussian/Gamma/Dirichlet samplers, quantiles                                 |
| `src/lib/palette.ts`                    | Palette-level structural metrics (hue families, neutrals, tonal range, separation)                     |
| `src/lib/generator.ts`                  | Method constants, tuning defaults, Auto dispatch, harmony generation                                   |
| `src/lib/auto/`                         | Runtime Auto generator: prior loader, recipe sampler, energy, annealing, tuning, defaults              |
| `src/lib/prior.json`                    | Learned statistical prior (generated by `pnpm prior`)                                                  |
| `src/lib/cassette.ts`                   | Typed import of the training corpus (script/test-only)                                                 |
| `tests/`                                | Vitest specs for colour, stats, palette, generator, and Auto (`#lib` imports)                          |
| `src/lib/cassette.json`                 | Training source palettes (rows of hex strings)                                                         |
| `src/lib/methods.ts`                    | Translated method labels and menu hints                                                                |
| `src/lib/state/`                        | Persisted state schema, validation, v1→v2 migration (`schema.ts`) and localStorage IO (`storage.ts`)   |
| `src/lib/palette/operations.ts`         | Pure palette operations: size, add midpoint, remove, move, lock, update                                |
| `src/lib/color-names.ts`                | Nearest colour name via bundled `color-name-list/bestof` table (CIEDE2000, memoised)                   |
| `src/lib/contrast.ts`                   | WCAG luminance and contrast ratio (shared with overlay tone and Contrast Check)                        |
| `src/lib/dropdown.ts`                   | Dropdown list height and side-selection geometry (pure, tested)                                        |
| `src/lib/tooltip.ts`                    | Shared tooltip delay (`TOOLTIP_DELAY_MS = 500`), side type and tether payload types                    |
| `src/lib/ui.ts`                         | `cn()` class joiner and layout-only constants                                                          |
| `src/lib/styles/tokens.css`             | Design tokens, theme/overlay-tone blocks, `@theme`, `@property`                                        |
| `src/lib/styles/materials.css`          | Material recipes (`@utility material`, semantic recipe classes/data-variants)                          |
| `src/lib/styles/motion.css`             | Dialog/dropdown/overlay keyframes and `motion-*` utilities (moved from `layout.css` in 1.1a)           |
| `src/lib/components/kit/`               | New semantic primitives; icons are direct `@lucide/svelte` imports                                     |
| `src/lib/components/shell/`             | New app shell (Navigation, settings) placed in Phase 1                                                 |
| `src/lib/components/palette/`           | New palette components placed in Phases 1–5 (`SwatchCard.svelte` landed in Step 1.2)                   |
| `src/lib/components/Topbar.svelte`      | Legacy, removed in Step 1.1a/1.4 as replaced                                                           |
| `src/lib/components/Swatch.svelte`      | Legacy, removed in Step 1.1a–1.3 as replaced                                                           |
| `src/lib/components/ColorEditor.svelte` | SV pad, hue bar, hex input, preview, readout (rebuilt in Step 1.3)                                     |
| `src/lib/components/Bottombar.svelte`   | Legacy, removed in Step 1.1a/1.4 as replaced                                                           |
| `src/lib/components/ToolButton.svelte`  | Legacy, removed in Step 1.1a–1.3                                                                       |
| `src/lib/components/Icon.svelte`        | Legacy hand-rolled icons, deleted in Step 1.1a (replaced by direct Lucide imports)                     |
| `src/lib/icons.ts`                      | Legacy icon name union, deleted in Step 1.1a                                                           |
| `src/routes/layout.css`                 | Imports `#lib/styles/tokens.css` + `materials.css`, base/global rules                                  |
| `src/routes/+page.svelte`               | Wires palette state/operations to UI; persistence, copy/export, shortcuts                              |
| `scripts/build-prior.ts`                | CLI: rebuild `src/lib/prior.json` from the training cassette                                           |
| `scripts/evaluate-prior.ts`             | CLI: held-out fidelity report in `evaluation/report.html`                                              |

## Behaviour details to preserve

- Generation must not mutate locked swatches. `generate()` returns the same slots it receives, with free slots filled.
- Auto samples from the bundled prior (`src/lib/prior.json`); with locks it conditions the recipe and repair on them. Auto does not require a cassette.
- Harmony methods keep their existing hue-offset behaviour.
- The cassette is a training corpus only. It must not appear in the runtime import graph or in `build/`.
- Adding a colour inserts the Lab midpoint (`mixHex(left, right, 0.5)`) and is capped at 16 slots. Removing is blocked at 2 slots.
- Reordering moves the colour and its lock together. Locked swatches use the Figma `View=Locked` states (resting 44px glass lock circle; hover notch + Actions + Controls stack with closed-lock active button); locking collapses the Controls pill 212px → lock-button height with non-lock controls fading and the icon changing open → closed (reverse on unlock; reduced-motion snap).
- Swatch top corners stay 24px on hover too (same as bottom; user correction 2026-12-20); hover only opens the top notch.
- Tooltips use bits-ui `Tooltip` only (no Tippy.js): single dark glass style in both themes, 500ms delay, non-interactive/non-hoverable content, no arrow, `select-none`, singleton `Tooltip.createTether()` groups for button clusters (Controls, Actions, Navigation/header), and a "Copy color Hex Code" tooltip on the swatch hex chip; never native `title`.
- The `Controls` stack's copy button is replaced by the Figma `rows-3` Shades button (wired fully in Phase 5.1); hex copying lives on the clickable hex chip and the Color Picker copy button.
- Copy uses the Clipboard API with a legacy `execCommand` fallback. Hex values are copied uppercase; a leading `#` is included unless the user turns it off in settings (`copyHexHash`, default on).
- Color Picker: hex field stays visible and editable regardless of selected format; format dropdown only changes what the copy button copies. Hex input accepts with/without leading `#`, silently strips `#` and drops the final 2 alpha chars from 8-digit pastes, uppercases on commit, keeps partial text while typing, reverts invalid input.
- Labelled Slider values are editable numeric fields (digits only, letters/decimals rejected, signed `-` allowed only for signed ranges, clamp/revert on commit, `inputmode="numeric"`); picker Hue is 0–360, Tweak Hue is -180..180.
- Export downloads newline-separated uppercase hex values as `palette.txt`.
- Status messages clear their error styling after four seconds but keep the text visible.
- Respect `prefers-reduced-motion`; transitions are disabled globally. Settings add manual `reduceMotion` (forces the reduced-motion path) and `reduceTransparency` (opaque glass fallbacks, no backdrop blur, honours `prefers-reduced-transparency`), plus `language` (en/pt/fr, updates `document.documentElement.lang`) and theme (`system`/`light`/`dark`); all persist in `autocolor.state.v2`.

## Commands

Run from the repository root with pnpm:

```sh
pnpm dev
pnpm check
pnpm lint
pnpm format
pnpm test         # Vitest node + Chromium browser component projects
pnpm test:e2e     # Playwright Test against the static build (added in Step 1.1a)
pnpm build
pnpm prior        # rebuild src/lib/prior.json from the training cassette
pnpm check:prior  # fail if the committed prior is stale
pnpm eval:prior   # held-out fidelity report in evaluation/report.html
```

Before considering work finished, run `pnpm check`, `pnpm lint`, `pnpm test`, and `pnpm build`; run `pnpm test:e2e` for user-flow or CSS/layout changes. If you change colour math or generation, add or update a Vitest test. If you change the cassette or the trainer, run `pnpm prior` and commit the refreshed `src/lib/prior.json`.

## Commits

Use Conventional Commits only. Examples:

```text
feat: add keyboard palette size controls
fix: keep locks aligned when removing a swatch
chore: refresh dependencies
docs: explain GitHub Pages base path
```

Keep commits focused. Do not mix formatting-only changes with behaviour changes when you can avoid it.
