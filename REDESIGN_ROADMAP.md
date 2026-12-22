# autocolor redesign roadmap

Source-of-truth roadmap for the full Figma redesign of **autocolor**. Written for both the user and future agents: work one requested phase/step at a time, and keep this file current after every step.

> **History:** the full pre-trim roadmap (2026-12-21) is archived at `docs/history/roadmap-2026-12-21.md`; the complete progress log is at `docs/history/progress-log.md`. Completed-step specs, old review decisions, and the superseded 2026-12-17 Figma audit live there.

## Status legend

- `[ ]` todo
- `[~]` in progress
- `[x]` done
- `[!]` blocked / needs decision

## How to use this roadmap (agents)

1. Read `AGENTS.md` and this file before any redesign work.
2. Build only the phase and step the user asks for. Unless told otherwise, follow the listed order and finish one step before starting the next.
3. Before editing, check the step's files, acceptance criteria, any open decisions, and the supersedes/delete-after mapping for anything the step replaces.
4. After the step is verified, update this file:
   - change the step checkbox (`[ ]` → `[~]` → `[x]`, or `[!]` with reason);
   - add a dated note under **Progress log** with files touched, decisions made, verification run, and anything left over;
   - update **Current position / next up**;
   - add newly discovered design facts or constraints under **Design notes**.
