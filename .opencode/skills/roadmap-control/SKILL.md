---
name: roadmap-control
description: Control-session workflow for autocolor redesign steps. Use when the user says an implementation agent is done, asks to verify agent work or a worktree, asks what's next, or asks to plan, handoff, or advance a step in REDESIGN_ROADMAP.md. Verifies completed work, runs the plan gate with Plannotator, and creates implementation handoff sessions.
---

# Roadmap control

Control-session workflow for `REDESIGN_ROADMAP.md`. This skill is passive: it runs only when the user invokes `/step-verify`, `/step-next`, or asks in natural language. It is not background automation.

The control session never implements features. It verifies completed work, prepares plans, gates plan approval through Plannotator, and hands implementation to a fresh session.

## Hard invariants

- Never edit, commit in, merge, push, or delete another agent's worktree. Verification is read-only for source and git history.
- Never claim verification passed without running the required gates in the worktree.
- Never skip verification of a newer worktree and move to the next step.
- Never spawn an implementation session for an L/XL step whose plan is missing or unapproved.
- Never reuse a subagent session. Every plan attempt uses a fresh subagent.
- Never rely on an agent's “done” claim. Inspect commits, file edits, docs, and gate output.
- Never touch user-owned files: `TODO.md`, `.idea/`, or user screenshots/videos.
- Never mark a plan approved based on prose or a chat summary. Approval comes from Plannotator (`approved` decision) or the user explicitly answering in chat after review.
- If verification fails, stop for fixes. Do not run the next plan or handoff.
- `/step-verify` and `/step-next` create implementation sessions directly when handoff is due. Do not add a second prompt-preview confirmation.

## Skill modes

Triggered by the user:

- `/step-verify` or “agent is done”: **verify** current agent work; on pass, prepare next step; for an L/XL step with plan pending, automatically run the plan gate.
- `/step-next` or “what's next” / “handoff <step>”: **next**; run status and the next required action: plan gate, or direct handoff when ready.
- “where are we” / “status”: **status**, read-only.
- “plan <step>”: run plan mode only.
- “handoff <step>”: run handoff mode only.

The modes below are steps inside this skill, not background jobs.

## Common context

Read before acting:

- `AGENTS.md` for project rules, safety, TDD, styling, testing, commits.
- `REDESIGN_ROADMAP.md` for completed steps, current step, next step, step size, plan status, design notes, progress log, supersedes rule.
- `docs/plans/README.md` and the referenced plan file when one exists.
- `docs/history/progress-log.md` and historical plans when details about completed work are missing.

Base branch is `redesign` unless the roadmap says otherwise.

### Roadmap state check

Before planning or handing off the next step:

1. Run `git status --short` in the main workspace. Note uncommitted user files or docs changes; do not include them blindly in a worktree branch.
2. Run `tools.opencode.worktree_list` (or the equivalent worktree tool) to find active worktrees.
3. If a verified worktree for the prerequisite step is still unmerged, stop. Ask the user to merge it first. A new worktree branches from committed `redesign`; uncommitted main docs and unmerged worktree commits are not present there.
4. If the roadmap on `redesign` still shows the previous step unchecked while the only update is in an unmerged worktree, say so instead of planning against stale files.
5. If the prerequisite commit is missing from the base commit, do not spawn a plan or implementation session.

## Mode: status

Read-only. Report:

- Roadmap current step and next unchecked step, with step id and title.
- Size (`S`, `M`, `L`, `XL`) and plan marker (`pending`, `written`, `in progress`, `done`, or no plan needed).
- Relevant plan path and whether the file exists.
- Active worktrees with their directory and branch/HEAD.
- Main workspace dirty files relevant to the loop.
- Whether the next action is verify, plan/Plannotator, merge, or handoff.

Do not edit files or spawn sessions in status mode.

## Mode: verify

Goal: independently verify an implementation agent's worktree against the requested step, plan (if any), roadmap, and `AGENTS.md`.

### 1. Find the worktree

1. List worktrees with `tools.opencode.worktree_list`.
2. Prefer an explicit step/worktree requested by the user.
3. Otherwise match the worktree name or branch to the current in-progress step. If several worktrees could match, ask the user with the OpenCode `question` tool.
4. Do not assume a worktree is finished because a session exists. Check its git state.

