# Test suite audit implementation — cleanup, coverage and agent guidance

Status: done (approved and verified 2026-12-25; slices 1–4 run in disjoint parallel lanes where non-conflicting)
Roadmap: not a roadmap step (test-suite maintenance; next roadmap step remains Phase 5, Step 5.2)
Size: L
Date: 2026-12-25

## Scope and non-goals

- Apply all applicable findings from the 2026-12-25 test-suite audit across the 65 active specs (34 pure-logic, 17 browser-component, 14 E2E; 16,181 lines at audit time), shared helpers, structure guards, test tooling and project skills guidance.
- Preserve the approved staged baseline in the working tree: `tests/design-tokens.spec.ts` and `tests/messages.spec.ts` deletions; the staged trims in `e2e/smoke.spec.ts`, `e2e/tweak-motion.spec.ts`, `e2e/colorblind-motion.spec.ts`, `tests/colorblind-split.svelte.spec.ts`, `tests/palette-colorblind.spec.ts`; and `package.json`'s ESLint cache removal. Do not disturb unrelated staged `TODO.md`.
- Keep most of the suite. Fix false-confidence tests first, remove duplication by ownership, split oversized files by behaviour, add missing coverage for real shipped behaviour, and centralise shared fixtures/helpers.
- Send test-authoring guidance to the skills-handling session `ses_d5a79ff5cffdynLDownGhj1vzL`; that session owns project-skills file changes. Guidance was delivered on 2026-12-25 and contains principles and observed failure modes, not file edit instructions.
- Explicit non-goals:
  - No application behaviour, component, schema, CSS, visual design, locale-copy, dependency or roadmap changes.
  - No Settings UI flow or reduced-transparency tests in this plan: Step 1.4b (Settings dialog) is on hold in `REDESIGN_ROADMAP.md`, and the current schema has no `copyHexHash`, `reduceMotion`, `reduceTransparency` or `language` fields. These audit gaps are recorded as deferred to Step 1.4b, not implemented here.
  - Leave `tests/stats.spec.ts`'s Gamma test unchanged (resolved decision: `gamma(2.5, 1, random)` cannot produce negatives; no product assertion changes).
  - No redesign-step work (Step 5.2+), no snapshot rewrites, no training-corpus or prior changes.
  - Do not start implementation until this plan is explicitly approved through the Plannotator gate.
- Out of scope for this plan: user-owned `TODO.md`, unrelated dirty files, global config, and any app-code changes that a genuine test failure might expose (stop and report those separately rather than weakening tests).

## Recon and current state

### Repository baseline

- Branch `redesign`, HEAD `d83a343` after Step 5.1 Shades closeout; next roadmap step is 5.2.
- Active test suite: 65 spec files (34 pure-logic, 17 `.svelte.spec.ts` browser, 14 Playwright E2E); staged deletions already remove `tests/design-tokens.spec.ts` (497 lines) and `tests/messages.spec.ts` (80 lines).
- Test runners:
  - Vitest node specs under `tests/*.spec.ts`.
  - Vitest browser/Chromium component specs under `tests/*.svelte.spec.ts`, using `vitest-browser-svelte` + Playwright.
  - Playwright E2E under `e2e/*.spec.ts` against the static build (`pnpm build && vite preview`), viewport 1448×1024, 4 workers, `BASE_PATH` support, visual snapshots with `maxDiffPixelRatio: 0.01`.
- Existing component helpers are mostly `.svelte` harnesses under `tests/helpers/`; there is no `e2e/helpers/` directory yet. Shared JS helpers (`tests/helpers/*.ts`, `e2e/helpers/*.ts`) will be added.
- `tests/structure.spec.ts` currently checks: all `src/lib` root entries are directories, an explicit inventory of expected module/component paths, exact source substrings for shared split/slider usage, and a raw-text corpus regex on runtime files.
- Settings discrepancy: `AGENTS.md` lines 169–171 describe Settings fields/features, but `REDESIGN_ROADMAP.md` says Step 1.4b is on hold and `src/lib/state/schema.ts` has no such fields; only `theme` exists today. Tests must reflect shipped behaviour.

### Audit themes to address

