# Implementation plans

Pre-flight plans for redesign steps rated **L** or larger in `REDESIGN_ROADMAP.md`. These are decision-complete plans, not code-complete specs: they resolve unknowns, fix contracts, and split the step into runnable slices. M steps keep 2–4 inline checkpoint bullets in the roadmap; S steps use their acceptance criteria as the checkpoint.

## Naming and status

- Path: `docs/plans/<step>-<slug>.md` (for example `6.2b-view-transitions.md`). Only pending and active plans live here. At `/step-confirm`, the completed plan is retired from `HEAD` after its final version is committed; the progress log records its full `commit:path` pointer and live links are updated.
- Roadmap marker: `Plan: pending — docs/plans/<file>.md` until the file exists, then `Plan: written — ...`, `Plan: in progress — ...`, or `Plan: done — ...`.
- Write or refresh a plan when the step is next. Plans written several steps ahead go stale as earlier work changes the code.

## Planning and review loop

- Before drafting a long L/XL plan, name the intended user-facing flow and ask decision-changing UX/semantics questions. A short decision sheet with Plannotator `:::question` blocks is enough for that first round; answers are inputs, not approval of an unwritten plan. If no blocking questions remain, go straight to the full plan.
- Put the complete decision-complete plan in the file after decisions settle. Open all blocking questions in `:::question`/`:::question-multi`/`:::question-text` blocks with a `Recommended:` choice where useful, not only prose or chat.
- Review the complete file in Plannotator. On annotations, send all feedback and answers to the same `oracle` session. It returns **only the changed sections** (plus any cross-reference updates needed), reopening only affected Figma references unless earlier facts are challenged. Control applies them to the complete file, validates it and reopens Plannotator. Do not regenerate the whole plan for each annotation.
- Approved means the Plannotator `approved` decision or explicit user approval of the reviewed version. Record the status marker and approved path; implementation uses the approved file. Only minor mechanical fixes may be made by control without re-review.
- Keep the plan focused on decisions, contracts, slices/tests and verification. Owned tests follow `.opencode/skills/test-authoring/SKILL.md`. Completed implementation history goes in the progress log; settled design facts used by future work live in the active roadmap or `docs/reference/behavior.md`; do not duplicate them in every document.

## Template

```md
# <Step> — <title>

Status: written
Roadmap: REDESIGN_ROADMAP.md#<step>
Size: XL | L

## Scope and non-goals

- What this step delivers.
- What it explicitly does not touch (deferred steps, user-owned files, out-of-scope views).

## Recon and Figma facts

- Files and modules inspected, with paths.
- Figma node refs and the exact states/semantics needed.
- For motion: playback or frame-sequence reference, observed transition, and the existing app pattern to reuse. Resolve missing motion evidence during review.
- Current behaviour that must be preserved.

## Decisions

- State/schema fields, defaults, validation, migration impact.
- Tokens/materials used; no ad-hoc values.
- Copy and locale keys (en/pt/fr), parameter names.
- Accessibility behaviour.

## Contracts

- Component props/callbacks and ownership.
- Supersedes / delete-after table: old component or path, replacement, removal step.
- Which modules are pure logic vs UI.

## Slices

2–4 slices, each ending runnable and verifiable. For each:

1. Scope
2. Files
3. Checkpoint (what must be true before the next slice)

## Verification

- Exact commands (`pnpm check`, `pnpm lint`, `pnpm test`, `pnpm test:e2e`, `pnpm build`, plus prior checks when relevant).
- New/updated unit, browser, E2E and visual specs.
- Manual browser checks (themes, overlay tones, reduced motion, base path).

## Risks and open questions

- Each with a provisional decision or a timeboxed investigation.
```

## Supersedes rule

Applies to **every** redesign step, not only XL/L plan steps. Whenever a step adds or replaces a component, control, module, route, token, or persisted key, it records what it supersedes, what replaces it, and when the old path is deleted.

- **XL/L:** the supersedes / delete-after table in this plan.
- **M:** an inline checkpoint bullet (or short table) in the roadmap step when work starts.
- **S:** recorded in the step's acceptance criteria/notes.
- **Every step:** record the removal in the Progress log. No step may leave two live implementations of the same control, and historical log entries keep their original paths.