### 2. Inspect actual work

Run read-only commands in the worktree directory:

```sh
git -C <worktree> status --short
git -C <worktree> log --oneline -n 30
git -C <worktree> diff --stat <base>...HEAD
```

Choose the base from the step creation commit or merge-base with `redesign`. Inspect the actual diff, not just the commit messages.

Check:

- Real source/test/docs edits exist for the requested step.
- Scope matches the step text and plan. Stop/report any implementation of a later step or unrelated work.
- Requests from why-not/feedback are present if the roadmap documents them.
- Docs are updated in the same worktree:
  - roadmap step marker (`[~]` → `[x]`, or `[!]` with reason);
  - dated Progress log entry with files, decisions, verification;
  - Current position / next up;
  - Design notes if facts changed;
  - plan status if an L/XL plan exists;
  - `AGENTS.md` architecture map for added/moved/deleted modules/components/styles/scripts.
- Supersedes/delete-after rule followed: no old and new implementation left live.
- New pure logic has tests written for project rules; Culori's own colour science is not re-tested.
- No tests were weakened, skipped, or deleted to make checks pass. If intended behaviour changed, the report must say so explicitly.
- No scratch files in `tests/` or `e2e/`; scratch logs belong under `/tmp/opencode/`.
- No user files or unrelated edits are committed.
- The worktree is clean after its commits. If dirty, report it.

### 3. Run gates in the worktree

Set workdir to the worktree. Use one log path per command under `/tmp/opencode/` when output is long. Fail fast on errors; do not weaken tests or edit files to make checks pass.

Required for implementation verification:

```sh
pnpm check
pnpm lint
pnpm test
pnpm build
```

Also run when the step touches user flows, CSS, layout, visual snapshots, or E2E:

```sh
pnpm test:e2e
```

Also run when the trainer, corpus, or prior is touched/relevant:

```sh
pnpm check:prior
```

If `pnpm lint` is blocked only by the known pre-existing untracked `TODO.md` formatting issue, verify the changed files with `pnpm exec eslint src tests e2e` plus Prettier checks and report the caveat explicitly. Any other lint failure is a defect.

For plan-only or docs-only worktrees, run the checks applicable to changed files and verify no source edits were made. Do not require runtime gates for a docs-only plan subagent result.

### 4. Report pass/fail

Return a concise verification report:

- Step/worktree/branch and commits reviewed.
- PASS or FAIL.
- Defects with exact file paths/lines and expected fix where clear.
- Commands run and results (`pnpm check`, lint caveat if any, test counts, build, E2E).
- Scope/docs/supersedes findings.
- Worktree cleanliness and whether it is merged (control session never merges).
- Next roadmap step and its size/plan state.

On FAIL: stop. Do not plan or hand off the next step.

On PASS:

- If a worktree is still unmerged, report that the prerequisite must be merged before any next-step worktree can be spawned.
- Read the next unchecked step from the roadmap.
- If the next step is L/XL with `Plan: pending`, continue automatically into plan mode in the same turn.
- Otherwise report readiness and wait for `/step-next` or an explicit handoff request.

## Mode: plan

Only for L/XL steps with a pending plan. Produce `docs/plans/<step>-<slug>.md`; follow the exact path recorded in the roadmap marker. A read-only `oracle` subagent drafts the plan content; the control session writes or updates only that plan file.

### 1. Spawn a fresh plan subagent

Always spawn a fresh `oracle` subagent for each plan attempt (`subagent` with `agent: oracle`). Never reuse a previous session.

Give the subagent:

