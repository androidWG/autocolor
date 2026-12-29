# autocolor redesign roadmap

Active source of truth for redesign work. Read `AGENTS.md` and only the active step and decisions below before working. Completed specifications, Figma audits and implementation history are preserved in the [progress log](docs/history/progress-log.md) and Git-only archives at commit `466a9c9e600c20ee8f86e05750a00062f8239024` (`docs/history/roadmap-2026-12-28.md`, `docs/history/roadmap-2026-12-21.md` and completed `docs/plans/` files; see the progress-log cleanup entry); use those only for a targeted question.

## How to use this roadmap

1. Read `AGENTS.md`, this roadmap and the active step. Follow `docs/plans/README.md` for L/XL plans. Finish the current step before starting the next.
2. Before writing code, read the entire active step and its applicable approved plan or settled decisions. State the intended user flow, then ask blocking UX questions before drafting or implementing. For L/XL, a short decision sheet with Plannotator question blocks comes first; the detailed plan follows resolved decisions. Figma alone does not define interaction.
3. Implement only the requested step. Record what it replaces in the plan or step checkpoint. A step must not leave two live implementations of the same control.
4. Inspect Figma `App` nodes for layout, appearance and semantics. Use `Animation` only for timing, easing and choreography, never as a layout or styling reference. Revisit only the references needed for the active step or disputed facts.
5. At confirmation, record the outcome once in the [progress log](docs/history/progress-log.md): commits, decisions and focused checks. Update this roadmap with the checkbox, current position and only constraints future work needs. Control reports final gate evidence for that tree in the confirmation report.
6. Keep completed details in history. If scope changes, update the active step and note why; do not rewrite historical records.
7. Ask the user when intent remains unclear. Do not start later steps opportunistically.

### Sizes, plans and supersedes

- **S:** acceptance criteria; no separate plan; one focused session. **M:** 2–4 inline checkpoints when work starts; no separate plan; bounded multi-part change. **L:** approved plan in `docs/plans/`; cross-cutting feature, motion or audit spanning multiple components and review rounds. **XL:** approved plan; new subsystem or multi-area overhaul. `Plan: pending`, `written`, `in progress` or `done`. Write a plan when the step is next, not several steps ahead. The earlier `XXL` label is retired; 6.2a is XL.
- Plans are decision-complete, not code-complete: resolved facts and decisions, state/persistence contract, component seams, localization, owning tests, supersedes, 2–4 slices and checkpoints. See `docs/plans/README.md` and `roadmap-control` for review and revision.
- Every step records what it supersedes, what replaces it and when the old path is removed. L/XL: plan table. M: inline checkpoint/table. S: acceptance criteria. Record every actual removal in the progress log.

## Current position