1. **False-confidence assertions**: hover in a keyboard-only flow; Space test that can pass if nothing changed; tautological/undefined-safe assertions; vacuous locator non-null; dialog title promises confirm but only Cancel is exercised; memoisation test only proves equal output; seeded preferences presented as Settings behaviour.
2. **Duplicated ownership**: slider mechanics repeated in PaletteAdjustment/Tweak/ColorPicker E2E; split-view layout/controls/picker/precedence repeated between Colorblind and Tweak component suites; Shades ramp/lifecycle repeated across layers; motion timing and structure source strings repeated; contrast-pair validation and history caps repeated across schema/storage/contrast specs.
3. **Oversized behaviour-mixed files**: `tests/swatch-card.svelte.spec.ts` (1,100), `tests/colorblind-split.svelte.spec.ts` (1,048), `e2e/shades.spec.ts` (838), `e2e/tweak.spec.ts` (657), `tests/contrast-interactions.svelte.spec.ts` (632), `tests/tweak-split.svelte.spec.ts` (630), `tests/color-picker.svelte.spec.ts` (619). `tests/picker-session.spec.ts` is cohesive and stays one file.
4. **Brittle implementation coupling**: exact CSS strings/matrices/easing strings, `parentElement` chains, exact SVG path fragments in E2E, derived viewport geometry, global document tooltip scans, internal `.material-*` selectors where semantic rows exist, implementation-only DOM markers, fixed sleeps, real `setTimeout(200)` waits.
5. **Determinism and state fixtures**: E2E files define drifting `DETERMINISTIC_STATE`/helpers (several missing `history`/`shadeAnchors`/`colorFormat`); `tweak-history` reads storage before the write is observed; `visual` has ten `waitForTimeout(700)` sleeps; motion specs pause all document animations instead of the relevant card/subtree.
6. **Real coverage gaps**: true keyboard-only swatch flow, W/white contrast target insert and drag onto pill targets, Meta+z undo, corrupt/missing `shadeAnchors` seed, Shades outside-card Escape and outside-pointerdown boundaries, non-base visible shade delta text, Slider Home/End/PageUp/PageDown and disabled coverage, Dialog focus trap/ARIA, SelectMenu keyboard/outside/focus-return. Settings/reduced-transparency gaps are deferred to Step 1.4b.

### Tooling preflight blocker

- `package.json` line 17 runs `prettier --check . --cache --cache-location node_modules/.cache/prettier`; `node_modules/.cache/prettier` currently exists as a 57 KB JSON file and causes Prettier to fail with `ENOTDIR` on `.../prettier/.prettier-cache`. The staged change already removed the unsafe ESLint cache flags. Fix the Prettier cache location as the first post-approval preflight (use a distinct cache file path under `node_modules/.cache/`, e.g. `node_modules/.cache/prettier-cache`, and remove/ignore the stale colliding artifact) so `pnpm lint` is usable. This is tooling configuration only, not test behaviour.

## Decisions

### Ownership and test-quality rules

- Pure-logic tests own calculations, validation, parsing, schema/storage normalization, pure geometry fixtures and deterministic statistical contracts.
- Component tests own rendering, accessibility names, focus, keyboard/pointer handlers, callbacks and component CSS/state contracts.
- E2E tests own real app wiring, real input flow, persistence/migration, base-path, no-network/no-corpus build smoke and deterministic visual snapshots.
- Repeat a claim only where crossing a boundary introduces a distinct failure. Use exact CSS/pixels/SVG only in the canonical owner (`tests/notch.spec.ts` for path geometry, `tests/ui`/`motion` for utility contracts, `tests/shades.spec.ts` for the exact 25-colour ramp, `e2e/visual.spec.ts` for pixels, canonical motion specs for choreography).
- Every changed/added test must state a regression that fails on a no-op implementation, and cross-boundary tests assert both change and preservation where relevant (e.g. generation changes unlocked and preserves locked; Discard clears draft and preserves explicit committed edits).
- Seed the nearest meaningful state instead of repeating long sequences; keep older/incomplete fixtures only where migration or corruption is the subject.
- Use the promised input method: no pointer hover in keyboard-only flows; no storage seeding as proof of a Settings control; wait deterministically for writes/states/animations.
- Trim by responsibility, not line count; never weaken a valid assertion to make a test pass.

### Structure guard and locale parity

- Rewrite `tests/structure.spec.ts` to keep:
  1. The root-folder rule: every direct entry under `src/lib` is a directory.
  2. The runtime training-corpus boundary using an import-aware/resolved scan (existing TypeScript parser or Vite-resolution helpers; no new dependency) that ignores comments/strings and covers static imports, side-effect imports, re-exports, dynamic `import()` and `require()`. Runtime modules may not resolve into `scripts/`, `data-local/`, cassette or `CASSETTE_PATH`; `src/lib/generate/auto/prior.ts` must continue to import the bundled prior artifact. Remove the raw-text regex and exact single-quoted import string.
  3. No-corpus build smoke stays in `e2e/smoke.spec.ts`: `build/` has no cassette artifact and runtime page load makes no non-local/non-font API requests.
- Drop the exhaustive module/component path inventory and exact markup/import source strings (`<SplitView kind=...>`, `from './Slider.svelte'`, etc.) from `tests/structure.spec.ts`; no replacement source-string guards. Keep the root-folder and corpus rules narrow and refactor-tolerant.
- Add a narrow `tests/locale-parity.spec.ts` (or equivalent guard) enforcing identical key sets and identical `{placeholder}` name sets across `messages/en.json`, `messages/pt.json`, `messages/fr.json` by parsing locale data; do not assert copy text, key order or translations. This replaces the parity value of the deleted `tests/messages.spec.ts` without restoring its exhaustive assertions.
- Keep `tests/design-tokens.spec.ts` deleted; visual snapshots and component recipes replace exhaustive token string checks.

