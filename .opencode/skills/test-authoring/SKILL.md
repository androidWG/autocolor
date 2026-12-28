---
name: test-authoring
description: Author or change autocolor tests, fixtures or snapshots. Use for Vitest, Playwright and snapshot work, covering the regression, owning layer, preservation, deterministic waits and focused evidence.
---

# Test authoring

Apply this with `AGENTS.md` and the current roadmap step/plan. Tests are the source of truth: never edit, weaken, skip or delete a valid assertion to make broken code pass. Change a test only when intended behavior changes, and state that explicitly.

## Before editing

1. **Name the regression.** State what could break and which assertion would fail. A test that passes against a no-op or an implementation without the behavior is incomplete.
2. **Pick one owning layer.** Put each claim where its failure lives:
   - **Vitest node specs:** calculations, validation, transforms, formatting, schema/migration and shortcut resolution. Do not re-test Culori colour science.
   - **Vitest browser/component specs:** interaction, accessibility, focus, keyboard behavior and explicit CSS contracts.
   - **Playwright E2E:** app wiring, real input paths, persistence, clipboard/copy outcomes and built-app flows.
   - Repeat a claim in another layer only for a distinct cross-boundary failure. Do not duplicate slider/picker mechanics, shared split-view behavior, Shades lifecycle, motion timing, anchor/history caps or source-string structure guards.
3. **Test change and preservation.** Pair the new outcome with the invariant that must survive. Examples: generation changes an unlocked slot while locked slots stay exact; Discard removes a draft while keeping an explicit committed edit; display-only split copy never changes palette, order or locks.
4. **Seed meaningful state.** Start one step from relevant boundaries/limits, not only defaults. Use schema-complete current fixtures; centralize shared E2E fixtures and helpers. Test a reusable control once; consumers cover only configuration and wiring.

## Writing and reviewing

- **Match the promised input path.** Keyboard-only tests use only keyboard, never hover setup. Exercise Settings through the UI, not storage seeding. Use real drag input, and retain old/incomplete fixtures only when testing migration.
- **Assert observable outcomes.** Prefer accessible name/role/state, focus, visible value, callback payload, clipboard or persisted state. Exact CSS, pixels or SVG strings belong only in one explicit design-contract test. Reject tautologies, unexercised callbacks, vacuous locators, brittle source strings, parent chains, SVG fragments, derived viewport geometry, global document scans and implementation-only markers.
- **Make waits deterministic.** Wait on app signals for writes, state, locators or animation completion. No fixed sleeps or unrelated global waits. Test motion interruption and OS/app reduced motion by settled states.
- **Trim by responsibility.** After removing duplicate claims and drifting helpers, split large specs by behavior. Keep precise assertions; never weaken coverage to remove a failure.

## Coverage and conventions

- Do not invent tests for on-hold or unimplemented features; stay within the active step/plan. Reduced transparency and Settings wait for their implementation steps.
- When touching related areas, preserve or add high-value coverage for lock preservation, palette boundaries, persistence/migration, display-only split copy, shade-anchor lifecycle, directional contrast outcomes and keyboard selection, motion interruption and reduced motion, deterministic visuals, and no-network/no-training-corpus checks. Useful gaps when relevant: keyboard-only swatch flow, white (`W`) contrast insertion and pill drag, Meta+Z undo, corrupt/missing anchor seeds, and Shades outside-card Escape/pointerdown boundaries.
- Use `.spec.ts` and `#lib/...` imports. Keep scratch logs, repro scripts and temporary specs under `/tmp/opencode/`, never `tests/` or `e2e/`.
- Shared appearance belongs in the shared component spec; consumers assert only distinct overrides. Prefer deterministic component/state screenshots for local visual contracts and retain page snapshots for composition. Never loosen thresholds to accept a regression. Review intentional snapshot diffs and commit baseline updates separately from behavior changes.
- Children and fixer lanes report focused evidence; control gates the accepted candidate. Outside roadmap control, the person or agent landing the change owns that gate (see `AGENTS.md`).