- Branch: `redesign`.
- Completed through Phase 6 Step 6.2a. Next: **Step 6.2b View and mode transition choreography** (L), plan pending at `docs/plans/6.2b-view-transitions.md`. Remaining step sizes re-audited 2026-12-28 (see each entry). Step 6.2 Animation page choreography parity (L) is complete; its approved plan is archived at `3791c0de1c49974c3d1376bf721bb45cec179e7f:docs/plans/6.2-animation-choreography.md` (timings capped at ≤450ms; Add Color 180–250ms).
- Step 6.2a completed (2026-12-29): pure `src/lib/ui/rolling-number.ts` model (keyed tokens, deterministic hash, classic deterministic and scramble modes, 240 Hz Euler springs with a 1s frame-elapsed clamp so slow/dropped frames track wall time while hidden-tab resumes settle in one bounded frame, retargeting/live drag, stagger, unwrap, settle thresholds) and `RollingNumber.svelte` (exact DOM text at rest, offscreen canvas moving with 9-tap smear, edge fade, DPR≤3, imperatively attached DOM-probe fractional baseline with no template whitespace nodes, per-frame computed ink tracking, live reduced-motion snap) back the hex roll in `ColorCode` (all shared consumers, existing snapshots unchanged) and the unfocused `ColorPicker` readout (focused editable input stays plain); colorblind split bottom code rolls in place while its fill still fades; tuned timing in `src/lib/ui/motion.ts` (`ROLLING_NUMBER_MOTION` 0.16/0.1/0.018/1, `ROLLING_HEX_SCRAMBLE`) settles within `MOTION_SEQUENCE_CAP_MS` (450). Approved plan archived at `f25e38bac969848ac03068aba889a6a159aaf60a:docs/plans/6.2a-rolling-number.md`. Known accepted residual: Firefox/Zen moving text keeps a ~1px baseline offset (Chromium/WebKit aligned), deferred to the user's GitHub issue; focused checks plus the final-gate frame-clamp and exact-textContent/imperative-probe repairs are in the progress log; control final gate pending re-run (control owns).
- Step 6.2 implemented (2026-12-28): shared motion tokens/delays/sequence-cap helpers and CSS guards, Contrast Check retiming to ≤450ms, `AddColorBubble` App group silhouette with bounded 210ms enter and inward 180ms exit, Color Picker open/close motion with Controls-pill exit/return and FLIP close-X handoff (inert leaving frame, retargeting, split positioning) and format-change height keyed slider rows settling ≤420ms; preview review fixes centred Add Color on the 8px palette gap with a pixel-aligned CSS `clip-path` silhouette (symmetric x=34, stems x=30..38, 2px bleed; rendered-pixel E2E checks), kept focus reveal `:focus-visible`-only, set Plus rotation 90°→0° and picker handle travel 4px, rebuilt picker format motion with channel-keyed rows (shared rows stable with zero animation, outgoing 80ms exit before staggered 0/40/80/120ms 220ms enter, stale-row cleanup), and added the picker close X/Controls handoff across split and non-split pickers (single interactive X, interruptible/reversible open/close/format changes, reduced-motion snap); round 4 smoothed the picker handoff: the returning Controls pill now starts collapsed/transparent (`in-arming`: 58px, radius 29, padding/gap 0, `overflow: clip`) and expands 58→212px over 280ms `out` delayed 140ms while buttons fade/scale in place (no translate/bunching) in reverse Shades→Lock→Edit order (160ms, settle 420ms), the open handoff is the inverse (pill collapses 400ms, buttons fade/scale out in place 300ms `in` delays 0/30/60ms, card fade delayed 90ms, frame z-index 25), frame translate is 300ms with the leaving frame retained inert until 450ms, the close X translates only (no scale morph) over 300ms `out` to the cached Remove centre and Remove stays hidden until unmount then appears identically placed, and tests sample paused 30fps-like close states for pill expansion, ordered spaced buttons, no scroll/overlap/ghost and continuous X; round 5 eliminated remaining handoff defects: close card fades 160ms before the pill returns (180ms delay, 200ms expansion, 80ms reverse-order button reveals settling 420ms), open fades the pill 120ms before the delayed 130ms card fade so neither direction ghosts, buttons stay invisible until the expanded pill covers their slots (ghost/fit/order/scroll sampled in the component owner spec), the controls tether tooltip is closed/hidden during handoff and pointer close suppresses it until pointer movement/keyboard input while keyboard Escape keeps focus-visible Edit and restores its tooltip after settle, Remove appears instantly (visibility-only hide) at 44px, and the FLIP close-X scale 44/46↔1 is restored for continuous centre/size; E2E now owns pointer-close app wiring without duplicated paused sampling or timer monkeypatches; focused checks recorded in the progress log; final gate not run (control owns).
- Step 6.1 completed (2026-12-28): shared motion presets/tokens consolidated in `src/lib/ui/motion.ts` and `src/lib/styles/tokens.css` (durations, easings, springs and dropdown stagger aligned; `motion.css`/`materials.css` consume tokens; settled timings preserved after the Animation-page audit); OS plus manual reduced motion centralized with resting content visible and persistent notch spring retarget verified mid-flight; no schema/storage/route/dependency or new choreography change; final gate not run (control owns).
- Step 5.7 completed (2026-12-28): signed sliders use 2% centre-snap / 3% release hysteresis, show their centre marker (including picker LAB `a*`/`b*`), and reset to `0` on enabled middle-click; contrast keyboard selection shows numbered `1–9`/`0` swatch hints (44px circular keycaps centered 12px above the Color Code, shrinking to fit narrow 16-swatch cards) and live copy-cursor/tooltips on pill targets; changing the generation method only persists `method`; tooltip width fits content with no forced minimum (supersedes Step 5.5 `min-w-[63px]` geometry); Tweak brightness maps HSV value through remaining headroom (`v' = v + (100 - v) * (brightness / 100)` for positive deltas, `v' = v * (1 + brightness / 100)` for negative) instead of additive `v + brightness` clamping, with no white blending (hue/saturation stay additive; temperature follows sequentially). No schema/storage version change.
- Step 5.6 completed (2026-12-28): latest-Figma header refresh and visible Undo/Redo; redo stack is memory-only (reload clears redo; persisted undo history unchanged); disabled Undo/Redo use resting fill at 40% opacity with no hover/press feedback; redo uses both `Ctrl/Cmd+Shift+Z` and `Ctrl+Y`; tooltip/accessible copy is “Undo”/“Redo” in en/pt/fr; Cancel copy applies to all modes while Tweak retains Cancel + Confirm.
- **Step 1.4b Settings dialog is on hold** until the user supplies a rough design guide. Temporary `/kit` and `/notch` routes remain until 8.1.
- Pending L/XL plans: 6.2b (L), 6.3 (L), 7.1 (L); 1.4b (L, on hold). Completed plans are archived in Git by `/step-confirm`, with dated `commit:path` pointers in the progress log; the initial cleanup batch is at `466a9c9e600c20ee8f86e05750a00062f8239024`. Only pending/active plan files live under `docs/plans/`.
- Step 4.3's Ctrl+Z/Cmd+Z desktop manual confirmation remains pending (see Deferred).
- Existing user-owned changes: `TODO.md` and `.idea/`; `docs/plans/5.3-component-states.md` may have local edits. Never include them in a step commit.
- Module placement: `src/lib/{color,palette,generate,labels,state,ui,browser,data,styles}` with components under `components/{kit,shell,palette}` (Step 1.6; see archive for module rules).