### Shared helpers and fixture ownership

- Component helpers:
  - `tests/helpers/swatch.ts`: card collection/single-card lookup, SVG path accessor, `dragStart`, `contrastTransfer`, `plainTransfer`, shared contrast/card setup helpers.
  - `tests/helpers/split.ts`: split card/surface/arrow/parts/code helpers, placement/picker assertions, shared split transfer helpers; parameterised shared split suite support.
  - `tests/helpers/menu.ts`: shared menu open/close/showSelected/upward helpers for DropdownSmall/SelectMenu.
  - Existing `.svelte` harnesses remain.
- E2E helpers:
  - `e2e/helpers/state.ts`: full schema-complete `DETERMINISTIC_STATE` (including `history`, `shadeAnchors`, `colorFormat`), storage keys, `readStored`, `seedAndReload`, init-script seeding and `moveOutside`/`splitLabels` helpers.
  - `e2e/helpers/motion.ts`: frame/animation wait helpers, scoped pause/resume helpers and centralised motion timing expectations used by canonical motion specs.
  - `e2e/helpers/fixtures.ts`: Playwright test wrapper with an automatic teardown guard asserting no native `[title]` tooltips on the page, replacing repeated per-file checks while retaining one explicit smoke assertion.
- Keep helper APIs small and typed with existing domain types; no production exports or `#lib` path additions unless required.

### Test ownership and consolidation decisions

- **Slider**: `tests/slider.svelte.spec.ts` owns reusable signed parsing, pointer-only centre snapping, exact keyboard/numeric entry, disabled/keyboard keys and interaction mechanics. `tests/palette-adjustment.svelte.spec.ts` keeps the four-slider integration (group name/no buttons, all four labels/ranges/value mapping, one representative signed/snap/shortcut flow). Tweak E2E keeps one representative slider wiring/persistence check; remove duplicate Tweak slider clamp flow from `e2e/color-picker.spec.ts`.
- **Shades**: `tests/shades.spec.ts` owns the exact 25-colour ramp and delta math; `tests/palette-shades.spec.ts` owns anchor validation/selection; `tests/shades-view.svelte.spec.ts` owns row accessibility/activation/visible delta; component/E2E integration owns anchor lifecycle/history/reload/touch-vs-keyboard focus and precedence. Stop repeating all 25 expected colours in E2E; compare rendered row lists before/after to prove anchoring while selected row moves.
- **Split views**: extract shared split behavior/helper assertions and parameterise shared layout/picker/control/notch contracts once where both Colorblind and Tweak use the same `SplitView`/`SwatchCard` path. Keep mode-specific tests for display-only colorblind copy, Tweak preview/Confirm/Discard/committed edits, and disabled contrast semantics. Remove duplicate precedence/reduced-motion blocks; canonical motion specs own interruption/reversal and OS/manual reduced-motion snapping.
- **Contrast pair/history**: `tests/state-schema.spec.ts` owns malformed contrast-pair and history validation/cap tables; `tests/state-storage.spec.ts` keeps storage-boundary load/migration/save/failure cases and one save-normalisation case; `tests/palette-contrast.spec.ts` uses valid pairs only and owns directional views/previews/formatters.
- **Format outputs**: `tests/color.spec.ts` owns direct format wrappers, dispatcher mapping and achromatic edge cases; `tests/picker-session.spec.ts` owns copy strings from visible integer values/emitted sRGB, CMYK working channels and session behavior. Remove duplicate literal copy-output tables.
- **Motion/visual**: exact animation names/durations/delays/reversal/no-jank belong to `e2e/contrast-motion.spec.ts`, `e2e/colorblind-motion.spec.ts`, `e2e/tweak-motion.spec.ts` and their canonical component CSS owners. Other component/E2E suites assert visible outcome/containment/focusability, not copied timing matrices or SVG path strings. `e2e/visual.spec.ts` runs deterministic seeded screenshots with no fixed sleeps; intentional mid-transition snapshots keep an explicit paused animation. New Tweak discard-dialog light/dark snapshots replace hard-coded dark dialog CSS assertions, committed separately; existing snapshots remain untouched.
- **Gamma**: leave `tests/stats.spec.ts` lines 62–69 unchanged; add only deterministic `normal` SD and `symmetricDirichlet` sum/non-negative/length assertions if included, no Gamma shape/scale contract changes.
- **Deferred**: Settings UI flow (`theme`/language/reduced-motion/reduced-transparency/copyHexHash), reduced-transparency rendered test and visual variants are deferred to Step 1.4b because the features/UI do not exist in this branch. Existing seeded theme/locale restoration smoke stays but is renamed/refocused as preference restoration, not Settings-control proof.

## Contracts

### Test-file contracts and supersedes table