- Repo path, branch, base HEAD commit, dirty state, and rule that this is docs-only work.
- `AGENTS.md`, `REDESIGN_ROADMAP.md` (full relevant phase/step, design notes, active decisions, supersedes rule, implementation plan rules), `docs/plans/README.md`.
- The exact step text and acceptance criteria.
- Related prior plan(s) and completed-step notes.
- Figma node/frame references from the roadmap.
- The plan template and all required sections.
- Rule: re-audit the current Figma `App` page at the start. Never use the `Animation` page for layout, look, or geometry; it is timing/easing reference only.
- Rule: put every blocking UX/design/semantics question in the plan document using Plannotator question blocks (`:::question`, `:::question-multi`, `:::question-text`) with a `Recommended:` choice where appropriate. Do not move blocking questions only into chat.
- Rule: decision-complete, not code-complete. Resolve unknowns and Figma facts, state/schema/persistence contract, component props/seams, locale keys (en/pt/fr with matching parameter names), supersedes/delete-after table, 2–4 runnable slices with checkpoints, verification matrix, and risks/open questions.
- Rule: `oracle` is read-only and cannot edit files. Return the complete plan markdown in the final response. Do not edit, create, or commit files.

### 2. Write and validate the returned plan

Write the subagent's returned plan markdown to the exact plan path using a native file tool. The control session may edit only that plan document; never edit source files, tests, config, or roadmap markers in this step.

Before opening Plannotator:

- Plan file exists at the expected path and is non-empty.
- Required sections are present and match `docs/plans/README.md`.
- It is decision-complete, not a vague sketch; slices are runnable and have checkpoints; verification names exact commands/specs.
- Supersedes/delete-after table is present when anything is added/replaced.
- Figma audit facts, AutoLayout/flex structure, node refs, and comments are recorded; no Animation-page layout claims.
- Open UX questions are in Plannotator question blocks, not only prose.
- No source files were modified by the plan subagent.

If incomplete, spawn a fresh `oracle` subagent with the concrete gaps, write its returned revision, and revalidate. Do not open implementation.

### 3. Plannotator gate

Always review the plan with Plannotator. Use the `plannotator` tool if it is available; otherwise use the CLI:

```sh
plannotator annotate docs/plans/<step>-<slug>.md --gate --json
```

Wait for the reviewer decision; use a long timeout or managed background process with logs under `/tmp/opencode/`, and clean it up. Do not stop early or scrape the browser UI. Parse the JSON decision, not prose text.

- `approved`: plan is approved. Proceed to update the roadmap marker.
- `annotated` / feedback: send all annotations and question answers to a fresh `oracle` subagent, write its returned revision to the plan document, revalidate the plan, then open Plannotator again. Repeat until `approved`. Only tiny mechanical doc fixes may be applied directly by the control session.
- `dismissed` / no approval / unanswered blocking questions: stop and report. Do not hand off.

When the plan is approved, update `REDESIGN_ROADMAP.md`:

- change the step marker from `Plan: pending` to `Plan: written — docs/plans/<step>-<slug>.md`;
- keep the pending-plans/current-position pointers accurate.

Do not implement the step yourself. Leave the handoff for `/step-next` or an explicit handoff request.

## Mode: handoff

Goal: create the next implementation session directly. No prompt-preview confirmation. Handoff occurs only when:

- the step is S/M and the previous step is verified/merged, or
- the step is L/XL and its plan is approved (`Plan: written` or later), and
- the base branch contains all prerequisite commits.

### 1. Prepare the prompt

Build a complete self-contained prompt from the roadmap and plan:

- Session title convention: `Step <id>` or `<Step id> — <title>`.
- Repo path, branch, base HEAD commit, and prerequisite step status.
- Worktree name: `step-<id>-<slug>`.
- Exact step scope, non-goals, plan path, supersedes/delete-after rows, locale/state/test requirements, acceptance criteria.
- Implementation-session contract (below).
- Attached files (3–6 starting files): `AGENTS.md`, `REDESIGN_ROADMAP.md`, plan file if present, primary source/test files for the step; list secondary files with one-line descriptions instead of attaching everything.

### 2. Spawn

Call `tools.handoff_session({ prompt, files })` with `mode: "attach"` for the working set and `mode: "list"` for secondary files. Spawn directly when handoff is due from `/step-next`, `/step-verify` (when explicitly continuing), or an explicit handoff request.

Do not merge or delete worktrees as part of handoff.

## Implementation-session contract

Include this contract in every handoff prompt. It is the implementation session's obligations, not the control session's.

