# autocolor redesign roadmap

Source-of-truth roadmap for the full Figma redesign of **autocolor**. This file is written for both the user and future agents: work one requested phase/step at a time, and keep this file current after every step.

> **Plan-mode note:** this document was saved in `/home/anna/.opencode/plan/redesign-roadmap.md` for Plannotator review, approved on 2026-12-17, and copied to `REDESIGN_ROADMAP.md` at the repository root in Step 0.1. `AGENTS.md` points to this file as the source of truth for redesign work.

## Status legend

- `[ ]` todo
- `[~]` in progress
- `[x]` done
- `[!]` blocked / needs decision

## How to use this roadmap (agents)

1. Read `AGENTS.md` and this file before any redesign work.
2. Build only the phase and step the user asks for. Unless told otherwise, follow the listed order and finish one step before starting the next.
3. Before editing, check the step's files, acceptance criteria, and any open decisions.
4. After the step is verified, update this file:
   - change the step checkbox (`[ ]` → `[~]` → `[x]`, or `[!]` with reason);
   - add a dated note under **Progress log** with files touched, decisions made, verification run, and anything left over;
   - update **Current position / next up**;
   - add newly discovered design facts or constraints under **Design notes**.
5. Do not delete completed history. If scope changes, edit the roadmap explicitly and note why.

### Implementation plans (XL/L steps)

- **XL and L steps require a pre-flight plan** in `docs/plans/` before implementation. The step carries `Plan: pending — docs/plans/<file>.md` until the plan exists, then `Plan: written`, `Plan: in progress`, or `Plan: done`.
- Plans are **decision-complete, not code-complete**: resolved unknowns and Figma facts, state/schema and persistence contract, component props/seams, locale keys, file/lane split, a **supersedes / delete-after** table, and 2–4 runnable slices with explicit checkpoints.
- **M steps** get 2–4 inline checkpoint bullets in the step when work starts. **S steps** use their acceptance criteria as the checkpoint. Neither needs a separate plan file.
- Write or refresh a plan only when the step is next; plans written several steps ahead go stale as earlier work changes the code.

## Current position

- Branch: `redesign`
- Current step: **Phase 1, Step 1.2b — Tooltip behaviour and swatch hex-chip tooltip complete** (verified 2026-12-21). Phase 0 foundations, Step 1.1 navigation, Step 1.1a cleanup, Step 1.2 swatch cards, and Step 1.2a Culori colour engine remain complete; the old bottom bar/top bar UI and temporary `/kit` + `/notch` routes remain in place until 1.3–1.4/8.1. **Next up: Phase 1, Step 1.3a — Swatch interactions parity (XL; write `docs/plans/1.3a-swatch-interactions.md` first).**
- Planned insertion: **Step 1.6 — Module structure pass (group `src/lib` by concern)** after 1.5 and before Phase 2 (added 2026-12-21); see the step and the 2026-12-21 review decisions.
- Planning policy (2026-12-21): **XL/L steps require a pre-flight plan under `docs/plans/`** before implementation; M steps use inline checkpoints; S steps use acceptance criteria. Pending plans are marked on 1.3a, 1.3b, 1.4, 1.5, 2.2, 3.3, 4.2, 5.1, 5.3, 6.2, and 6.2a.
- Figma file re-checked on **2026-12-20**: pages `App` (`0:1`), `showcase` (`269:2245`), `Animation` (`138:3791`). New **Color Picker** (`285:9196`) and **Dropdown/Small** (`285:8986`) component sets, **Option List Overflow Mode** demo (`285:9151`), concrete **Color Shade** (`87:3912`) states, `Color Picker Open` animation (`286:9495`), and **`View=Locked`** swatch variants (`289:3596`/`289:3614` resting, `289:3739`/`289:3757` hover); 8 Figma comments logged in the 2026-12-20 audit below. **User corrections (2026-12-20):** hovered swatch top corners are now **24px** (same as bottom; the `Swatch Roundedness Hover: 18` variable is retired), and the **Animation page has an outdated design** (use `App` for visuals; adapt motion values to current geometry). Earlier 2026-12-17 re-audit added `Generator/Preview/Light` (`261:6602`), renamed `Generator/Preview/Dark` (`261:5652`), and `Tooltip` (`261:6463`).
- Already present as uncommitted prototype:
  - `src/lib/notch.ts` — parametric swatch silhouette path generator, including top notch.
  - `src/routes/notch/+page.svelte` — `/notch` visual harness with notch in/out and narrow/medium/wide controls.
  - `tests/notch.test.ts` — path fixture and collapse tests.
  - Prototype message keys in `messages/{en,fr,pt}.json` (not final copy).
- Pre-existing unrelated user changes on branch: `TODO.md`, `.idea/` files. Leave them alone unless asked.

## Scope and design inventory

The redesign replaces the current compact white/blue interface with the Figma design in file **`autocolor`**, pages **`App`**, **`showcase`**, and **`Animation`**.