| Old/current path                                            | Replacement / owner                                                                                                                                                                                                              | Removal/migration                                                                                    |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `tests/auto.spec.ts` prior-artifact block                   | `tests/prior.spec.ts`                                                                                                                                                                                                            | Move prior artifact tests; keep generation/locks/curated structure in `auto.spec.ts`                 |
| `tests/design-tokens.spec.ts`, `tests/messages.spec.ts`     | Staged deletions; narrow `tests/locale-parity.spec.ts`                                                                                                                                                                           | Keep deleted; do not recreate exhaustive token/copy guards                                           |
| `tests/color-picker.svelte.spec.ts`                         | `tests/color-picker-layout.svelte.spec.ts`, `tests/color-picker-input.svelte.spec.ts`, `tests/color-picker-sliders.svelte.spec.ts`                                                                                               | Split by layout/input/sliders-format; delete old after moving all cases                              |
| `tests/contrast-interactions.svelte.spec.ts`                | `tests/contrast-drag-state.svelte.spec.ts`, `tests/contrast-selection-flow.svelte.spec.ts`                                                                                                                                       | Split drag states vs keyboard/selection flow; shared `swatch.ts` helpers                             |
| `tests/swatch-card.svelte.spec.ts`                          | `tests/swatch-card-render.svelte.spec.ts`, `tests/swatch-card-controls.svelte.spec.ts`, `tests/swatch-card-picker.svelte.spec.ts`, `tests/swatch-card-shades.svelte.spec.ts`, `tests/swatch-card-view-precedence.svelte.spec.ts` | Split render/controls/picker/Shades/precedence; delete old after moving coverage                     |
| `tests/colorblind-split.svelte.spec.ts`                     | `tests/colorblind-split-render.svelte.spec.ts`, `tests/colorblind-split-motion.svelte.spec.ts`, `tests/colorblind-split-picker.svelte.spec.ts`, `tests/colorblind-split-controls.svelte.spec.ts`                                 | Split render/motion/picker/controls; carry staged duplicate-test deletion forward; delete old        |
| `tests/tweak-split.svelte.spec.ts`                          | `tests/tweak-split-render.svelte.spec.ts`, `tests/tweak-split-interactions.svelte.spec.ts`, `tests/tweak-split-picker.svelte.spec.ts`                                                                                            | Split render/interactions/picker; shared split helpers; delete old                                   |
| `e2e/shades.spec.ts`                                        | `e2e/shades-selection.spec.ts`, `e2e/shades-anchor-lifecycle.spec.ts`, `e2e/shades-integration.spec.ts`                                                                                                                          | Split selection/anchor lifecycle/integration-precedence; delete old                                  |
| `e2e/tweak.spec.ts`                                         | Session flows stay in `e2e/tweak.spec.ts`; split interactions move to `e2e/tweak-split.spec.ts`                                                                                                                                  | Split session vs split interactions; delete moved portion from old                                   |
| Duplicated local E2E state/motion helpers                   | `e2e/helpers/{state,motion,fixtures}.ts`                                                                                                                                                                                         | Replace local copies across all E2E specs; centralise schema-complete fixtures and no-title teardown |
| Duplicated component helpers in contrast/split/swatch specs | `tests/helpers/{swatch,split,menu}.ts`                                                                                                                                                                                           | Import shared helpers; remove local copies                                                           |
| `tests/structure.spec.ts` raw-text/exact-source checks      | Root-folder rule + import-aware corpus boundary; no-corpus build smoke in `e2e/smoke.spec.ts`                                                                                                                                    | Delete exact path/import/markup assertions; add locale parity separately                             |

No dual implementation remains: each moved test case has one home; no old file remains alongside its split replacement.

### Behaviour/coverage contracts to add or preserve