1. **Worktree first.** Create a fresh worktree with the native worktree tool before editing source. Work only there. Leave the main workspace and other worktrees untouched. Name it from the step.
2. **Read before coding.** Read `AGENTS.md`, the full roadmap step/phase, the approved plan if L/XL, `docs/plans/README.md`, and relevant design notes/progress history. Follow all AGENTS rules.
3. **Figma re-audit first.** Inspect the current Figma `App` page for the step's nodes/states/components/comments before editing. Never use the `Animation` page as a source of truth for layout, geometry, styling, or look; use it only for timing/easing reference. Read AutoLayout/flex structure, gaps, padding, and component semantics; never copy absolute coordinates as layout. If the plan and current Figma conflict, stop and ask.
4. **Research standards.** For WCAG/APCA/CIEDE2000/colour-space/CMYK/CVD or other colour standards, research authoritative sources. Do not implement formulas from memory. Record sources and formulas in docs/tests where relevant; do not re-test Culori's own colour science.
5. **Strict scope.** Implement only the named step. Do not start the next step or do adjacent cleanup even if it looks obvious. If the step is already done, report that instead of inventing changes. Stop and report once the step is complete.
6. **Plan adherence.** Follow the approved plan's slices and checkpoints in order. If implementation needs to deviate from the plan, stop and ask with the OpenCode `question` tool before editing; if the user approves a plan change, update the plan and run Plannotator review/approval for it before continuing.
7. **No regressions.** Preserve pre-existing rendered behavior, motion, geometry, icons, labels, and motion timings unless the step explicitly changes them. Check both app themes, overlay tones, light/dark swatches, and reduced motion where relevant.
8. **Questions.** Use the OpenCode `question` tool for blocking UX/implementation questions. In plan text or when using Plannotator, put blocking questions in Plannotator `:::question`/`:::question-multi`/`:::question-text` blocks. Do not silently guess.
9. **TDD and tests.** Write failing pure-logic tests first for colour math, stats, operations, state, shortcuts, contrast, simulation, tweaks, shades, and similar. Tests are the source of truth: never edit, weaken, skip, or delete a passing-feedback test to match broken code. Test project rules, not Culori internals. Add component/browser/E2E/visual coverage required by the step. Review intentional snapshot diffs; commit snapshot updates separately from behavior changes.
10. **Tools and safety.** Use native OpenCode file/search tools (`read`, `grep`, `glob`, `edit`, `write`, `patch`) for inspection and edits. Shell is for deterministic verification, builds, tests, and git. Keep scratch logs/scripts under `/tmp/opencode/`, never in tracked test trees. Never bypass git state, never touch `.env*`/secrets/user files, never weaken gates.
11. **Feedback loop.** If a Plannotator review was part of this work, implement all annotations and answers, then re-open Plannotator review and wait for approval before declaring done. Do not skip the re-review.
12. **Roadmap/docs closeout.** In the worktree, update the roadmap step checkbox, Progress log with files/decisions/verification, Current position/next up, Design notes if changed, plan status, and `AGENTS.md` architecture map for added/moved/deleted modules/components/styles/scripts. Record supersedes/removals.
13. **Verification.** Run in the worktree: `pnpm check`, `pnpm lint`, `pnpm test`, `pnpm build`; run `pnpm test:e2e` for user-flow/CSS/layout/visual changes; run `pnpm check:prior` if prior/trainer/corpus changed. Report pre-existing lint caveats explicitly (e.g. untracked `TODO.md`), and verify changed files with ESLint/Prettier. Do not claim done with failing gates.
14. **Commits and report.** Use focused Conventional Commits. Do not merge or push. Leave the worktree clean with no scratch/user files. Final report: step done, commits/SHAs, files touched, commands/results, deviations/decisions, remaining issues, worktree path, and not-merged status.

## Failure and escalation rules

- Verify fail → stop; report defects; do not plan or spawn.
- Plan incomplete or Figma facts missing → fresh plan subagent revision; do not open Plannotator until the plan passes local checks.
- Plannotator annotations/answers → apply as a fresh plan revision, revalidate, re-open Plannotator until approved.
- Unmerged prerequisite worktree or stale base → stop and ask user to merge/fix state.
- Ambiguous step/worktree or missing plan → ask with the OpenCode `question` tool.
- No auto-merge, no force push, no destructive git commands.