5. Do not delete completed history. If scope changes, edit the roadmap explicitly and note why.
6. If in doubt about implementation, always **ask** the user (use OpenCode's `question` tool).

### Implementation plans (XL/L steps)

- **XL and L steps require a pre-flight plan** in `docs/plans/` before implementation. The step carries `Plan: pending — docs/plans/<file>.md` until the plan exists, then `Plan: written`, `Plan: in progress`, or `Plan: done`.
- Plans are **decision-complete, not code-complete**: resolved unknowns and Figma facts, state/schema and persistence contract, component props/seams, locale keys, file/lane split, a **supersedes / delete-after** table, and 2–4 runnable slices with explicit checkpoints.
- **M steps** get 2–4 inline checkpoint bullets in the step when work starts. **S steps** use their acceptance criteria as the checkpoint. Neither needs a separate plan file.
- Write or refresh a plan only when the step is next; plans written several steps ahead go stale as earlier work changes the code.

### Supersedes rule (all steps)

- **Applies to every step, not only XL/L:** whenever a step adds or replaces a component, control, module, route, token, or persisted key, it records what it supersedes, what replaces it, and when the old path is deleted.
- **XL/L:** the `supersedes / delete-after` table in the step's plan.
- **M:** an inline checkpoint bullet (or short table) in the step when work starts.
- **S:** recorded in the step's acceptance criteria/notes.
- **Every step:** record the deletion/removal in the Progress log. No step may leave two live implementations of the same control, and historical log entries keep their original paths.

## Current position

- Branch: `redesign`
- Current step: **Phase 1, Step 1.3c — picker editing session and live inputs complete**; plan implemented from `docs/plans/1.3c-picker-editing-session.md`. Phase 0 and Steps 1.1–1.3c are complete; legacy `Bottombar` remains until 1.4, and temporary `/kit` + `/notch` routes until 8.1. **Next up: write the Step 1.4 plan (`docs/plans/1.4-controls-settings.md`).**
- Planning policy (2026-12-21): **XL/L steps require a pre-flight plan under `docs/plans/`** before implementation; M steps use inline checkpoints; S steps use acceptance criteria. Pending plans: 1.4, 1.5, 2.2, 3.3, 4.2, 5.1, 5.3, 6.2, 6.2a (1.3a done at `docs/plans/1.3a-swatch-interactions.md`; 1.3b done at `docs/plans/1.3b-color-picker.md`, corrected by `docs/plans/1.3b-color-picker-corrections.md` and `docs/plans/1.3b-color-picker-figma-reconciliation.md`).
- Planned insertion: **Step 1.6 — Module structure pass (group `src/lib` by concern)** after 1.5 and before Phase 2; see the step and the 2026-12-21 module-structure decisions.
- Pre-existing unrelated user changes on branch: `TODO.md`, `.idea/` files. Leave them alone unless asked.

## Design reference

- **Figma source:** file `autocolor`, pages `App` (`0:1`), `showcase` (`269:2245`), `Animation` (`138:3791`). Desktop only (1448×1024 frames); all Figma px = CSS px at 1:1; palette gaps 8px, outer padding `0 16px 16px`. Re-audit Figma before each phase if the file may have changed.
- **Key refs:** frames `Generator/Default` (`74:3177`), `Generator/Preview/Light` (`261:6602`), `Generator/Preview/Dark` (`261:5652`), `Generator/Contrast Drag` (`259:5297`), `Generator/Contrast Check` (`32:1579`), `Generator/Colorblind` (`176:1026`), `Generator/Twweak Palette` (`246:1623`, Figma's spelling). Component sets: `Tooltip` (`261:6463`), `Color Picker` (`285:9196`), `Dropdown/Small` (`285:8986`), `Color Shade` (`87:3912`), `Color` (`8:126`; `View=Locked` `289:3596`/`289:3614` resting, `289:3739`/`289:3757` hover). Demos/animations (timing/easing reference only): Option List Overflow (`285:9151`), Color Picker Open (`286:9495`), Animation page (`138:3791`, never a visual/layout reference).
- **Color Picker may change:** the Color Picker design is expected to evolve; do not panic if the Figma `Color Picker` component diverges from the current implementation. Re-audit before starting picker work and treat the documented Step 1.3b/1.3c decisions and Design notes as the current baseline until a newer Figma version is intentionally adopted.
- **Two color contexts (important):** do not trust Figma variant labels (`Background=Dark/Light`, `Color Scheme=Dark/Light`, `Type=Glass/Transparent`) as APIs.
  1. **App-theme controls** on page background/non-swatch surfaces (navigation, menus, dialogs, page buttons/status) follow the app light/dark theme.
  2. **Swatch-overlay controls** over a swatch (hex pill, colour name, hover controls/actions, contrast previews/tags/stats, overlay glass) derive light/dark ink/glass from the swatch colour beneath via WCAG contrast, identically in both app themes.
     Use semantic props/helpers (surface context + auto overlay tone); test both themes × light/dark swatches.
- **Visual system:** full-height rounded swatch cards, 8px gaps, 62px navigation bar, light/dark app themes, glass/blur surfaces with conic shine strokes and layered shadows. Use Figma Styles as the material source of truth via `src/lib/styles/tokens.css` and `materials.css`; keep 2–3 background shades per app theme plus documented exceptions. Hovered swatch top corners are **24px** (same as bottom; `Swatch Roundedness Hover: 18` retired). Fonts: Space Grotesk 400/700 (headings/badges), DM Sans 400/500 (interface/body), Space Mono 400/700 + 700 italic (data/hex/stats + wordmark); scoped Google Fonts. Single **dark** custom tooltip in both themes; never native `title`.
- **Figma component families (normalize, do not clone variants):** swatch card (`Color`: default, hover, disabled, locked, contrast, contrast drag, shades, split, color picker, overlay adaptive); independent `ColorPicker` (`hex` 200×174 / `sliders` 200×280); navigation shell; icon button; controls/actions stack; `Color Code`/`Name`/`Stat`/`Tag`/`Color Shade`/`Basic Contrast Check`; `Dropdown/Small` + trigger/icon dropdown/option list (overflow mode)/option row; slider/labelled slider/thumb/Palette Adjustment; button variants; dialog; tooltip. Icons: direct per-icon `@lucide/svelte/icons/<name>` imports, no wrapper; inline a specific SVG only for glyphs without a Lucide match.
- **Motion rules:** **Never use the Figma `Animation` page as a source of truth for design, layout, or look.** Use the `App` page (and its frames/components) for visuals, AutoLayout/flex structure and 24px radius; the `Animation` page is used **solely** as a reference for animation implementation (timings, easing, motion), never for geometry, styling, or component appearance. Motion values remain useful where they map to current geometry. All motion interruptible/reversible and reduced-motion aware (`prefers-reduced-motion` + manual `reduceMotion`). Locked toggle mirrors Color Picker Open close: Controls surface shrinks 212 → ~58px lock-button height, other buttons fade, lock icon open → closed (reverse on unlock). Observed timings: corner fillet 0 → 18 ~0.5s `cubic-bezier(.514, -.002, .251, 1)`; corner pieces ±23px ~0.5s `cubic-bezier(0, 0, .58, 1)`; tag pop/scale/rotate ~0.8–1.0s, fade ~0.4s; controls slide 0.5–0.6s. One parametric SVG path for the silhouette; persistent Svelte `Spring` values drive depth/width.
- **Existing behavior to keep:** see `AGENTS.md` (“Behaviour details to preserve”, shortcuts, state key `autocolor.state.v2` with v1 migration). Invariants: 2–16 colours; Auto prior + harmony methods; locks immutable during generation/tweaks/commits; add Lab midpoint; remove min 2; drag reorder moves locks; uppercase copy/export `palette.txt`; status error clears after 4s; Space/1–9/L/U/Escape shortcuts suppressed while typing in inputs/menus/dialogs; static client-only GitHub Pages build with base-path safety and no cassette in runtime/build.
- **Constraints and guardrails:** desktop only for now (mobile deferred); Culori (`culori/fn`) for colour science, custom device CMYK, tests cover our rules not Culori's math; numeric inputs digits-only `inputmode="numeric"`, signed `-` only for signed ranges; pure colour/geometry/tweak/simulation logic unit-tested; no new animation framework. Styling: Tailwind 4 for layout/spacing/typography/simple states; material recipes in plain CSS keyed by semantic class + `data-*`; tokens in `src/lib/styles/tokens.css`, materials in `materials.css`, motion in `motion.css`; `ui.ts` only `cn()` + layout constants; scoped `<style>` only for bespoke visuals; no Sass/preprocessor. Regression guardrails: semantic recipes stay in `@layer components`; never overwrite bits-ui-owned `data-*` attributes; refactors must preserve rendered result (diff pre-refactor + Figma; check `/kit`, `/notch`, main page light/dark). Tests are the source of truth — fix code, not tests; TDD for pure logic, browser specs for interactions, Playwright E2E + deterministic snapshots, axe in Phase 7; test files `.spec.ts`, imports through `#lib/...`.

## Active decisions and open questions

### Review decisions (2026-12-20 Color Picker, Culori, editable inputs)

- **Colour engine: Culori (`culori` 4.0.2).** Color.js was evaluated and rejected (pre-1.0, no built-in CVD filters, larger footprint). Use Culori (`culori/fn` with registered `rgb`, `hsl`, `hsv`, `hwb`, `lab`, `lch`, `oklab`, `oklch`, `xyz` modes; `differenceCiede2000`, `toGamut`, `wcagContrast`/`wcagLuminance`, `filterDeficiency*` for Phase 3). **No façade/compatibility layer:** this is a full code redo — refactor callers directly to Culori-backed helpers and our domain types where needed. Keep our own behavioural specs, but **do not re-test Culori's colour science**; test only our rules (hex parsing/normalisation, format strings, rounding/uppercase, locks, invariants, UI).
- **CMYK:** neither library ships CMYK. Keep `CMYK` in the picker format dropdown and add a small custom RGB↔CMYK conversion with a short research note (naive device CMYK vs colour-managed profiles, percentage/rounding conventions) as part of the colour-engine step.
- **Color Picker is an independent kit component:** `ColorPicker.svelte` is self-contained (`value`, `onchange`, `format`, `onformatchange`, `tone`, `oncopy`); the swatch composes it in `View=Color Picker`. Not forced to be a popover — the Figma in-swatch presentation is the visual design; reuse/standalone works via the component boundary. There is no persisted picker variant or swap control: the selected `colorFormat` drives the sliders. `hex` shows the pad and code row only; non-Hex formats show one channel slider per format channel (HSB hue/saturation/brightness; HSL hue/saturation/lightness; RGB red/green/blue 0–255; CMYK cyan/magenta/yellow/black 0–100; LAB L 0–100, a/b signed −128..127). Every slider track shows an accurate current-colour gradient: vary only the edited channel across its range while holding the other channels at the current colour (hue samples the wheel at current S/B). All picker/swatch composition containers are flex/AutoLayout with gaps/padding and intrinsic heights, not absolute positioning.
- **Hex field:** always visible and editable in hex regardless of selected format; the format selector changes the copy format and which channel sliders appear. Accept input with or without leading `#`; silently strip a leading `#` on paste/input; strip alpha (last 2 chars) when an 8-digit hex is pasted; uppercase-normalise on commit; keep partial text while focused; revert to last valid value on invalid input. Invisible input styling (no box/border, same Data/sm ink), separate muted `#`.
- **Editable Labelled Slider values:** the value label is an editable numeric field in both Color Picker sliders and Tweak Palette. Digits only (letters rejected; no decimals/units). Leading `-` accepted for signed ranges (Tweak Hue `-180..180`, Saturation/Brightness/Temperature `-100..100`, LAB a/b `-128..127`) and rejected for unsigned ranges (picker Hue `0..360`, saturation/brightness/lightness/RGB/CMYK). Clamp to min/max on commit; revert invalid input; Enter/blur commits; `inputmode="numeric"` for the mobile numeric keypad; global shortcuts suppressed while typing.
- **Dropdown/Small trigger has one fixed colour variant** (Figma comment): the trigger/pill does not switch with app theme or swatch overlay tone. Only the open dropdown list follows the swatch overlay tone (`data-overlay-tone`), because it may appear over the colour being selected. **Option List overflow** caps height and fades top/bottom contents with a gradient matching the blurred surface.
- **Color Shade stays planned in Phase 5.1** (Shades view), now with concrete row anatomy in Design notes.

### Review decisions (2026-12-21 module structure)

- **Full grouping chosen:** group every `src/lib` module by concern (not the light three-folder variant, not leaving it flat). Step **1.6** was inserted after 1.5 and before Phase 2 so `colorblind.ts` (3.1), `tweak.ts` (4.1), `shades.ts` (5.1) and `rolling-number.ts` (6.2a) are created in their final folders instead of at the root.
- **Why 1.1a did not do this:** the 2026-12-19 target tree deliberately kept the domain core and helpers flat ("some of it is fine flat"); 1.1a only folded `state/`, `palette/`, `styles/`, and the component folders. Extraction from `+page.svelte` (`clipboard`, `download`, `shortcuts`, `contrast`) plus `color-names.ts` grew the root from 15 to 19 `.ts` modules, so the remaining grouping is a separate pass.
- **Concerns:** `color/` (colour engine + colour-derived math), `palette/` (structure/metrics/ops), `generate/` (stats, generator, `auto/`), `labels/` (translated option labels/hints), `state/` (schema, storage, theme, overlay, surface), `ui/` (`cn`, geometry, motion, slider/dropdown/navigation mechanics, rolling-number), `browser/` (clipboard, download, shortcuts), `data/` (cassette + prior), `styles/` (CSS), `components/` (`kit/`, `shell/`, `palette/`).
- **Rules:** pure moves + `#lib` import rewrites; no exported symbol renames beyond path changes; no behaviour or visual change (snapshots unchanged); legacy components scheduled for deletion stay in `components/` until 1.3–1.4/8.1; tests stay flat and only their imports change; historical Progress log entries keep their original paths, but current/future roadmap references and the AGENTS.md architecture map are updated to the new tree.

### Open questions

1. **Generated palette settings (settings dialog):** `TODO.md` lists “Generated palette settings (figure out which)” without concrete controls. Decide before Step 1.4 implementation among candidates such as default palette size, default method/harmony, Auto prior strength/temperature, or per-method options. Default: reserve a documented section until the user chooses; do not ship placeholder controls.
2. **Copy Hex format scope:** “Copy Hex with # or no” defaults to with `#`; confirm whether it applies only to clipboard copy (planned) or also `palette.txt` export/other formats (default: clipboard copy only, export unchanged).

Theme default/control placement, palette size/lock-all/export/settings placement, and Shades/Split/Contrast Drag semantics are covered by Steps 1.4, 1.3a, 5.1, 5.2, and 2.3; re-audit Figma when starting those steps.

## Design notes

- **Tokens and materials:** `src/lib/styles/tokens.css` and `materials.css` are the source of truth for the implemented Figma Style tokens; the superseded 2026-12-17 provisional audit is archived in `docs/history/roadmap-2026-12-21.md`.

### Colour engine and picker formats (Step 1.2a, 2026-12-20)

- **Culori registration:** `src/lib/color.ts` registers only `rgb`, `hsl`, `hsv`, `hwb`, `lab` (D50), `lab65` (D65, used for our `Lab` type/CIEDE2000), `lch`, `lrgb`, `oklab`, `oklch`, `xyz50`, `xyz65`; Culori has no mode literally named `xyz`. Registering modes must happen before converters are created, and `lab65`/`lrgb` are easy to forget because `differenceCiede2000`/`wcagLuminance` depend on them.
- **Picker format strings (current default, Step 1.3c):** `HEX` copies uppercase `#RRGGBB`; `HSB(202, 79%, 65%)`; `HSL(202, 66%, 39%)`; `RGB(34, 116, 165)`; CMYK and LAB copy from displayed integer working channels — `CMYK(79%, 30%, 0%, 35%)` / `LAB(46, -11, -34)` (Culori D50 `lab`, integer). This supersedes the Step 1.2a hex-reconstructed one-decimal `LAB` copy rule. **Later setting (add in/after Step 1.3b):** allow alternate styles — CSS-lowercase style (`hsl(...)`/`rgb(...)`), colon key/value style, and an unlabelled option such as `"231, 33, 45"` — instead of hard-coding the current strings.
- **CMYK research note:** neither Culori nor Color.js ships CMYK. Naive **device CMYK** (RGB→CMY→K, matching the W3C CSS Color 5 approximate fallback) is used rather than ICC/colour-managed profiles (SWOP/FOGRA etc. need colour-managed transforms and embedded profiles, out of scope and unavailable in pure JS without large tables): `K = 1 - max(R,G,B)`, `C = (1 - R - K)/(1 - K)` (and likewise M/Y; zero when K=1). Step 1.3c picker sessions retain full-precision working channels and round only at display/copy boundaries; legacy conversion helpers may round. This is deterministic and predictable for copy strings/inputs, not print-accurate; parsing in 1.2a covers hex only.

### Tooltip behaviour (Step 1.2b, verified 2026-12-21)

- `src/lib/tooltip.ts` owns `TOOLTIP_DELAY_MS = 500`, `TooltipSide`, `GlassTooltipPayload { label, side, sideOffset }` and `GlassTooltipTether = Tooltip.Tether<GlassTooltipPayload>`. The app provider in `src/routes/+layout.svelte` sets `delayDuration={TOOLTIP_DELAY_MS}` + `disableHoverableContent`; test harnesses keep delay `0`.
- `kit/GlassTooltipContent.svelte` is the single dark tooltip pill (`.material-tooltip`, `pointer-events-none`, `role="tooltip"`, no `Tooltip.Arrow`, `select-none`) and is shared by `GlassTooltip` (per-trigger `Root`/`Trigger`/`Content`, or when given `tether` only the `Trigger` with `tether` + `payload`) and `GlassTooltipGroup` (one `Tooltip.Root {tether} disableHoverableContent` rendering content from the active trigger's payload). `IconButton` forwards `tooltipTether`.
- Singleton tether groups: `SwatchCard` creates `controlsTether` (remove/copy/lock/edit) and `actionsTether` (drag/contrast) and renders two `GlassTooltipGroup`s; `Navigation` creates `headerTether` for all header icon buttons and `GlassTooltipGroup`. Sibling switching keeps the same content element/id; within the provider's skip-delay grace the payload swaps without a fresh 500ms delay. `disableHoverableContent` closes the tooltip as soon as the pointer leaves the trigger (content and floating wrapper are `pointer-events: none`), while keyboard focus still opens it and Escape/blur dismiss it.
- Hex chip: the clickable bottom `ColorCode` button (`aria-label` stays `copy_hex` with the hex) is wrapped in `GlassTooltip` using `m.tool_copy_hex()` (“Copy color Hex Code” / fr / pt); click-to-copy behaviour unchanged.
- Test note (Vitest browser): `userEvent.tab()` does not move focus inside the test iframe; use `userEvent.keyboard('{Tab}')`. Pointer position persists across tests in the same page, so move the pointer to `(1, 1)` before keyboard-focus tests to avoid a stale hover opening a different tooltip.

### Swatch card notes (Step 1.2, verified 2026-12-20)

- Resting card: 24px radius, raw swatch fill, bottom info at 76px bottom padding / centred: `ColorCode` glass pill (38px high, radius 12, Space Mono Bold 24/28, padding 10px 12, 0.49px shine stroke + `Shadow/Medium`) + 8px gap + `ColorName` (DM Sans 14/16, 60% opacity). Hover: **24px top radius (same as bottom; user correction 2026-12-20; Figma's `Swatch Roundedness Hover: 18` retired)**, 87×43 top notch, vertical `Controls` pill 58×212 with 44px icon buttons, `Actions` strip 87×36 at the top notch (flat non-button draggable grip at 30% opacity with `grab`/`grabbing` cursors + contrast icon button 36px); notch actions follow the app theme, while `Controls` and hex chip follow the swatch overlay tone. Disabled: swatch at 40% opacity, info remains. Palette `gap: 8px`, padding `0 16px 16px`. Colour names use `color-name-list/bestof` nearest CIEDE2000 match — Figma mock names (`Bright Marine`, `Rich Cerulean`, etc.) are design overrides, not library entries; the app displays the real nearest `bestof` name (e.g. 2274A5 → Cloisonné, E7EB90 → Sassy Lime).
- Overlay glass fills: light-tone swatches (dark ink) use `#ffffff59`; dark-tone swatches (light ink) use `#00000040`; both share the same conic shine, 0.49px base stroke and `Shadow/Medium`.

### Locked swatch design notes (`View=Locked`, inspected 2026-12-20; re-audited 2026-12-21)

- **Re-audit 2026-12-21:** resting locked circle (`289:3596`/`289:3614`) is 44×44 at x=103, y=528 in the 774px card — bottom-anchored 202px from card bottom, 64px above `Information` (not vertical centre); 42×42 icon button inset 1px, ~22px closed-lock glyph, overlay-tone fill/shine/ring/`Elevation/Medium`, group opacity 0.8. Hover locked (`289:3739`/`289:3757`) uses the same 58×212 `Controls` position as default hover (x=96, y=360), with a 44×44 circular active highlight on the lock button (`--scheme-overlay-fill`, conic shine 0.5, `--scheme-shine-base` ring, `Elevation/Medium`, 16px blur); resting circle has no inner ring. Hover locked Controls order: `x`, `rows-3`, closed lock, `square-pen` (no copy icon). The 1.2 app centres hover Controls vertically; 1.3a keeps that hover position and anchors only `locked-rest` bottom per Figma.

Added by the user to the `Color` set (`8:126`) to cover locked colours:

- **Variants:** `State=Resting, View=Locked` (`289:3596` dark / `289:3614` light), `State=Hover, View=Locked` (`289:3739` dark / `289:3757` light). 250×774, border-radius `Swatch Roundedness: 24`. Both `Color Scheme` variants use overlay-tone-derived ink/glass (same two-context rule as other swatches).
- **Resting locked:** normal swatch card (24px corners, no notch; hex pill + colour name at bottom unchanged) plus a small **44×44 glass circle with a closed-lock icon** near the vertical centre (Figma `Controls` frame 44×44 at y528, Icon Button 42×42 inside, closed `lock` glyph, `f5f5f5` ink on dark overlay tone). This is the resting affordance for the lock state; the full control stack appears on hover/focus.
- **Hover locked:** 87×43 notch opens + same `Actions` strip at the top (grip + contrast), vertical `Controls` pill 58×212 with 44px buttons (x/remove, rows-3, **closed lock with circular active/glass highlight**, square-pen/edit). Buttons other than lock keep their normal icons; the lock slot shows the **locked** glyph with a subtle circular glass ring/active highlight (`Combined/Strong Blur/Light`, `Glass/Shine`, 16px blur).
- **Animation (user-requested 2026-12-20, not in Figma):** locking behaves like the Color Picker Open `Controls` close/X collapse: the `Controls` glass surface shrinks from 212px tall to the height of just the lock button (~58px), the non-lock buttons fade away smoothly (opacity + slight slide/collapse), and the lock icon morphs open → locked. Unlocking reverses the collapse (surface expands back to 212px, other controls fade in). Reduced-motion snaps; no layout jump of adjacent content.
- **Implementation note:** keep the lock state derived from persisted `locked` per swatch (existing tests own lock behaviour); do not overwrite bits-ui attributes; the resting 44px lock circle replaces the default stack only in the locked resting state while preserving hover/focus edit/remove/copy/contrast access (locked swatches can still be removed and copied, edits must respect lock rules).

### Color Picker / Dropdown re-audit (Step 1.3b, 2026-12-21; reconciled 2026-12-22)

- **Verified Figma facts (updated 2026-12-22, App page):** `Color Picker` card is **pure black `#000000`** with a 1px conic `Glass/Shine Light` border (`#ffffff00 0%, #ffffff1b 13%, #ffffff52 25%, #ffffffa3 38%, #ffffffcc 50%, …`) + base `#ffffff1a`, `Shadow/Medium`, radius 12px, padding `0 0 12px`, gap 8px, overflow hidden. The `#ffffff1a` is the border base, not a full-card fill overlay. Correction after render inspection (2026-12-22): the card keeps the shared `overlay` blend (normal blend rendered the rim brighter than Figma); `Dropdown/Small` disables its 4px trigger backdrop blur (`--material-blur: 0px`, `--material-backdrop: none`) so its overlay-blended conic stroke actually composites instead of being isolated by `backdrop-filter` (the open list keeps its 50px blur). Pad 200×130 with 16×16 handle (2px `#ffffff59` stroke, current-colour fill, `Shadow/Light`); code row 200×24 padding `0 12px`, `justify-content: space-between`: left muted `#` `#ffffff80` + digits `#f5f5f5` (`Data/md` Space Mono Regular **18/24**, updated from 12/16); right `Actions` flex gap 2px with copy IconButton 24×24 **first** then `Dropdown/Small` 57×23 (x+26 y+1). `Type=Sliders` is 200×292 (updated from 280): sliders container 200×110 padding `0 12px` gap 4px with three `Labelled Slider Size=Medium` 176×34 (`Interface/tiny` 11/12 label, `Data/sm` 12/16 value, 18px slider root, 176×10 track top 4, 16×16 thumb top 1, `#00000066` fill, `Glass/Shine Dark`, 8px blur, `Shadow/Light`). Four CMYK sliders give natural flex height 330 (130 + 8 + 24 + 8 + 148 + 12).
- **Format-driven sliders:** Hex shows no sliders; HSB/HSL/RGB/CMYK/LAB show their channel sliders (LAB L 0–100, a/b signed −128..127). The hue track is the fixed 13-stop full-spectrum rainbow; non-hue tracks sample 11 stops varying only the edited working channel while holding the other working channels fixed (including D50 Lab and approximate device CMYK drafts). Rendered through `--slider-stops` on `.material-slider-track[data-variant='picker']`; implemented in Step 1.3c (`docs/plans/1.3c-picker-editing-session.md`).
- **Editing session and live inputs (implemented Step 1.3c):** Ephemeral `src/lib/picker-session.ts` retains per-format working drafts across achromatic colours, CMYK edits and compatible format switches; picker-only `Slider` live input policy updates valid in-range integers while preserving incomplete drafts and external-update resets; hex applies complete values live (pasted shorthand immediately, typed shorthand on Enter) and clears stale drafts on focus loss/external updates; pad handle fills with the selected emitted sRGB colour. Supersedes earlier current-colour hue gradients, hex-reconstructed picker values, D65 picker Lab and decimal Lab copy. Stored swatches remain bare lowercase hex with no schema change.
- **Dropdown/Small:** trigger is **57×23** (updated from 52×19), padding `2px 4px 2px 8px`, gap 4px, radius 24, `#ffffff26` fill, 0.5px conic `Glass/Shine Light` + `#ffffff1a`; label is `Interface/label` **DM Sans Regular 13/18** white `#ffffff` (updated from Space Grotesk Bold 11/12); 14px chevron `#f5f5f5`; inner trigger 44×18. Trigger has one fixed light variant; only the open list follows swatch overlay tone. Open list 57×140: 16px radius, 4px padding + 1px border, `#00000066`, **50px blur** (`Glass/Dark/Background Dark`); Option Row sm unchanged: min-height 26, padding `4px 8px`, gap 8, radius 24, `Interface/tiny` 11/12, check 14px. Figma samples show 5 rows while the trigger reads HEX; implementation includes all six `COLOR_FORMATS` (Hex first) and caps the list at 5 rows (140px) with overflow scroll/fade so every format is reachable.
- **Option List overflow:** fade gradient stops `surface 0% → transparent 15% → transparent 85% → surface 100%` (surface colour of the blurred list); list overflow demo 182×182, padding 8px, radius 26px, rows 34px (`Interface/label` DM Sans 13/18).
- **Pad handle (review feedback):** keep the pad artwork clipped to the rounded card, but paint the full handle ring and shadow above the rim and adjacent picker content at every edge and corner. The handle remains centred at the selected point, including exact saturation/brightness extremes.
- **`View=Color Picker` (App page `283:8170` dark / `283:8189` light):** AutoLayout root is a flex column, bottom-aligned, `justify-content: flex-end`, `align-items: center`, gap 64px, padding 76px 0. `Color Picker Frame` is a flex column centred with gap 10px and padding 0 24px, holding the 200px picker card and below it a dedicated 46×46 `X` close button; `Information` is the next flow child; top `Actions` (grip + contrast) remains the overlay strip. **Outside Shades, the notch and top Actions follow hover, keyboard focus-visible and drag; opening the picker does not pin them.** Pointer-acquired focus does not keep them visible after pointer exit; hovering again reveals them while hover Controls remain hidden. The default hover `Controls` stack (remove, Shades `rows-3`, lock, edit) is hidden while the picker is open and returns on close. There is no swap/arrange control and no picker-specific Controls stack: `move-horizontal` and `Cancel` arrow-down in `286:9495` are animation-only artifacts. Inside a swatch, available height constrains the picker frame; when the card exceeds it, only the sliders section scrolls (Option List Overflow Mode 4px `#ffffff59` scrollbar) while pad and code row remain visible. Standalone `/kit` pickers show natural flex height (Hex 174, HSB/HSL/RGB/LAB 292, CMYK 330).
- **Picker open motion (`286:9495`, Animation page — timings/easing only, never layout or visuals):** Color Picker frame height 170.98→292 at 5–5.29s `cubic-bezier(0.42, 0, 0.58, 1)`, slide-in top distance 40 0.6s at 1.39s, fade 0.4s; Option List size y −290→0 at 3.5s 0.5s `cubic-bezier(0, 0.209, 0, 1.228)`, fade in 0.2s/out 0.35s at 4.94s; Option Rows slide/scale/fade staggered 3.5/3.53/3.62s. 1.3b reuses existing option-list/row/chevron motion; full choreography is 6.2.

### Audit 2026-12-20 (Color Picker, Dropdown/Small, Color Shade, comments)

**Pages:** `App` (`0:1`), `showcase` (`269:2245`), `Animation` (`138:3791`). All Figma px = CSS px.

#### Color Picker (`285:9196`, 242×506 set; two types)

- **`Type=Hex`** (`285:8491`, 200×174) and **`Type=Sliders`** (`285:9197`, 200×280). Both are always-dark material cards: `#000000` fill + `#ffffff1a` overlay, 1px `Glass/Shine Light` conic stroke, `Shadow/Medium`, radius `12px`, padding `0 0 12px`, gap `8px`.
- **Brightness-Saturation Gradient** 200×130 (`285:9198`): `linear-gradient(#00000000 0%, #000000 100%)`, `linear-gradient(270deg, #ffffff00 0%, #ffffff 100%)`, current hue colour base. 16×16 circular picker handle (stroke `Glass/Background`, `Shadow/Light`) positioned by saturation/brightness.
- **Code row** (200×24, padding `0 12px`): muted `#` (`#ffffff80`) + editable hex text (`Data/sm` Space Mono, `#f5f5f5`; hex stays visible/editable always); copy `IconButton` 24×24 + **Dropdown/Small** showing the selected format (default `HEX`; options `HSB`, `HSL`, `RGB`, `CMYK`, `LAB`). Copy copies the selected format, not hex. Hex code remains editable while format changes (Figma comment).
- **Sliders type** adds three `Labelled Slider Size=Small` (176×30, gap 4px, padding `0 12px`): Hue `0–360` (rainbow track; e.g. 202), Saturation `0–100` (white→hue; 79), Brightness `0–100` (black→hue; 65); label `Interface/tiny` + value `Data/xs`.
- **Swatch composition (superseded by the 2026-12-21 App-page re-audit):** `Color` set (`8:126`, 7 views: Default, Contrast Check, Disabled, Shades, Split, Contrast Drag, Color Picker) has `View=Color Picker` (hover, 250×774). The earlier reading of `286:9495` (top y52 frame, swap control) was an Animation-page artifact; use the verified App-page AutoLayout facts in the re-audit above. The picker component itself is independent/reusable in code.
- **Comment `2053872020`** (Animation `286:9495` “Color Picker Open”): “5.5s hex code remains editable”. **Comment `2053871988`**: copy button copies the currently selected colour type (HSB, HSL, LAB, Hex, etc.). **Comment `2053871759`**: dropdown Option List close/open animations use the same motion already baked into the component.

#### Dropdown/Small (`285:8986`, 280×210 set)

- 52×19 pill; trigger: label (`Interface/badge` 14px) + 14px `chevron-down`, padding `2px 4px 2px 8px`, gap 4px, radius 24px, `Glass/Background Light` fill `#ffffff26`, `Glass/Shine Light` 0.5px conic stroke. States: Closed/Hovered/Open/Disabled.
- Open list: 57×140, 5 rows × 26px (`HSB`, `HSL`, `RGB`, `CMYK`, `LAB`), 14px check on selected, radius 16px, 5px blur.
- **Comment `2053764458`** (App, 2026-12-20 03:10): trigger has no light/dark mode; small dropdown follows the swatch's colour mode (overlay tone), not app theme.

#### Option List Overflow Mode (`285:9151`, Demo)

- When an option list overflows available height it reduces to a max height and smoothly fades top/bottom contents using a gradient overlay matching the blurred surface colour (Figma notes this is a workaround for complex backgrounds). Build into shared `OptionList` so menus and Dropdown/Small benefit.

#### Color Shade (`87:3912`, 286×112 set) — Phase 5.1

- Rows 244×30, states `Resting`/`Hover`. Row background = shade colour itself; 8px dot + hex (`Data/md` Space Mono 18/24, overlay ink) left-padded `8px 16px`; hover adds right-aligned delta value (e.g. `+0.031`, `Data/sm`, ~60% ink). No delta at rest.
- `View=Shades` (`74:3696`, 250×774): stacks 15 Color Shade rows full-height (first 35px with top rounding then 31px rows), no swatch boolean shape. The notch and top Actions stay hidden even on hover, keyboard focus-visible or drag. Confirm delta semantics (likely lightness/contrast delta) during 5.1.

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

## Phases and steps

### Completed

| Step                                                               | Completed  | Notes                                                                     |
| ------------------------------------------------------------------ | ---------- | ------------------------------------------------------------------------- |
| 0.1 Adopt roadmap in repo                                          | 2026-12-17 | Roadmap + AGENTS pointer.                                                 |
| 0.2 Audit Figma tokens, text styles, shadows, and component states | 2026-12-17 | See archived audit and Design notes.                                      |
| 0.3 Design tokens, fonts, and theme foundation                     | 2026-12-17 | Tokens/fonts/theme; superseded provisional values archived.               |
| 0.4 Motion primitives and notch geometry integration               | 2026-12-17 | `motion.ts`, `notch.ts`, `SwatchSurface`.                                 |
| 0.5 Component kit foundation                                       | 2026-12-17 | Kit primitives + temporary `/kit`.                                        |
| 0.6 State model and migration                                      | 2026-12-17 | State v2 + v1 migration.                                                  |
| 1.1 Navigation shell                                               | 2026-12-19 | 62px Navigation, modes, glass menu.                                       |
| 1.1a Styling foundation and structural cleanup                     | 2026-12-19 | CSS recipes/tokens/motion, state/palette/helper split, tests/E2E/visuals. |
| 1.2 Swatch cards and palette layout                                | 2026-12-20 | `SwatchCard`, 8px gaps, overlay tone, names, snapshots.                   |
| 1.2a Colour engine (Culori) migration                              | 2026-12-20 | `culori/fn`, picker format helpers, custom CMYK.                          |
| 1.2b Tooltip behaviour and swatch hex-chip tooltip                 | 2026-12-21 | bits-ui tether groups, 500ms delay, hex-chip tooltip; see Design notes.   |
| 1.3a Swatch interactions parity                                    | 2026-12-21 | Locked states, Controls collapse, Shades swap, keyboard reorder, E2E.     |
| 1.3b Color Picker, Dropdown/Small, editable slider values          | 2026-12-21 | ColorPicker, compact dropdown, overflow fade, editable sliders, E2E.      |

Completed-step specs and detailed verification: `docs/history/roadmap-2026-12-21.md` and `docs/history/progress-log.md`.

### Phase 1 — App shell, visual system, and existing feature parity (remaining)

- [x] **1.3a Swatch interactions parity**
  - **Plan: done** (XL) — `docs/plans/1.3a-swatch-interactions.md`
  - Reimplement lock, copy hex, remove, add midpoint bubble, drag reorder (`text/plain` indices) and keyboard non-drag alternatives in new visuals; wire the `View=Color Picker` open/close affordance (the picker itself lands in 1.3b), keeping the old colour-editor path only until replaced.
  - Implement the new **`View=Locked`** states (`289:3596`/`289:3614` resting, `289:3739`/`289:3757` hover): resting locked shows the 44×44 glass circle with closed-lock icon; hover locked opens the notch + `Actions` + `Controls` stack with the closed-lock active button, plus the user-requested lock/unlock animation (Controls surface shrinks/grows 212px ↔ lock-button height, non-lock buttons fade, lock icon open ↔ closed) per Design notes; reduced-motion snap.
  - **Copy → Shades control swap (from `TODO.md`):** per Figma, the `Controls` stack's copy button should become the `rows-3` **Shades** button that opens the `View=Shades` ladder (the ladder itself lands in Phase 5.1). Hex copying stays on the clickable bottom hex chip (with its 1.2b tooltip) and the Color Picker copy button. Until 5.1 ships, keep the `rows-3` button wired to the Shades affordance without losing the copy capability (chip + picker cover it); remove any leftover copy icon in the `Controls` stack.
  - Keep min 2/max 16 rules, locks move with reorder, locks never mutate.
  - **Tests:** Vitest browser component tests per interaction (lock toggle, locked resting hover states, lock unlock collapse animation, copy hex + fallback, remove blocked at 2, add midpoint capped at 16, drag reorder via `DataTransfer` + non-drag buttons, keyboard shortcuts suppressed inside inputs/menus/dialogs); extend E2E smoke with the full mouse flow and keyboard-only flow; visual snapshots for hover controls/locked swatch states.
  - Acceptance: all existing swatch interactions work via mouse and keyboard (except colour editing pending 1.3b); locked states match Figma and animate; no regression in tests; E2E and snapshots pass.

- [x] **1.3b Color Picker, Dropdown/Small, editable slider values**
  - **Plan: done** (XL) — `docs/plans/1.3b-color-picker.md`, corrected by `docs/plans/1.3b-color-picker-corrections.md` and the approved Figma reconciliation at `docs/plans/1.3b-color-picker-figma-reconciliation.md`.
  - Build **`ColorPicker.svelte`** as an independent kit component (Figma `Color Picker` `285:9196`): always-dark card material per the reconciled audit; brightness-saturation pad with pointer + keyboard control and 16×16 handle; **invisible editable hex input** (always hex even when another format is selected; accepts with/without leading `#`, strips `#` and drops alpha from 8-digit paste, uppercase on commit, keeps partial text while focused, reverts invalid input); muted `#` prefix; copy button copies the selected format string; `Dropdown/Small` format selector (`Hex`/`HSB`/`HSL`/`RGB`/`CMYK`/`LAB`); the selected format drives the sliders: `hex` has none, HSB hue/saturation/brightness, HSL hue/saturation/lightness, RGB red/green/blue 0–255, CMYK cyan/magenta/yellow/black 0–100, LAB L 0–100 and signed a/b −128..127. Every slider track shows an accurate current-colour gradient varying only the edited channel. Flex/intrinsic heights (Hex 174, HSB/HSL/RGB/LAB 292, CMYK 330); inside the swatch only the sliders section scrolls with the Option List Overflow Mode scrollbar. Props only (`value`, `onchange`, `format`, `onformatchange`, `tone`, `oncopy`), no swatch/persistence imports and no variant prop.
  - Build compact **Dropdown/Small** on bits-ui `DropdownMenu`: trigger/pill has one fixed light colour variant independent of app theme and overlay tone; only the open list follows the swatch overlay tone; add **Option List overflow mode** (cap height + gradient fade top/bottom) to the shared `OptionList`; reuse existing dropdown motion.
  - Compose the picker inside the swatch `View=Color Picker` using App-page AutoLayout/flex: bottom-aligned flow column (gap 64, padding-bottom 76) with `Color Picker Frame` (flex column, gap 10, padding 0 24) holding the picker card and a dedicated 46×46 `X` close button below, then `Information`; top `Actions` and notch stay overlay; default hover `Controls` hidden while the picker is open; no swap/arrange control and no picker-specific Controls stack. Remove the legacy `ColorEditor.svelte`/`ToolButton.svelte`/popover usage.
  - Add **editable numeric values to `Labelled Slider`** (digits only, letters/decimals rejected, leading `-` for signed ranges, clamp on commit, revert invalid, Enter/blur commits, `inputmode="numeric"` for mobile numeric keyboard, shortcuts suppressed while typing); use it in the picker channel sliders and the Tweak Palette sliders (hue range `-180..180`, others `-100..100`).
  - Persist selected colour format (`colorFormat`) in schema (`state/schema.ts`, still v2-compatible with defaults); no picker variant field. Add message keys for format labels, “copy format”, channel slider labels, invalid input hints in `en/fr/pt`.
  - **Tests:** TDD pure specs for hex input normalisation (with/without `#`, 8-digit alpha, case, whitespace, invalid), format copy strings, format-driven channel conversion/clamping/gradient stops, numeric-input parser (digits only, letters rejected, signed ranges, clamp/revert); browser specs for pad drag/keyboard, hex typing/commit/revert, format switch + copy payloads, format-driven sliders/heights/overflow scroll, editable slider values in picker and Tweak, shortcuts suppressed, dropdown trigger fixed ink with list tone follow, overflow fade; `/kit` format-driven ColorPicker demos + Dropdown/Small + visual snapshots in light/dark/overlay contexts; E2E copy-format, picker open/close and format persistence.
  - Acceptance: picker matches App-page Figma with flex/AutoLayout composition, format-driven channel sliders with accurate current-colour gradients, hex remains editable regardless of format, copied text matches selected format, editable slider values work in picker and Tweak, dropdown trigger fixed while list follows swatch tone, overflow list fades, hover Controls hidden while picker open and restored on close, component usable standalone in `/kit`; all tests/E2E/snapshots pass.

- [x] **1.3c Picker editing session and live inputs**
  - **Plan: done** (L) — `docs/plans/1.3c-picker-editing-session.md`; approved and implemented.
  - Preserve in-session working channels through achromatic colours, CMYK edits and compatible format switches; use a fixed rainbow hue track; synchronize valid hex/numeric edits live; fill the picker handle with the selected colour; align picker Lab and copy. Keep stored swatches as hex and Tweak slider input behaviour unchanged.
  - Acceptance: channel isolation and same-hex edits retain intent; incomplete drafts do not unexpectedly change colour; controls update after focus moves; input and external-update races are covered; palette persistence and accessibility remain intact. Full verification and any visual snapshot changes follow the plan.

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
  - Acceptance: Shades view matches Figma; the notch and top Actions remain hidden and the Actions are not focusable; non-drag/keyboard path works; palette/locks unchanged unless explicitly committed.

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

- **Persistent per-swatch picker editing metadata:** later feature to preserve authored hue/saturation and CMYK/Lab channel intent after closing or reopening the picker and across reloads. Plan schema/versioning, validation and migration, palette operations (reorder/add/remove/generate/locks), external edits, copy/export and compatibility before implementation. No persistence is added by Step 1.3c.
- **Mobile/tablet responsive layout:** user confirmed no mobile layout for now; add later when requested. Desktop frames are 1448×1024 and current scope is desktop only.
- **Any additional Figma changes:** re-audit Figma before starting each phase since the user may update the file; update Design notes and affected steps.
- **Dev QOL — commit hooks (lint/typecheck/format) and CI/CD:** explicitly kept for after the redesign (user, 2026-12-20); do not add to redesign steps.
- **Color info view (Copic/Prismacolor codes) and palette preview (using designs):** ignored/out of scope for now (user, 2026-12-20).

---

## Progress log

Recent entries only; full log: `docs/history/progress-log.md`.

- **2026-12-22 — Step 1.3c picker editing session and live inputs implemented:** Added `src/lib/picker-session.ts` plus precise D50/device-CMYK picker helpers in `color.ts`/`picker.ts`; wired `ColorPicker.svelte` and opt-in `Slider.svelte` live inputs, fixed rainbow hue and working-draft tracks, selected-colour handle fill, working-value copy, incomplete-draft handling and pad focus transfer. Updated AGENTS map, roadmap notes and tests (`tests/picker.spec.ts`, `tests/picker-session.spec.ts`, `tests/color-picker.svelte.spec.ts`, `e2e/color-picker.spec.ts`). No schema, dependency or stored-format change. Verification: `pnpm check` 0/0; `pnpm test` 36 files / 276 passed; `pnpm build`; `pnpm test:e2e` 42 passed + 1 skipped; `BASE_PATH=/autocolor pnpm test:e2e` 43 passed. `pnpm lint` remains blocked only by pre-existing untracked `TODO.md` formatting; changed-file Prettier/ESLint checks pass. Existing visual snapshots pass without regeneration; intentional handle-fill snapshot refresh remains pending separate approval. Next up: write Step 1.4 plan.

- **2026-12-22 — Step 1.3c picker session plan (docs only, awaiting approval):** Added `docs/plans/1.3c-picker-editing-session.md` after investigating lost achromatic values, CMYK channel drift, hue-track visibility, stale/live inputs, handle fill and Lab mismatch. Recorded the later per-swatch editing-metadata feature separately. No implementation or schema change.

- **2026-12-22 — Picker/dropdown conic stroke blend correction:** Restored shared `overlay` blending on `.material-picker-card` pseudo-elements (`mix-blend-mode: overlay`) to match Figma rather than the overly bright normal-blend rim, and disabled `Dropdown/Small` trigger backdrop blur (`--material-blur: 0px`, `--material-backdrop: none`) so its overlay-blended conic stroke is no longer effectively rendered as normal; portalled list blur remains 50px. Updated design-token, component and dropdown-small contracts and documentation. Verification: `pnpm check` 0 errors/warnings; targeted 39 tests passed; full `pnpm test` 36 files / 276 passed; `pnpm build`; `pnpm test:e2e` 42 passed / 1 base-path skipped; changed-file Prettier/ESLint checks passed. `pnpm lint` still carries only the known unrelated untracked `TODO.md` formatting failure.

- **2026-12-22 — Step 1.3b Figma reconciliation implemented:** Added 11-stop non-hue gradients; decoupled notch/Actions from picker-open state and suppressed them in Shades; made the picker card black with an overlay-blended rim (normal blend corrected later the same day); kept an unclipped pad handle; reordered Copy before the format dropdown and updated picker typography, trigger and slider dimensions. Fixed CMYK hex clipping and spaced `/kit` picker cards to keep corner handles clear. Refreshed and reviewed the two kit snapshots; other swatch snapshots still pass. Verification: `pnpm check`, `pnpm test` (249 passed), `pnpm build`, `pnpm test:e2e` (39 passed, base-path test skipped), and `BASE_PATH=/autocolor pnpm test:e2e` (40 passed). `pnpm lint` remains blocked by pre-existing unrelated `TODO.md` formatting; ESLint and changed-file formatting checks pass. An intermittent existing swatch spring timing assertion failed once during the full suite and passed on subsequent runs without changing the assertion.

- **2026-12-22 — Step 1.3b Figma reconciliation plan (docs only, awaiting approval):** Added `docs/plans/1.3b-color-picker-figma-reconciliation.md` from the updated App-page audit and user-reported issues: HSL/other non-hue slider gradients sampled at 11 evenly spaced stops across `[min,max]` holding other channels at current values (hue stays 13 stops at current S/B); notch/Actions no longer pinned by `pickerOpen`; picker card pure `#000000` with visible 1px conic `Glass/Shine Light` stroke (normal blend rather than disappearing overlay blend) + `#ffffff1a` border base; copy IconButton left of the format `Dropdown/Small` with 2px gap; updated Figma typography (hex `Data/md` 18/24, Dropdown/Small 57×23 DM Sans 13/18, picker sliders dedicated 176×34 `Size=Medium` with 11/12 label and 12/16 value); card natural heights Hex 174, sliders 292, CMYK 330; no schema/copy-key changes. Review feedback added two requirements: the pad handle paints in full above the card at edges and corners, and the notch/top Actions stay hidden throughout Shades. Updated the Design notes and prior plan pointers. No code implemented. Next up: await user approval, then implement the reconciliation plan.

- **2026-12-21 — Step 1.3b App-page AutoLayout/format-driven picker corrections (verified):** Reworked the first 1.3b implementation per `docs/plans/1.3b-color-picker-corrections.md`. Removed `pickerVariant`/`PickerVariant`/`PICKER_VARIANTS`/`picker_switch_variant`/swap control/`data-controls-layout='picker'` entirely (no compatibility shims); `colorFormat` alone drives the picker: Hex shows no sliders, HSB/HSL/RGB/CMYK/LAB show their channel sliders (LAB L 0–100, a/b signed −128..127) with accurate current-colour gradients computed in `picker.ts` (`channelTrackStops`) and rendered through `--slider-stops` on `.material-slider-track[data-variant='picker']`. `ColorPicker` is flex/intrinsic height (Hex 174, HSB/HSL/RGB/LAB 280, CMYK 314) with only the sliders section scrolling inside a height-constrained swatch using the Option List Overflow Mode scrollbar (`--picker-scrollbar-thumb`); no fixed height variant rules. `DropdownSmall` trigger has one fixed light variant; only the portalled list follows overlay tone. `SwatchCard` now uses App-page AutoLayout/flex: bottom-aligned flow column (gap 64, padding-bottom 76) with `Color Picker Frame` (gap 10, padding 0 24) holding the picker and a dedicated 46×46 `X` close button below, then `Information`; default hover `Controls` hidden while picker open and restored on close; no absolute picker frame. `/kit` shows format-driven pickers across themes/tones; tests, E2E and visual snapshots updated and reviewed. Roadmap/plan notes corrected: Animation page is never a visual/layout reference, only timing/easing. Verified: `pnpm check` 0/0, `pnpm exec eslint src tests e2e` clean, Prettier clean, `pnpm test` 236/236, `pnpm build`, focused E2E 5/5 and visual snapshots refreshed. Next up: Step 1.4 plan.

- **2026-12-21 — Step 1.3b Color Picker, Dropdown/Small, editable slider values (verified):** Implemented all four plan slices. New pure modules `src/lib/numeric-input.ts` (`parseNumericInput`, `formatNumericInput`) and `src/lib/picker.ts` (`PICKER_VARIANTS`, pad point/key helpers, handle position, `pickerHueHex`), extended `src/lib/dropdown.ts` (`dropdownSmallListHeight`, `overflowFade`, parameterised `dropdownListHeight`), TDD specs; state v2 adds `colorFormat` (default `hex`) and `pickerVariant` (default `sliders`) with sanitisation and no v3 migration; new `picker_*`/`slider_value_*` keys in en/pt/fr plus `kit_section_picker`, locale parity spec added. New `ColorPicker.svelte` (props only, always-dark 200×174/200×280 card, pointer/keyboard SV pad with 16×16 handle, always-editable hex with `#` prefix/normalisation/alpha drop/uppercase/revert, copy selected format via callback, format `DropdownSmall`, unsigned small sliders) and `DropdownSmall.svelte` (overlay-tone `data-overlay-tone`, 19px trigger, 26px rows, 140px capped list with overflow fade); `OptionList`/`OptionRow` gained `size`/`tone`/`maxHeight` and `sm` sizes, `IconButton` gained `xs`, `Slider` gained `size`/`editable`/`hueHex` and editable numeric values (digits-only grammar, signed minus only when `min < 0`, whole-edit rejection for invalid pastes, Enter/blur commit with clamp, Escape revert+stop, `inputmode="numeric"`), Tweak sliders editable by default. `SwatchCard` now composes the `View=Color Picker` in-swatch frame at y52 with four-button picker Controls (close, Shades `rows-3`, swap `move-horizontal`, edit active; no lock), closes on Escape/outside/drag/edit, and exposes format/variant/copy callbacks; `+page.svelte` persists both fields and copies selected formats; `/kit` gained standalone ColorPicker (both variants, tones, themes), DropdownSmall and overflow showcase; harnesses extended. Deleted `ColorEditor.svelte`, `ToolButton.svelte`, `--radius-editor`, `editor_*`, `action_copy_hex` and `tool_copy` keys, and removed `Popover` usage from `src/`; `Bottombar` kept for 1.4 and `/kit` + `/notch` for 8.1. Decision recorded: follow `286:9495` (top y52 frame, sliders default, 4-button stack) over the conflicting `283:8170` App-hover layout. Refreshed `src/lib/prior.json` via `pnpm prior` (pre-existing drift from `ba639ab`; `pnpm check:prior` now passes). Tests: new `tests/numeric-input.spec.ts`, `tests/picker.spec.ts`, `tests/messages.spec.ts`, `tests/color-picker.svelte.spec.ts`, `tests/helpers/ColorPickerHarness.svelte`; extended `dropdown`, `state-schema`, `state-storage`, `slider`, `navigation`, `swatch-card`, `design-tokens` specs; new `e2e/color-picker.spec.ts`, updated `e2e/swatch-interactions.spec.ts`, `e2e/visual.spec.ts` (kit refresh + `swatch-picker-open-{dark,light}-{light,dark}`). Verified: `pnpm check` 0/0, `pnpm exec eslint .` clean, Prettier clean on touched files (only untouched `TODO.md` warns), `pnpm test` 234/234, `pnpm build`, `pnpm test:e2e` 38 passed + 1 skipped, `BASE_PATH=/autocolor pnpm test:e2e` 39 passed, `pnpm check:prior` clean. Next up: Step 1.4 plan.

- **2026-12-21 — Step 1.3a Swatch interactions parity (verified):** Implemented all three plan slices. New pure module `src/lib/swatch-controls.ts` (`controlsState`, `moveTarget`, `dropTarget`, geometry constants) with TDD specs `tests/swatch-controls.spec.ts`; `SwatchCard` now owns `pickerOpen`/`shadesOpen`/`collapseOnToggle` and exposes `data-controls-state`, `data-locked`, `data-shades-open`, `data-picker-open`. Re-audited Figma via Desktop MCP (`289:3596`/`289:3614`/`289:3739`/`289:3757`, Controls/lock SVGs, `286:9495`) and recorded deltas in the plan and Design notes: resting locked circle is bottom-anchored 44×44 (202px from card bottom), hover locked keeps the 1.2 centred 58×212 stack, active lock/shades highlight is suppressed in `locked-rest`. Controls state machine: `hidden`/`open`/`collapsed`(62px)/`locked-rest`; non-lock groups `inert` + height/opacity collapse; stacked open/closed lock glyph cross-fade; `--motion-duration-controls: 500ms` token; reduced-motion snaps; persistent single lock button with `aria-pressed`. Copy icon removed from Controls → `rows-3` Shades button (`tool_shades` in en/pt/fr, `aria-pressed`, `shadesOpen` seam for 5.1; chip + ColorEditor copy retained). Edit button toggles `pickerOpen` with `aria-expanded`/`aria-controls`; interim `ColorEditor` popover has `role="dialog"`; Escape/outside/drag close. Grip is focusable (`role="button"`, `tabindex="0"`, `aria-keyshortcuts="ArrowLeft ArrowRight"`) with ArrowLeft/Right reorder via `moveTarget`; drag reorder uses `dropTarget`. Deleted legacy `src/lib/components/Swatch.svelte`, `src/lib/components/Topbar.svelte` (untracked/no imports), and dead `legacyControlWidthClass` from `src/lib/ui.ts`; kept `ColorEditor`/`ToolButton` (1.3b) and `Bottombar` (1.4). Tests: `tests/swatch-card.svelte.spec.ts` extended (Shades swap, locked rest/hover/collapse/reset/reduced-motion, picker toggle/Escape, keyboard + DataTransfer reorder with locks, min-2/max-16 status via new `tests/helpers/PaletteHarness.svelte`, shortcut suppression in dialog); `tests/design-tokens.spec.ts` recipe contract; new `e2e/swatch-interactions.spec.ts` (full mouse + keyboard flows); `e2e/visual.spec.ts` refreshed hover snapshots for the `rows-3` icon and added `swatch-locked-{rest,hover}-{dark,light}-{light,dark}` snapshots (base-path-safe `/kit` URL). Verified: `pnpm check` 0/0, `pnpm exec eslint src tests e2e` clean, `pnpm test` 189/189, `pnpm build`, `pnpm test:e2e` 31 passed + 1 skipped, `BASE_PATH=/autocolor pnpm test:e2e` 30 passed + 1 skipped. Next up: Step 1.3b plan.

- **2026-12-21 — Plan Step 1.3b Color Picker, Dropdown/Small, editable slider values (docs only):** Added `docs/plans/1.3b-color-picker.md` (XL decision-complete plan: recon of picker seam, kit primitives, colour/dropdown/slider/state modules, styles, locales, tests; Figma facts carried from the 2026-12-20 audit because Figma Desktop MCP was unavailable this session, with a timeboxed re-audit at implementation start; decisions for `ColorPicker.svelte` props/behaviour (pad + keyboard, always-editable hex, copy-selected-format, format DropdownSmall, sliders variant, always-dark card tokens), `DropdownSmall.svelte` on bits-ui `DropdownMenu` with overlay-tone prop, `OptionList`/`OptionRow` `size`/`tone`/`maxHeight` + overflow fade helpers, editable numeric `Slider` value (`numeric-input.ts` parser, Enter/blur commit, clamp/revert, signed `-`, `inputmode="numeric"`, Tweak seam), schema v2 `colorFormat`/`pickerVariant` defaults with no v3, new locale keys in en/pt/fr (picker_* and slider_value_*), swatch `View=Color Picker` frame + close/swap/edit Controls layout, and supersedes/delete-after table: `ColorEditor`/`ToolButton`/Popover composition/`editor_*`/`action_copy_hex`/`tool_copy`/`--radius-editor` removed in 1.3b, `Bottombar` in 1.4, `/kit` + `/notch` in 8.1; 4 runnable slices with checkpoints; verification matrix). Updated Step 1.3b marker to `Plan: written`, Current position/next-up and pending-plans list; no source code changed. Prettier `--write`/`--check` clean on touched markdown. Next up: implement Step 1.3b.
- **2026-12-21 — Step 1.3b plan re-audited against Figma (docs only):** Re-inspected `Color Picker` `285:9196`/`285:8491`/`285:9197`/`285:9198`, `Dropdown/Small` `285:8986`/`285:8995`, `Option List Overflow Mode` `285:9151`/`285:9152`, `View=Color Picker` `283:8170` and `Color Picker Open` `286:9495` (metadata/design context/tree/motion/screenshots). Updated `docs/plans/1.3b-color-picker.md` with verified dimensions, paints/typography/blur (Space Grotesk Bold 11px trigger label, `Interface/tiny` 11px rows, 50px list blur, 15% fade bands, motion timings), six format options capped to a 5-row 140px scrolling list with overflow fade, a four-button picker-open Controls stack (close, Shades `rows-3`, swap `move-horizontal`, edit active; no lock), and the `283:8170` vs `286:9495` inconsistency as a timeboxed user question risk. Added Design notes subsection; no source code changed; Prettier clean. Next up: implement Step 1.3b.

- **2026-12-21 — Plan Step 1.3a Swatch interactions parity (docs only):** Added `docs/plans/1.3a-swatch-interactions.md` (XL decision-complete plan: recon of current `SwatchCard`/page/styles/tests; Figma facts carried from the 2026-12-20 audit because Figma Desktop MCP was unavailable this session, with a timeboxed re-audit at implementation start; decisions for `View=Locked` resting 44×44 circle/hover stack and Controls 212↔62px collapse animation, copy→`rows-3` Shades swap with `shadesOpen` seam for 5.1, picker open/close affordance with interim ColorEditor seam for 1.3b, focusable-grip ArrowLeft/Right reorder, new `tool_shades` key in en/pt/fr; supersedes/delete-after table: Controls copy button, `Swatch.svelte`, `Topbar.svelte`, `legacyControlWidthClass` deleted in 1.3a, `ColorEditor`/`ToolButton` in 1.3b, `Bottombar` in 1.4; 3 runnable slices with checkpoints; verification matrix). Updated Step 1.3a marker to `Plan: written` and Current position/pending-plans list; no source code changed. Prettier `--write`/`--check` clean on touched markdown. Next up: implement Step 1.3a.

- **2026-12-21 — Trim roadmap into focused reference (docs only):** Restructured `REDESIGN_ROADMAP.md` into Current position / Design reference / Active decisions and open questions / Design notes / Phases and steps / Deferred / Progress log. Archived the pre-trim roadmap at `docs/history/roadmap-2026-12-21.md` and full progress log at `docs/history/progress-log.md`; collapsed completed steps to a table, condensed superseded 2026-12-17 audit/old decisions/scope duplication, and kept active/future steps, Figma refs, tests/acceptance, plan-pending markers, and guardrails intact. No source code changed; next implementation step remains Step 1.3a.
- **2026-12-21 — Supersedes rule applies to all steps (docs only):** Every step records what it supersedes, its replacement, and when the old path is deleted (XL/L plan table; M inline checkpoint; S acceptance/notes; Progress log). No source code changed.
- **2026-12-21 — Step 1.2b Tooltip behaviour and swatch hex-chip tooltip:** bits-ui `Tooltip` kept; `TOOLTIP_DELAY_MS = 500`, non-hoverable content, singleton tether groups for swatch Controls/Actions and Navigation header, hex-chip tooltip; tests/E2E/build green. See Design notes “Tooltip behaviour”.
- **2026-12-21 — Pre-flight planning policy + Step 1.6 plan (docs only):** Added `docs/plans/README.md` and `Plan: pending` markers on XL/L steps; inserted Step 1.6 module structure pass (group `src/lib` by concern) before Phase 2.
- **2026-12-20 — Step 1.2a Colour engine (Culori) migration:** `culori/fn` registrations, project-owned format/hex/CMYK helpers, specs; see Design notes.
