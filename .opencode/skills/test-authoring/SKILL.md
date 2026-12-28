---
name: test-authoring
description: Guidance for authoring or changing autocolor tests. Use when writing, reviewing, or repairing Vitest pure/component specs, Playwright E2E, fixtures, or snapshots. Covers naming the regression, choosing the owning test layer, preservation checks, boundary seeds, real input paths, observable assertions, deterministic synchronization, and trimming without weakening coverage.
---

# Test authoring

Apply this skill alongside the testing rules in `AGENTS.md` and the current roadmap step/plan. Tests are the source of truth: never edit, weaken, skip, or delete a valid assertion to make broken code pass. Only change a test when intended behavior changes, and state that explicitly.

## Before writing a test

1. **Name the regression first.** Before editing, write down what could break and which assertion would fail. If a no-op implementation or an implementation that drops the behavior would still pass, the test is incomplete.
2. **Choose one owning layer.** Put each claim where its failure mode lives:
   - **Pure Vitest specs** own calculations, validation, transforms, formatting, schema/migration, and shortcut resolution. Do not re-test Culori's colour science.
   - **Vitest browser/component specs** own interaction, accessibility, focus, keyboard behavior, and explicit CSS contracts.
   - **Playwright E2E** owns app wiring, real input paths, persistence, clipboard/copy outcomes, and built-app flows.
   - Repeat a claim in another layer only when crossing that boundary creates a distinct failure mode. Do not duplicate slider/picker mechanics, shared split-view behavior, Shades lifecycle, motion timing, anchor/history caps, or structure-guard source strings across layers.
3. **Test both change and preservation.** Pair the new outcome with the invariant that must survive. Examples: generation changes an unlocked slot while keeping a locked slot exact; Discard removes the draft while preserving an explicit committed edit; display-only split copy never mutates palette, order, or locks.
4. **Seed the nearest meaningful state.** Start one step from relevant boundaries and limits instead of only from defaults. Seed schema-complete current fixtures; centralize shared E2E fixtures and helpers rather than redefining partial or outdated state shapes. Test a reusable control once, then let each consumer test only its own configuration and wiring.

## Writing the test

5. **Use the input method the test promises.** A keyboard-only flow uses keyboard input only, never hover setup. Exercise Settings controls through the UI instead of seeding storage. Use real drag input for drag behavior. Keep older or incomplete fixtures when migration is the subject under test.
6. **Assert observable outcomes.** Prefer accessible name/role/state, focus location, visible value, callback payload, clipboard text, or persisted state. Use exact CSS, pixel values, or SVG strings only for an explicit design contract, and keep that contract in one owner test. Avoid tautologies, vacuous locator assertions, unexercised callbacks mentioned in titles, and implementation-only DOM markers or parent-element chains.
7. **Make synchronization deterministic.** Wait for the relevant write, state change, locator condition, or animation completion through app signals. Avoid fixed sleeps and unrelated global animation waits. Assert motion interruption and both OS and app-level reduced-motion behavior by their observable settled states.
8. **Trim by responsibility, not line count.** Split oversized specs by behavior after removing duplicate claims and drifting helpers. Keep exact assertions that protect real behavior; never weaken a valid assertion to make a failure disappear.

## Anti-patterns to reject

- A test that could pass if the feature were removed or a no-op.
- A keyboard test that relies on hover, or a control test that bypasses the UI by writing storage.
- The same rule asserted in pure, component, and E2E layers without a distinct cross-boundary failure.
- Repeated local E2E state fixtures missing current schema fields.
- Brittle coupling to exact source strings, parent chains, SVG fragments, derived viewport geometry, global document scans, or implementation-only markers when an observable outcome exists.
- Fixed sleeps standing in for waiting on the behavior under test.

## Coverage discipline

- Do not invent tests for on-hold or unimplemented features; stay within the current roadmap step/plan. For example, reduced-transparency and Settings flows wait for their Settings implementation step.
- When touching related areas, preserve or add coverage for the high-value contracts: lock preservation, palette boundaries, persistence/migration, display-only split copy, shade-anchor lifecycle, directional contrast outcomes and keyboard selection, motion interruption plus reduced motion, deterministic visuals, and no-network/no-training-corpus checks.
- Useful gaps to close when work touches those areas include a truly keyboard-only swatch flow, white (`W`) contrast-target insertion and pill-target drag, Meta+Z undo, corrupt/missing anchor seeds, and Shades outside-card Escape and outside-pointerdown boundaries.

## Project conventions

- Test files use `.spec.ts` and import project modules through `#lib/...`.
- Keep scratch logs, repro scripts, and temporary specs under `/tmp/opencode/`, never in `tests/` or `e2e/`.
- Review intentional snapshot diffs and commit snapshot updates separately from behavior changes.
- Shared appearance belongs to the shared component's spec. Assert typography in a consumer only if it applies a distinct override. Prefer a deterministic component/state screenshot for new local visual contracts; retain page snapshots that protect composition. Never loosen thresholds to accept a regression.
- Implementation children and fixer lanes report focused evidence. Control runs the final gate on the accepted candidate. Outside roadmap control, the person or agent landing the change owns that gate; see `AGENTS.md`.