## Design reference and active constraints

- Figma file `autocolor`: `App` (`0:1`) for look/layout/semantics, `showcase` (`269:2245`) supporting components, `Animation` (`138:3791`) for motion only. Desktop frames 1448×1024; Figma px equals CSS px; swatch gaps 8px.
- Key frames: `Generator/Default` `74:3177`; `Generator/Preview/Light` `261:6602`; `Generator/Preview/Dark` `261:5652`; `Generator/Contrast Drag` `259:5297`; `Generator/Contrast Check` `32:1579`; `Generator/Colorblind` `176:1026`; `Generator/Twweak Palette` `246:1623` (Figma spelling). Component sets: `Tooltip` `261:6463`, `Color Picker` `285:9196`, `Dropdown/Small` `285:8986`, `Color Shade` `87:3912`, `Color` `8:126`.
- Two colour contexts: app-theme controls follow the light/dark app theme; swatch overlays derive ink/glass from the colour beneath using WCAG contrast in both themes. Do not use Figma variant labels as APIs.
- Tokens and material recipes come from `src/lib/styles/{tokens,materials,motion}.css`; never invent per-component glass values. Styling, localization, component, TypeScript, hosting and test rules live in `AGENTS.md`. Project-specific preserved behavior lives in `docs/reference/behavior.md`.
- Invariants: 2–16 colours; locks never mutate during generation, tweaks or history restore; shortcuts stay suppressed in text fields, menus and dialogs; static client-rendered GitHub Pages output; Culori handles colour science; training corpus never enters runtime or build.
- Motion is interruptible/reversible and snaps under OS or manual reduced motion. Shared motion language lands in 6.1; cross-view choreography stays in 6.2b.

## Active decisions and open questions

### Deferred decisions in scope

- **Settings dialog (1.4b, on hold):** reuse Dialog widened to ~420–460px; live application with one Close/Done; Escape/overlay close returns focus; approved schema fields `copyHexHash` (default true), `reduceMotion` (false), `reduceTransparency` (false), `language` (en/pt/fr), existing theme preference; generated-palette settings deferred. Exact controls await the design guide.
- **Later motion/QA:** choose exact animation/accessibility mechanisms with each step's plan. Do not pre-implement 6.2/6.2a/6.2b motion during earlier work.

### Removed or deferred beyond this pass

- No UI/location planned for palette size, lock-all/unlock-all, export or status. `L`/`U` keyboard shortcuts and pure helpers remain where implemented.
- Color info view, palette preview, commit hooks/CI expansion, mobile/tablet layout and additional Figma redesign work are deferred unless requested.

## Upcoming phases and steps

### Phase 1 — App shell, visual system, and existing feature parity (remaining)