- `tests/structure.spec.ts`: root-folder rule + import-aware corpus boundary; no exhaustive source/path inventory.
- `tests/locale-parity.spec.ts`: key and placeholder-set parity only across en/pt/fr.
- `tests/prior.spec.ts`: prior artifact structure/size/validity and no runtime corpus dependency; existing statistical/quality guard tests stay in `auto.spec.ts` unchanged.
- `tests/operations.spec.ts`: out-of-range move returns `changed: false` (plus unchanged colours/locks).
- `tests/shades.spec.ts`: deterministic finite ladder (rename inverted freeze assertion); `toThrow` message includes `bad hex:`; `tests/palette-shades.spec.ts` determinism compares full result and keeps unrelated-slot checks; duplicate lifecycle cases removed.
- `tests/stats.spec.ts`: Gamma unchanged; `normal` checks mean and SD; `symmetricDirichlet` checks length, non-negativity and sum to 1.
- `tests/shortcuts.spec.ts`: shared suppression table/helper covering tweak/palette/contrast/undo paths and `handleShortcutEvent`; no duplicate selector/event loops.
- `tests/notch.spec.ts`: exact geometry fixtures retained; repeated coordinate setup factored into helpers.
- `tests/motion.spec.ts`: keep keyframe/utility names and exact utility regexes; remove weak raw-CSS substring assertions.
- `tests/navigation.spec.ts`: rename stale Shades "until that mode exists" title to intentional shell-view mapping.
- `tests/state-schema.spec.ts`: malformed contrast pair + history validation/cap owner; clarify structurally valid non-ramp shade-anchor fixture/comment; move top-level `it`s into describes.
- `tests/state-storage.spec.ts`: keep storage load/save/migration/corrupt/throwing paths; trim repeated schema-validation tables/history-cap enumeration to boundary cases.
- Component additions:
  - `tests/dialog.svelte.spec.ts`: exercise Confirm and Cancel callbacks; focus trap/initial focus and title/description ARIA linkage; Escape; opener focus return remains page/integration-owned because Dialog is controlled without a trigger.
  - `tests/dropdown-small.svelte.spec.ts`: rename "Large option list" to actual `md`; one representative theme/tone portal case instead of 4-case matrix.
  - `tests/navigation.svelte.spec.ts`: replace `.max-w-\\[800px\\]` selector with semantic/data query already exposed; avoid hard-coded 414×896 reset (capture/restore or use viewport helper).
  - `tests/option-list.svelte.spec.ts`: keep parameterized geometry/fades; collapse duplicate DropdownSmall cap/keyboard checks into one integration smoke.
  - `tests/palette-adjustment.svelte.spec.ts`: keep 4-slider integration/ranges and one representative signed/pointer/keyboard/shortcut path; Slider owns repeated mechanics.
  - `tests/reduced-motion.svelte.spec.ts`: keep OS `prefers-reduced-motion` and manual `[data-reduce-motion]` coverage; no reduced-transparency test until 1.4b ships.
  - `tests/select-menu.svelte.spec.ts`: keep open/chevron/select/Escape; replace inline style/cubic-bezier strings with visible state; add keyboard navigation, outside click and focus return; share showSelected/upward helpers with DropdownSmall.
  - `tests/stat.svelte.spec.ts`: keep visible structure/icon/aria; trim brittle letter-spacing/implementation-class assertions.
  - `tests/tooltip.svelte.spec.ts`: replace real `setTimeout(200)` wait with deterministic wait/fake-timer control; keep 500 ms contract, hover/leave, focus/Escape, singleton swap.
  - `tests/color-picker.svelte.spec.ts` split: layout/pad/rim/hex/tone contract; input drafts/paste/normalize/echo; sliders/format/channel gradients; replace custom `autocolor:test-external` event with prop rerender; trim duplicate gradient block/parent chains/tone matrix to representative contracts.
  - `tests/contrast-view.svelte.spec.ts`: keep preview groups/thresholds/search/stats; move detailed entrance timing ownership to motion spec/keep one CSS contract; remove parent chains.
  - `tests/contrast-interactions.svelte.spec.ts` split: drag states/pill/badges/cancel/drag-in vs keyboard/pointers/selection/W-B inserts/cap; shared contrast helpers; trim exact path/matrix/transition strings and duplicate split disabled-contrast coverage.
  - `tests/shades-view.svelte.spec.ts`: keep exact ladder/row/accessibility/keyboard/narrow contract; assert rendered non-base delta text on hover/focus (not only accessible label).
  - `tests/slider.svelte.spec.ts`: keep exact geometry/input/snap/transition contracts; add Home/End/PageUp/PageDown and disabled-slider coverage per bits-ui/native slider semantics.
  - Split suites: shared parameterised `SplitView`/split chrome contracts where identical; Tweak-specific preview/locked/committed/copy/Confirm; Colorblind-specific simulated faces/display-only copy/filter/notch; remove duplicate precedence and reduced-motion blocks, exact path strings/derived heights/parent chains; retain hidden-label focusability, top-half picker placement, short viewport and touch/keyboard focus behaviour.