Top-level desktop frames in `App` (1448×1024 unless noted): `Generator/Default` (`74:3177`), `Generator/Preview/Light` (`261:6602`, added 2026-12-17), `Generator/Preview/Dark` (`261:5652`, renamed 2026-12-17; previously Dark Preview), `Generator/Contrast Drag` (`259:5297`), `Generator/Contrast Check` (`32:1579`), `Generator/Colorblind` (`176:1026`), `Generator/Twweak Palette` (`246:1623`, Figma's spelling). Current page stats: 150 components, 1078 instances, 613 text nodes, 430 frames. `Animation` page has `Contrast Check`, `Add Color`, and `Color Picker Open` timelines. `showcase` (`269:2245`) holds supporting showcase variants; `App` has a `Demo` section with option-list behavior demos (e.g. `Option List Overflow Mode` `285:9151`). The `Default`, `Preview/Light`, and `Preview/Dark` frames each include a **Tooltip preview** group showing the custom tooltip over a swatch control (example label: “Copy color HEX code”); the Tooltip component set is `261:6463`.

**Units:** all `px` values in this roadmap are **Figma units = CSS px at 1:1** (Figma desktop frames are 1448×1024). They have not been scaled/converted. Any value taken from Figma CSS output may include fractional px (e.g. `0.49px` borders). Gaps in the redesign palette are **8px** (Figma `gap:8px`), not the old app's 2px.

### New visual system

- Full-height rounded swatch cards, **8px palette gaps** (`gap:8px`, outer padding `0 16px 16px`), bottom glass hex pill + color name.
- 62px navigation bar with brand, mode label, icon buttons, method/dropdown controls, undo/settings/actions.
- Light and dark **app themes**; both light and dark preview frames are now in Figma (see notes below).
- Glass/blur surfaces, conic-gradient shine strokes, layered shadows, hover/disabled states.
- **Use Figma Styles as the material source of truth.** Glass fills, strokes/shine gradients, blur radii, and shadows come from the named Figma Styles below — do not invent per-component hex values or blur radii. Figma uses only **2–3 dark/light background shades** plus a few documented exceptions; keep that restriction in code tokens and recipes.
- Custom **Tooltip** component only — never the browser's native tooltip (no `title` attribute for UI hints); see Tooltip notes below.
- Fonts:
  - Headings/badges: **Space Grotesk**; preview wordmark is **Space Mono Bold 28px** (`auto` + italic `color`).
  - Interface / body: **DM Sans**
  - Data / hex / stats: **Space Mono**

### Two color contexts — app theme vs swatch overlay (important)

Do **not** trust Figma variant naming (`Background=Dark/Light`, `Color Scheme=Dark/Light`, `Type=Glass/Transparent`, etc.) to define behavior; it is inconsistent and was built for prototyping. Implement two explicit, semantic contexts instead:

1. **App-theme controls** — anything placed on the page background or other non-swatch surfaces (navigation, menus, dialogs, page buttons/status): follows the **app light/dark theme**, so always light ink on dark surfaces and dark ink on light surfaces.
2. **Swatch-overlay controls** — anything rendered over a swatch (hex pill, color name, hover controls/actions, contrast previews/tags/stats, overlay glass): reacts to the **color underneath it**, not the app theme. Darker swatch colors get light overlay ink/glass; lighter swatch colors get dark overlay ink/glass. Derive this from the actual swatch color's luminance/contrast, so it works identically in light and dark app themes.

In code, use semantic props/helpers for this (e.g. surface context + auto overlay tone from swatch luminance) rather than Figma's Dark/Light labels. Document the derivation and test both themes × light/dark swatches. Figma property names should only be used to locate layers, never as required component APIs or enums.

- Figma variables already inspected:
  - `Swatch Roundedness: 24`; `Swatch Roundedness Hover: 18` exists in Figma but is **superseded** — per user (2026-12-20) hovered swatch top corners stay 24px, same as bottom.
  - `Disabled Swatch Opacity: 40`
  - `Blur/Strong: 16`
  - sample swatch colors `Colors/Swatch 1..5`
  - font tokens and text styles listed above.

### Figma Styles inventory and material rules (inspected 2026-12-17)

The mockup's surfaces are driven by local Figma Styles, not arbitrary colors. Implementation must map these named styles to semantic tokens/recipes and reuse them; only 2–3 background shades per light/dark app theme, with documented exceptions. Phase 0.2 must read exact resolved values from the style definitions and record any overrides.

- **Glass paint styles (fills):** `Glass/Background`, `Glass/Background Darker`, `Glass/Background Light`, `Glass/Dark/Background`, `Glass/Dark/Background Dark`, `Glass/Dark/Background Darker`.
- **Glass stroke/shine styles:** `Glass/Stroke`, `Glass/Stroke Light`, `Glass/Shine Dark`, `Glass/Shine Light`, `Glass/Dark/Stroke`.
- **Effect styles:** `Glass/Medium`; `Shadow/Light`, `Shadow/Medium`, `Shadow/Strong`, `Shadow/Extra Strong`; `Combined/Strong Blur/Light`, `Combined/Strong Blur/Medium`, `Combined/Strong Blur/Strong`, `Combined/Strong Blur/Extra Strong`.
- **Text paint styles observed:** `Light Text`, `Very Light Text`, `Light Dark Text`, `Dark Text`, `Danger Light` (plus existing `Interface/*`, `Data/*`, `Body/*`, `Headings/*`, `Display/*` text styles).
- **Observed usages / values from context output (verify exact style definitions in Phase 0.2):**
  - Glass fills are translucent light/dark layers (e.g. option list `Glass/Background` `#ffffff59` with `backdrop-filter: blur(50px)`; dark tooltip `#000000a6`).
  - Conic shine strokes (`Glass/Shine Light` / `Glass/Shine Dark`) run symmetric white transparent → subtle → bright (`#ffffff00 → #ffffff1b/#0e → #ffffff52/#29 → #ffffffa3/#52 → #ffffffcc/#66`) around the perimeter; light/dark styles use different trims.
  - Layered shadows appear on menus/hex pills (6-layer soft black stack, e.g. `Shadow/Light`, `Shadow/Medium`); the tooltip uses `Shadow/Light`.
  - Option List radius `26px`; mode trigger radius `46px`; color-code radius `12px`; tooltip radius `8px`; swatch radius via `Swatch Roundedness` variable.
  - `Blur/Strong: 16` variable exists, but menus use style-specific blur values (e.g. 50px option list) — follow the Figma Styles/effect style values rather than assuming one global blur.

### Tooltip component and previews (inspected 2026-12-17; clarified by user)

- Component set: **`Tooltip`** (`261:6463`, in `Components`); preview groups appear in `Generator/Default` (`261:6601`), `Generator/Preview/Light` (`261:6609`), and `Generator/Preview/Dark` (`261:7079`), each showing a cursor over a swatch hex pill with tooltip text (“Copy color HEX code”).
- **User clarification 2026-12-17:** only the **dark tooltip** style exists, and that single dark tooltip is used in **both light and dark color schemes**. Do not add a light-tooltip variant or adapt its colors per theme/swatch.
- Geometry/type: inline/fitted pill, `padding: 4px 10px`, `gap: 10px`, `height: 28px` (`width:150px` in preview), radius `8px`, centered `Interface/label` text: **DM Sans Regular 13px/18px**.
- Styling (both app themes): fill style `Glass/Dark/Background Darker` (`#000000a6`), stroke style `Glass/Shine Dark` conic stroke, effect style `Shadow/Light` layered shadow, ink `#f5f5f5`.
- **Rule:** all UI tooltips use this custom dark glass component in both color schemes (bits-ui tooltip primitive under the hood); the browser's native tooltip must never appear in the app — do not rely on HTML `title` for hints, and ensure icon-only controls get the custom tooltip with accessible description/focus behavior.
- **Behaviour (decided 2026-12-20, from `TODO.md`):** stay on **bits-ui** `Tooltip` (no Tippy.js). Provider `delayDuration={500}`; non-interactive/non-hoverable content (`disableHoverableContent`, `pointer-events: none`) so the tooltip never lingers; no arrow; `select-none`; singleton groups via bits-ui 2.22 `Tooltip.createTether()` (one `Root`/`Content` per group, triggers pass `tether` + `payload`, shared content swaps between sibling triggers) for the `Controls` stack, `Actions` strip, and Navigation/header button groups. The big swatch hex chip gets a tooltip reading **“Copy color Hex Code”**.

### Dark mode preview notes (inspected 2026-12-16; frame renamed `Generator/Preview/Dark` 2026-12-17)

From frame **`Generator/Preview/Dark`** (`261:5652`, 1448×1024, `background:#151515`):

- Navigation (app-theme context): dark glass controls; wordmark `auto` at `#f3ede0a6` + `color` italic `#ffffff`; center mode dropdown open with glass trigger (`Glass/Dark/Background` + `Glass/Shine Dark`, radius 46px), chevron-up, and dark option list (`Glass/Dark/Background Dark`, radius 26px, `backdrop-filter: blur(50px)`, layered shadow, conic shine border). Right side has 3 icons (contrast/colorblind/settings-like) in light ink `#f5f5f5`.
- Page + swatches: dark page `#151515`; swatch cards keep their color fills. Dark colours (`#2274a5`, `#632b30`) show light overlay pill text/controls; light colours (`#e7eb90`, `#fadf63`, `#e6af2e`) show dark overlay pill text/controls (`#191919`). Swatch hover shows controls/actions; swatch name at 60% opacity.
- **Audit note:** Figma layers labelled `Color Scheme=Dark` on the dark swatches include a 0.7 opacity rectangle in the preview. Treat this as an observed rendering detail to verify in Phase 0.2 — do not infer a component API from the label. Confirm whether dark swatches are dimmed only in dark app theme or always, and whether overlay tone should follow raw swatch luminance before/after dimming.
- Dark glass tokens seen: dark glass fills around `#0000001a`–`#0000004d`, conic white shine border (`transparent → #ffffff0e → #ffffff29 → #ffffff52 → #ffffff66`, mirrored), white-ish ink `#f5f5f5`, glass blur up to 50px on menus (design token `Blur/Strong: 16` also exists).
- Light/dark ink pairs seen: light text `#f5f5f5`, dark text `#191919`; hover controls tint follows swatch-aware ink (`#191919` on light swatches).
- The preview shows Contrast Drag and Contrast Check swatch views alongside Default, plus open dropdown, hover controls, and a tooltip preview, in dark app theme — use it as the primary dark-mode visual reference for Phase 1 and later phases.

### Light mode preview notes (inspected 2026-12-17)

From frame **`Generator/Preview/Light`** (`261:6602`, 1448×1024, `background:#ffffff`):

- Light app theme shows the same palette/generator structure with a white page, dark ink (`#191919`) for app-theme controls, wordmark `auto` at `#302e29a6` and italic `color` at `#302e29`, and Navigation padding `8px 42px` / 62px height.
- Open mode dropdown uses the light glass trigger (`Glass/Dark/Background` + `Glass/Shine Light`, radius `46px`) with glass Option List (`Glass/Background`, radius `26px`, `backdrop-filter: blur(50px)`, layered shadow, conic stroke); selected option row shows checkmark, dark text.
- Palette shows swatch views including Default, Contrast Drag, Contrast Check, hover actions; bottom chips/names remain swatch-overlay adaptive (light chips + dark text on light swatches, dark/transparent on dark swatches). A `Tooltip preview` group is present; the single dark tooltip style is used in both color schemes (see Tooltip notes above).
- Use `Generator/Preview/Light` as the primary light-app reference for glass/surfaces and menu open state in Phase 1+; keep `Generator/Default` for resting/default swatch states.

### Figma component families to implement

Do not clone all 149 Figma components one-for-one, and do not mirror Figma's variant names as enums/props. Those `View`/`State`/`Background`/`Color Scheme` labels only describe prototyping structures and visual states. Normalize into a small, semantically named Svelte component set that covers these visual families (e.g. swatch card states as actually needed, overlay tone auto-derived from swatch color, app theme from theme context):

- `Color` / swatch: resting/hover card, default preview, contrast preview, disabled/dimmed, shades, split, contrast-drag interactions, and `View=Color Picker`; overlay adaptive ink (see two-context rule above).
- **Color Picker** (`285:9196`): build as an independent, self-contained kit component (`ColorPicker.svelte`) with two types/variants (`hex` 200×174, `sliders` 200×280). The swatch composes it inside its `View=Color Picker` slot, but the component must remain usable standalone (kit preview, future flows) and must not import swatch state or persistence.
- Navigation shell: brand, mode caption, method dropdown, icon controls, per-mode layouts/states.
- Icon button: transparent vs glass, medium/small, resting/hover/disabled; follows app theme on background, or adaptive overlay tone when on a swatch.
- Controls / Actions: hover action stack (grip, contrast, arrow-up, close/remove, copy, move, rows etc.).
- `Color Code`, `Name`, `Stat`, `Tag` (Pass/Fail), `Color Shade`, `Basic Contrast Check`, **Color Picker** (`285:9196`, independent component with `Type=Hex` / `Type=Sliders`), and **Dropdown/Small** (`285:8986`, compact overlay-tone format selector).
- Dropdown trigger, icon dropdown, option list (including **overflow mode**: cap height and fade top/bottom with a surface-matching gradient), option row, and `Dropdown/Small`.
- Slider, labelled slider (numeric value is an **editable field**), thumb, Palette Adjustment (Hue, Saturation, Brightness, Temperature).
- Button variants (clear/filled, neutral/light/danger styles, resting/hover/disabled).
- Dialog.
- Tooltip: custom **dark glass pill used in both light and dark color schemes** (single style; see Tooltip notes above); wraps bits-ui tooltip primitive, shows on hover/focus with accessible description, never uses native browser `title` tooltip.
- Icons: use **Lucide Svelte** (`@lucide/svelte`), not a hand-rolled icon set. Follow https://lucide.dev/guide/svelte/getting-started: `pnpm install @lucide/svelte`, import per-icon (`import Camera from '@lucide/svelte/icons/camera'`) for tree-shaking; map the Figma icon list (columns-3, chart-pie, eye, copy, contrast, contrast-up, contrast-text, x, plus, rows-3, move-horizontal, square-pen, swatch-book, grip, check, search, triangle, arrow-up/down, chevron-down/up, settings, settings-2, blend, circle-person-arms-spread, undo-2, etc.) to matching Lucide names. **No generic icon wrapper/component around Lucide.** If a glyph has no Lucide equivalent, use the closest match, or inline that specific SVG in the component that needs it.

### New user-facing features

- **Contrast Check**: in-swatch large/small/UI text previews, automatic foreground contrast, AA/AAA Pass/Fail tags, ΔH/ΔL/LC stats, contrast drag interactions, color code/name, result states for black/white foregrounds.
- **Colorblind Test**: filter dropdown (e.g. Protanopia; inspect full option list in Figma), split original/simulated swatch cards with divider/arrows. Simulation is display-only and never mutates palette or locks.
- **Tweak Palette**: four global sliders (Hue, Saturation, Brightness, Temperature), live preview row, apply/cancel/reset, respects locks.
- **Additional swatch views**: Color Picker (`View=Color Picker`), Shades and Split; hover controls/actions; disabled state.
- **Color Picker**: in-swatch picker with brightness-saturation pad, editable hex field, copy-selected-format button, format selector (`Hex`, `HSB`, `HSL`, `RGB`, `CMYK`, `LAB`), optional three small sliders (Hue 0–360, Saturation 0–100, Brightness 0–100). Hex stays the visible/editable field; the format selector changes copied text (leading `#` stripped, 8-digit hex drops alpha). CMYK is not provided by colour libraries — implement a small researched RGB↔CMYK converter.
- **Color names**: swatch display includes human-readable names (e.g. “Rich Cerulean”, “Lime Cream”). Use **meodai/color-names** (https://github.com/meodai/color-names, npm `color-name-list`) for nearest-name lookup; choose an appropriate subset/compact table due to full-list size.

### Motion from Figma `Animation` page

> **Outdated design (user, 2026-12-20):** the `Animation` page still shows the old swatch visuals (e.g. 18px hover top corners). Use `App` for visuals; motion values remain useful where they map to current geometry (e.g. Color Picker Open Controls shrink).

- **Locked swatch toggle (user-requested, 2026-12-20):** similar to the Color Picker Open close/X control animation: when locking a swatch, the vertical `Controls` glass surface shrinks to just the height of the lock button (212 → 58, keeping the lock control visible), the other buttons fade away smoothly, and the lock icon changes from open to closed (`LockOpen` → `Lock`). Unlocking reverses it (surface grows back to 212px, other buttons fade in). Keep the active circular highlight ring on the locked button and respect reduced motion (instant swap, no jump).
- Notch appear/disappear and width change on swatches.
- Card reorder/removal spring motion; controls/actions slide/fade; tag pop/rotate; focus swipe stats; add-color bubble scale/rotate/spring.
- Observed timing examples from `get_motion_context`:
  - corner fillet radius `0 → 18` over ~0.5s, `cubic-bezier(.514, -.002, .251, 1)`
  - corner pieces translate `±23px`, ~0.5s, `cubic-bezier(0, 0, .58, 1)`
  - tag pop/scale/rotate around 0.8–1.0s; fade ~0.4s
  - cursor/control slides 0.5–0.6s
- Implementation direction already prototyped: one parametric SVG path for the swatch silhouette; persistent Svelte `Spring` values drive depth/width; no boolean operations or path-string swapping.
- All motion must be interruptible/reversible and respect `prefers-reduced-motion` (instant/short opacity fallback).

### Existing behavior to keep

- 2–16 colors; Auto prior sampler with locks; harmony methods.
- Lock/unlock individual and all; add Lab midpoint; remove (min 2); drag reorder with lock; edit HSV/hex; copy hex with Clipboard fallback; export `palette.txt`; status line error clear-after-4s.
- Keyboard shortcuts: Space generate, `1`–`9` toggle locks, `L` lock all, `U` unlock all, Escape close overlays; don't trigger while typing in inputs/menus/dialogs.
- Persistence under `autocolor.state.v2` (`autocolor.state.v1` migrated safely on load; don't lose old state). Persisted fields include colour format selection and active view in later steps.
- Static GitHub Pages build; client-only (`ssr = false`, `prerender = true`); no cassette in runtime/build; base-path safety.

### Constraints and guardrails

- SvelteKit 3, Svelte 5 runes, strict TypeScript, Paraglide for every user-facing string in `en.json`, `pt.json`, `fr.json`, bits-ui for menus/popovers/sliders/tooltips/dialogs.
- **Styling (decided 2026-12-19, replaces the earlier "utilities only / no `<style>`" rule):** Tailwind 4 utilities for layout, spacing, sizing, typography, grid, and simple state variants in markup. Material recipes (glass fills, strokes/shine, blur, shadows, ink, hover/disabled/transition wiring) live in **plain CSS** keyed by a semantic class and `data-*` attributes — never as `[--material-*:...]` arbitrary-property strings in TypeScript. Design tokens in `src/lib/styles/tokens.css` (theme/overlay blocks, `@theme`, `@property`); material recipes in `src/lib/styles/materials.css`; `src/routes/layout.css` imports both and keeps base/global rules. `src/lib/ui.ts` shrinks to `cn()` plus a few layout-only constants. Scoped component `<style>` blocks are allowed for genuinely bespoke visuals (SV pad, swatch silhouette). No Sass/preprocessor — native CSS nesting, custom properties, `@property`, `@theme`, `@layer`, and `@utility` cover authoring needs.
- **Icons:** direct per-icon `@lucide/svelte/icons/<name>` imports; never a generic wrapper around Lucide and never a hand-rolled icon set. Delete `Icon.svelte`/`icons.ts` in Step 1.1a.
- **Glass/surface styles:** implement glass fills, conic stroke/shine, blur radii, shadows, and text paint colors as shared tokens/recipes matching Figma Styles; keep 2–3 light/dark background shades with documented exceptions; no ad-hoc component glass values. Use custom tooltip component everywhere, never native browser tooltips.
- **Colour engine (2026-12-20):** use **Culori** (`culori/fn` tree-shaken mode registrations) for colour conversions, parsing/formatting, CIEDE2000, gamut mapping, WCAG contrast, and CVD filters; no façade keeping old signatures — refactor callers directly. Trust Culori's colour science: our tests cover our own rules and domain behaviour, not the library's math. CMYK is our own small researched converter.
- **Numeric inputs:** editable numeric fields use digits-only input (`inputmode="numeric"`) so mobile shows the numeric keypad; signed ranges accept a leading `-`; letters/decimals/units are rejected.
- Color/geometry/tweak/simulation logic stays pure and unit-tested. Locks are immutable during generation, tweaks, and commit.
- No new animation framework required; Svelte motion/reactivity + SVG path geometry + CSS transforms/opacity suffice.
- Existing AGENTS visual-language bullet (“white surfaces, near-black ink, blue accent”) is stale once the redesign lands; update it in Phase 1.
- **Desktop only for now:** no mobile/tablet layout in this redesign pass (Figma has desktop 1448×1024 frames only). Mobile is explicitly deferred until the user requests it later.
- **Regression guardrails (learned 2026-12-19, Step 1.1a cleanup):**
  - Semantic recipe classes in `materials.css` must live in `@layer components`; unlayered CSS beats Tailwind utilities (e.g. `.material-dialog`'s `@apply material` `position: relative` overrode `fixed`, so only the dialog overlay blur showed).
  - Never overwrite a bits-ui-owned attribute: `RadioItem` owns `data-state` (checked/unchecked) and the shared `material` hover/open rule matches `[data-state='open']`; OptionRow uses `data-open` for open/closed motion (bits-ui keeps `data-state` and `data-checked` is derived from state).
  - Structural refactors (recipes → CSS, motion constants → `data-state`/`data-open`, file moves) must render identically to the pre-refactor commit and match Figma. Diff against the previous commit and inspect `/kit`, `/notch`, and the main page in light/dark; do not change typography, icon stroke widths, labels, wrapper/flex structure, or animations as part of cleanup unless Figma explicitly requires it. Navigation mode labels use Interface/ui (`font-sans 14px/16px normal`), contrast mode has no center dropdown, colorblind options are bare names, and Tweak Palette sliders stay direct flex children filling `max-w-[800px]`.

## Review decisions (2026-12-20 Color Picker, Culori, editable inputs)

- **Colour engine: Culori (`culori` 4.0.2).** Color.js was evaluated and rejected (pre-1.0, no built-in CVD filters, larger footprint). Use Culori (`culori/fn` with registered `rgb`, `hsl`, `hsv`, `hwb`, `lab`, `lch`, `oklab`, `oklch`, `xyz` modes; `differenceCiede2000`, `toGamut`, `wcagContrast`/`wcagLuminance`, `filterDeficiency*` for Phase 3). **No façade/compatibility layer:** this is a full code redo — refactor callers directly to Culori-backed helpers and our domain types where needed. Keep our own behavioural specs, but **do not re-test Culori's colour science**; test only our rules (hex parsing/normalisation, format strings, rounding/uppercase, locks, invariants, UI).
- **CMYK:** neither library ships CMYK. Keep `CMYK` in the picker format dropdown and add a small custom RGB↔CMYK conversion with a short research note (naive device CMYK vs colour-managed profiles, percentage/rounding conventions) as part of the colour-engine step.
- **Color Picker is an independent kit component:** `ColorPicker.svelte` is self-contained (`value`, `onchange`, `format`, `onformatchange`, `variant: 'hex'|'sliders'`, `tone`, `oncopy`); the swatch composes it in `View=Color Picker`. Not forced to be a popover — the Figma in-swatch presentation is the visual design; reuse/standalone works via the component boundary.
- **Hex field:** always visible and editable in hex regardless of selected format; the format selector only changes what the copy button copies. Accept input with or without leading `#`; silently strip a leading `#` on paste/input; strip alpha (last 2 chars) when an 8-digit hex is pasted; uppercase-normalise on commit; keep partial text while focused; revert to last valid value on invalid input. Invisible input styling (no box/border, same Data/sm ink), separate muted `#`.
- **Editable Labelled Slider values:** the value label is an editable numeric field in both Color Picker sliders and Tweak Palette. Digits only (letters rejected; no decimals/units). Leading `-` accepted for signed ranges (Tweak Hue `-180..180`, Saturation/Brightness/Temperature `-100..100`) and rejected for unsigned ranges (picker Hue `0..360`). Clamp to min/max on commit; revert invalid input; Enter/blur commits; `inputmode="numeric"` for the mobile numeric keypad; global shortcuts suppressed while typing.
- **Dropdown/Small follows swatch overlay tone** (`data-overlay-tone`), not the app theme (Figma comment). **Option List overflow** caps height and fades top/bottom contents with a gradient matching the blurred surface.
- **Color Shade stays planned in Phase 5.1** (Shades view), now with concrete row anatomy in Design notes.

## Review decisions (2026-12-16 feedback)

- **Roadmap path:** `REDESIGN_ROADMAP.md` at repo root, linked from `AGENTS.md`; always read + update per step.
- **Two color contexts:** app-theme controls follow app light/dark; swatch-overlay controls derive light/dark from the swatch color beneath them. Ignore misleading Figma property names.
- **Units:** Figma units = CSS px at 1:1; palette gaps are 8px. State any non-1:1 conversion explicitly if one is ever introduced.
- **Components first:** add an early normalized component-kit step (Phase 0.5) before screen integration; refine components as they are used rather than trying to perfect all of them upfront or cloning all Figma variants.
- **Icons:** use `@lucide/svelte` per Lucide Svelte docs.
- **Responsive/mobile:** desktop only for now; mobile layout deferred to a later request.
- **Fonts:** load from **Google Fonts**, scoped to only needed families/weights/styles.
- **Color names:** use meodai/color-names (`color-name-list`).

## Review decisions (2026-12-19 cleanup planning)

- **New Step 1.1a before 1.2:** styling foundation (CSS recipes + optional scoped `<style>`) and structural cleanup happen before swatch-card work, not deferred to Phase 8. Old components/routes are still removed in 8.1 as planned.
- **Styling model:** Tailwind for layout/spacing/typography/simple states; material recipes in plain CSS keyed by semantic class + `data-*`; tokens in `src/lib/styles/tokens.css`, materials in `src/lib/styles/materials.css`; `ui.ts` shrinks to `cn()` + layout constants; scoped `<style>` allowed for bespoke visuals. **No Sass/preprocessor.**
- **Icons:** no wrapper around Lucide — direct `@lucide/svelte/icons/<name>` imports only; hand-rolled `Icon.svelte`/`icons.ts` removed in 1.1a; missing glyphs are inlined per-component.
- **Testing (TDD + browser/E2E):** TDD for pure logic; Vitest browser component tests for interactions; Playwright Test E2E against the static build (smoke, persistence/migration, base path, no-cassette); deterministic Playwright visual snapshots for kit/swatches in light/dark; axe accessibility pass in Phase 7 QA. Test files use `.spec.ts`.
- **Tests are the source of truth — never move the goalposts:** if a test fails and correctly asserts intended behaviour, fix the code; never edit/weaken/skip/delete the test to pass. Only change a test when intended behaviour changes, and say so explicitly. Written to AGENTS.md and global memory.

## Review decisions (2026-12-21 module structure)

- **Full grouping chosen:** group every `src/lib` module by concern (not the light three-folder variant, not leaving it flat). Step **1.6** was inserted after 1.5 and before Phase 2 so `colorblind.ts` (3.1), `tweak.ts` (4.1), `shades.ts` (5.1) and `rolling-number.ts` (6.2a) are created in their final folders instead of at the root.
- **Why 1.1a did not do this:** the 2026-12-19 target tree deliberately kept the domain core and helpers flat ("some of it is fine flat"); 1.1a only folded `state/`, `palette/`, `styles/`, and the component folders. Extraction from `+page.svelte` (`clipboard`, `download`, `shortcuts`, `contrast`) plus `color-names.ts` grew the root from 15 to 19 `.ts` modules, so the remaining grouping is a separate pass.
- **Concerns:** `color/` (colour engine + colour-derived math), `palette/` (structure/metrics/ops), `generate/` (stats, generator, `auto/`), `labels/` (translated option labels/hints), `state/` (schema, storage, theme, overlay, surface), `ui/` (`cn`, geometry, motion, slider/dropdown/navigation mechanics, rolling-number), `browser/` (clipboard, download, shortcuts), `data/` (cassette + prior), `styles/` (CSS), `components/` (`kit/`, `shell/`, `palette/`).
- **Rules:** pure moves + `#lib` import rewrites; no exported symbol renames beyond path changes; no behaviour or visual change (snapshots unchanged); legacy components scheduled for deletion stay in `components/` until 1.3–1.4/8.1; tests stay flat and only their imports change; historical Progress log entries keep their original paths, but current/future roadmap references and the AGENTS.md architecture map are updated to the new tree.

## Review decisions (2026-12-17 approval feedback)

- **Roadmap approved** with three follow-ups; user will continue with implementation at a later date. Do not start Phase 0.1 until asked.
- **Follow Figma Styles for glass materials:** use the named Figma styles for blur radii, glass/stroke/background colors and shadows; keep the mockup's limited 2–3 background shades per app theme (few documented exceptions).
- **Custom tooltip only:** reviewed new Tooltip component and `Default` / `Preview/Light` / `Preview/Dark` previews; browser native tooltips must never be used in the app.
- **Tooltip color rule (user clarification 2026-12-17):** only the dark tooltip version exists and it is used for both color schemes (light and dark app themes). No light tooltip variant.
- **Light preview added:** reviewed `Generator/Preview/Light` (`261:6602`) for light app-theme glass and menu reference.

## Open questions / review notes

Can be answered in Plannotator annotations; defaults listed.

1. **Theme default + control placement:** follow system `prefers-color-scheme` by default; allow explicit light/dark override persisted in state. Confirm where the app-theme switch lives in Figma navigation or settings (dark preview shows right-side icons but no explicit labelled theme toggle yet). (Default: system default + override in settings, persisted.)
2. **Palette size / lock-all / export / settings placement:** map existing actions to Figma navigation, menus, dialog, and/or bottom controls during Phase 1; inspect Figma variants before coding. (Default: preserve all actions with accessible labels and shortcuts; don't lose capability.)
3. **Shades / Split / Contrast Drag semantics:** inspect exact Figma layer content/prototype notes before implementing Phase 5/2.3; treat visual result as reference, but define clean semantic states instead of copying Figma variant names.
4. **Generated palette settings (settings dialog):** `TODO.md` lists "Generated palette settings (figure out which)" without concrete controls. Candidates to decide before Step 1.4 implementation: default palette size, default generation method, Auto prior strength/temperature, or per-method options. Default: leave a documented placeholder section until the user selects which controls to ship; do not invent settings.
5. **Copy Hex format scope:** setting "Copy Hex with # or no" defaults to with `#` (current behaviour); confirm whether it applies only to clipboard copy (planned) or also to `palette.txt` export/other formats (default: clipboard copy only, export unchanged).

---

## Design notes

### Colour engine and picker formats (Step 1.2a, 2026-12-20)

- **Culori registration:** `src/lib/color.ts` registers only `rgb`, `hsl`, `hsv`, `hwb`, `lab` (D50), `lab65` (D65, used for our `Lab` type/CIEDE2000), `lch`, `lrgb`, `oklab`, `oklch`, `xyz50`, `xyz65`; Culori has no mode literally named `xyz`. Registering modes must happen before converters are created, and `lab65`/`lrgb` are easy to forget because `differenceCiede2000`/`wcagLuminance` depend on them.
- **Picker format strings (current default):** `HEX` copies uppercase `#RRGGBB`; `HSB(202, 79%, 65%)`; `HSL(202, 66%, 39%)`; `RGB(34, 116, 165)`; `CMYK(79%, 30%, 0%, 35%)`; `LAB(45.8, -11.5, -33.8)` (Culori D50 `lab`, one decimal). **Later setting (add in/after Step 1.3b):** allow the alternate styles — labelled integers with LAB integer, CSS-lowercase style (`hsl(...)`/`rgb(...)`), colon key/value style, and an unlabelled option such as `"231, 33, 45"` — instead of hard-coding the current strings.
- **CMYK research note:** neither Culori nor Color.js ships CMYK. Naive **device CMYK** (RGB→CMY→K) is used rather than ICC/colour-managed profiles (SWOP/FOGRA etc. need colour-managed transforms and embedded profiles, out of scope and unavailable in pure JS without large tables): `K = 1 - max(R,G,B)`, `C = (1 - R - K)/(1 - K)` (and likewise M/Y; zero when K=1), each channel rounded independently to an integer percentage (no sum normalisation). Reverse: `R = (1 - C)(1 - K)` etc. This is deterministic and predictable for copy strings/inputs, not print-accurate; parsing in 1.2a covers hex only.

### Tooltip behaviour (Step 1.2b, verified 2026-12-21)

- `src/lib/tooltip.ts` owns `TOOLTIP_DELAY_MS = 500`, `TooltipSide`, `GlassTooltipPayload { label, side, sideOffset }` and `GlassTooltipTether = Tooltip.Tether<GlassTooltipPayload>`. The app provider in `src/routes/+layout.svelte` sets `delayDuration={TOOLTIP_DELAY_MS}` + `disableHoverableContent`; test harnesses keep delay `0`.
- `kit/GlassTooltipContent.svelte` is the single dark tooltip pill (`.material-tooltip`, `pointer-events-none`, `role="tooltip"`, no `Tooltip.Arrow`, `select-none`) and is shared by `GlassTooltip` (per-trigger `Root`/`Trigger`/`Content`, or when given `tether` only the `Trigger` with `tether` + `payload`) and `GlassTooltipGroup` (one `Tooltip.Root {tether} disableHoverableContent` rendering content from the active trigger's payload). `IconButton` forwards `tooltipTether`.
- Singleton tether groups: `SwatchCard` creates `controlsTether` (remove/copy/lock/edit) and `actionsTether` (drag/contrast) and renders two `GlassTooltipGroup`s; `Navigation` creates `headerTether` for all header icon buttons and `GlassTooltipGroup`. Sibling switching keeps the same content element/id; within the provider's skip-delay grace the payload swaps without a fresh 500ms delay. `disableHoverableContent` closes the tooltip as soon as the pointer leaves the trigger (content and floating wrapper are `pointer-events: none`), while keyboard focus still opens it and Escape/blur dismiss it.
- Hex chip: the clickable bottom `ColorCode` button (`aria-label` stays `copy_hex` with the hex) is wrapped in `GlassTooltip` using `m.tool_copy_hex()` (“Copy color Hex Code” / fr / pt); click-to-copy behaviour unchanged.
- Test note (Vitest browser): `userEvent.tab()` does not move focus inside the test iframe; use `userEvent.keyboard('{Tab}')`. Pointer position persists across tests in the same page, so move the pointer to `(1, 1)` before keyboard-focus tests to avoid a stale hover opening a different tooltip.

### Swatch card notes (Step 1.2, verified 2026-12-20)

- Resting card: 24px radius, raw swatch fill, bottom info at 76px bottom padding / centred: `ColorCode` glass pill (38px high, radius 12, Space Mono Bold 24/28, padding 10px 12, 0.49px shine stroke + `Shadow/Medium`) + 8px gap + `ColorName` (DM Sans 14/16, 60% opacity). Hover: **24px top radius (same as bottom; user correction 2026-12-20; Figma's `Swatch Roundedness Hover: 18` retired)**, 87×43 top notch, vertical `Controls` pill 58×212 with 44px icon buttons, `Actions` strip 87×36 at the top notch (flat non-button draggable grip at 30% opacity with `grab`/`grabbing` cursors + contrast icon button 36px); notch actions follow the app theme, while `Controls` and hex chip follow the swatch overlay tone. Disabled: swatch at 40% opacity, info remains. Palette `gap: 8px`, padding `0 16px 16px`. Colour names use `color-name-list/bestof` nearest CIEDE2000 match — Figma mock names (`Bright Marine`, `Rich Cerulean`, etc.) are design overrides, not library entries; the app displays the real nearest `bestof` name (e.g. 2274A5 → Cloisonné, E7EB90 → Sassy Lime).
- Overlay glass fills: light-tone swatches (dark ink) use `#ffffff59`; dark-tone swatches (light ink) use `#00000040`; both share the same conic shine, 0.49px base stroke and `Shadow/Medium`.

### Locked swatch design notes (`View=Locked`, inspected 2026-12-20)

Added by the user to the `Color` set (`8:126`) to cover locked colours:

- **Variants:** `State=Resting, View=Locked` (`289:3596` dark / `289:3614` light), `State=Hover, View=Locked` (`289:3739` dark / `289:3757` light). 250×774, border-radius `Swatch Roundedness: 24`. Both `Color Scheme` variants use overlay-tone-derived ink/glass (same two-context rule as other swatches).
- **Resting locked:** normal swatch card (24px corners, no notch; hex pill + colour name at bottom unchanged) plus a small **44×44 glass circle with a closed-lock icon** near the vertical centre (Figma `Controls` frame 44×44 at y528, Icon Button 42×42 inside, closed `lock` glyph, `f5f5f5` ink on dark overlay tone). This is the resting affordance for the lock state; the full control stack appears on hover/focus.
- **Hover locked:** 87×43 notch opens + same `Actions` strip at the top (grip + contrast), vertical `Controls` pill 58×212 with 44px buttons (x/remove, rows-3, **closed lock with circular active/glass highlight**, square-pen/edit). Buttons other than lock keep their normal icons; the lock slot shows the **locked** glyph with a subtle circular glass ring/active highlight (`Combined/Strong Blur/Light`, `Glass/Shine`, 16px blur).
- **Animation (user-requested 2026-12-20, not in Figma):** locking behaves like the Color Picker Open `Controls` close/X collapse: the `Controls` glass surface shrinks from 212px tall to the height of just the lock button (~58px), the non-lock buttons fade away smoothly (opacity + slight slide/collapse), and the lock icon morphs open → locked. Unlocking reverses the collapse (surface expands back to 212px, other controls fade in). Reduced-motion snaps; no layout jump of adjacent content.
- **Implementation note:** keep the lock state derived from persisted `locked` per swatch (existing tests own lock behaviour); do not overwrite bits-ui attributes; the resting 44px lock circle replaces the default stack only in the locked resting state while preserving hover/focus edit/remove/copy/contrast access (locked swatches can still be removed and copied, edits must respect lock rules).

### Audit 2026-12-20 (Color Picker, Dropdown/Small, Color Shade, comments)

**Pages:** `App` (`0:1`), `showcase` (`269:2245`), `Animation` (`138:3791`). All Figma px = CSS px.

#### Color Picker (`285:9196`, 242×506 set; two types)

- **`Type=Hex`** (`285:8491`, 200×174) and **`Type=Sliders`** (`285:9197`, 200×280). Both are always-dark material cards: `#000000` fill + `#ffffff1a` overlay, 1px `Glass/Shine Light` conic stroke, `Shadow/Medium`, radius `12px`, padding `0 0 12px`, gap `8px`.
- **Brightness-Saturation Gradient** 200×130 (`285:9198`): `linear-gradient(#00000000 0%, #000000 100%)`, `linear-gradient(270deg, #ffffff00 0%, #ffffff 100%)`, current hue colour base. 16×16 circular picker handle (stroke `Glass/Background`, `Shadow/Light`) positioned by saturation/brightness.
- **Code row** (200×24, padding `0 12px`): muted `#` (`#ffffff80`) + editable hex text (`Data/sm` Space Mono, `#f5f5f5`; hex stays visible/editable always); copy `IconButton` 24×24 + **Dropdown/Small** showing the selected format (default `HEX`; options `HSB`, `HSL`, `RGB`, `CMYK`, `LAB`). Copy copies the selected format, not hex. Hex code remains editable while format changes (Figma comment).
- **Sliders type** adds three `Labelled Slider Size=Small` (176×30, gap 4px, padding `0 12px`): Hue `0–360` (rainbow track; e.g. 202), Saturation `0–100` (white→hue; 79), Brightness `0–100` (black→hue; 65); label `Interface/tiny` + value `Data/xs`.
- **Swatch composition:** `Color` set (`8:126`, 7 views: Default, Contrast Check, Disabled, Shades, Split, Contrast Drag, Color Picker) has `View=Color Picker` (hover, 250×774): swatch notch + picker frame (250×292 at y52) holding the 200px picker, vertical `Controls` stack (Close `X` 44px, arrange/swap icon buttons, `square-pen` edit), `Information` (Color Code + colour name e.g. “Bright Marine”), top `Actions` (grip + Contrast Check). But the picker component itself must be independent/reusable in code.
- **Comment `2053872020`** (Animation `286:9495` “Color Picker Open”): “5.5s hex code remains editable”. **Comment `2053871988`**: copy button copies the currently selected colour type (HSB, HSL, LAB, Hex, etc.). **Comment `2053871759`**: dropdown Option List close/open animations use the same motion already baked into the component.

#### Dropdown/Small (`285:8986`, 280×210 set)

- 52×19 pill; trigger: label (`Interface/badge` 14px) + 14px `chevron-down`, padding `2px 4px 2px 8px`, gap 4px, radius 24px, `Glass/Background Light` fill `#ffffff26`, `Glass/Shine Light` 0.5px conic stroke. States: Closed/Hovered/Open/Disabled.
- Open list: 57×140, 5 rows × 26px (`HSB`, `HSL`, `RGB`, `CMYK`, `LAB`), 14px check on selected, radius 16px, 5px blur.
- **Comment `2053764458`** (App, 2026-12-20 03:10): trigger has no light/dark mode; small dropdown follows the swatch's colour mode (overlay tone), not app theme.

#### Option List Overflow Mode (`285:9151`, Demo)

- When an option list overflows available height it reduces to a max height and smoothly fades top/bottom contents using a gradient overlay matching the blurred surface colour (Figma notes this is a workaround for complex backgrounds). Build into shared `OptionList` so menus and Dropdown/Small benefit.

#### Color Shade (`87:3912`, 286×112 set) — Phase 5.1

- Rows 244×30, states `Resting`/`Hover`. Row background = shade colour itself; 8px dot + hex (`Data/md` Space Mono 18/24, overlay ink) left-padded `8px 16px`; hover adds right-aligned delta value (e.g. `+0.031`, `Data/sm`, ~60% ink). No delta at rest.
- `View=Shades` (`74:3696`, 250×774): stacks 15 Color Shade rows full-height (first 35px with top rounding then 31px rows), no swatch boolean shape. Confirm delta semantics (likely lightness/contrast delta) during 5.1.

#### Animation page additions

- `Color Picker Open` (`286:9495`, 506×1024): Color instance 250×774 with notch + in-swatch Color Picker (Sliders type, open format list), Controls stack, Information and Actions. Add to Phase 6.2 choreography.
- Other existing comments on `Contrast Check` (`138:3793`): “TODO: animate the Color Code background fading away”; hovering over contrast previews should bring down the notch like the second swatch; hover target brings down notch with a “down” arrow. Add to Phase 2.4.

#### Figma comments (all 8 readable via `Figma_Desktop.get_comments`)

1. `2053872020` — Color Picker Open: hex code remains editable.
2. `2053871988` — Color Picker Open: copy copies the currently selected colour type.
3. `2053871759` — Color Picker Open: Option List open/close animations same as current component motion.
4. `2053764458` — Dropdown/Small: follows swatch colour mode.
5. `2048634267` — Contrast Check: animate Color Code background fading away.
6. `2048633911` — Contrast Check: hover should bring down notch like 2nd swatch.
7. `2048633574` — Contrast Check: hover should bring down notch with a “down” arrow.
8. `2046625141` — resolved: algorithm selector (already implemented in Navigation).

### Audit 2026-12-17 (Phase 0.2)

**Source and limitation:** Figma Desktop MCP is not present in the current tool catalog. The values below are compiled from the 2026-12-17 Figma inspection already recorded in this roadmap. Any value marked **(provisional)** is a best-effort concrete value to unblock Phase 0 and must be checked against the named Figma Style definitions when Figma MCP access returns; no per-component ad-hoc values may be introduced in the meantime.

#### App themes and surface budget

| Role                                   | Light app theme             | Dark app theme                          | Notes                                               |
| -------------------------------------- | --------------------------- | --------------------------------------- | --------------------------------------------------- |
| Page (`app-bg`)                        | `#ffffff`                   | `#151515`                               | From `Preview/Light` and `Preview/Dark`.            |
| Raised surface (`app-panel`)           | `#ffffff`                   | `#1f1f1f`                               | Inputs/menus fall back to glass materials.          |
| Secondary surface (`app-panel-raised`) | `#f5f5f3` **(provisional)** | `#262626` **(provisional)**             | Kept inside the 2–3 shade budget.                   |
| Hover/control fill (`app-hover`)       | `#f0f0ed` **(provisional)** | `#2a2a2a` **(provisional)**             | Third background shade; interactions only.          |
| Ink (`app-ink`)                        | `#191919`                   | `#f5f5f5`                               | Light Text `#f5f5f5`, Dark Text `#191919`.          |
| Muted ink (`app-muted`)                | `#6b6b66` **(provisional)** | `#a3a3a3` **(provisional)**             | Wordmark light `#302e29a6`, dark `#f3ede0a6`.       |
| Brand ink                              | `#302e29`                   | `#ffffff`                               | Italic `color` wordmark.                            |
| Brand muted                            | `#302e29a6`                 | `#f3ede0a6`                             | Regular `auto` wordmark.                            |
| Accent / soft                          | `#4b53f3` / `#eceeff`       | `#7b82ff` / `#26294a` **(provisional)** | Preserves old accent and gives dark-theme contrast. |
| Danger / success                       | `#c22f2f` / `#1a7f37`       | `#ff8a8a` / `#4ade80` **(provisional)** | Supports `Danger Light` and Pass/Fail tags.         |

Exceptions to the 2–3 shade rule: translucent `Glass/*` fills/strokes/shine paints from Figma Styles and swatch colors themselves. No component-specific opaque background hexes are allowed.

#### Figma Style materials

| Token / Figma Style                                                 | Value                                                                                                                                       | Notes                                                                                                    |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `Glass/Background`                                                  | `#ffffff59`                                                                                                                                 | Observed option-list fill.                                                                               |
| `Glass/Background Darker`                                           | `#ffffff8c` **(provisional)**                                                                                                               | Light glass stronger fill.                                                                               |
| `Glass/Background Light`                                            | `#ffffffb8` **(provisional)**                                                                                                               | Light glass highlight fill.                                                                              |
| `Glass/Dark/Background`                                             | `#0000001a`                                                                                                                                 | Lower end of observed dark glass range.                                                                  |
| `Glass/Dark/Background Dark`                                        | `#0000004d`                                                                                                                                 | Upper end of observed dark glass range.                                                                  |
| `Glass/Dark/Background Darker`                                      | `#000000a6`                                                                                                                                 | Observed dark tooltip fill.                                                                              |
| `Glass/Stroke`                                                      | `#ffffff8c` **(provisional)**                                                                                                               | Light glass stroke.                                                                                      |
| `Glass/Stroke Light`                                                | `#ffffffb8` **(provisional)**                                                                                                               | Light highlight stroke.                                                                                  |
| `Glass/Dark/Stroke`                                                 | `#ffffff29` **(provisional)**                                                                                                               | Dark glass stroke.                                                                                       |
| `Glass/Shine Light`                                                 | conic `#ffffff00 → #ffffff1b → #ffffff52 → #ffffffa3 → #ffffffcc` mirrored                                                                  | Observed stops; symmetric conic ring.                                                                    |
| `Glass/Shine Dark`                                                  | conic `#ffffff00 → #ffffff0e → #ffffff29 → #ffffff52 → #ffffff66` mirrored                                                                  | Observed stops; used by dark controls and tooltip.                                                       |
| `Blur/Strong`                                                       | `16px`                                                                                                                                      | General glass blur token.                                                                                |
| Option list / menu blur                                             | `50px`                                                                                                                                      | Observed menu backdrop-filter, used by shared menu glass recipe.                                         |
| `Glass/Medium`                                                      | blur `16px` **(provisional)**                                                                                                               | Effect-style equivalent of `Blur/Strong`.                                                                |
| `Shadow/Light`                                                      | 6-layer soft black stack (light) **(provisional exact layers)**                                                                             | Used by tooltip, pills, light glass.                                                                     |
| `Shadow/Medium` / `Strong` / `Extra Strong`                         | progressively stronger 6-layer black stacks **(provisional exact layers)**                                                                  | Dark app glass uses `Strong`; menus use `Medium`.                                                        |
| `Combined/Strong Blur/Light` / `Medium` / `Strong` / `Extra Strong` | `Shadow/*` + blur combination recipes                                                                                                       | Implemented as shared glass recipes rather than new per-component values.                                |
| Text paints                                                         | `Light Text #f5f5f5`, `Very Light Text #ffffff`, `Light Dark Text #302e29`, `Dark Text #191919`, `Danger Light` **(provisional `#ffb4b4`)** | `Light Dark Text` and `Dark Text` are swatch-overlay/light paints; `Light Text` is overlay/app dark ink. |

#### Geometry, type, and state tokens

- Radii: swatch resting `24px`, hover also `24px` top (user correction 2026-12-20; `Swatch Roundedness Hover: 18` retired; notch still opens on hover); option list `26px`; mode trigger `46px`; color code `12px`; tooltip `8px`. Old UI keeps `panel 10px`, `menu 12px`, `editor 14px` compatibly.
- Disabled swatch opacity: `40%`.
- Fonts: Space Grotesk `400/700` (headings/badges), DM Sans `400/500` (body/interface), Space Mono `400/700` + `700 italic` (data/hex/stats + italic wordmark). Google Fonts scoped URL only.
- Tooltip (single dark style in both app themes): fill `Glass/Dark/Background Darker #000000a6`, stroke `Glass/Shine Dark`, shadow `Shadow/Light`, ink `#f5f5f5`, padding `4px 10px`, gap `10px`, min-height/height `28px`, radius `8px`, DM Sans 13px/18px, bits-ui tooltip primitive with accessible description; never native `title`.
- Swatch-overlay tone derivation: compare WCAG contrast of light ink `#f5f5f5` and dark ink `#191919` against the raw swatch color; pick the higher contrast. `light` tone means light ink/glass (dark swatches), `dark` tone means dark ink/glass (light swatches). Cross-check against Figma samples: `#e7eb90`, `#fadf63`, `#e6af2e` → dark; `#2274a5`, `#632b30` → light. Dimming: the 0.7 dark-theme rectangle seen in Figma is treated as a preview rendering detail, not a component API; overlay tone uses the raw swatch color. Re-verify dimming against Figma before adding any dimming behavior.
- Motion: **superseded by 24px hover corners / outdated Animation page** — notch opens/closes with 24px top radius preserved; old corner-fillet radii (`0 → 18`) and corner-piece translations apply only if a fillet animation is reinstated. Historic values: corner fillet `0 → 18` ~0.5s `cubic-bezier(.514, -.002, .251, 1)`; corner pieces `±23px` ~0.5s `cubic-bezier(0, 0, .58, 1)`; tag pop/scale/rotate ~0.8–1.0s, fade ~0.4s; controls slide 0.5–0.6s. All interruptible and reduced-motion aware.

#### Implementation notes (Phase 0)

- Light tokens apply to `:root, [data-theme='light']`, while dark tokens apply to `[data-theme='dark']`; the explicit light selector lets the `/kit` preview keep a light panel beside a dark panel under either app theme. Overlay tone selectors (`[data-overlay-tone='light'|'dark']`) override the adaptive `--glass-*` contract without changing app-theme tokens.
- Shared `glass-surface` / `glass-tooltip` recipes consume the adaptive glass variables. General glass blur is `16px`; the menu recipe overrides `--glass-blur` to `50px`. Tooltip is always the single dark material (`#000000a6`, light ink, dark shine stroke, light shadow) and is explicitly given `role="tooltip"` in addition to bits-ui's trigger `aria-describedby`.
- `SwatchSurface` drives `swatchPath` through `svelte/motion` `Spring` instances and passes `{ instant: prefersReducedMotion.current }` to `.set()` (Svelte 5 `Spring` has no `jump`/`next`). State v2 removes the legacy v1 key only after saving the migrated v2 snapshot succeeds.

#### Feature/action map (existing actions must survive Phase 1)

| Existing action                    | Figma target (Phase 1 mapping)                                         | Keyboard / non-drag path                |
| ---------------------------------- | ---------------------------------------------------------------------- | --------------------------------------- |
| Brand/mode caption                 | Navigation left: wordmark + mode caption                               | —                                       |
| Method select (Auto + 7 harmonies) | Navigation mode dropdown, glass trigger + option list/row              | Arrow keys, Enter, Escape               |
| Generate                           | Navigation action/icon button (exact placement confirmed in Phase 1.1) | Space                                   |
| Palette size 2–16                  | Slider/labelled slider control or settings dialog                      | Arrow keys on slider                    |
| Lock/unlock individual             | Swatch hover action + locked state                                     | `1`–`9`                                 |
| Lock all / Unlock all              | Navigation/settings action or dialog                                   | `L` / `U`                               |
| Add midpoint                       | Add-color bubble between swatches                                      | Focusable add button + Enter            |
| Remove                             | Swatch hover action                                                    | Focusable remove button                 |
| Reorder                            | Drag with grip (`text/plain` index) + keyboard alternative             | Move up/down buttons/keys               |
| Copy hex                           | Hex pill click + swatch copy action                                    | Focusable buttons; copied uppercase hex |
| Edit color                         | Floating color editor popover                                          | Focus trap/return + Escape              |
| Export `palette.txt`               | Navigation/settings action                                             | Focusable button                        |
| Status line                        | Accessible status region/toast; 4s error clear                         | `aria-live`                             |
| Contrast Check                     | Navigation Contrast state + swatch contrast view/tags/stats            | Keyboard reachable                      |
| Colorblind Test                    | Navigation Colorblind filter dropdown + split view                     | Keyboard reachable                      |
| Tweak Palette                      | Navigation Tweak mode + 4 sliders + apply/cancel/reset                 | Keyboard reachable                      |

No existing action is dropped; colour math, lock immutability, midpoint add, 2–16 bounds, reorder-with-lock, uppercase copy/export, shortcuts, drag/drop and reduced motion remain invariants.

## Phases and steps

### Phase 0 — Adopt roadmap and build foundations

- [x] **0.1 Adopt roadmap in repo**
  - Add `REDESIGN_ROADMAP.md` at repo root (copy this document, keep status boxes).
  - Add to `AGENTS.md` a short section: `REDESIGN_ROADMAP.md` is the source of truth for redesign work; **always read it before redesign work, work one requested step at a time, and update it after every step** with status, decisions, and verification.
  - Verify no unrelated user files (`TODO.md`, `.idea/`) are touched.
  - Acceptance: `AGENTS.md` points to roadmap; roadmap is formatted; user knows next step.

- [x] **0.2 Audit Figma tokens, text styles, shadows, and component states**
  - Collect exact resolved values from the named Figma Styles into a short `Design notes` section here: light/dark app surfaces (confirm only 2–3 background shades + exceptions), app-theme controls, swatch-overlay adaptive ink/glass, all `Glass/*` fills/strokes/shine, blur radii, `Shadow/*` and `Combined/Strong Blur/*` effects, radii, icon sizes, text paint styles (`Light Text`, `Dark Text`, etc.), and component states. Use `Generator/Default`, `Generator/Preview/Light`, and `Generator/Preview/Dark`.
  - Verify actual rendered behavior rather than trusting Figma variant labels: app-theme vs swatch-overlay contexts and whether/when dark swatches use a 0.7 opacity/dimming treatment. Record the rule and edge cases (light yellow, mid-tone, dark navy/plum). Tooltip rule is already decided: single dark tooltip style used in both light and dark color schemes.
  - Map existing app actions to Figma controls; list anything missing.
  - Acceptance: design tokens (light + dark, including Figma Styles materials), tooltip specs, and feature/action map documented; no implementation blockers left ambiguous.

- [x] **0.3 Design tokens, fonts, and theme foundation**
  - Load **Google Fonts** scoped to only required cuts: Space Grotesk 400/700; DM Sans 400/500; Space Mono 400/700 + 700 italic. No self-hosted woff2 files unless later requested. Verify only needed fonts/weights load.
  - Expand `src/routes/layout.css` `@theme` with redesign tokens for light/dark app surfaces (restricted 2–3 shades + documented exceptions), app ink, swatch-overlay ink/glass, accents, Figma Style glass fills, conic shine strokes, shadows, blur radii, radii, motion easings, and the single dark custom tooltip material; map existing tokens compatibly while old UI still builds. Put reusable glass recipes (e.g. glass surface classes including `backdrop-filter` blur + conic stroke + shadow) in `src/lib/ui.ts` so components do not hand-roll materials.
  - Add light/dark **app theme** switching mechanism (`data-theme` on `html`, system default + persisted override placeholder) covering `Preview/Dark` `#151515` page background and `Preview/Light` `#ffffff` page/light ink/glass treatments. Keep swatch-overlay tone separate and luminance-derived.
  - Do not break current page yet; `pnpm check`, `pnpm build` stay green.
  - Acceptance: light/dark app tokens and scoped Google Fonts load; Figma Style glass/shadow/blur tokens match audit; app theme toggle previewable in isolation; overlay adaptive helper documented; existing page still works.

- [x] **0.4 Motion primitives and notch geometry integration**
  - Promote prototype `src/lib/notch.ts` to production geometry module; keep `tests/notch.test.ts`.
  - Add shared motion configuration (`spring` stiffness/damping presets, durations, easings, reduced-motion helper) in `src/lib/motion.ts` or equivalent.
  - Create a reusable `SwatchSurface`/`SwatchShape` component using `<path>` + spring-driven notch params; keep `/notch` harness temporarily if useful, otherwise remove after real swatch uses it.
  - Acceptance: notch in/out/width built into component; unit tests + reduced-motion behavior verified.

- [x] **0.5 Component kit foundation (build primitives first, polish while integrating)**
  - Install `@lucide/svelte`; replace ad-hoc icon usage in new UI with Lucide imports per docs (`@lucide/svelte/icons/<name>`), tree-shaken. Old `Icon.svelte`/`icons.ts` are deleted in Step 1.1a (replaced by direct Lucide imports in old components too; no wrapper).
  - Build normalized, semantic Svelte primitives covering the Figma families: icon button, button, glass surface/pill (using shared Figma Styles tokens/recipes), dropdown/option list/row, tag, slider/thumb, dialog, color code/name, **custom dark Tooltip used in both color schemes** (bits-ui tooltip primitive, glass pill per Tooltip specs; no native browser `title` tooltips). Use bits-ui primitives for menus/popovers/sliders/tooltips/dialogs.
  - Build a temporary interactive component preview route (e.g. `/kit`, unlisted in nav; remove in Phase 8 cleanup) that shows every primitive with resting/hover/focus/disabled states in **both app themes** and **over both dark and light swatch colors** (overlay adaptive tone), including custom dark tooltip examples on icon controls and over swatches in both app themes (matching `Default` / `Preview/Light` / `Preview/Dark`).
  - Keep APIs small and semantic; do not mirror Figma `Background=`/`Color Scheme=` enums. Good enough to use in Phase 1; refine each component as real screens consume it rather than waiting for universal perfection.
  - Acceptance: primitives render and behave in preview in light/dark app + light/dark swatch contexts; custom tooltip shows on hover/focus and never native tooltip; glass fills/blur/strokes/shadows use shared Figma Style tokens; keyboard/focus states work; `pnpm check`/`build` green.

- [x] **0.6 State model and migration**
  - Extend persisted state to v2: palette colors/locks/method, app theme scheme, active swatch view, colorblind simulation type, tweak draft/active mode as needed.
  - Read existing `autocolor.state.v1`; migrate safely, ignore corrupt data, keep defaults.
  - Add tests for migration and fallback.
  - Acceptance: old saved palettes load; new fields persist; corrupt storage doesn't crash.

### Phase 1 — App shell, visual system, and existing feature parity

- [x] **1.1 Navigation shell**
  - Build new 62px Navigation component using Phase 0.5 primitives and Lucide icons: brand, mode caption, method/dropdown controls, icon buttons, states for Default/Contrast/Colorblind/Tweak.
  - Use bits-ui `DropdownMenu`/popover primitives for menus; icon-only controls labelled with `aria-label` and `aria-pressed` where relevant and wrapped in the custom Tooltip (never native `title`). Controls on the navigation/background follow app theme only.
  - Use the light preview's open-menu glass treatment (`Preview/Light`) and dark preview equivalent (`Preview/Dark`) via shared glass recipes/tokens, not one-off component styles.
  - Preserve existing shortcut handling and focus styles.
  - Acceptance: shell matches Figma structure in light/dark app themes; menu opens/closes via mouse + keyboard; Escape closes overlays.

- [x] **1.1a Styling foundation and structural cleanup** (inserted before 1.2 on 2026-12-19; completed 2026-12-19)
  - **Styling foundation**
    - Create `src/lib/styles/tokens.css` (theme/overlay `--scheme-*` blocks, `@theme`, `@property`, token values), `src/lib/styles/materials.css` (`@utility material` + semantic recipe classes) and `src/lib/styles/motion.css` (all `@keyframes` and `motion-*` utilities from the 2026-12-19 animation commit: dialog overlay/panel/body/action, option list/row, fade, plus the `prefers-reduced-motion` disable); `src/routes/layout.css` imports them and keeps only base/global rules (reset).
    - Deduplicate the `--scheme-*` blocks: merge `:root, [data-theme='light'], [data-overlay-tone='dark']` and `[data-theme='dark'], [data-overlay-tone='light']`; keep app-only tokens in theme blocks.
    - Move every material recipe out of `src/lib/ui.ts` into CSS keyed by semantic class + `data-*` attributes (e.g. `.material-trigger` with `[data-variant='glass'|'transparent']`, same pattern for button, icon button, option list/row, tag, color code, tooltip, dialog, slider, panel, navigation). Components keep their existing semantic props and set `data-variant`/`data-tone`/`data-size`; CSS owns all `--material-*` wiring. No `[--material-*:...]` arbitrary-property utilities in TypeScript.
    - Move layout-only values (widths, gaps, padding) into normal Tailwind utilities in component markup; remove conflicting defaults (`menuTriggerWidthClass` 183.33px, `optionListWidthClass` 182px vs Navigation's 180/179px overrides).
    - Shrink `src/lib/ui.ts` to `cn()` (replacing the `.filter(Boolean).join(' ')` sites, including the new ones in `Dialog`/`SelectMenu`/`OptionRow`) plus at most a few layout-only constants; delete all dead exports/legacy aliases (`appFocusRingClass`, `disabledClass`, `sliderRangeClass`, `buttonClass`, legacy `actionButton*`, `glass*`, `menuTriggerClass`, `optionListBaseClass`, `optionListClass`, and the motion class constants added by commit `e1da38f`: `dialogBodyInMotionClass`, `dialogBodyOutMotionClass`, `dialogCancelInMotionClass`, `dialogCancelOutMotionClass`, `dialogConfirmInMotionClass`, `dialogConfirmOutMotionClass`, `optionRowInMotionClass`, `optionRowOutMotionClass`, `menuChevronClass`, `menuChevronOpenClass`, `menuChevronClosedClass`).
    - **Motion selection via `data-state`:** replace the open/closed ternary class switches from commit `e1da38f` with CSS driven by `data-state`/`data-open`:
      - `Dialog.svelte`: body/action buttons get `data-state={open ? 'open' : 'closed'}` (or the element's `data-state`) and the CSS in `motion.css` selects `.motion-dialog-body[data-state='closed']` etc. instead of swapping class names; the per-button stagger delays (`--motion-action-in-delay`, `--motion-action-out-*-delay`) move into a `data-action='cancel'|'confirm'` CSS rule, not `dialogCancelOutMotionClass`/`dialogConfirmOutMotionClass`.
      - `OptionRow.svelte`: rows get `data-state={open ? 'open' : 'closed'}` and the row classes become `.motion-option-row[data-state='open'|'closed']`; keep the `--option-row-open-delay`/`--option-row-close-delay` inline custom properties computed from `dropdownRowDelay`/`dropdownRowCloseDelay` (data-driven, fine) or move to a helper.
      - `SelectMenu.svelte`: chevron uses `data-open` (or `data-state`) with CSS rules `.menu-chevron[data-open='true'] { rotate: 180deg; … }` and the open/closed easings defined in CSS; remove the `menuChevron*Class` exports.
    - Standardize variant selection on `Record` maps or CSS `data-*` rules instead of nested ternaries (`Button`, `Tag`, `IconButton`, `Slider`).
    - Allow scoped component `<style>` for bespoke visuals (SV colour pad, swatch silhouette/overlay); document the rule in AGENTS.md (already updated in plan docs).
    - **Icons:** remove hand-rolled icons — replace `Icon.svelte` usage in old `Swatch.svelte`/`ToolButton.svelte`/`ColorEditor.svelte` and `/notch` with direct `@lucide/svelte/icons/<name>` imports (no wrapper component), then delete `src/lib/components/Icon.svelte` and `src/lib/icons.ts`. Kit icons stay direct Lucide imports.
    - Update `tests/design-tokens.test.ts`: rename to `.spec.ts`, assert the CSS contract (token values, `@property` non-inheritance, material transition list, no `figma` identifiers/no brightness hacks across `styles/*.css` + kit), drop assertions on `ui.ts` string content and the `no <style>` kit rule; keep the Dialog no-X/no-close guardrail.
    - Update `tests/motion.test.ts` (from commit `e1da38f`): rename to `motion.spec.ts` and read keyframes/utilities from `src/lib/styles/motion.css` instead of `src/routes/layout.css` (assert the reduced-motion disable there too). Keep `src/lib/dropdown.ts` + `tests/dropdown.test.ts` (rename to `dropdown.spec.ts`) as-is — pure geometry module, already tested.
    - Add component browser specs for the motion refactor: dialog open/close states (`data-state`), option row stagger delays from `dropdownRowDelay`/`dropdownRowCloseDelay`, SelectMenu chevron rotation and side choice via `chooseDropdownSide`, reduced-motion disabling animations.
  - **Structural cleanup**
    - Split `src/lib/state.ts` into `src/lib/state/schema.ts` (types, defaults, `oneOf` guards, loop-based `sanitizeTweakDraft`, shared slider bounds, version→migrate map, v1→v2 migration) and `src/lib/state/storage.ts` (localStorage load/save/migrate-on-load); keep `autocolor.state.v2`/v1 keys.
    - Add `src/lib/contrast.ts` (relative luminance, WCAG contrast ratio, ink choice) and have `overlay.ts` consume it; `src/lib/palette/operations.ts` for pure palette ops (size, add midpoint, remove, move + lock, toggle/lock-all/unlock-all, update colour); small `clipboard.ts`/`download.ts`/`shortcuts.ts` helpers extracted from `+page.svelte`.
    - `+page.svelte` uses `createDefaultState` + a `toPersistedState` mapper instead of re-declaring defaults and snapshot; consolidate `theme.ts` to one apply + one watch API.
    - Consolidate `clamp`/`wrapHue` into one home (`stats.ts` or `math.ts`); move inline colorblind label map out of `Navigation` into the labels module (`methods.ts` or `labels.ts`); clean up `auto/index.ts` re-export drift; remove unused `track` param from `formatSliderValue` or use it.
    - Plan component folders: new shell components in `components/shell/`, palette components in `components/palette/`, primitives in `components/kit/`; legacy components stay in `components/` until replaced in 1.2–1.4.
  - **Testing foundation**
    - Standardize on `.spec.ts`; rename existing `.test.ts` files and update imports.
    - Add `@playwright/test` + `playwright.config.ts` (`webServer` builds and previews the static output, desktop Chromium, fixed viewport, baseURL) and `package.json` script `test:e2e`.
    - Initial E2E smoke suite against the real static build: load/default palette renders; Space regenerates without mutating locks; lock all/unlock all; palette size 2–16; add midpoint/remove/reorder; edit colour; copy hex (Clipboard API + fallback); export `palette.txt`; persistence reload; legacy v1 migration; corrupt storage fallback; light/dark theme + language switch; reduced-motion; base-path build (`BASE_PATH=/autocolor`); build contains no `cassette.json` and makes no runtime network/API calls.
    - Visual snapshots (Playwright `toHaveScreenshot`) for kit primitives and key views in light/dark themes, deterministic (fixed colours, fixed viewport, no random generation); update only for intentional visual changes.
    - TDD specs first for pure modules: `palette/operations`, `state/schema` + `storage`, `contrast`, `shortcuts`, `clipboard`, `cn`.
    - Component behaviour tests via existing Vitest browser project (`tests/**/*.svelte.spec.ts`) for the kit primitives touched by the recipe move (menu open/close/keyboard/Escape, dialog focus/Escape, tooltip, slider keys/ARIA) to prove the CSS refactor is behaviour-preserving.
  - Acceptance: `pnpm check`, `pnpm lint`, `pnpm test` (node + Chromium), `pnpm test:e2e`, `pnpm build` green; `ui.ts` has no material recipes, motion class constants, or dead exports; kit renders identically (visual snapshots) in light/dark and overlay contexts; dialog/dropdown motion (from commit `e1da38f`) still plays and reduced-motion disables it; no hand-rolled icon component remains; roadmap + AGENTS.md styling/testing rules updated.

- [x] **1.2 Swatch cards and palette layout** (completed 2026-12-20)
  - Replace current flat color columns with full-height rounded swatch cards, **8px gaps**, bottom glass hex code chip + color name, hover controls/actions; overlay ink/glass derives from swatch color (not app theme). Match Figma Style glass/stroke/shadow values for chips and controls, and use the custom Tooltip for hover hints (e.g. “Copy color HEX code”).
  - Integrate `SwatchSurface` notch/roundness tokens (`24` resting, `24` hover top corners per 2026-12-20 user correction; disabled opacity), plus overlay tone helper from Phase 0.3.
  - Add color-name utility using **meodai/color-names** (`color-name-list`): nearest-name lookup with tests matching examples like “Rich Cerulean”, “Lime Cream”; choose lean subset/compact table to keep bundle sane (full list is ~1.22 MB; do not fetch API at runtime).
  - **Tests:** TDD nearest-name lookup specs (ties, neutrals, missing table) before implementation; component behaviour test for hex chip + name + overlay tone derivation; extend Playwright E2E smoke to assert swatch cards render with 8px gaps and lock toggle works; add deterministic visual snapshots of default/hover swatch cards in light/dark app themes and over light/dark swatches.
  - Acceptance: palette renders default/hover/disabled states per Figma in light/dark app themes; overlay text remains readable on dark and light swatches; existing palette generation still displays; specs, E2E and visual snapshots pass.

- [x] **1.2a Colour engine (Culori) migration** (completed 2026-12-20)
  - Install `culori`, use `culori/fn` with only the registered modes we need (`rgb`, `hsl`, `hsv`, `hwb`, `lab`, `lch`, `oklab`, `oklch`, `xyz`); replace hand-rolled conversions/formatting/difference/luminance internals while keeping a clean project-owned API (no compatibility façade for old signatures — refactor callers directly).
  - Add colour-format functions for the picker: hex, HSB, HSL, RGB, CMYK, LAB strings and parsing/normalisation. CMYK is custom (no library support): write a short research note (device vs colour-managed CMYK, percentages/rounding) first, then implement and test the format output and normalisation rules.
  - **Tests:** TDD — test our behaviour only: hex input normalisation (leading `#` stripped, 8-digit alpha dropped, case, invalid), format output shapes/precision, round-trip invariants through our API, domain rules (locks, midpoint, uppercase export). Do **not** re-test Culori's colour science (no duplicate CIEDE2000/lab conversion fixtures beyond a smoke parse/format sanity check).
  - Acceptance: `color.ts` internals use Culori; all existing colour/generator/palette tests still pass with no duplicated library math tests; picker format functions ready for 1.3b.

- [x] **1.2b Tooltip behaviour and swatch hex-chip tooltip** (completed 2026-12-21)
  - Stay on **bits-ui `Tooltip`** (decision 2026-12-20: do **not** add Tippy.js; bits-ui 2.22 already covers the requested behaviour). Keep the single dark glass `GlassTooltip` material/recipe and `AGENTS.md` bits-ui rule.
  - Global tooltip config: `Tooltip.Provider delayDuration={500}` (currently 120ms) and non-interactive/non-hoverable content (`disableHoverableContent` on the provider/root; `pointer-events: none`, no lingering when the pointer moves onto the tooltip); keep no `Tooltip.Arrow` and `select-none` content. Keyboard focus still opens the tooltip; Escape and blur still dismiss; tooltips stay accessible (`aria-describedby`, `role="tooltip"`, no native `title`).
  - Singleton groups: use bits-ui `Tooltip.createTether()` with one `Tooltip.Root`/`Tooltip.Content` per group and triggers passing `tether` + `payload` (shared content swaps between sibling triggers without closing/reopening, using the provider skip-delay grace; smooth transition between siblings where practical via `motion.css`). Apply to the swatch `Controls` stack, the top `Actions` strip (grip + contrast), and the Navigation/header icon-button groups.
  - Add a tooltip to the big hex chip (the clickable `ColorCode` in the swatch): label **“Copy color Hex Code”** (Figma preview label; add message key in `en`/`pt`/`fr`, keep click-to-copy behaviour intact).
  - **Tests:** browser specs for the 500ms delay, non-hoverable/non-lingering content, singleton switching within a group (including keyboard focus), no arrow rendered, Escape/blur dismissal, and the hex-chip tooltip label; assert zero native `title` attributes; refresh deterministic snapshots if tooltip visuals change.
  - Acceptance: all UI hints use the single dark custom tooltip via bits-ui with 500ms delay, no arrow, non-hoverable content and singleton groups; hex chip shows “Copy color Hex Code” on hover/focus; no native `title` anywhere; tests/prettier/check pass.

- [ ] **1.3a Swatch interactions parity**
  - **Plan: pending** (XL) — `docs/plans/1.3a-swatch-interactions.md`
  - Reimplement lock, copy hex, remove, add midpoint bubble, drag reorder (`text/plain` indices) and keyboard non-drag alternatives in new visuals; wire the `View=Color Picker` open/close affordance (the picker itself lands in 1.3b), keeping the old colour-editor path only until replaced.
  - Implement the new **`View=Locked`** states (`289:3596`/`289:3614` resting, `289:3739`/`289:3757` hover): resting locked shows the 44×44 glass circle with closed-lock icon; hover locked opens the notch + `Actions` + `Controls` stack with the closed-lock active button, plus the user-requested lock/unlock animation (Controls surface shrinks/grows 212px ↔ lock-button height, non-lock buttons fade, lock icon open ↔ closed) per Design notes; reduced-motion snap.
  - **Copy → Shades control swap (from `TODO.md`):** per Figma, the `Controls` stack's copy button should become the `rows-3` **Shades** button that opens the `View=Shades` ladder (the ladder itself lands in Phase 5.1). Hex copying stays on the clickable bottom hex chip (with its 1.2b tooltip) and the Color Picker copy button. Until 5.1 ships, keep the `rows-3` button wired to the Shades affordance without losing the copy capability (chip + picker cover it); remove any leftover copy icon in the `Controls` stack.
  - Keep min 2/max 16 rules, locks move with reorder, locks never mutate.
  - **Tests:** Vitest browser component tests per interaction (lock toggle, locked resting hover states, lock unlock collapse animation, copy hex + fallback, remove blocked at 2, add midpoint capped at 16, drag reorder via `DataTransfer` + non-drag buttons, keyboard shortcuts suppressed inside inputs/menus/dialogs); extend E2E smoke with the full mouse flow and keyboard-only flow; visual snapshots for hover controls/locked swatch states.
  - Acceptance: all existing swatch interactions work via mouse and keyboard (except colour editing pending 1.3b); locked states match Figma and animate; no regression in tests; E2E and snapshots pass.

- [ ] **1.3b Color Picker, Dropdown/Small, editable slider values**
  - **Plan: pending** (XL) — `docs/plans/1.3b-color-picker.md`
  - Build **`ColorPicker.svelte`** as an independent kit component (Figma `Color Picker` `285:9196`): variants `hex` (200×174) and `sliders` (200×280), always-dark card material per the 2026-12-20 audit; brightness-saturation pad with pointer + keyboard control and 16×16 handle; **invisible editable hex input** (always hex even when another format is selected; accepts with/without leading `#`, strips `#` and drops alpha from 8-digit paste, uppercase on commit, keeps partial text while focused, reverts invalid input); muted `#` prefix; copy button copies the selected format string; `Dropdown/Small` format selector (`Hex`/`HSB`/`HSL`/`RGB`/`CMYK`/`LAB`); sliders variant adds Hue 0–360, Saturation 0–100, Brightness 0–100. Props only (`value`, `onchange`, `format`, `onformatchange`, `variant`, `tone`, `oncopy`), no swatch/persistence imports.
  - Build compact **Dropdown/Small** (overlay-tone following swatch colour mode, not app theme) on bits-ui `DropdownMenu`; add **Option List overflow mode** (cap height + gradient fade top/bottom) to the shared `OptionList`; reuse existing dropdown motion.
  - Compose the picker inside the swatch `View=Color Picker` (notch, controls stack close/edit/arrange, Information, Actions) and remove the legacy `ColorEditor.svelte`/popover usage.
  - Add **editable numeric values to `Labelled Slider`** (digits only, letters/decimals rejected, leading `-` for signed ranges, clamp on commit, revert invalid, Enter/blur commits, `inputmode="numeric"` for mobile numeric keyboard, shortcuts suppressed while typing); use it in the picker sliders and the Tweak Palette sliders (hue range `-180..180`, others `-100..100`).
  - Persist selected colour format (`colorFormat`) and picker view state in schema (`state/schema.ts`, still v2-compatible with defaults); add message keys for format labels, “copy format”, slider labels, invalid input hints in `en/fr/pt`.
  - **Tests:** TDD pure specs for hex input normalisation (with/without `#`, 8-digit alpha, case, whitespace, invalid), format copy strings, numeric-input parser (digits only, letters rejected, signed ranges, clamp/revert); browser specs for pad drag/keyboard, hex typing/commit/revert, format switch + copy payloads, editable slider values in picker and Tweak, shortcuts suppressed, dropdown tone follow, overflow fade; `/kit` standalone ColorPicker + Dropdown/Small + visual snapshots in light/dark/overlay contexts; E2E copy-format and picker open/close flow.
  - Acceptance: picker matches Figma in both types, hex remains editable regardless of format, copied text matches selected format, editable slider values work in picker and Tweak, dropdown follows swatch tone, overflow list fades, component usable standalone in `/kit`; all tests/E2E/snapshots pass.

- [ ] **1.4 Remaining controls: palette size, lock all/unlock all, export, status, settings**
  - **Plan: pending** (XL) — `docs/plans/1.4-controls-settings.md`
  - Map Button, Dialog, Slider/Labelled Slider, Option List/Row, and navigation/settings icon controls to existing actions using kit primitives.
  - Implement palette size control, lock/unlock all, export `palette.txt`, status messages (4s error-clear behavior), settings dialog (opened from Navigation settings button; see settings spec below).
  - Update copy to Paraglide keys in all locales; preserve shortcut table.
  - **Settings dialog spec (from `TODO.md` Settings, 2026-12-20):** build the settings screen using kit `Dialog`, `SelectMenu`/`OptionList`/`OptionRow`, and a bits-ui toggle/switch (or `Button` with `aria-pressed`) for booleans. Persist every setting in `autocolor.state.v2` with defaults and sanitisation in `state/schema.ts` (no v3 migration needed; validate on load):
    - **Color scheme:** `dark` / `light` / `auto` (system). Reuses `ThemePreference` (`system`/`light`/`dark`; display `auto` for system) and `theme.ts` apply/watch; `auto` follows `prefers-color-scheme` live.
    - **Generated palette settings:** scope is TBD; reserve the settings section and open question (below) for candidate defaults (e.g. default palette size, default method/harmony, Auto generation options). Only add concrete controls once decided; do not ship placeholder controls.
    - **Copy Hex with # or no:** boolean `copyHexHash` (default `true`, preserves current `#2274A5` clipboard behaviour); `clipboardHex` honours it so copying from the hex chip, copy control, and picker uses the preference; `palette.txt` export remains newline-separated uppercase hex as documented unless explicitly changed later.
    - **Reduce motion:** boolean `reduceMotion` (default `false`); when true, force the reduced-motion path globally (CSS `data-reduce-motion` attribute on `<html>` / `motion.css` disable + Svelte spring `instant` helper), in addition to honouring `prefers-reduced-motion: reduce`. Setting turns motion off immediately and persists across reloads; does not disable functional transitions needed for state visibility.
    - **Reduce transparency:** boolean `reduceTransparency` (default `false`); when true, replace glass/translucent fills and `backdrop-filter` blur with opaque fallbacks built from the existing 2–3 app-theme surface shades (e.g. via `[data-reduce-transparency='true']` token/recipe overrides in `tokens.css`/`materials.css`), also honouring `prefers-reduced-transparency: reduce`. Glass shapes/radii/shadows/ink stay; overlays remain readable in light/dark and overlay tones.
    - **Language:** `en` / `pt` / `fr` selector; persists in state v2 (`language`, validated against locales) and applies Paraglide locale on change + load; updates `document.documentElement.lang` immediately; all new settings labels/descriptions added to `en`/`pt`/`fr`.
  - **Tests:** component tests for Slider keyboard/ARIA values, Dialog focus trap/Escape/return, status 4s error-clear timer, settings dialog controls and persistence; unit specs for state defaults/sanitisation of new `copyHexHash`/`reduceMotion`/`reduceTransparency`/`language` fields and `clipboardHex` hash preference; E2E for palette size 2–16, lock/unlock all, export download `palette.txt`, copy-hex hash toggle, reduce motion (no animations, instant transitions), reduce transparency (no backdrop blur/opaque fallbacks), language switch across en/pt/fr + `documentElement.lang` after reload, theme (auto/light/dark) persistence, and status region; visual snapshots for dialog/slider/status states in light/dark and settings dialog (motion/transparency reduced variants).
  - Acceptance: full feature parity with current app; light/dark/auto app theme switch persisted; all six settings rows implemented (with generated-palette scope resolved or explicitly deferred); reduce motion/transparency/language/copy-hash settings work and persist; `pnpm check`, `lint`, `test`, `test:e2e`, `build` green for touched files.

- [ ] **1.5 Visual polish pass on shell**
  - **Plan: pending** (L) — `docs/plans/1.5-visual-polish.md`
  - Glass/blur, shadows, typography scale, focus rings, hover/pressed states, scroll/overflow behavior (desktop). Refine kit primitives based on real usage without breaking Phase 0.5 preview. Audit every glass surface against Figma Styles (fill/stroke/shine/blur/shadow); remove ad-hoc values and ensure only the intended 2–3 background shades per theme.
  - Update stale AGENTS.md visual-language rules to describe the new design system and tokens.
  - **Tests:** refresh deterministic visual snapshots for the shell and swatches in light/dark; E2E pass across both themes; confirm no native `title` attributes in the rendered DOM (axe/manual check).
  - Acceptance: desktop shell matches Figma key screens in light/dark app themes; no hard-coded colors/text where tokens/messages exist; all glass materials map to shared Figma Style tokens; all hints use custom tooltip (no native tooltip); E2E and snapshots pass.

- [ ] **1.6 Module structure pass (group `src/lib` by concern)** (inserted 2026-12-21 after 1.5; must land before Phase 2)
  - **Context:** Step 1.1a only folded the parts its target tree named (`state/`, `palette/`, `styles/`, `components/{kit,shell,palette}`); the 2026-12-19 analysis deliberately left the rest flat. Extraction from `+page.svelte` and `color-names.ts` then grew the root to 19 `.ts` modules, and Phases 2–6 add `colorblind.ts`, `tweak.ts`, `shades.ts`, `rolling-number.ts` at the root unless we group now. This step completes the deferred structural cleanup before new feature modules land.
  - **Target tree** (`src/lib`; every module in its concern folder, no `.ts` at the root):

    | Concern                                 | Folder        | Current                                                                                               | Planned                                                                                                 |
    | --------------------------------------- | ------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
    | Colour engine + colour math             | `color/`      | `color.ts`, `contrast.ts`, `color-names.ts`                                                           | `colorblind.ts` (3.1), `tweak.ts` (4.1), `shades.ts` (5.1)                                              |
    | Palette structure + ops                 | `palette/`    | `index.ts`, `operations.ts`                                                                           | —                                                                                                       |
    | Generation + statistics                 | `generate/`   | `stats.ts`, `generator.ts`, `auto/`                                                                   | —                                                                                                       |
    | Translated option labels/hints          | `labels/`     | `methods.ts` (method + colorblind/view labels)                                                        | any future option label maps                                                                            |
    | Persisted state + app context           | `state/`      | `schema.ts`, `storage.ts`, `theme.ts`, `overlay.ts`, `surface.ts`                                     | —                                                                                                       |
    | UI mechanics (geometry/motion/controls) | `ui/`         | `cn.ts` (from `ui.ts`), `notch.ts`, `motion.ts`, `slider.ts`, `dropdown.ts`, `navigation.ts`          | `rolling-number.ts` (6.2a)                                                                              |
    | Browser APIs                            | `browser/`    | `clipboard.ts`, `download.ts`, `shortcuts.ts`                                                         | —                                                                                                       |
    | Data assets (training + prior)          | `data/`       | `cassette.ts`, `cassette.json`, `prior.json`                                                          | —                                                                                                       |
    | CSS tokens/recipes/motion               | `styles/`     | `tokens.css`, `materials.css`, `motion.css`                                                           | —                                                                                                       |
    | Components by role                      | `components/` | `kit/`, `shell/`, `palette/`; move `SwatchSurface.svelte` from `components/` to `components/palette/` | legacy `Bottombar`/`ColorEditor`/`Swatch`/`ToolButton`/`Topbar` stay at `components/` until 1.3–1.4/8.1 |

  - **Placement rules for new modules:** pure colour work → `color/`; palette-level metrics/ops → `palette/`; sampling/statistics/prior → `generate/`; translated labels → `labels/`; state/theme/overlay/surface context → `state/`; geometry/motion/control mechanics and class-name joining → `ui/`; Clipboard/download/keyboard → `browser/`; JSON corpora/priors → `data/`; CSS → `styles/`; Svelte components → `components/{kit,shell,palette}`.
  - **Mechanics:** pure file moves + import rewrites through `#lib/...`; rename `ui.ts` → `ui/cn.ts` and update every `cn` import; update `generate/auto/prior.ts` (`../../data/prior.json`), `data/cassette.ts`, and the training scripts (`scripts/build-prior.ts`, `scripts/evaluate-prior.ts`, `scripts/curate.ts`, `scripts/analyze-curation.ts`) for the new cassette/prior paths; no exported symbol renames beyond the path change; no behaviour or visual change. `#lib/*` already maps to `src/lib/*`, so `package.json`/`tsconfig.json` need no change.
  - **Do not:** move legacy components scheduled for deletion; rename tests or regroup `tests/` (they stay flat, only imports change); rewrite historical Progress log entries (only current/future roadmap references and the AGENTS.md architecture map move to the new paths).
  - **Tests:** existing unit, browser, E2E and visual suites must pass unchanged except import paths; add a structure guard spec asserting no `.ts` files at `src/lib` root and that no runtime module imports `#lib/data/cassette`; the build/E2E no-cassette assertions keep covering `build/`.
  - **Verification:** `pnpm check`, `pnpm lint`, `pnpm test`, `pnpm test:e2e`, `pnpm build`, `pnpm check:prior`; `git diff` shows only moves and import paths; visual snapshots unchanged; `build/` still contains no `cassette.json`.
  - Acceptance: every module lives in its concern folder with no `.ts` at `src/lib` root; imports, scripts, tests, AGENTS.md architecture map and forward-looking roadmap paths updated; no behaviour/visual change; all gates green.

### Phase 2 — Contrast Check

- [ ] **2.1 Contrast math and stats module**
  - Add `src/lib/contrast.ts`: relative luminance, WCAG contrast ratio, AA/AAA thresholds for large/normal/UI text, automatic foreground choice (black/white/current preview), ΔH/ΔL/LC calculations from existing color/Lab utilities.
  - Add Vitest coverage with known contrast pairs and boundary thresholds.
  - **Tests:** TDD — write boundary specs (black/white, AA/AAA large/normal/UI thresholds, automatic foreground choice, ΔH/ΔL/LC) before implementing.
  - Acceptance: pure functions tested; no UI dependency.

- [ ] **2.2 Contrast view in swatches**
  - **Plan: pending** (L) — `docs/plans/2.2-contrast-view.md`
  - Add `View=Contrast` rendering per Figma: eyebrow/title/body/UI preview samples on swatch color, automatic readable foreground, Pass/Fail `Tag`s, `Stat` readouts, hex/name.
  - Wire navigation Contrast state and persistence of active view.
  - Ensure result text is screen-reader accessible (not color-only; includes Pass/Fail labels and ratios).
  - **Tests:** component test for Contrast view rendering and Pass/Fail labels/ratios; E2E toggling Contrast persists active view and leaves locks untouched; visual snapshots of contrast swatches (Pass and Fail cases) in light/dark.
  - Acceptance: toggling Contrast updates all swatches; AA/AAA outcomes match computed ratios; locked colors unaffected; unit/UI checks and snapshots pass.

- [ ] **2.3 Contrast interactions and drag states**
  - Inspect Figma `Contrast Drag`, `Contrast Drag In`, `Basic Contrast Check` variants and implement foreground/background preview interaction (e.g., drag/choose text color, swap foreground/background if designed) without mutating locked swatches.
  - Add keyboard/button alternative for every drag action.
  - **Tests:** component tests for drag and keyboard/button equivalents; E2E contrast interaction flow; verify locked swatches never change.
  - Acceptance: all Figma contrast states reachable; drag has non-drag path; Escape closes overlays.

- [ ] **2.4 Contrast motion and polish**
  - Recreate Animation page Contrast Check choreography: swatch notch/width change, controls/actions slide/fade, tag pop/rotate, stats focus swipe; reversible and reduced-motion safe. Include Figma comments: animate Color Code background fading away on hover; hovering contrast previews/targets brings down the notch with a “down” arrow like the second swatch.
  - **Tests:** Playwright browser checks for motion, comment-driven notch/arrow states, reduced-motion fallback; visual snapshots mid/post transition.
  - Acceptance: interaction feels fluid when toggling/ interrupting; no layout jank; verified in browser; comments covered.

### Phase 3 — Colorblind Test

- [ ] **3.1 Colorblind simulation module**
  - Add `src/lib/colorblind.ts`: simulation matrices (inspect Figma dropdown for full set; at least Protanopia, Deuteranopia, Tritanopia, likely Achromatopsia), sRGB clamping/gamut handling, display-safe output.
  - Add Vitest fixtures for each simulation mode and gray/primary edge cases.
  - **Tests:** TDD — write simulation fixtures (each mode, grays, primaries, gamut clamping) before implementing.
  - Acceptance: pure conversion functions tested; original palette never mutated.

- [ ] **3.2 Colorblind navigation and filter dropdown**
  - Implement Navigation `Colorblindness` state and icon dropdown/option list for simulation choice; show selected state, hover/open states, keyboard navigation, aria labels.
  - Persist selected filter in state v2.
  - Acceptance: filter selection works by mouse and keyboard; dropdown closes on Escape/outside click.

- [ ] **3.3 Split original/simulated swatch view**
  - **Plan: pending** (L) — `docs/plans/3.3-colorblind-split.md`
  - Implement `View=Split` cards: original color top, simulated color bottom, divider notch/arrows, labels/hex; animate divider/card states per Figma.
  - Keep colors display-only: no generation, lock, copy, or export behavior changes; copy still copies true hex unless Figma explicitly specifies otherwise.
  - **Tests:** unit test for display-only invariance (simulation never touches palette/locks/export); component test for filter change + split view; E2E colorblind flow; visual snapshots of split cards per filter.
  - Acceptance: split view updates with filter + palette; visual match; tests for display-only invariance; snapshots pass.

- [ ] **3.4 Colorblind motion and polish**
  - Add fluid transition between original/simulated halves, filter changes, and hover controls; reduced-motion fallback.
  - Acceptance: smooth switch/interrupt; no performance issue with backdrop blur; browser verified.

### Phase 4 — Tweak Palette

- [ ] **4.1 Tweak transforms module**
  - Add `src/lib/tweak.ts`: pure transforms for global Hue, Saturation, Brightness, Temperature around base palette; define units/ranges matching Figma sliders (Tweak **Hue `-180..180`**, Saturation/Brightness/Temperature `-100..100`; picker sliders differ: Hue `0..360`, Sat/Bright `0..100`); preserve locks exactly; deterministic output.
  - Add tests for zero delta, boundaries, lock preservation, round-trip/reset, temperature direction.
  - **Tests:** TDD — write these specs before implementing the transforms.
  - Acceptance: pure functions tested; no mutation of stored base palette.

- [ ] **4.2 Tweak UI and live preview**
  - **Plan: pending** (L) — `docs/plans/4.2-tweak-ui.md`
  - Implement Navigation `Tweak Palette` state and `Palette Adjustment` bar with 4 bits-ui `Slider`s (`Labelled Slider`, custom `Thumb`), applying changes to a draft preview row (second palette strip) while keeping committed palette separate.
  - Add apply/confirm, cancel/undo, reset controls matching Figma; active slider values are **editable numeric fields** (same component as picker Labelled Slider; digits only, signed `-` allowed for hue `-180..180` and the other signed tracks, clamp/revert, `inputmode="numeric"`); preserve keyboard access and suppress global shortcuts while typing.
  - Update Paraglide keys in all locales.
  - **Tests:** component tests for slider keyboard/ARIA + editable numeric values (digits-only, minus handling, clamp/revert) + draft preview; E2E tweak flow (preview → cancel restores exact palette; confirm commits only unlocked colours); visual snapshot of tweak bar + preview row.
  - Acceptance: dragging sliders previews smoothly; confirm commits only unlocked colors; cancel restores exact prior palette; locks never change.

- [ ] **4.3 Tweak motion and history integration**
  - Animate preview row appearance/updates, slider thumb states, apply/cancel feedback; integrate with existing undo/status patterns.
  - Acceptance: interruption-safe, reduced motion respected; undo restores previous committed palette.

### Phase 5 — Additional swatch views and components

- [ ] **5.1 Shades view**
  - **Plan: pending** (L) — `docs/plans/5.1-shades-view.md`
  - Build `Color Shade` (`87:3912`, 244×30 rows, Resting/Hover states): row background is the shade colour, 8px dot + hex (`Data/md` Space Mono 18/24, overlay ink) left-padded `8px 16px`, delta value (e.g. `+0.031`, `Data/sm`, ~60% ink) right-aligned on hover only. `View=Shades` stacks ~15 rows full-height (first 35px top-rounded, then 31px rows) with no swatch boolean shape.
  - Inspect exact shade ramp behaviour/delta semantics and interaction (hover/click/copy?) during build; implement ladder/rows per swatch in `View=Shades`; pure shade generation helper + tests (TDD). Wire the `Controls` stack `rows-3` Shades button (introduced in Step 1.3a) to open/close `View=Shades` for that swatch.

  - **Tests:** shade helper specs first; component + E2E non-drag/keyboard path; visual snapshots of Shades view.
  - Acceptance: Shades view matches Figma; non-drag/keyboard path works; palette/locks unchanged unless explicitly committed.

- [ ] **5.2 Split view (non-colorblind)**
  - Inspect Figma `View=Split` variant distinct from colorblind split; implement intended comparison view and interactions.
  - **Tests:** component + E2E reachability and keyboard path; visual snapshots of Split view.
  - Acceptance: reachable per Figma navigation/flows; accessible.

- [ ] **5.3 Component state completeness**
  - **Plan: pending** (L) — `docs/plans/5.3-component-states.md`
  - Fill remaining state variants: hover/disabled swatch, action overflow/menus, dropdown option rows, `Dropdown/Small` states (closed/hovered/open/disabled + overlay tones), `ColorPicker` states/variants, Option List overflow, tooltip placements/tool labels (custom only, never native), dialog states, danger buttons, glass vs transparent variants.
  - **Tests:** component tests per state/interaction; refresh kit visual snapshots covering every state in light/dark and overlay tones.
  - Acceptance: all interactive controls have resting/hover/focus/disabled states; no missing icons; custom tooltip uses the single dark tooltip style in both app themes and over swatches.

### Phase 6 — Motion and fluidity pass

- [ ] **6.1 Shared motion language**
  - Encode Figma easing/duration/spring presets from `Animation` page and prototype; keep motion interruptible via persistent springs/tweens; centralize reduced-motion behavior.
  - **Tests:** unit specs for motion preset/delay helpers; E2E reduced-motion check (`emulateMedia({ reducedMotion: 'reduce' })`) asserting transitions are disabled and content still appears.
  - Acceptance: motion tokens used consistently; no one-shot animation snap on rapid input.

- [ ] **6.2 Animation page choreography parity**
  - **Plan: pending** (L) — `docs/plans/6.2-animation-choreography.md`
  - Implement Contrast Check, Add Color, and **Color Picker Open** (`286:9495`) showcase sequences mapped to real user triggers (not auto-playing timelines): notch morph, controls/actions stagger, tags pop, add-color bubble/plus rotate, stats focus swipe, picker open/format dropdown motion (same as existing Option List open/close), Color Code background fade per comment, and the **locked swatch Controls collapse** (212 → lock-button height, button fade, icon open → locked) which mirrors the Color Picker Open X close animation. Note the Animation page visuals are outdated (user 2026-12-20) — use `App` shapes and current 24px radius.
  - **Tests:** component tests for interruptible/reversible state transitions; E2E reduced-motion fallback; visual snapshots at settled states.
  - Acceptance: side-by-side against Figma Animation timeline in browser; triggers reversible; no hard-coded demo timing in normal UI.

- [ ] **6.2a Rolling-number animation for hex codes (swatch + Color Picker)**
  - **Plan: pending** (XXL) — `docs/plans/6.2a-rolling-number.md`
  - Add a mechanical roll/cross-fade animation when a displayed hex code changes, in both the swatch `ColorCode` chip and the `ColorPicker` hex readout (value updated by generator, picker pad/sliders, format/selection changes, etc.).
  - Start from the user-supplied standalone `RollingNumber.svelte` reference (986 lines, complete with full values restored and untested; do not copy it verbatim or keep its extensive doc comments). Fit the project architecture: split pure logic into a testable module (`src/lib/rolling-number.ts`: keyed token parsing, 240 Hz semi-implicit Euler springs, retargeting, stagger, unwrap/roll direction, optional scramble mode, fixed hash constants `Math.imul(a, 374761393) + Math.imul(b, 668265263)` / `1274126177`) and a small kit renderer component (`src/lib/components/kit/RollingNumber.svelte`, canvas rendering with offscreen layer, 240 Hz stepping, 9-tap Gaussian smear, edge fade, DPR up to 3, font measurement via `document.fonts.load(fontCss, '0123456789')`). Props: `value`, `speed`, `duration` (default 0.45), `bounce` (0.1), `stagger` (0.035), `motionBlur` (true), `blurAmount` (1), `edgeFade` (0.18), `preservesTypedPrefix`, `animated` (true), `align` (`start`/`center`/`end`), `size`/`lineHeight` (1.25)/`color`/`fontFamily`/`fontWeight` overrides, `locale`, `scramble` (optional; for hex rolling use `0123456789ABCDEF` or plain digit reels), `class`; import through `#lib/...`, use existing tokens for ink/font rather than hard-coded colours, and respect scoped `<style>` conventions.
  - Integration constraints: animate only on actual value changes (first render snaps); keep stable resting width so layout doesn't jitter; honor `prefers-reduced-motion` and the manual `reduceMotion` setting (snap instantly); keep accessible text (`aria-label`/screen-reader value) and do not make the text non-selectable; when the Color Picker hex input is focused for editing, show the plain editable input/commit state without rolling over typed partial text; re-read ink on theme/overlay-tone change. Keep hex chip click-to-copy and picker editing/copy behaviour intact.
  - **Tests:** TDD unit specs for the pure model (token keying, retarget direction/shortest path, stagger ordering, settlement, reduced-motion snap); Vitest browser component specs for value change animation + snap on first render/reduced motion + accessible label; E2E for swatch generate/change and picker slider change rolling (and reduced-motion fallback); deterministic visual snapshots at settled state for swatch and picker. Do not test canvas internals beyond observable behaviour.
  - Acceptance: swatch hex chip and Color Picker hex readout animate on change with stable layout and readable/accessible value; typing/editing in picker stays plain; reduced motion (system or setting) snaps; tests/E2E/snapshots pass.

- [ ] **6.3 Reorder, drag, and micro-interaction polish**
  - Svelte flip/animate reorder and removal; add bubble hover/click response; button/tool hover micro-transitions; glass shadow transitions; prevent animation on reduced motion.
  - **Tests:** E2E reorder drag + non-drag path; visual snapshots refreshed after motion changes; reduced-motion pass.
  - Acceptance: reorder with locks works via drag + non-drag; 60fps feel; no clipping of overlays/tooltips.

- [ ] **6.4 Performance audit**
  - Check large palette (16 swatches), glass blur/backdrop cost, SVG path updates; use browser trace/lighthouse if needed; apply CSS containment/optimizations only where measured.
  - **Tests:** E2E at 16 swatches stays responsive; record build-size budget check; reduced-motion pass.
  - Acceptance: no obvious jank; reduced-motion mode clean; build size sane.

### Phase 7 — Accessibility, i18n, QA

- [ ] **7.1 Keyboard and screen-reader audit**
  - Verify Space/1–9/L/U/Escape, focus order, focus trap/return in dialogs/menus/popovers, `aria-label`/`aria-pressed`/`aria-expanded`, custom tooltip `aria-describedby`/focus visibility/Escape dismissal, live announcements for pass/fail and status.
  - Ensure shortcuts don't fire inside form controls, menus, dialogs, or contenteditable; verify numeric inputs (`inputmode="numeric"`), editable slider values (digit/sign keyboard path), and hex editable field with screen reader labels.
  - **Tests:** automated **axe accessibility pass** (Playwright + `@axe-core/playwright`) over major views × light/dark themes; keyboard-only E2E walkthrough covering every feature; assert zero native `title` attributes and zero critical/serious axe violations.
  - Acceptance: keyboard-only walkthrough covers all features; axe accessibility check clean for major views; no native browser tooltips appear anywhere; mobile numeric keyboard attributes present (desktop layout still deferred).

- [ ] **7.2 Localization pass**
  - Add/maintain every new string in `messages/en.json`, `pt.json`, `fr.json`; remove prototype-only keys if unused; verify parameter names match; `document.documentElement.lang` follows locale.
  - **Tests:** E2E locale switch across en/pt/fr asserting translated labels and `documentElement.lang`; unit guard that every message key exists in all locales with identical parameter names.
  - Acceptance: no hard-coded user-facing strings in components; locale switch works.

- [ ] **7.3 State, persistence, and edge-case QA**
  - Test restore/migration, corrupt storage, min/max slots, locked swatches through generate/tweak/contrast/colorblind, persisted `colorFormat`/view defaults, copy-selected-format, editable value invalid/clamp recovery, export/copy failures, status timers, GH Pages base path.
  - **Tests:** extend Playwright E2E with invalid/expired storage, v1 migration, size extremes 2/16, clipboard denial, export download, status timer; base-path production build run.
  - Acceptance: manual + unit coverage passes; no regression in prior function tests.

- [ ] **7.4 Final verification gate**
  - Run `pnpm check`, `pnpm lint`, `pnpm test`, `pnpm test:e2e`, `pnpm build` (and `pnpm check:prior` if prior untouched; cassette absent from build).
  - **Tests:** full Playwright matrix — light/dark × overlay-tone, en/pt/fr, reduced motion, base path, visual snapshots; axe pass from 7.1.
  - Run manual browser QA in light/dark app themes + reduced motion + base path (desktop only; no mobile layout this pass).
  - Acceptance: all green; known lint caveat only pre-existing `TODO.md` if still present.

### Phase 8 — Cleanup and release readiness

- [ ] **8.1 Remove prototype scaffolding**
  - Remove `/notch` and temporary `/kit` routes plus their prototype message keys; keep production notch module + tests. (Old `Icon.svelte`/`icons.ts` are already removed in Step 1.1a; old Topbar/Bottombar/Swatch/ToolButton are removed as Steps 1.2–1.4 replace them.)
  - Delete obsolete old components/classes/tokens no longer referenced; check no dead imports and no leftover native `title` tooltips.
  - Confirm all temporary prototype-only message keys are removed or promoted across `en`/`fr`/`pt`.
  - Update README/AGENTS architecture table and styling rules to match final app.
  - **Tests:** E2E suite passes against the final static build; visual snapshots refreshed without legacy routes; no cassette in build.
  - Acceptance: no prototype leftovers; docs accurate.

- [ ] **8.2 Final roadmap and commit pass**
  - Mark all steps complete, summarize decisions/gotchas and any deferred polish in this file.
  - Split work into focused Conventional Commits per AGENTS (code/formatting separate); keep uncommitted user files untouched.
  - Acceptance: clean diff review; roadmap reflects final state.

- [ ] **8.3 Optional post-launch polish**
  - Capture remaining Figma discrepancies, performance follow-ups, or copy tweaks as new unchecked roadmap items rather than silent changes.

## Deferred / later (not in current redesign pass)

- **Mobile/tablet responsive layout:** user confirmed no mobile layout for now; add later when requested. Desktop frames are 1448×1024 and current scope is desktop only.
- **Any additional Figma changes:** re-audit Figma before starting each phase since the user may update the file; update Design notes and affected steps.
- **Dev QOL — commit hooks (lint/typecheck/format) and CI/CD:** explicitly kept for after the redesign (user, 2026-12-20); do not add to redesign steps.
- **Color info view (Copic/Prismacolor codes) and palette preview (using designs):** ignored/out of scope for now (user, 2026-12-20).

---

## Progress log

- **2026-12-21 — Step 1.2b Tooltip behaviour and swatch hex-chip tooltip:** Stayed on bits-ui 2.22 `Tooltip` (no Tippy.js) and kept the single dark `.material-tooltip` pill (no arrow). Added `src/lib/tooltip.ts` (`TOOLTIP_DELAY_MS = 500`, `TooltipSide`, `GlassTooltipPayload`, `GlassTooltipTether`) and split the kit into `GlassTooltipContent.svelte` (portal + content, `role="tooltip"`, `pointer-events-none`, `select-none`), `GlassTooltipGroup.svelte` (one `Tooltip.Root {tether} disableHoverableContent` reading the active payload) and `GlassTooltip.svelte` (per-trigger Root/Trigger/Content by default, or a bare `Tooltip.Trigger` with `tether` + `payload` when tethered). `IconButton` accepts `tooltipTether`; `+layout.svelte` provider now uses `delayDuration={TOOLTIP_DELAY_MS}` + `disableHoverableContent` (test harnesses keep delay 0); legacy `ToolButton` moved to the shared `GlassTooltip`. Singleton tethers via `Tooltip.createTether()`: `SwatchCard` `controlsTether` (remove/copy/lock/edit) + `actionsTether` (drag/contrast) with two `GlassTooltipGroup`s, and `Navigation` `headerTether` for all header icon buttons. Added the clickable hex-chip tooltip (`m.tool_copy_hex()` → “Copy color Hex Code”) with the key in `messages/{en,fr,pt}.json`; click-to-copy unchanged. Tests: rewrote `tests/tooltip.svelte.spec.ts` (+ `tests/helpers/TooltipProvider.svelte`, `tests/helpers/TooltipGroupHarness.svelte`) for no native `title`/no arrow, 500ms delay, non-hoverable/non-lingering content (`pointer-events: none`), keyboard focus open, Escape and blur dismissal, and singleton sibling switching (hover + Tab) reusing one content id; added hex-chip tooltip test to `tests/swatch-card.svelte.spec.ts`. Gotchas: `userEvent.tab()` is a no-op in the test iframe (use `userEvent.keyboard('{Tab}')`), `toBeVisible` takes no timeout option, and the mouse position persists between browser tests (reset to `(1, 1)` before keyboard tests). Verification: `pnpm check` 0/0, ESLint clean, Prettier clean on touched files (`pnpm lint` only the pre-existing `TODO.md` warning), `pnpm test` 28 files / 165 tests, `pnpm build`, `pnpm test:e2e` 21 passed / 1 skipped (snapshots unchanged). Next up: Step 1.3a (write `docs/plans/1.3a-swatch-interactions.md` first).

- **2026-12-21 — Add pre-flight planning policy for XL/L steps (docs only):** Added the **Implementation plans (XL/L steps)** section to “How to use this roadmap” and `docs/plans/README.md` (naming, status markers, template, supersedes rule). Marked **1.3a, 1.3b, 1.4** (XL), **1.5, 2.2, 3.3, 4.2, 5.1, 5.3, 6.2** (L), and **6.2a** (XXL) as `Plan: pending` with their target files under `docs/plans/`. Policy: XL/L steps need a decision-complete plan (recon/Figma facts, state contract, component props/seams, locale keys, supersedes/delete-after table, 2–4 runnable slices with checkpoints, verification matrix) before implementation; M steps get 2–4 inline checkpoints in the step; S steps use acceptance criteria. Plans are written only when the step is next so they do not go stale. No source code changed; next implementation step remains Step 1.2b.

- **2026-12-21 — Plan Step 1.6 module structure pass (docs only):** Added **Step 1.6 — Module structure pass (group `src/lib` by concern)** after 1.5 and before Phase 2, plus the 2026-12-21 review decisions and a Current position note. Target tree: `color/` (`color`, `contrast`, `color-names`, future `colorblind`/`tweak`/`shades`), `palette/`, `generate/` (`stats`, `generator`, `auto/`), `labels/` (`methods`), `state/` (`schema`, `storage`, `theme`, `overlay`, `surface`), `ui/` (`cn` from `ui.ts`, `notch`, `motion`, `slider`, `dropdown`, `navigation`, future `rolling-number`), `browser/` (`clipboard`, `download`, `shortcuts`), `data/` (`cassette.*`, `prior.json`), `styles/`, `components/{kit,shell,palette}` (with `SwatchSurface` moving to `components/palette/`). Rules: pure moves + `#lib` import rewrites, no behaviour/visual change, legacy components stay until removal, tests stay flat, update the AGENTS architecture map and forward-looking roadmap paths but not historical log entries. No source code changed; next implementation step remains Step 1.2b.

- **2026-12-20 — Step 1.2a Colour engine (Culori) migration:** Added `culori@4.0.2` + `@types/culori@4.0.1`; rewrote `src/lib/color.ts` on `culori/fn` with explicit `useMode(...)` registration for `rgb`, `hsl`, `hsv`, `hwb`, `lab`, `lab65`, `lch`, `lrgb`, `oklab`, `oklch`, `xyz50`, `xyz65` (Culori `lab`/`lab65` are D50/D65; `lab65` and `lrgb` are required for `differenceCiede2000` and `wcagLuminance`; no `xyz` mode name exists). Removed all hand-rolled conversion/gamut/difference/luminance math; refactored callers directly (`contrast.ts`, `ColorEditor.svelte`, `generator.ts`, `palette/index.ts`, `auto/energy.ts`, `auto/anneal.ts`) with no compatibility façade. Added project-owned picker format helpers (`COLOR_FORMATS`, `formatHsb/formatHsl/formatRgb/formatCmyk/formatLab/formatPickerColor`) using labelled integer strings (LAB 1 decimal, uppercase hex), `normaliseHexInput` (trim, strip one `#`, drop alpha from 8-digit, expand 3-digit, uppercase, null on partial/invalid; parsing scope is hex only), and custom naive device CMYK (`hexToCmyk`/`cmykToHex`, independent integer percentage rounding, no sum normalisation). TDD specs in `tests/color.spec.ts` cover our hex rules, round-trip invariants, format shapes/edge cases, and CMYK rules without duplicating Culori colour-science fixtures. Verification: `pnpm check` 0/0, `pnpm lint` (only pre-existing `TODO.md` warning), `pnpm test` 28 files / 160 tests, `pnpm build`; no generation colour-math change beyond library swap, `pnpm prior` not needed. Deferred: picker format-style setting (see Design notes / Step 1.3b). Next up: Step 1.2b.

- **2026-12-20 — Fold `TODO.md` redesign items into roadmap (docs only):** Added **Step 1.2b Tooltip behaviour and swatch hex-chip tooltip** after 1.2a: keep **bits-ui** (no Tippy.js; bits-ui 2.22 has `delayDuration`, `disableHoverableContent`, no-arrow content and `createTether()` singletons), provider 500ms delay, non-hoverable/non-lingering content, singleton groups for swatch `Controls`, `Actions` strip and Navigation/header buttons, and “Copy color Hex Code” tooltip on the big hex chip. Recorded the Figma **Copy → `rows-3` Shades button** swap in Step 1.3a (hex copy stays on chip + picker) with the wiring completed in Phase 5.1. Added tooltip behaviour bullets to Design notes; moved commit hooks/CI-CD to `Deferred / later` (after redesign) and marked Color info view + palette preview out of scope for now. No source code changed; next implementation step remains Step 1.2a — Colour engine (Culori) migration.

- **2026-12-20 — Figma `View=Locked` audit, hover corner correction, animation-page outdated, restored missing roadmap sections (docs only):** Re-checked Figma `App` `Color` set (`8:126`): new `View=Locked` variants `289:3596`/`289:3614` (resting) and `289:3739`/`289:3757` (hover). Resting locked: 44×44 glass circle with closed lock at vertical centre, hex chip/name + 24px corners unchanged; hover locked: 87×43 notch + `Actions` (grip + contrast) + 58×212 `Controls` stack with closed lock + circular active glass ring. Added user-requested lock animation (Controls surface shrinks 212 → lock-button height ~58, other buttons fade, lock icon open → closed; unlock reverses; reduced-motion snap) to Design notes, Step 1.3a and Phase 6.2. Recorded user corrections: hover top corners are **24px** (same as bottom; `Swatch Roundedness Hover: 18` retired) in design notes/tokens/Step 1.2; `Animation` page visuals are outdated — use `App` shapes and adapt motion. Re-applied lost sections: Step 1.4 full settings dialog spec (theme, TBD generated-palette section, `copyHexHash`, `reduceMotion`, `reduceTransparency`, `language`, tests/E2E/snapshots), Open questions 4–5, and Step 6.2a RollingNumber hex animation (full unredacted reference values: 986-line reference, 240 Hz Euler springs, 9-tap Gaussian smear, DPR ≤3, font load `'0123456789'`, hash constants `374761393`/`668265263`/`1274126177`, full prop defaults). Also updated hover swatch top corners to 24px in `SwatchCard.svelte`/`notch.ts` and updated `tests/notch.spec.ts` + `tests/swatch-card.svelte.spec.ts` (behavior change requested by user). Verified `pnpm check` 0/0, `pnpm test` 28 files / 154 tests, `pnpm build`, `pnpm test:e2e` 21 passed / 1 skipped.

- **2026-12-20 — Step 1.2 Swatch cards and palette layout:** Replaced the legacy flat columns with `src/lib/components/palette/SwatchCard.svelte` inside `#palette` (`flex gap-2 px-4 pb-4`, full-height cards). Cards use `SwatchSurface` for the parametric silhouette with 24px resting corners, 18px + 87×43 top notch on hover/focus/drag/editor, 8px palette gaps, and a bottom `ColorCode` glass chip (click = copy) + `ColorName` at 60% opacity. Overlay ink and glass derive from the swatch via `SwatchOverlay` (`data-overlay-tone`) and the new `--scheme-overlay-fill` (`#ffffff59` light tone / `#00000040` light ink tone); `ColorName` uses Interface/ui 14/16 regular with 60% opacity. Hover controls: 58×212 vertical glass pill (`material-swatch-controls`, `--elevation-medium`, 16px blur, conic shine) with 44px remove/copy/lock/edit controls; top `Actions` strip (87×36) with 36px grip drag handle (0.3 opacity) and contrast icon. All icon controls use `GlassTooltip` (no native `title`); hover/disabled state via `inert`-free opacity transitions; disabled prop renders the swatch at 40% opacity. Add-midpoint bubble is 68px app-bg circle. Existing drag reorder (`text/plain` indices), lock, copy, edit popover (`ColorEditor` until 1.3b), add midpoint, remove, keyboard shortcuts remain wired; the contrast action switches navigation to the Contrast view. Added `src/lib/color-names.ts` (`nearestColorName`, bundled `color-name-list/bestof` 5,000-entry table, CIEDE2000 in Lab, memoised, null for empty table/invalid hex, table-order tie break) with `tests/color-names.spec.ts`. Extended `ColorName.svelte` (Interface/ui 60% opacity), `IconButton.svelte` (optional draggable/buttonRef/drag handlers), `SwatchSurface.svelte` (`surfaceClass`); added `--glass-pill-light`/`--glass-pill-dark`, `--scheme-overlay-fill`, `.material-swatch-controls`/`.material-swatch-button` recipes; added `tool_contrast` in en/pt/fr. Tests added: `tests/swatch-card.svelte.spec.ts` + `tests/helpers/SwatchCardHarness.svelte` (chip/name/overlay-tone derivation, hover controls/tooltips/lock/copy, notch + corner-radius hover), E2E smoke test for 8px gaps + per-swatch lock toggle, deterministic visual snapshots for main palette and swatch hover over dark/light swatches in light/dark themes; refreshed kit and palette snapshots. Verified `pnpm check` 0/0, `pnpm lint` (only pre-existing `TODO.md` Prettier warning), `pnpm test` 28 files / 150 tests, `pnpm build`, `pnpm test:e2e` 21 passed / 1 skipped (base path). Gotchas: controls/tooltip triggers in the hidden hover state must stay clickable/focusable in tests (no `pointer-events-none` on the control stack); info container is `pointer-events-none` except the chip button so the card surface receives pointer events; card background + rounded-[24px]/[18px] wrapper clips hover content to the silhouette.

- **2026-12-20 — Step 1.2 follow-up fixes:** (1) The top notch `Actions` strip (grip + contrast) now sits outside `SwatchOverlay` so it inherits the app theme (`text-scheme-ink`, app-theme glass) instead of the swatch overlay tone; the `Controls` pill and hex chip remain overlay-driven. (2) Add-colour bubble visual/motion stays deferred to Step 1.3a / Phase 6.2–6.3 (still the working 68px circle). (3) The drag handle is now a non-button draggable `div` (`role="img"`, `aria-label`, tooltip trigger props without `disabled`/`type`/`tabindex`) with flat 0.3 opacity (no hover fill/opacity change), `cursor: grab`, `data-dragging=true` → `cursor: grabbing`, and no focus outline. Contrast remains a 36px glass `button`. Added browser tests for app-theme notch ink on dark/light swatches in both themes and flat grab/grabbing handle; E2E drag test locates the handle by `aria-label`. Verified `pnpm check` 0/0, `pnpm test` 28 files / 153 tests, `pnpm build`, `pnpm test:e2e` 21 passed / 1 skipped; visual snapshots unchanged.

- **2026-12-20 — Drag-hover isolation fix:** Removed the shared `dragging` prop/`onDragStateChange` wiring from `SwatchCard` and `#palette`; each card now derives its notch/hover state from its own `isDragging` (`active = hovered || focused || isDragging || editorOpen`), so starting a drag opens only the dragged card's notch/controls. Added a two-card browser test asserting the sibling stays at its resting silhouette and controls at opacity 0 during dragstart. Verified `pnpm check` 0/0, `pnpm test` 28 files / 154 tests, `pnpm build`, `pnpm test:e2e` 21 passed / 1 skipped.

- **2026-12-20 — Figma re-audit (Color Picker, Dropdown/Small, Color Shade, Figma comments) + Culori decision (docs only):** Re-read Figma `App`/`showcase`/`Animation` pages and all 8 comments. Recorded new Color Picker component (`285:9196`, Hex 200×174 / Sliders 200×280, always-dark card, pad + editable hex field + copy-selected-format + format Dropdown/Small + Hue 0–360/Sat 0–100/Bright 0–100 sliders), Dropdown/Small (`285:8986`, overlay-tone following, 52×19 pill, 57×140 list), Option List Overflow Mode (`285:9151`), Color Shade (`87:3912`, 244×30 resting/hover rows with dot + hex + hover delta), `View=Color Picker` swatch composition, and Color Picker Open animation (`286:9495`). Added Review decisions 2026-12-20: **Culori** chosen as colour engine (Color.js rejected; no façade — refactor callers directly; don’t re-test Culori math; custom CMYK conversion research + implementation), Color Picker as independent self-contained component composed by swatch, hex field rules (always visible/editable hex regardless of format; strip leading `#`; drop alpha from 8-digit hex; copy selected format), editable numeric Labelled Slider values (digits only, signed `-` handling, `inputmode="numeric"` for mobile keypad; Tweak Hue `-180..180`), Dropdown/Small overlay tone, Option List overflow, Color Shade stays Phase 5.1. Split Step 1.3 into 1.3a interactions and 1.3b Color Picker/Dropdown/Small/editable values; added Step 1.2a Culori/CMYK migration; updated 2.4/4.1/4.2/5.1/5.3/6.2/7.1/7.3 and AGENTS.md. No source code changed; Step 1.1a already complete, next step remains 1.2.

- **2026-12-19 — Regression reconciliation against `e1da38f` and Figma:** User reported regressions from Step 1.1a; fixed all four plus motion differences. (1) Navigation: mode-info label (`Color Blindness Test`, `Contrast Check`, `Tweak Palette`) restored to Interface/ui `font-sans text-[14px] leading-[16px] font-normal` and `text-scheme-ink`; mode icons back to `strokeWidth={1.5}`; colorblind options now bare names (`Protanopia`, …) per Figma; Contrast Check center dropdown removed (only default/colorblind selectors and tweak sliders occupy center); tweak `PaletteAdjustment` is again a direct flex child (`flex-1 basis-0 max-w-[800px]`), so its four fluid sliders fill the header instead of being squeezed by a centered wrapper; `modeLabel` uses a `Record<NavigationMode, () => string>` map. (2) Option rows looked hovered because `OptionRow` overwrote bits-ui `data-state` (checked/unchecked) with open/closed and the shared `material` hover/open selector matches `[data-state='open']`; row open/closed now lives in `data-open` (`motion.css` selects `&[data-open='false']`), bits-ui keeps its own `data-state`, and `data-checked` was dropped. (3) Dialog opened only as overlay blur because `.material-*` recipes were unlayered CSS (after Tailwind's `@layer utilities`), so `@apply material`'s `position: relative` beat the `fixed` utility; wrapped all semantic semantic recipe classes in `@layer components` (Tailwind utilities now win as they did when recipes were utilities), restoring fixed positioning/visibility. (4) Motion: keyframes/timings match `e1da38f`; row open/close and dialog data-state selectors restored equivalent classes; visual diffs explained by the two bugs above. Tests added/updated: `tests/navigation.svelte.spec.ts` + `tests/helpers/NavigationHarness.svelte` (mode label typography/no contrast dropdown/bare colorblind labels/tweak slider width), `dialog.svelte.spec.ts` asserts `position: fixed` and non-zero box, `select-menu.svelte.spec.ts` asserts rows have `data-open='true'` and no `data-highlighted`, design-tokens asserts `@layer components`, motion spec asserts `[data-open='false']`; visual kit snapshots regenerated unmasked (header mask had produced magenta blocks). Verified `pnpm check` 0/0, `pnpm test` 26 files / 140 tests, `pnpm test:e2e` 16 passed / 1 skipped, `pnpm build`, `pnpm lint` (only pre-existing `TODO.md` warning). Ignored in-progress Figma color-picker design for swatches as requested.
- **2026-12-19 — Step 1.1a Styling foundation and structural cleanup:** Split `src/routes/layout.css` into `src/lib/styles/tokens.css`, `materials.css`, `motion.css` (layout imports Tailwind + local files, keeps base rules); deduped scheme blocks as `:root, [data-theme='light'], [data-overlay-tone='dark']` and `[data-theme='dark'], [data-overlay-tone='light']`. Moved all recipes out of `src/lib/ui.ts` into semantic `.material-*` classes keyed by `data-variant`/`data-tone`/`data-size`/`data-action`, reduced `ui.ts` to `cn()` + one legacy layout constant, replaced `.filter(Boolean).join` sites, removed conflicting width defaults. Motion is driven by `data-state`/`data-action`/`data-open` (`OptionRow` uses a `child` snippet because bits-ui owns `RadioButton` `data-state` for checked; it carries open state in `data-state` on the row element), chevron rotates via CSS easings, reduced-motion disable lives in `motion.css`. Variants standardized on CSS data attributes/Record maps; scoped styles allowed. Replaced hand-rolled `Icon.svelte`/`icons.ts` with direct Lucide imports in legacy components and deleted both files. Split `state.ts` into `state/schema.ts` + `state/storage.ts` (barrel preserved), added `contrast.ts` (consumed by `overlay.ts`), `palette/operations.ts` (old palette stats moved to `palette/index.ts`), `clipboard.ts`, `download.ts`, `shortcuts.ts`; `+page.svelte` uses `createDefaultState`/`toPersistedState`; consolidated `theme.ts` apply/watch; `clamp`/`wrapHue` consolidated in `stats.ts`; colorblind labels moved to `methods.ts`; cleaned `auto/index.ts`. Moved `Navigation.svelte` to `components/shell/`. Renamed all tests to `.spec.ts`; rewrote design-token/motion CSS contract specs, added pure-module specs (`operations`, `state`, `contrast`, `shortcuts`, `clipboard`, `download`, `ui`), Vitest browser specs (`dialog`, `select-menu`, `slider`, `tooltip`, `reduced-motion`), and Playwright foundation (`@playwright/test` 1.66.1/`playwright` 1.66.1, `playwright.config.ts` webServer build+preview, `e2e/smoke.spec.ts`, `e2e/base-path.spec.ts`, `e2e/visual.spec.ts` with deterministic light/dark light snapshots). Verified `pnpm check` 0/0, `pnpm lint` (only pre-existing `TODO.md` Prettier warning), `pnpm test` 25 files / 137 tests, `pnpm test:e2e` 16 passed / 1 skipped (12 smoke + 4 visual; base-path separately passed under `BASE_PATH=/autocolor`), `pnpm build`. Gotchas: bits-ui `MenuRadioItem` owns `data-state` (checked/unchecked), so rows expose open/closed via `data-state` implemented through the `child` snippet while keeping `data-checked`; Playwright 1.65.1 conflicted with `@playwright/test` 1.66.1, so `playwright` was bumped to 1.66.1; `e2e/base-path.spec.ts` self-skips unless `BASE_PATH=/autocolor` (run separately); visual baselines generated once with `--update-snapshots` then verified.
- **2026-12-19 — Accommodated animation commit `e1da38f` in Step 1.1a plan (docs only):** Reviewed the merged worktree (`docs/agents-update` → `redesign`, now deleted) and the other agent's motion commit (`feat: animate dialog and dropdown menus`: `src/lib/dropdown.ts`, `src/lib/motion.ts` stagger helpers, 239 lines of keyframes/`motion-*` utilities in `layout.css`, motion class constants in `ui.ts`, `Dialog`/`OptionList`/`OptionRow`/`SelectMenu` wiring, `tests/dropdown.test.ts`, `tests/motion.test.ts`). Updated Step 1.1a to: move keyframes + `motion-*` utilities to `src/lib/styles/motion.css`; delete the motion class constants from `ui.ts` and replace open/closed ternary class swaps with `data-state`/`data-open` CSS rules and `data-action` delays; keep `dropdown.ts` + tests (rename `.spec.ts`); point `motion.test.ts` at `motion.css`; add motion component specs. Updated `AGENTS.md` styling rules (motion.css, data-state variant rule) and architecture map (`dropdown.ts`, `motion.css`). No source code changed.

- **2026-12-19 — Roadmap planning: Step 1.1a, testing strategy, styling/icon decisions (docs only):** Added **Step 1.1a — Styling foundation and structural cleanup** before 1.2 (CSS recipes in `src/lib/styles/tokens.css` + `materials.css`, `ui.ts` reduced to `cn()`, dedupe `--scheme-*` blocks, optional scoped `<style>`, direct Lucide imports replacing hand-rolled `Icon.svelte`/`icons.ts`; split state schema/storage, extract palette operations + contrast/shortcuts/clipboard helpers, slim `+page.svelte`). Added testing strategy across steps: TDD for pure modules, Vitest browser component specs, Playwright Test E2E against the static build (smoke, persistence/migration, base path, no-cassette), deterministic visual snapshots in light/dark, axe accessibility pass in Phase 7; test files standardize on `.spec.ts`. Recorded review decisions: no Sass/preprocessor; no Lucide wrapper component; **tests are the source of truth — never move the goalposts** (fix code, not tests; only change a test when intended behaviour changes). Updated `AGENTS.md` (styling, icons, testing, architecture, commands, state key `autocolor.state.v2`) and saved the testing rule to global memory. Files touched: `REDESIGN_ROADMAP.md`, `AGENTS.md` (no source code changed; Step 1.1a not started).

- **2026-12-19 — Animation page motion (dialog + dropdown):** Implemented the Animation page presets (`279:3162` Dialog Open/Close, `282:5956` Dropdown Open, close inverted) in `src/routes/layout.css` as shared keyframes and `motion-*` utilities, wired through `src/lib/ui.ts`, `Dialog.svelte`, `OptionList.svelte`, `OptionRow.svelte`, `SelectMenu.svelte`, and `src/lib/motion.ts` (`DROPDOWN_ROW_DELAYS`, `dropdownRowDelay`, `dropdownRowCloseDelay`). Dialog: panel pops from 60% scale + 20px rise + fade (500/400/350ms with the exact captured curves) over a 200ms eased scrim; body slides from 30px above; Cancel/Confirm buttons use the springy rise + scale + fade with Confirm leading on open (100ms) and Cancel leading on close (Confirm staggered +50/+150/+250ms), panel closing scales to 80% then fades with the 250ms overlap. Dropdown: Option List grows from height 0 to its measured natural height (290px) with the springy curve and fades in 200ms; rows cascade at 0/30/60/90/120/150/180/220ms with 20px rise + 60%→100% scale + fade, and close reverses the stagger with the list collapsing upward; chevron rotates 180° in 250ms ease-out and reverses ease-in. Added `tests/motion.test.ts`; verified in Playwright Chrome on `/kit` (computed animation names/durations/delays, mid-flight interpolation, close reversal, bits-ui unmount after exit, dialog opens 349×178 at rest, Escape close, reduced-motion disables all animations, no console errors). `pnpm check` 0/0, `pnpm test` 12 files / 99 tests, `pnpm build` pass, targeted Prettier/ESLint clean. Note: `.gitignore` no longer lists `REDESIGN_ROADMAP.md` (untracked, not ignored).

Append newest entries at the top or bottom consistently. Include date, step, files, verification, decisions/gotchas.

- **2026-12-19 — Step 1.1 Navigation shell:** Built `src/lib/components/Navigation.svelte` with all four Figma states (Default, Contrast, Colorblind, Tweak Palette) using `IconButton`, `SelectMenu`, and new `src/lib/components/kit/PaletteAdjustment.svelte` with the four fluid labelled sliders; added `src/lib/navigation.ts` (`navigationModeFor`) and tests, nav recipes in `src/lib/ui.ts` (`navigation*`, `paletteAdjustmentClass`, width helpers), nav messages in all three locales (brand, mode captions, colorblind filter names, settings/back/confirm, slider labels), and wired `Navigation` into `src/routes/+page.svelte` plus a light/dark four-state showcase in `/kit`. Geometry locked to Figma: 62px header `padding 8px 42px`, brand Space Mono 700 28/20 with muted `auto` + italic `color`, mode info separated by 1px 24px line with 18px icons and DM Sans 14/16, centered 180px trigger `padding 10 12 10 14` radius 46 with rotating 24px chevron and 179px option list with 34px rows (check 18px, row content right-aligned, `Split Complementary` no longer clips), right icon buttons 46px with 8px gap (Figma x spacing 58px including gap). Shared transparent trigger hover/open uses `#00000040` fill + light/dark shine + `#ffffff1a`/`#0000001a` base (no resting fill); open menu list retains its own light `#ffffff59` / dark `#00000066` glass, 50px blur, 26px radius, menu shadow, and conic shine via `::before`/`::after`; fixed `OptionRow` creating a nested backdrop root (added `--material-backdrop:none` support in the `material` utility) and open-state shine fallback variables so menus stay glassy without pill-shaped stacking artifacts; `SelectMenu` chevron rotates 180° on open. Verified in Playwright Chrome on built preview: light/dark 1448px header 62px, right buttons x1360/1302/1244 (8px gaps), trigger 180×46 x634 y8, menu 179×290 x635 y60 radius26 blur50 with correct light/dark fills/shinies/shadows, row hover, keyboard Enter/Arrow/Enter selection, Escape close, tooltip 28px blur16, no console errors. `pnpm check` 0/0, `pnpm test` 11 files / 96 tests, `pnpm build` pass, targeted Prettier/ESLint clean. Leftover: old palette cards/bottom bar still to be replaced in Steps 1.2–1.4; tweak slider application to swatch colors is Phase 4; settings button callback is wired but settings dialog is Step 1.4.
- **2026-12-19 — Button state transition audit:** Extended the shared `material` utility in `src/routes/layout.css` so rest→hover/open/disabled changes animate at `150ms cubic-bezier(0, 0, 0.58, 1)` across fill, shadow, ink, opacity, and backdrop blur (`backdrop-filter`), while the masked stroke ring transitions its base color and hover-only shine fades in through a second masked `::after` layer. Updated legacy app button/tool classes in `src/lib/ui.ts`, `Swatch.svelte`, and `Topbar.svelte` to cover color/shadow changes with the same 150ms ease-out timing. Added a `tests/design-tokens.test.ts` guardrail for the material transition list and shine crossfade. Playwright Chrome verified all 41 `/kit` buttons and all 39 app buttons have transitions, intermediate hover values animate for fill/shadow/stroke shine (`::after` opacity ~0.49 mid-hover) and backdrop blur (`0→16px`), and reduced-motion computes `0s`; `pnpm check` 0/0, `pnpm test` 10 files / 94 tests, `pnpm build` pass, targeted Prettier/ESLint clean (`TODO.md` caveat unchanged).
- **2026-12-17 — Kit follow-up (sliders + icon buttons):** Saturation/Brightness/Temperature sliders now use signed `-100..100` ranges (Hue `0..360`), with signed value labels (`-21`, `+44`, `0`) matching the Tweak Palette sliders; added `src/lib/slider.ts` + `tests/slider.test.ts`. Icon buttons now render Lucide glyphs at 24/18px (instead of 26/20px boxes) with stroke 2 to match the Figma glyph insets (~10px inside 46px, ~8px inside 36px); Colorblind preview icon switched from `eye` to Lucide `glasses`. Verified in Playwright: slider aria min/max/values `0/360` and `-100/100`, signed labels, no console errors.
- **2026-12-17 — Figma fidelity remediation (Phase 0 kit gate):** Re-read exact Figma component-set outputs and corrected the material system, primitives, and `/kit`: centralized raw paints/shinies/shadows/blur/motion in `src/routes/layout.css` with an `@property`-safe `material` utility (`--_material-*` resolved on the element so Tailwind's universal `--material-*: initial` reset cannot break nested fallbacks); added `src/lib/surface.ts`, `SurfaceProvider.svelte`, `SwatchOverlay.svelte` for app-theme vs swatch-overlay tone and portalled overlay context; rebuilt `src/lib/ui.ts` recipes and `kit/` primitives (Button, IconButton, GlassTooltip, OptionList, OptionRow, SelectMenu, Slider, Dialog, Tag, Stat, ColorCode, GlassPanel); corrected dropdown trigger/option-list geometry (6px gap, transparent-hover stroke `#ffffff1a`, 182×290 list, 34px rows), dialog 349×178 without X, tooltip 28px/16px blur/dark-only, disabled 40% opacity, and Swatch overlay tones; updated messages and expanded `/kit`; added `tests/design-tokens.test.ts` guardrails (no `figma` identifiers, no `<style>` in kit, no brightness/press-scale hacks, token drift checks). Verified in Playwright Chrome against `pnpm build` + preview: no console errors, 0 native `title` attrs, hover/selected/dark/light menu and dialog surface contexts, Escape close, reduced-motion 0s, computed geometry/blur/radius/shadow values match Figma; `pnpm check` 0/0, `pnpm test` 9 files / 89 tests, ESLint clean, Prettier clean on touched files, `pnpm build` passes. `TODO.md` pre-existing formatting warning remains untouched.
- **2026-12-17 — Step 0.6 state model and migration:** Added `src/lib/state.ts` (v2 key `autocolor.state.v2`, safe v1 migration/removal, validation/defaults, theme update helper), wired state v2 into `src/routes/+page.svelte`, `src/routes/+layout.svelte`, and `/kit`; theme persistence moved out of `src/lib/theme.ts`; added `tests/state.test.ts`. Browser check confirmed legacy v1 loads, normalises into v2, removes v1; corrupt data rejection is covered by tests. `pnpm check`, `pnpm test` (84 passing), `pnpm build` pass; ESLint passes. Prettier passes all touched files; only pre-existing `TODO.md` still warns.
- **2026-12-17 — Step 0.5 component kit foundation:** Installed `@lucide/svelte`; added primitives under `src/lib/components/kit/` (GlassTooltip, IconButton, Button, Tag, Slider, Dialog, GlassPanel, ColorCode, ColorName, Stat, OptionList, OptionRow, SelectMenu, SwatchOverlay), temporary `/kit` preview, and kit message keys in all three locales; removed old native `title` hints from `Swatch.svelte`/`Topbar.svelte`. Browser verified both app themes side-by-side, overlay tones on dark/light swatches, tooltip hover + keyboard focus with no native `title` attrs, tooltip `role="tooltip"`/28px height/8px radius, and menu/dialog Escape close; svelte-autofixer issues=[] on all new/changed Svelte files. `pnpm check`, `pnpm test`, `pnpm build` pass.
- **2026-12-17 — Step 0.4 motion primitives and notch integration:** Added `src/lib/motion.ts` (spring presets, easing/duration tokens, reduced-motion helpers), promoted `src/lib/notch.ts`, and added reusable `src/lib/components/SwatchSurface.svelte` with spring-driven notch params; `/notch` harness and `/kit` both use it and existing notch tests remain. Browser `prefers-reduced-motion: reduce` check confirmed the notch path updates immediately and matches settled state, with CSS transitions disabled. Reduced-motion fallback uses `Spring.set(..., { instant: prefersReducedMotion.current })`.
- **2026-12-17 — Step 0.3 design tokens, fonts, and theme foundation:** Scoped Google Fonts in `src/app.html`; expanded `src/routes/layout.css` with light/dark app tokens, provisional Figma Style glass/shadow/blur materials, overlay tones, motion tokens, adaptive glass contract, and shared glass utilities; added reusable recipes/kit classes in `src/lib/ui.ts`, theme runtime in `src/lib/theme.ts`, overlay helpers in `src/lib/overlay.ts`, and `tests/theme.test.ts`. Kept legacy token aliases and old UI building. Browser preview verified light/dark app switching, persisted theme, nested kit light/dark panels, and overlay ink on both swatch tones. Exact Figma Style values remain provisional pending Figma MCP access.
- **2026-12-17 — Step 0.1 adopt roadmap:** Copied the approved roadmap to `REDESIGN_ROADMAP.md`, updated the plan-mode note and current position, and added the Redesign roadmap rule to `AGENTS.md`. Did not touch `TODO.md`, `.idea/`, or the uncommitted `/notch` prototype. Verification: `REDESIGN_ROADMAP.md` and `AGENTS.md` present; unrelated user files unchanged.
- **(pre-roadmap prototype)** Created uncommitted `/notch` prototype on branch `redesign`: `src/lib/notch.ts`, `src/routes/notch/+page.svelte`, `tests/notch.test.ts`, prototype message keys. Verified path geometry against Figma SVG, visually checked in browser, `pnpm check`, `pnpm test` (66 passing), `pnpm build` pass. No commits made.
- **2026-12-16 — Figma re-audit:** User updated the Figma file with a **Dark Preview** frame and additional variants. Re-inspected `Generator/Dark Preview` (`261:5652`), its Navigation/Color instances, variables and styles, and updated this roadmap's dark-mode notes, open questions, and Phase 0.2/0.3 requirements before review.
- **2026-12-16 — Review feedback applied:** Documented app-theme vs swatch-overlay color contexts; clarified Figma px = CSS px at 1:1 and corrected palette gaps to 8px; clarified Figma variant labels are prototyping names not required enums; added Phase 0.5 component-kit foundation (Lucide Svelte, normalized primitives, `/kit` preview in both contexts); switched fonts to scoped Google Fonts; switched color names to meodai/color-names (`color-name-list`); marked mobile/responsive as deferred; updated cleanup and QA steps accordingly.
- **2026-12-17 — Approved with follow-ups; Figma re-audit:** User approved roadmap with 3 notes and deferred implementation to a later date. Re-inspected updated Figma: new `Generator/Preview/Light` (`261:6602`), renamed `Generator/Preview/Dark` (`261:5652`), new Tooltip component set (`261:6463`) + previews in Default/Light/Dark. Added Figma Styles inventory (glass fills/strokes/shine, shadows/combined blur, text paints, 2–3 background shade rule), light preview notes, tooltip specs (custom-only, never native tooltip), and updated Phases 0.2/0.3/0.5/1.x/5.3/7.1/8.1 + constraints. **User clarification added:** only the dark tooltip style exists and it is used in both light and dark color schemes; removed light-tooltip variant. No repository files touched; plan mode remains active. Awaiting user instruction to start Phase 0.1.