- [!] **1.4b Settings dialog (ON HOLD — waiting for the user's rough design guide)**
  - **Plan: pending** (L) — `docs/plans/1.4b-settings-dialog.md` (do not write/implement until the user provides the design guide; 1.5/1.6 and later phases proceed meanwhile)
  - Use kit `Dialog` (existing material, widened to ~420–460px), `SelectMenu`/`OptionList`/`OptionRow`, and a toggle/switch (or `Button` with `aria-pressed`) for booleans; exact controls decided with the guide.
  - Live apply + single Close/Done button; Escape/overlay closes and focus returns to the Navigation settings button. Changes persist immediately in `autocolor.state.v2` with defaults and sanitisation in `state/schema.ts` (no v3 migration needed; validate on load).
  - **Settings schema (approved 2026-12-22, keep):**
    - **Color scheme:** `dark` / `light` / `auto` (system). Reuses `ThemePreference` (`system`/`light`/`dark`; display `auto` for system) and `theme.ts` apply/watch; `auto` follows `prefers-color-scheme` live.
    - **Generated palette settings:** deferred entirely for now; no section or placeholder controls.
    - **Copy Hex with # or no:** boolean `copyHexHash` (default `true`, preserves current `#2274A5` clipboard behaviour); `clipboardHex` honours it so copying from the hex chip and picker uses the preference.
    - **Reduce motion:** boolean `reduceMotion` (default `false`); when true, force the reduced-motion path globally (CSS `data-reduce-motion` attribute on `<html>` / `motion.css` disable + Svelte spring `instant` helper), in addition to honouring `prefers-reduced-motion: reduce`. Show the toggle on and disabled while the OS preference is active; persist the user setting for when the OS preference is off. Setting turns motion off immediately and persists across reloads; does not disable functional transitions needed for state visibility.
    - **Reduce transparency:** boolean `reduceTransparency` (default `false`); when true, replace glass/translucent fills and `backdrop-filter` blur with opaque fallbacks built from the existing 2–3 app-theme surface shades (e.g. via `[data-reduce-transparency='true']` token/recipe overrides in `tokens.css`/`materials.css`), also honouring `prefers-reduced-transparency: reduce`. Show the toggle on and disabled while the OS preference is active; persist the user setting for when the OS preference is off. Glass shapes/radii/shadows/ink stay; overlays remain readable in light/dark and overlay tones.
    - **Language:** `en` / `pt` / `fr` selector; persists in state v2 (`language`, validated against locales) and applies Paraglide locale on change + load; updates `document.documentElement.lang` immediately; all new settings labels/descriptions added to `en`/`pt`/`fr`.
  - **Tests (when unblocked):** component tests for Dialog focus trap/Escape/return, settings dialog controls and persistence; unit specs for state defaults/sanitisation of new `copyHexHash`/`reduceMotion`/`reduceTransparency`/`language` fields and `clipboardHex` hash preference; E2E for copy-hex hash toggle, reduce motion (no animations, instant transitions), reduce transparency (no backdrop blur/opaque fallbacks), language switch across en/pt/fr + `documentElement.lang` after reload, theme (auto/light/dark) persistence, OS reduced-pref toggles on+disabled; visual snapshots for settings dialog in light/dark and motion/transparency reduced variants.
  - Acceptance: settings dialog includes theme, copy-hash, reduce motion, reduce transparency, and language; live apply + Close; settings persist; OS reduced prefs reflect on+disabled; `pnpm check`, `lint`, `test`, `test:e2e`, `build` green for touched files.

### Phase 5 — Additional swatch views and components

- [x] **5.6 Header refresh and Undo/Redo UI**
  - **Size: M** — no separate plan; inline checkpoints when work starts. Resolve open UX questions before coding.
  - Update Navigation to latest Figma: full-width header with 8px section gaps; logo hidden in all mode states; mode info + Cancel at left; Tweak keeps Cancel + Confirm on left with Palette Adjustment up to 900px; right side Undo/Redo/Settings in modes; default keeps logo, centered mode dropdown, and right-side Colorblindness, Tweak Palette, separator, Undo, Redo, Settings. Use `x` icon for mode Cancel and `undo-2`/new `redo-2` for history buttons.
  - Add visible Undo/Redo UI wired to palette history. Requires a redo stack with clear-on-new-commit, lock/shadeAnchors length normalization matching undo, Tweak-preview recomputation, and disabled states. Open decisions: redo persistence across reload, disabled IconButton styling, keyboard redo shortcut (none, Ctrl/Cmd+Shift+Z, Ctrl+Y, or both), exact tooltip/copy and whether Cancel copy applies to all modes or only Tweak.
  - **Checkpoints (added 2026-12-28 when work started):**
    1. Pure history + shortcuts: extend the one `palette/history.ts` API with a memory-only redo stack (clear-on-new-commit, bounded 50, copy/exact-string/no-op semantics), map `Ctrl/Cmd+Shift+Z` and `Ctrl+Y` redo beside undo in `shortcuts.ts` (native suppression and contrast guard preserved), wire page undo/redo with shared lock/shadeAnchors normalization and derived Tweak preview; pure specs plus `history`/`shortcuts` coverage.
    2. Navigation refresh + disabled owner state: latest App-page geometry in all modes (8px section gaps, no logo in modes, left mode info + Cancel `x`, Tweak Cancel + Confirm, 900px Palette Adjustment, default logo/centered dropdown/right action order + 24px separator, right Undo/Redo/Settings everywhere), `redo-2` icon, Undo/Redo/Settings/Cancel callbacks and disabled states; IconButton/materials owner disabled recipe (40% opacity, resting fill, no hover/press) with shared tests; en/pt/fr `Undo`/`Redo` and `Cancel` copy.
    3. E2E, snapshots and docs: header layouts, visible/keyboard Undo/Redo with reload/drag/locks/Tweak-preview/reduced-motion/a11y, header + element visual snapshots light/dark and all modes, localisation/doc cleanup; focused checks green and snapshot commit separate.
  - **Supersedes / delete-after:** Replaces old Navigation logo-always/mode-back-on-right layout and Step 4.3 deferred visible Undo/Redo UI note; extends `palette/history.ts` for redo and updates roadmap/AGENTS locale docs/tests/snapshots. No dual navigation/undo controls. Removal in this step: old mode-separator/logo layout, right-side mode Back (`undo-2`) and Tweak right Confirm, `nav_back` Back copy key, and the roadmap Deferred visible Undo/Redo note; no old module/component survives. No schema/storage version change.
  - **Tests:** component tests for Navigation modes/layout/actions/disabled states; pure history tests for redo/clear/limit; E2E header layouts, Undo/Redo flows across modes/reload/Tweak/locks/drag, keyboard shortcut if adopted, and reduced-motion/accessibility; refreshed header visual snapshots in light/dark and modes.
  - Acceptance: header layout matches latest Figma in all modes; Undo/Redo behave consistently with committed colour history and never mutate locks; mode Cancel/Confirm behavior preserved; no unintended schema change without decision.

- [x] **5.7 Interaction bug fixes**
  - **Size: M** — no separate plan; 2–4 inline checkpoints when work starts. Decisions settled 2026-12-28 from the `TODO.md` redesign-fixes review.
  - Slider fixes (`Slider.svelte`, `ui/slider.ts`): fix pointer-drag centre-snap oscillation (add hysteresis or a raw-pointer drag state; keep BitsUI `Slider.Root`/`Thumb` and shared `snapSliderValue`; do not switch to native `<input type="range">`/`datalist`); show the centre-point marker on all signed sliders including Color Picker LAB `a*`/`b*` (currently hidden for picker size) and ensure centre snapping applies there too; add middle-click reset to `0` for every signed centre-point slider (Tweak Palette and approved picker LAB ranges), preserving keyboard/numeric entry and unsigned sliders.
  - Contrast selection feedback: pressing `Shift+C` / starting keyboard contrast selection must show visible numbered target hints on swatches for the `1–9`/`0` mapping, plus pointer/cursor feedback over Basic Contrast Pill black/white target circles (the copy cursor rule exists; verify it shows in the selection state). Selection semantics, drag/keyboard behavior, and palette/lock immutability stay unchanged.
  - Method selection: changing the generation method only updates the active `method`; it must not regenerate colours, record history, or mutate locks/shade anchors. Colours change only on Space/Generate. Existing tests expecting method selection to regenerate/clear anchors must be updated intentionally.
  - Tooltip min-width: remove `min-w-[63px]` from `GlassTooltipContent.svelte`; keep 23px height, `padding: 6px 10px`, 1px material stroke, 8px radius, 8px blur, DM Sans 13/18, gap 10px and no native `title`. Short labels shrink to content width plus padding; long labels still expand. Supersedes the Step 5.5 `min-w-[63px]` geometry in active behavior/docs/tests; update `docs/reference/behavior.md` and `tests/tooltip.svelte.spec.ts` assertions and refresh affected tooltip visual snapshots.
  - **Kept as-is (do not change):** split picker-open round facing notch/middle X layout, picker outside/another-swatch dismissal (already works), nested no-blur recipes (already handled in Step 1.5), completed center-snap item.
  - **Supersedes / delete-after:** replaces the Step 5.5 tooltip minimum width and refines Step 4.2/5.5 signed-slider center snap/marker behavior; no duplicate slider or tooltip implementation, no schema/storage/version/dependency change.
  - **Tests:** pure slider snap/middle-click helper tests (TDD first); browser specs for `Slider` (oscillation regression, middle-click reset, signed picker center marker), `ColorPicker`, contrast-selection hints/cursor, Navigation/method no-regenerate, and `GlassTooltipContent` width/padding; E2E for method selection, slider drag/middle-click, Shift+C feedback and tooltip width; deterministic snapshot updates for affected picker/tooltip/contrast states separate from behavior.
  - Acceptance: dragging signed sliders near zero never oscillates; middle click resets signed center-point sliders to zero; LAB `a*`/`b*` show the center marker; Shift+C gives visible numbered hints and pill target cursor feedback; method selection leaves colours/history/anchors untouched; tooltip width fits content with no forced 63px minimum; all focused checks/snapshots pass.

### Phase 6 — Motion and fluidity pass

- [x] **6.1 Shared motion language**
  - **Size: M** — no separate plan; inline checkpoints added 2026-12-28 when work starts.
  - Encode Figma easing/duration/spring presets from `Animation` page and prototype; keep motion interruptible via persistent springs/tweens; centralize reduced-motion behavior.
  - **Checkpoints:**
    1. Canonical motion presets and tokens: audit `Animation` timings (`App` for geometry only) and existing `src/lib/ui/motion.ts`/`src/lib/styles/{tokens,motion,materials}.css`; put easing/duration/spring/stagger presets in one shared source with CSS tokens aligned (no conflicting duplicate duration sets), replace scattering raw easing/duration literals where the shared tokens apply, and preserve settled timings/appearance unless the audit finds material drift; unit specs for preset, delay, effective-duration and reduced-motion helpers.
    2. Interruptible motion and centralized reduced motion: keep motion retargetable via persistent springs/transitions (no one-shot animation snap on rapid input), centralize OS `prefers-reduced-motion` plus manual `data-reduce-motion` handling, and keep functional state/content visible when motion is disabled; browser/component checks plus an E2E `emulateMedia({ reducedMotion: 'reduce' })` check asserting transitions/animations are disabled and content still appears.
    3. Integration and closeout: preserve existing views/components, update `docs/reference/behavior.md`, roadmap current position and one dated progress-log entry with focused checks; no new cross-view/animation-page choreography (6.2/6.2b own that).
  - **Supersedes / delete-after:** replaces duplicated motion constants/raw presets and scattered reduced-motion guards with shared motion helpers/tokens; no UI/components removed, no dual motion path, no schema/storage/route/dependency change, no new choreography.
  - **Tests:** unit specs for motion preset/delay helpers; E2E reduced-motion check (`emulateMedia({ reducedMotion: 'reduce' })`) asserting transitions are disabled and content still appears.
  - Acceptance: motion tokens used consistently; no one-shot animation snap on rapid input.

- [x] **6.2 Animation page choreography parity**
  - **Plan: done** (L) — `3791c0de1c49974c3d1376bf721bb45cec179e7f:docs/plans/6.2-animation-choreography.md`
  - Implement Contrast Check, Add Color, and **Color Picker Open** (`286:9495`) showcase sequences mapped to real user triggers: notch morph, controls/actions stagger, tags pop, add-color bubble/plus rotate, stats focus swipe, picker open/format dropdown motion, and Color Code background fade per comment. Preserve the Step 1.5 locked Controls interaction. Use `App` shapes and the current 24px radius.
  - **Tests:** component tests for interruptible/reversible state transitions; E2E reduced-motion fallback; visual snapshots at settled states.
  - Acceptance: side-by-side against Figma Animation timeline in browser; triggers reversible; no hard-coded demo timing in normal UI.

- [x] **6.2a Rolling-number animation for hex codes (swatch + Color Picker)**
  - **Size: XL** — **Plan: done** — `f25e38bac969848ac03068aba889a6a159aaf60a:docs/plans/6.2a-rolling-number.md`
  - Add a mechanical roll/cross-fade animation when a displayed hex code changes, in both the swatch `ColorCode` chip and the `ColorPicker` hex readout (value updated by generator, picker pad/sliders, format/selection changes, etc.).
  - Start from the user-supplied standalone `RollingNumber.svelte` reference (986 lines, complete with full values restored and untested; do not copy it verbatim or keep its extensive doc comments). Fit the project architecture: split pure logic into a testable module (`src/lib/ui/rolling-number.ts`: keyed token parsing, 240 Hz semi-implicit Euler springs, retargeting, stagger, unwrap/roll direction, optional scramble mode, fixed hash constants `Math.imul(a, 374761393) + Math.imul(b, 668265263)` / `1274126177`) and a small kit renderer component (`src/lib/components/kit/RollingNumber.svelte`, canvas rendering with offscreen layer, 240 Hz stepping, 9-tap Gaussian smear, edge fade, DPR up to 3, font measurement via `document.fonts.load(fontCss, '0123456789')`). Props: `value`, `speed`, `duration` (default 0.45), `bounce` (0.1), `stagger` (0.035), `motionBlur` (true), `blurAmount` (1), `edgeFade` (0.18), `preservesTypedPrefix`, `animated` (true), `align` (`start`/`center`/`end`), `size`/`lineHeight` (1.25)/`color`/`fontFamily`/`fontWeight` overrides, `locale`, `scramble` (optional; for hex rolling use `0123456789ABCDEF` or plain digit reels), `class`; import through `#lib/...`, use existing tokens for ink/font rather than hard-coded colours, and respect scoped `<style>` conventions.
  - Integration constraints: animate only on actual value changes (first render snaps); keep stable resting width so layout doesn't jitter; honor `prefers-reduced-motion` and the manual `reduceMotion` setting (snap instantly); keep accessible text (`aria-label`/screen-reader value) and do not make the text non-selectable; when the Color Picker hex input is focused for editing, show the plain editable input/commit state without rolling over typed partial text; re-read ink on theme/overlay-tone change. Keep hex chip click-to-copy and picker editing/copy behaviour intact.
  - **Tests:** TDD unit specs for the pure model (token keying, retarget direction/shortest path, stagger ordering, settlement, reduced-motion snap); Vitest browser component specs for value change animation + snap on first render/reduced motion + accessible label; E2E for swatch generate/change and picker slider change rolling (and reduced-motion fallback); deterministic visual snapshots at settled state for swatch and picker. Do not test canvas internals beyond observable behaviour.
  - Acceptance: swatch hex chip and Color Picker hex readout animate on change with stable layout and readable/accessible value; typing/editing in picker stays plain; reduced motion (system or setting) snaps; tests/E2E/snapshots pass.

- [ ] **6.2b View and mode transition choreography**
  - **Size: L** — **Plan: pending** at `docs/plans/6.2b-view-transitions.md`
  - Audit all valid transitions between swatch and navigation view/mode states not covered by Figma `Animation` sequences and add consistent enter/exit/back motion where one state can transition to another. `Default → Split` is in scope; transitions between states that cannot directly transition (for example `Split → Contrast Check`) are not.
  - Reuse the shared motion language from 6.1 and existing 2.4/3.4 transition work; keep motion interruptible/reversible, cap every new view transition at ≤400ms, and snap under OS or manual reduced motion. Do not animate backdrop blur; preserve layout, accessibility, focus, and existing non-transition behavior.
  - **Tests:** component/browser tests for valid transition coverage, interruption, reduced-motion snap, and blur/performance guards; E2E for each valid mode switch; visual snapshots at settled states unchanged unless intentional.
  - Acceptance: every applicable view/mode transition is smooth and ≤400ms; non-applicable transitions are not added; reduced motion snaps; no backdrop-blur performance regression; tests/E2E/snapshots pass.

- [ ] **6.3 Reorder, drag, and micro-interaction polish**
  - **Size: L** — **Plan: pending** at `docs/plans/6.3-reorder-drag-polish.md`
  - Svelte flip/animate reorder and removal with identity keys that keep duplicate-hex palettes, locks and shade anchors aligned; Default swatch hover-exit Actions move up with the closing notch instead of fading/moving down (reference `~/Téléchargements/notch_close`; reuse 6.1 motion language); close remaining micro-interaction gaps not already shipped in 6.1/6.2 (button/tool/glass hover transitions and Add Color hover/click response already exist — verify only); prevent animation on reduced motion.
  - **Tests:** E2E reorder drag + non-drag path; visual snapshots refreshed after motion changes; reduced-motion pass; hover-exit Actions/notch synchronization check.
  - Acceptance: reorder with locks works via drag + non-drag; 60fps feel; Default hover-exit actions stay synchronized with the closing notch; no clipping of overlays/tooltips.

- [ ] **6.4 Performance audit**
  - **Size: M** — no separate plan; 2–4 inline checkpoints when work starts.
  - Check large palette (16 swatches), glass blur/backdrop cost, SVG path updates; use browser trace/lighthouse if needed; apply CSS containment/optimizations only where measured.
  - **Tests:** E2E at 16 swatches stays responsive; record build-size budget check; reduced-motion pass.
  - Acceptance: no obvious jank; reduced-motion mode clean; build size sane.

### Phase 7 — Accessibility, i18n, QA

- [ ] **7.1 Keyboard and screen-reader audit**
  - **Size: L** — **Plan: pending** at `docs/plans/7.1-keyboard-a11y.md`
  - Verify Space/1–9/L/U/Escape, focus order, focus trap/return in dialogs/menus/popovers, `aria-label`/`aria-pressed`/`aria-expanded`, custom tooltip `aria-describedby`/focus visibility/Escape dismissal, live announcements for pass/fail.
  - Ensure shortcuts don't fire inside form controls, menus, dialogs, or contenteditable; verify numeric inputs (`inputmode="numeric"`), editable slider values (digit/sign keyboard path), and hex editable field with screen reader labels.
  - **Tests:** automated **axe accessibility pass** (Playwright + `@axe-core/playwright`) over major views × light/dark themes; keyboard-only E2E walkthrough covering every feature; assert zero native `title` attributes and zero critical/serious axe violations.
  - Acceptance: keyboard-only walkthrough covers all features; axe accessibility check clean for major views; no native browser tooltips appear anywhere; mobile numeric keyboard attributes present (desktop layout still deferred).

- [ ] **7.2 Localization pass**
  - **Size: M** — no separate plan; 2–4 inline checkpoints when work starts; blocked on Step 1.4b (on hold) for the language-selector UI and its live locale-switch E2E. Existing coverage already guards message key/placeholder parity and persisted locale/`documentElement.lang` loading (`tests/locale-parity.spec.ts`, `e2e/smoke.spec.ts`).
  - Add/maintain every new string in `messages/en.json`, `pt.json`, `fr.json`; remove prototype-only keys if unused; verify parameter names match; `document.documentElement.lang` follows locale.
  - **Tests:** E2E locale switch across en/pt/fr asserting translated labels and `documentElement.lang`; unit guard that every message key exists in all locales with identical parameter names.
  - Acceptance: no hard-coded user-facing strings in components; locale switch works.

- [ ] **7.3 State, persistence, and edge-case QA**
  - **Size: M** — no separate plan; 2–4 inline checkpoints when work starts. Unit specs and smoke already cover v1 migration, corrupt storage, 2/16 bounds and base path; this step closes remaining E2E edge cases and fixes surfaced defects.
  - Test restore/migration, corrupt storage, min/max slots, locked swatches through generate/tweak/contrast/colorblind, persisted `colorFormat`/view defaults, copy-selected-format, editable value invalid/clamp recovery, copy failures, GH Pages base path.
  - **Tests:** extend Playwright E2E with invalid/expired storage, v1 migration, size extremes 2/16 (add/remove), clipboard denial; base-path production build run.
  - Acceptance: manual + unit coverage passes; no regression in prior function tests.

- [ ] **7.4 Final verification gate**
  - **Size: S** — no separate plan; execution and desktop manual QA using the existing verify profiles.
  - Run `pnpm check`, `pnpm lint`, `pnpm test`, `pnpm test:e2e`, `pnpm build` (and `pnpm check:prior` if prior untouched; no training data in build).
  - **Tests:** full Playwright matrix — light/dark × overlay-tone, en/pt/fr, reduced motion, base path, visual snapshots; axe pass from 7.1.
  - Run manual browser QA in light/dark app themes + reduced motion + base path (desktop only; no mobile layout this pass).
  - Acceptance: all green; known lint caveat only pre-existing `TODO.md` if still present.

### Phase 8 — Cleanup and release readiness

- [ ] **8.1 Remove prototype scaffolding**
  - **Size: M** — no separate plan; 2–4 inline checkpoints when work starts.
  - Remove `/notch` and temporary `/kit` routes plus their prototype message keys; keep production notch module + tests. Legacy `Icon`/`Topbar`/`Bottombar`/`Swatch`/`ToolButton`/`ColorEditor` are already removed.
  - Delete obsolete old components/classes/tokens no longer referenced; check no dead imports and no leftover native `title` tooltips.
  - Confirm all temporary prototype-only message keys are removed or promoted across `en`/`fr`/`pt`.
  - Update README/AGENTS architecture table and styling rules to match final app.
  - **Tests:** E2E suite passes against the final static build; visual snapshots refreshed without legacy routes; no training data in build.
  - Acceptance: no prototype leftovers; docs accurate.

- [ ] **8.2 Final roadmap and commit pass**
  - **Size: S** — no separate plan.
  - Mark all steps complete, summarize decisions/gotchas and any deferred polish in this file.
  - Split work into focused Conventional Commits per AGENTS (code/formatting separate); keep uncommitted user files untouched.
  - Acceptance: clean diff review; roadmap reflects final state.

- [ ] **8.3 Optional post-launch polish**
  - **Size: S** — optional; no separate plan; backlog capture only.
  - Capture remaining Figma discrepancies, performance follow-ups, or copy tweaks as new unchecked roadmap items rather than silent changes.

## Deferred / later (not in current redesign pass)

- **Persistent per-swatch picker editing metadata:** later feature to preserve authored hue/saturation and CMYK/Lab channel intent after closing or reopening the picker and across reloads. Plan schema/versioning, validation and migration, palette operations (reorder/add/remove/generate/locks), external edits and compatibility before implementation. No persistence is added by Step 1.3c.
- **Mobile/tablet responsive layout:** user confirmed no mobile layout for now; add later when requested. Desktop frames are 1448×1024 and current scope is desktop only.
- **Any additional Figma changes:** re-audit Figma before starting each phase since the user may update the file; update Design notes and affected steps.
- **Dev QOL — commit hooks (lint/typecheck/format) and CI/CD:** explicitly kept for after the redesign (user, 2026-12-20); do not add to redesign steps.
- **Color info view (Copic/Prismacolor codes) and palette preview (using designs):** ignored/out of scope for now (user, 2026-12-20).
- **Step 4.3 Ctrl+Z/Cmd+Z manual confirmation:** Automated coverage passes, but the user has not manually verified the desktop undo shortcut yet (2026-12-25; user on phone). Confirm the Ctrl+Z/Cmd+Z shortcut manually later and clear this pending note.

## Progress log

New completion entries go in [docs/history/progress-log.md](docs/history/progress-log.md). Earlier roadmap detail and completed plans are preserved in Git history at commit `466a9c9e600c20ee8f86e05750a00062f8239024` (`docs/history/roadmap-2026-12-28.md`, `docs/history/roadmap-2026-12-21.md`, `docs/plans/`), indexed by the progress-log cleanup entry; completed steps through 5.5 are recorded in those archives; update this active file only for current position and forward-looking constraints.