- E2E additions/changes:
  - Keyboard-only swatch flow (`e2e/swatch-interactions.spec.ts`): start from page focus, use only Tab/Enter/Space/Arrow/Escape; verify focus reaches controls/actions, action changes state, focus returns; correct stale Space comment; if app cannot reach a control without hover, stop and report the accessibility bug rather than restoring hover.
  - `e2e/smoke.spec.ts`: deterministic Space test proves an unlocked colour changed while locked colour stayed identical; persisted colours validated as lowercase hex rather than tautological `toLowerCase`; palette boundary 15→16/3→2 kept (staged); restore theme/language smoke renamed and asserts applied theme/data and a representative translated label loaded from locale data (no exhaustive copy); remove duplicate exact gap/rgb/reduced-motion checks now owned by visual/motion/component specs; keep migration/corrupt/no-network/no-corpus.
  - `e2e/shades-*`: split flows; accessible row locators; no repeated 25-hex ramp; no internal shade classes/generated hex/hardcoded viewport width; add outside-card Escape does not close and outside pointerdown does not dismiss; add corrupt/missing `shadeAnchors` seed recovery; keep anchor lifecycle/undo/reorder/contrast insert/touch/precedence/2–16 sanity.
  - `e2e/tweak.*`: split session vs split interactions; remove `data-stability-marker` mutation/assertion (use observable focus/view state); remove lone English `Sassy Lime` assertion; keep Escape priority and Discard-preserves-committed-edits; dark dialog CSS assertion replaced by new visual snapshots (Slice 4).
  - `e2e/colorblind-split.spec.ts`: remove duplicate reduced-motion block, tautological `ROUND_NOTCH_CLEARANCE`, SVG path/C/V assertions (owned by geometry tests), hard-coded card height math where derivable; keep display-only copy invariant, hidden-label focus, picker half/notch integration, short viewport, all four faces.
  - `e2e/colorblind-navigation.spec.ts`: trim duplicate keyboard filter path; keep dropdown placement/Space suppression/persistence/contrast-disabled/re-enable checks.
  - `e2e/color-picker.spec.ts`: remove duplicate Tweak slider clamp; keep format/draft/live-input/persistence/keyboard Escape/CMYK/HSB/HSL behavior; reduce kit handle clearance to one integration contract without fixed 24-picker count/derived values; remove slider-stop custom-property count/hex and `afterPad` CSS reconstruction (unit/component own stop fixtures and value mapping).
  - `e2e/contrast.spec.ts`: strengthen no-source check to assert no palette/lock/storage change after Shift+C/digits/B/W; replace `.sr-only` parent traversal with accessible text/role; remove exact APCA numeric literals (pure contrast spec owns formulas); add W/white target insert and pointer drag onto pill black/white targets; keep pair persist/restore/exit-preserves-pair and move duplicate Tweak combo restore coverage to Tweak spec.
  - `e2e/contrast-motion.spec.ts`: replace cryptic `Comment 2048633911`; centralise motion timing/helpers; scope animation pause/resume to the relevant card/subtree rather than all document animations; split huge test 3 into choreography/mid-state vs settle/interrupt/replay; keep reversal/no-jank/OS/manual reduced motion.
  - `e2e/tweak-history.spec.ts`: make `editHex` await observed storage write before returning; add Meta+z undo coverage alongside Control+z; keep native input/dialog/Shift+Alt rejection.
  - `e2e/tweak-motion.spec.ts`: remove vacuous `expect(previewCode).not.toBeNull()`; replace `parentElement`/`..` traversal with semantic/test-id locators; keep staged single-slider representative flow, retarget/interruption snapping, press feedback and OS/manual reduced motion.
  - `e2e/visual.spec.ts`: replace fixed `waitForTimeout(700)` sleeps with animation/state settle waits (`animations: 'disabled'` where appropriate, explicit paused mid-transition snapshot retained); use shared seed helper; add Tweak discard dialog light/dark snapshots to replace hard-coded CSS assertions; no existing snapshot changes.

### Skills guidance handoff contract

- Guidance was sent to `ses_d5a79ff5cffdynLDownGhj1vzL` on 2026-12-25 with the eight test-authoring rules and the observed repo failure modes (false confidence, duplicated ownership, oversized mixed files, drifting fixtures, brittle coupling, gaps, and what to keep).
- That session owns the actual project-skill files and wording; this plan does not prescribe exact skill file edits. After approval/implementation, verify the updated skill is discoverable to agents and consistent with `AGENTS.md` (including not claiming on-hold Settings features as shipped test surface).
- No app code or test edits are delegated to the skills session.

## Slices

### Slice 1 — Preflight, structure/locale guards and pure-logic specs

1. **Scope:** Fix the Prettier cache path collision in `package.json` and clear the local stale cache artifact if needed so `pnpm lint` works. Rewrite `tests/structure.spec.ts` (root-folder rule + import-aware runtime corpus boundary; remove exhaustive paths/markup/import strings), add `tests/locale-parity.spec.ts`, split `tests/prior.spec.ts` out of `tests/auto.spec.ts`, and apply pure-logic audit changes: color/picker-session copy ownership, contrast pair/history consolidation, schema/storage trims and structure, operations `changed:false`, shades assertions/error message, palette-shades duplicate/determinism, shortcuts shared helper, notch coordinate helpers, motion raw-substring trim, navigation title rename, stats normal/Dirichlet checks with Gamma unchanged. Preserve staged test deletions/trims.
2. **Files:** `package.json` (cache path only), `tests/structure.spec.ts`, `tests/locale-parity.spec.ts` (new), `tests/prior.spec.ts` (new), `tests/{auto,color,picker-session,palette-contrast,state-schema,state-storage,operations,shades,palette-shades,shortcuts,notch,motion,navigation,stats,color-names}.spec.ts`; preserve `tests/design-tokens.spec.ts`/`messages.spec.ts` deletions and staged trims.
3. **Checkpoint:** Focused pure specs pass; `pnpm test` green; `pnpm check` and `pnpm lint` green; no product source changes; no stale test scratch files.

### Slice 2 — Component helpers, small component fixes and oversized component splits

1. **Scope:** Add `tests/helpers/{swatch,split,menu}.ts`; fix/trim small component specs (dialog confirm/focus/ARIA, dropdown-small title/tone, navigation semantic selector/viewport, option-list duplicate collapse, palette-adjustment integration representative paths, reduced-motion kept as-is, select-menu keyboard/outside/focus and shared helpers, stat trim, tooltip wait, contrast-view trim, shades-view visible delta, slider Home/End/PageUp/PageDown/disabled). Split `color-picker`, `contrast-interactions`, `colorblind-split`, `tweak-split`, `swatch-card` by behaviour with shared helpers/parameterised split contracts and staged trims carried over; trim duplicate Shades/split/parent-chain/geometry assertions while keeping mode-specific and integration coverage.
2. **Files:** `tests/dialog.svelte.spec.ts`, `tests/dropdown-small.svelte.spec.ts`, `tests/navigation.svelte.spec.ts`, `tests/option-list.svelte.spec.ts`, `tests/palette-adjustment.svelte.spec.ts`, `tests/reduced-motion.svelte.spec.ts`, `tests/select-menu.svelte.spec.ts`, `tests/stat.svelte.spec.ts`, `tests/tooltip.svelte.spec.ts`, `tests/color-picker.svelte.spec.ts` + new split files, `tests/contrast-view.svelte.spec.ts`, `tests/contrast-interactions.svelte.spec.ts` + new split files, `tests/shades-view.svelte.spec.ts`, `tests/slider.svelte.spec.ts`, `tests/colorblind-split.svelte.spec.ts` + new split files, `tests/tweak-split.svelte.spec.ts` + new split files, `tests/swatch-card.svelte.spec.ts` + new split files, plus `tests/helpers/{swatch,split,menu}.ts` and any shared split suite helper.
3. **Checkpoint:** Focused component specs pass; `pnpm test` green; `pnpm check`, `pnpm lint` green; no snapshot changes; `git status` shows no stray scratch files.

### Slice 3 — E2E helpers, false-confidence fixes, splits and coverage gaps

1. **Scope:** Add `e2e/helpers/{state,motion,fixtures}.ts` and migrate all E2E specs to schema-complete shared fixtures/guards. Fix false-confidence flows: true keyboard-only swatch flow; smoke Space change/lowercase/restore rename/trim duplicates; assert deterministic writes in `tweak-history` and add Meta+z; remove vacuous locator assertion/parent traversal in `tweak-motion`; remove Tweak slider/kit/stop/afterPad duplication in `color-picker`; strengthen contrast no-source, replace `.sr-only`, add W/white and pill-target drag, remove exact APCA literals; trim duplicate display strings/geometry in split/navigation specs. Split `e2e/shades.spec.ts` and `e2e/tweak.spec.ts` by behaviour; add Shades outside-card Escape/outside-pointerdown and corrupt/missing `shadeAnchors` seed cases; remove stability marker and English colour-name assertion; clean split/copy/notch checks; centralise motion timing/helpers and scope animation pause; keep dark dialog CSS assertion untouched until Slice 4 visual replacement.
2. **Files:** `e2e/helpers/{state,motion,fixtures}.ts` (new), all `e2e/*.spec.ts` touched as mapped above (including `e2e/shades-*.spec.ts` and `e2e/tweak-split.spec.ts` new files), `tests/` component helpers unchanged; preserve staged E2E edits (`smoke`, `colorblind-motion`, `tweak-motion`) and `TODO.md`.
3. **Checkpoint:** `pnpm test:e2e` green with existing snapshots unchanged; focused E2E flows pass; `pnpm check`/`pnpm lint` green; no app code changes; any true keyboard regression is reported as a blocker instead of weakening the test.

### Slice 4 — Motion/visual determinism, new dialog snapshots and final verification

1. **Scope:** Replace fixed `waitForTimeout(700)` sleeps in `e2e/visual.spec.ts` with deterministic settle waits and shared seed helpers; retain intentional paused mid-transition snapshot; add Tweak discard-dialog light/dark snapshots and remove hard-coded dark dialog computed-color assertions from `e2e/tweak.spec.ts`; finalize motion timing/helper cleanup and scoped pauses; run full verification, verify project-skills update from the skills session is present/consistent, review diffs for staged preservation, commit intended test/helper/tooling changes without `TODO.md` and commit new snapshot files separately from behaviour changes.
2. **Files:** `e2e/visual.spec.ts`, `e2e/tweak.spec.ts`, `e2e/visual.spec.ts-snapshots/tweak-discard-dialog-{light,dark}-chromium-linux.png` (new snapshots), any remaining motion spec cleanup, `docs/plans/test-suite-audit.md` status updates only if needed; no roadmap/feature docs changes.
3. **Checkpoint:** `pnpm check`, `pnpm lint`, `pnpm test`, `pnpm build`, `pnpm test:e2e` and `BASE_PATH=/autocolor pnpm test:e2e` all green; existing snapshots byte-identical, new snapshots reviewed and committed separately; `TODO.md` untouched/uncommitted; no scratch files; skills guidance verified.

## Verification

- Exact commands after each slice (focused spec commands during work; full gates at Slice 1 pure, Slice 2 component, Slice 3/4 E2E):
  - `pnpm check`
  - `pnpm lint` (requires the Slice 1 Prettier cache path fix)
  - `pnpm test`
  - `pnpm build`
  - `pnpm test:e2e`
  - `BASE_PATH=/autocolor pnpm test:e2e`
  - `pnpm check:prior` is not applicable unless prior/trainer/corpus files change; these slices do not touch them.
- Focused examples: `pnpm exec vitest --run tests/structure.spec.ts tests/shades.spec.ts tests/state-schema.spec.ts`; `pnpm exec playwright test e2e/shades-selection.spec.ts e2e/tweak.spec.ts`; then full suites.
- New/updated contracts:
  - Pure: `prior.spec.ts`, `locale-parity.spec.ts`, rewritten `structure.spec.ts` (root-folder + import-aware corpus), schema/storage contrast/history ownership, operations `changed:false`, shades freeze/error, palette-shades determinism, shortcuts helper, stats normal SD/symmetricDirichlet (Gamma unchanged), motion/navigation/notch trims.
  - Component: dialog confirm/focus/ARIA, dropdown `md`/tone trim, navigation semantic selector/viewport, option-list dedupe, palette-adjustment integration, select-menu keyboard/outside/focus return, stat/tooltip determinism, shades-view visible delta, slider Home/End/PageUp/PageDown/disabled, split shared helpers/splits, color-picker/contrast/swatch splits, removed duplicate reduced-motion/implementation strings.
  - E2E: shared helpers/fixtures/no-title auto guard, smoke Space change/preserve + boundary + restore, true keyboard-only flow, Shades anchor/outside dismissal/corrupt seed/precedence splits, Tweak session/split + Escape/discard + no implementation marker, colorblind copy/focus/picker geometry, contrast no-source/W/pill drag/pair, contrast/tweak/colorblind motion timing/reversal/reduced motion, deterministic visuals + new Tweak dialog snapshots, Meta+z, awaited storage writes, no-network/no-corpus build smoke.
- Manual browser checks: none required for app UI (no product changes); if a test exposes a real app regression (notably keyboard-only reachability), stop and report it with evidence rather than weakening assertions. Verify visual review of new Tweak dialog snapshots in light/dark.
- Snapshot policy: only add the Tweak discard-dialog light/dark snapshots intentionally; do not update existing snapshots; if existing snapshots differ after wait/helper refactors, investigate and fix synchronization instead of updating snapshots. Commit new snapshots separately.
- Staged/dirty policy: before commits run `git status --short`; leave `TODO.md` uncommitted and untouched; commit only intended config/tests/helpers/docs plan changes; no scratch files in tracked trees.

## Risks and open questions

- **Settings/reduced-transparency discrepancy:** Current branch has Step 1.4b Settings on hold and no Settings fields/UI, while `AGENTS.md` describes them. Audit recommendations for Settings E2E/reduced transparency are therefore deferred, not implemented. Tests must not seed or assert nonexistent settings; a future Step 1.4b should add the UI flow, reduced-transparency component/E2E/visual coverage, and update stale docs.
- **Keyboard-only flow may expose a real app bug:** Removing `.hover()` from the keyboard flow may reveal controls that are not keyboard-discoverable. Do not restore hover or weaken the test; report the failure as a product accessibility bug for separate approval/fix.
- **Prettier cache collision:** Must be fixed before verification; if changing cache location alone does not work, remove the stale local `node_modules/.cache/prettier` artifact (ignored/untracked cache) or use a clean cache path. Do not mask lint failures.
- **Snapshot/visual noise:** New Tweak dialog snapshots and any settle-wait refactor must keep existing snapshots stable; review new snapshots manually and commit separately. No visual redesign is in scope.
- **File-split diff noise:** Preserve staged approved edits while splitting `tests/colorblind-split.svelte.spec.ts` and E2E files; moving lines must not silently drop the staged duplicate test deletion or other approved trims. Use `git diff --cached`/staged content check before deleting old files.
- **Stats optional checks:** `normal` SD and `symmetricDirichlet` sum assertions are deterministic seeded contract checks; if sample tolerance is unstable, choose a wider deterministic tolerance rather than weakening into a tautology. Gamma remains untouched.
- **Structure guard implementation:** Use existing TypeScript/Vite tooling without adding dependencies; if import resolution is ambiguous for generated Paraglide files, exclude `src/lib/paraglide` as today and verify the guard still catches side-effect/dynamic/require imports and ignores comments/strings.
- **Skills handoff:** The skills session owns the skill files; verify its update reflects the sent guidance without conflating deferred Settings features with current app behaviour. Do not edit skill files in this session unless asked.
