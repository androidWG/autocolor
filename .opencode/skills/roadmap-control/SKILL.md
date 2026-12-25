---
name: roadmap-control
description: Control-session workflow for autocolor redesign steps. Use when the user says an implementation agent is done, asks to verify agent work or a worktree, asks what's next, asks to confirm a reviewed worktree, or asks to plan, handoff, or advance a step in REDESIGN_ROADMAP.md. Verifies completed work, runs the plan gate with Plannotator, spawns implementation subagents, runs dev-server review, and merges only after explicit confirmation.
---

# Roadmap control

Control-session workflow for `REDESIGN_ROADMAP.md`. This skill is passive: it runs only when the user invokes `/step-verify`, `/step-next`, `/step-confirm`, or asks in natural language, or when an implementation subagent spawned by this control session returns a completion result. It is not unattended automation or scheduled background work.

The control session never implements features. It verifies completed work, prepares plans, gates plan approval through Plannotator, spawns implementation subagents, runs dev-server review, and merges/removes a worktree only after explicit user confirmation. Every implementation step uses a dedicated worktree.

## Hard invariants

- Never edit source files, tests, config, or git history in another agent's worktree. Verification is read-only for source and git history.
- Control may merge or remove a worktree only after explicit `/step-confirm` or explicit user approval, and only after re-checking the verified SHA, cleanliness, and base branch. Exception: when verification PASSES and the step has no visible UI changes, control automatically runs confirm mode and merges without waiting for `/step-confirm`. Never push and never force a merge.
- Never claim verification passed without running the required gates in the worktree.
- Never skip verification of a newer worktree and move to the next step.
- Never spawn an implementation subagent for an L/XL step whose plan is missing or unapproved.
- Spawn a fresh `oracle` subagent for each new plan. Reuse that same plan `oracle` session (pass its `sessionID`) for plan revisions after validation gaps or Plannotator annotations; do not spawn a fresh oracle for the review loop. Start a fresh oracle only for a new plan/step.
- Every implementation step (S/M/L/XL) gets a fresh implementation subagent and its own worktree. Reuse that implementation child only for fixes to that same step. Fixer lanes are internal to that implementation child, share the same worktree, and never replace the single step worktree.
- Never rely on an agent's “done” claim. Inspect commits, file edits, docs, and gate output.
- Never touch user-owned files: `TODO.md`, `.idea/`, or user screenshots/videos. Exception: during confirm mode, the main `redesign` workspace changes may be temporarily stashed and restored as specified below.
- Never mark a plan approved based on prose or a chat summary. Approval comes from Plannotator (`approved` decision) or the user explicitly answering in chat after review.
- Never treat an implementation report, passing tests, or a running dev server as user confirmation. Merge only on `/step-confirm` or explicit user approval after dev-server review. For steps with no visible UI changes, verification PASS is the gate and triggers automatic confirm without waiting for `/step-confirm`.
- After verification, always include the next roadmap step's size (`S`/`M`/`L`/`XL`) whenever mentioning the next step; never give only its id or title.
- Skip starting the review dev server for steps with no visible UI changes at all (pure logic, colour math, data, tests, docs, tooling). Show how that was determined in the verification report. On PASS, automatically proceed with confirm mode instead of waiting for `/step-confirm`.
- The control session uses the native `shell` tool with `background: true` for the review dev server. Stop that server only during confirm mode; never stop it during verification or fix cycles. Stop it by process group using the recorded PID.
- If verification fails, do not start the dev server, plan the next step, or merge. Send defects back to the implementation subagent and re-verify after fixes.
- `/step-next` spawns the implementation subagent directly. Do not add a second prompt-preview confirmation and do not use `handoff_session`.

## Skill modes

Triggered by the user or an implementation completion:

- `/step-verify` or “agent is done”: **verify** current agent work. On PASS with visible UI changes, start the background dev server and wait for user review. On PASS with no visible UI changes, skip the server and automatically run confirm mode. On fail, send defects back to the same implementation subagent.
- `/step-next` or “what's next” / “handoff <step>”: **next**; run status and the next required action: plan gate, or spawn implementation subagent when ready.
- `/step-confirm` or explicit approval (“looks good”, “merge it”) after dev-server review: **confirm**; stop server, re-check, merge into `redesign` (fast-forward, or normal merge commit automatically if needed), remove worktree and its branch. Also triggered automatically from verify PASS for steps with no visible UI changes.
- “where are we” / “status”: **status**, read-only.
- “plan <step>”: run plan mode only.
- “handoff <step>”: run handoff mode only.

The modes below are steps inside this skill, not background jobs.

## Common context

Read before acting:

- `AGENTS.md` for project rules, safety, TDD, styling, testing, commits.
- `.opencode/skills/test-authoring/SKILL.md` before writing or reviewing tests.
- `REDESIGN_ROADMAP.md` for completed steps, current step, next step, step size, plan status, design notes, progress log, supersedes rule.
- `docs/plans/README.md` and the referenced plan file when one exists.
- `docs/history/progress-log.md` and historical plans when details about completed work are missing.

Base branch is `redesign` unless the roadmap says otherwise.

### Roadmap state check

Before planning or spawning the next implementation subagent:

1. Run `git status --short` in the main workspace. Note uncommitted user files or docs changes; do not include them blindly in a worktree branch.
2. Run `tools.opencode.worktree_list` (or the equivalent worktree tool) to find active worktrees.
3. If a verified worktree for the prerequisite step is still unmerged or unconfirmed, stop. Wait for `/step-confirm`; a new worktree branches from committed `redesign`, and unmerged worktree commits are not present there.
4. If the roadmap on `redesign` still shows the previous step unchecked while the only update is in an unmerged worktree, say so instead of planning against stale files.
5. If the prerequisite commit is missing from the base commit, do not spawn a plan or implementation subagent.

## Mode: status

Read-only. Report:

- Roadmap current step and next unchecked step, with step id and title.
- Size (`S`, `M`, `L`, `XL`) and plan marker (`pending`, `written`, `in progress`, `done`, or no plan needed).
- Relevant plan path and whether the file exists.
- Active implementation child/worktree with directory, branch/HEAD, and whether it is merged.
- Active review dev server: shell ID, PID, worktree, and whether running.
- Main workspace dirty files relevant to the loop.
- Whether the next action is verify, plan/Plannotator, dev-server review (when the step has visible UI changes), confirm, or handoff.

Do not edit files, stop servers, or spawn agents in status mode.

## Mode: verify

Goal: independently verify an implementation subagent's worktree against the requested step, plan (if any), roadmap, and `AGENTS.md`. Verification runs automatically when a spawned implementation subagent returns idle, or manually via `/step-verify`.

### 1. Find the worktree

1. List worktrees with `tools.opencode.worktree_list`.
2. Prefer an explicit step/worktree requested by the user, or the completion result's step/worktree.
3. Otherwise match the worktree name or branch to the current in-progress step. If several worktrees could match, ask the user with the OpenCode `question` tool.
4. Do not assume a worktree is finished because a session exists. Check its git state.

### 2. Inspect actual work

Run read-only commands in the worktree directory:

```sh
git -C <worktree> status --short
git -C <worktree> log --oneline -n 30
git -C <worktree> diff --stat <base>...HEAD
```

Choose the base from the step creation commit or merge-base with `redesign`. Inspect the actual diff, not just the commit messages. Record the verified HEAD SHA.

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
- Test edits follow the `test-authoring` skill: each regression is named, the claim has one owning layer (or a justified cross-boundary failure), change and preservation are paired, boundaries are seeded from schema-complete state, promised input paths are exercised, assertions target observable outcomes, and waits are deterministic.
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

- Step/worktree path/branch and commits reviewed, including verified HEAD SHA.
- PASS or FAIL.
- Defects with exact file paths/lines and expected fix where clear.
- Commands run and results (`pnpm check`, lint caveat if any, test counts, build, E2E).
- Scope/docs/supersedes findings.
- Worktree cleanliness and whether it is merged.
- Review dev-server status and shell ID/PID/output path when started, or that it was skipped because the step has no visible UI changes (state the evidence).
- Next roadmap step with its size (`S`/`M`/`L`/`XL`) and plan state once this step is confirmed. Whenever mentioning the next step after verification, always include its size.

On FAIL:

- Do not start a dev server, do not plan the next step, and do not merge.
- If the implementation child session is known, send the defects back to that same subagent session (`subagent` with its `sessionID`) with exact files/lines and expected fixes, then wait for its next completion and re-verify. If no child session exists or the defect needs a plan/UX decision, stop and report.

On PASS:

- Decide whether the step has any visible UI change at all (layout, markup, styling, visible copy, interactions, motion, theme, or browser-observable output). Pure logic, colour math, data, tests, docs, and tooling with no user-visible effect count as no visible UI change.
- If there are visible UI changes, start the review dev server in the verified worktree using the native OpenCode `shell` tool with `background: true`:

  ```sh
  cd <absolute-worktree-path> && pnpm dev
  ```

  Record the returned `shellID`, `PID`, and output path. Do not manually redirect output, parse ports, or write a ready-to-paste command; the user can check the dev server themselves.

- Report PASS, verified SHA, gate results, and either that the dev server is running with its PID/shell ID, or that no visible UI changes exist and the dev server was skipped.
- With visible UI changes: wait for the user's review and `/step-confirm`. Do not auto-confirm, plan the next step, or merge yet.
- With no visible UI changes: immediately proceed to **confirm** mode automatically after reporting PASS. Do not wait for `/step-confirm`; merge/cleanup only if the confirm re-checks still pass, then report the merged SHA, cleanup result, and the next step's full-scope overview.
- Do not stop the server during review/fix cycles.
- If the user rejects or sends feedback, forward it to the same implementation child session, keep the server running (if one was started), and re-verify after the child finishes. Do not stop the server for fixes. If a review server for this worktree is already running after a fix cycle, reuse it; do not start a duplicate.
- If the next step is L/XL with `Plan: pending`, do not run plan mode yet; ensure this worktree is confirmed/merged first (automatically for no-UI steps), then wait for `/step-next` to plan.

## Mode: plan

Only for L/XL steps with a pending plan. Produce `docs/plans/<step>-<slug>.md`; follow the exact path recorded in the roadmap marker. A read-only `oracle` subagent drafts the plan content; the control session writes or updates only that plan file.

### 1. Spawn a fresh plan subagent

Spawn a fresh `oracle` subagent for the initial plan of a step (`subagent` with `agent: oracle`). Reuse that same `oracle` session for plan revisions during the Plannotator review loop; do not spawn a new oracle for each revision.

Give the subagent:

- Repo path, branch, base HEAD commit, dirty state, and rule that this is docs-only work.
- `AGENTS.md`, `REDESIGN_ROADMAP.md` (full relevant phase/step, design notes, active decisions, supersedes rule, implementation plan rules), `docs/plans/README.md`.
- The exact step text and acceptance criteria.
- Related prior plan(s) and completed-step notes.
- Figma node/frame references from the roadmap.
- The plan template and all required sections.
- Rule: inspect only the current Figma `App` nodes/states/components/comments needed for the step on a new plan, or when feedback challenges its audit facts. On annotation revisions, the existing `oracle` reopens only affected nodes/states/comments unless annotations question earlier facts. Never use the `Animation` page for layout, look, or geometry; it is timing/easing reference only.
- Rule: put every blocking UX/design/semantics question in the plan document using Plannotator question blocks (`:::question`, `:::question-multi`, `:::question-text`) with a `Recommended:` choice where appropriate. Do not move blocking questions only into chat.
- Rule: load the `test-authoring` skill. Make the verification matrix and test plan layer-owned: name the regression each test must catch, pair change with preservation, seed boundary states with schema-complete fixtures, exercise promised input methods, assert observable outcomes, and use deterministic waits. Avoid duplicate claims across layers unless the boundary creates a distinct failure. Do not plan tests for on-hold or unimplemented features.
- Rule: decision-complete, not code-complete. Resolve unknowns and Figma facts, state/schema/persistence contract, component props/seams, locale keys (en/pt/fr with matching parameter names), supersedes/delete-after table, 2–4 runnable slices with checkpoints, verification matrix, and risks/open questions.
- Rule: `oracle` is read-only and cannot edit files. Return the complete plan markdown in the final response. Do not edit, create, or commit files.

### 2. Write and validate the returned plan

Write the subagent's returned plan markdown to the exact plan path using a native file tool. The control session may edit only that plan document; never edit source files, tests, config, or roadmap markers in this step.

Before opening Plannotator:

- Plan file exists at the expected path and is non-empty.
- Required sections are present and match `docs/plans/README.md`.
- It is decision-complete, not a vague sketch; slices are runnable and have checkpoints; verification names exact commands/specs.
- Test plans follow `test-authoring`: named regressions, owning layers, change-and-preservation assertions, boundary seeds, real input paths, observable outcomes, deterministic waits, and no tests for unbuilt features.
- Supersedes/delete-after table is present when anything is added/replaced.
- Figma audit facts, AutoLayout/flex structure, node refs, and comments are recorded; no Animation-page layout claims.
- Open UX questions are in Plannotator question blocks, not only prose.
- No source files were modified by the plan subagent.

If incomplete, send the concrete gaps to the existing `oracle` session, write its returned revision, and revalidate. Do not open implementation.

### 3. Plannotator gate

Always review the plan with Plannotator. Start the gate as a managed background shell so it stays alive while the user reviews (use the `plannotator` tool only if it exposes the local port; otherwise use the CLI):

```sh
plannotator annotate docs/plans/<step>-<slug>.md --gate --json
```

Keep the Plannotator shell running in the background; do not stop it while waiting. Read the local URL/port that Plannotator prints; use that exact port, never a guessed one. Expose the review page over the tailnet:

```sh
tailscale serve --bg --https=443 http://127.0.0.1:<port>
```

Keep the tailscale serve mapping active for the whole review loop. Wait for the reviewer decision; use a long timeout or managed background process with logs under `/tmp/opencode/`, and clean up the Plannotator shell afterward. Do not scrape the browser UI. Parse the JSON decision, not prose text.

- `approved`: plan is approved. Proceed to update the roadmap marker.
- `annotated` / feedback: send all annotations and question answers to the existing `oracle` session (same `sessionID`). It reopens only affected Figma nodes unless feedback challenges earlier audit facts. Write its returned revision to the plan document, revalidate the plan, then open Plannotator again. If the restarted Plannotator reports a different port, update the tailscale serve target to that port. Repeat until `approved`. Only tiny mechanical doc fixes may be applied directly by the control session.
- `dismissed` / no approval / unanswered blocking questions: stop and report. Do not hand off.

When the plan review is finished (`approved`, `dismissed`, or stopped), stop the tailscale serve mapping you started (`tailscale serve reset`, or remove only the 443 mapping if other mappings exist) and clean up the Plannotator background shell. Do this before updating the roadmap marker and ending the turn.

When the plan is approved, update `REDESIGN_ROADMAP.md`:

- change the step marker from `Plan: pending` to `Plan: written — docs/plans/<step>-<slug>.md`;
- keep the pending-plans/current-position pointers accurate.

Do not implement the step yourself. Leave the spawn for `/step-next` or an explicit handoff request.

## Mode: handoff

Goal: spawn the next implementation subagent directly. No prompt-preview confirmation. Handoff occurs only when:

- the step is S/M with no plan required, or
- the step is L/XL and its plan is approved (`Plan: written` or later), and
- the previous step is verified and confirmed/merged (no unmerged prerequisite worktree), and
- the base branch contains all prerequisite commits.

Every implementation step (S/M/L/XL) creates its own worktree through the implementation subagent.

### 1. Prepare the prompt

Build a complete self-contained prompt from the roadmap and plan:

- Subagent description: `Step <id>` or `<Step id> — <title>`.
- Repo path, branch, base HEAD commit, and prerequisite step status.
- Worktree name: `step-<id>-<slug>`.
- Exact step scope, non-goals, plan path, supersedes/delete-after rows, locale/state/test requirements, acceptance criteria.
- Implementation-session contract (below), including Figma audit ownership: approved L/XL plans own the targeted Figma audit; parent checks referenced nodes only.
- Primary file paths (3–6 starting files): `AGENTS.md`, exact roadmap step, plan file if present, primary source/test files for the step. List secondary paths with one-line descriptions instead of attaching everything. The `subagent` tool has no file-attachment argument, so pass this reading index and instruct the child not to reread unrelated roadmap phases or history.

### 2. Spawn

Use the native `subagent` tool with a fresh child session per step and a writable implementation agent:

- `designer` for UI/UX, layout, styling, and component work.
- `fixer` for bounded logic, tests, and mechanical multi-file changes.
- Never use read-only agents (`oracle`, `explorer`, `librarian`, etc.) for implementation.

Spawn directly when handoff is due from `/step-next`, `/step-verify` (when continuing), or an explicit handoff request. Do not use `tools.handoff_session` or the `opencode-handoff` plugin, and do not add a second prompt-preview confirmation.

The subagent call returns immediately with its `sessionID`; end the turn and wait for its `<background-result>`. When that completion arrives, automatically run **verify** mode on its worktree. Reuse that same child `sessionID` for verification defects or user feedback; spawn a fresh child only when starting a new step.

On L/XL steps, the implementation parent may run internal `fixer` lanes in its existing worktree per the contract. Control still spawns only the parent and verifies its one worktree; never spawn a lane from control.

Do not merge or delete worktrees as part of handoff.

## Mode: confirm

Goal: complete the review gate for a verified worktree. Trigger from `/step-confirm`, explicit user approval after the dev-server checkpoint, or automatically from verify PASS when the step has no visible UI changes.

### 1. Handle early or already-complete cases

- If verification has not passed yet, or the step has visible UI changes and the dev server has not been started, ask the user with the OpenCode `question` tool to confirm whether to proceed with the merge despite the pending verification/dev-server gate. Without explicit confirmation, stop.
- If the step has no visible UI changes and verification passed, the missing dev server is expected; proceed without asking (this includes automatic confirm from verify PASS).
- If the worktree is already merged into `redesign`: stop the review dev server if it is running, then remove the existing worktree (and its branch if present); do not merge again.
- If no dev server is running (including an intentional skip for no visible UI changes): ignore that and proceed with the merge/deletion.

### 2. Re-check before touching git

- Identify the worktree and its verified HEAD SHA. If verification never ran and the user explicitly confirmed the early-merge override, treat the current clean HEAD as the explicit merge target.
- Check the worktree is clean.
- Check the main workspace is on `redesign`; never stash another branch. If it has uncommitted changes, temporarily stash them including untracked files with `git stash push --include-untracked -m "roadmap-control confirm <step>"`. Confirm the stash was created, record it, and stop before merging if stashing fails. Stash only the main `redesign` workspace, never the verified worktree.
- Check `redesign` is still at the verified worktree base. If `redesign` has advanced and fast-forward is impossible, keep the stash and automatically try a normal merge commit without asking for approval. If that merge succeeds, continue cleanup. If it conflicts, fails, or is blocked, stop and report; do not force or rewrite history, and leave the stash intact.
- If the worktree is dirty, was modified after the verified SHA, or cannot be merged safely, restore any stash and stop; never force removal or merge.

### 3. Stop the review dev server

- Stop the native background shell job using its recorded PID and process group:

  ```sh
  kill -TERM -- -<PID>
  ```

  Parent-only kill can orphan Vite/pnpm children; use the negative process-group ID. If stopping fails, report it and ask the user to stop the job in the OpenCode UI before deleting the worktree.

- Stop the server only here. Do not stop it on verification, feedback, or fix cycles.

### 4. Merge and clean up

- Default merge is fast-forward into `redesign` from the verified worktree HEAD; no push.
- If fast-forward is impossible, perform a normal merge commit automatically without asking for approval. Never force or rewrite history.
- If the merge conflicts, fails, or is blocked, stop and report; do not resolve by force. Leave the stash intact for the user and report that it was not restored.
- Remove the worktree with the native `tools.opencode.worktree_remove` without `force`.
- Delete the worktree-local branch if one exists; never delete `redesign`.
- Restore the main-workspace stash with `git stash pop` after the merge and cleanup succeed. If restoring conflicts, stop and report, do not drop the stash, and never force; report both the merged SHA and the unresolved stash.
- Report the merged commit SHA, stash restoration result (including no stash needed), server stop result, worktree removal, and that nothing was pushed.
- Immediately after, read the next roadmap step and report its full-scope overview: its id, title, and size (`S`/`M`/`L`/`XL`), plan state, plus what it adds, changes, and removes. Describe behavior and UI outcomes, not specific files.
- Wait for `/step-next` before advancing the roadmap or starting the next step.

## Implementation-session contract

Include this contract in every implementation subagent prompt. It is the implementation child's obligations, not the control session's.

1. **Worktree first.** Create a fresh dedicated worktree with the native `tools.opencode.worktree_create` tool before editing source for every step (S/M/L/XL). Work only there. Leave the main workspace and other worktrees untouched. Name it `step-<id>-<slug>` and report its path.
2. **Read only needed context.** Read `AGENTS.md`, the exact roadmap step plus relevant phase/design notes, the approved plan if L/XL, and only relevant progress entries. Do not reread unrelated roadmap phases or full history. Follow all AGENTS rules.
3. **Targeted Figma inspection.** Inspect only the current Figma `App` nodes/states/components/comments needed for the step. For L/XL with an approved plan, the plan owns that targeted audit: check only its referenced nodes/states and recorded AutoLayout/flex facts. For S/M or missing plan facts, inspect just the nodes needed to implement the step. Never use the `Animation` page as a source of truth for layout, geometry, styling, or look; it is timing/easing reference only. Read gaps, padding, and component semantics; never copy absolute coordinates as layout. If required plan facts are missing or current Figma conflicts with the plan or changed design scope, stop and report to control before editing.
4. **Research standards.** For WCAG/APCA/CIEDE2000/colour-space/CMYK/CVD or other colour standards, research authoritative sources. Do not implement formulas from memory. Record sources and formulas in docs/tests where relevant; do not re-test Culori's own colour science.
5. **Strict scope.** Implement only the named step. Do not start the next step or do adjacent cleanup even if it looks obvious. If the step is already done, report that instead of inventing changes. Stop and report once the step is complete.
6. **Plan adherence.** Follow the approved plan's slices and checkpoints in order. If implementation needs to deviate from the plan, stop and report the proposed deviation to control before editing; control handles user approval and Plannotator re-approval, then updates the plan.
7. **No regressions.** Preserve pre-existing rendered behavior, motion, geometry, icons, labels, and motion timings unless the step explicitly changes them. Check both app themes, overlay tones, light/dark swatches, and reduced motion where relevant.
8. **Questions.** Return blocking UX/implementation questions to control before guessing. In Plannotator plan text use `:::question`/`:::question-multi`/`:::question-text` blocks. Do not silently choose.
9. **TDD and tests.** Load and follow the `test-authoring` skill. Write failing pure-logic tests first for colour math, stats, operations, state, shortcuts, contrast, simulation, tweaks, shades, and similar. Name the regression before writing each test; if a no-op implementation would pass, fix the test design. Put each claim in one owning layer and repeat it only where crossing a boundary adds a distinct failure. Pair change with preservation, seed nearest boundary states with schema-complete fixtures, use the promised input method, assert observable outcomes, and wait deterministically without fixed sleeps. Tests are the source of truth: never edit, weaken, skip, or delete a passing-feedback test to match broken code. Test project rules, not Culori internals. Add component/browser/E2E/visual coverage required by the step; do not invent tests for on-hold features. Review intentional snapshot diffs; commit snapshot updates separately from behavior changes.
10. **Tools and safety.** Use native OpenCode file/search tools (`read`, `grep`, `glob`, `edit`, `write`, `patch`) for inspection and edits. Shell is for deterministic verification, builds, tests, and git. Keep scratch logs/scripts under `/tmp/opencode/`, never in tracked test trees. Never bypass git state, never touch `.env*`/secrets/user files, never weaken gates.
11. **Fixer lanes (L/XL only).** The parent implementation child may delegate bounded slices to fresh `fixer` subagents only on L/XL steps. Delegate only concurrent, disjoint slices where the parent works on another slice or multiple fixers run at once. If slices are sequential, coupled, or only one exists, parent does the work directly; never spawn a lane merely to hand off work. Lanes work in the parent's existing step worktree with disjoint file ownership; never create per-lane worktrees or branches. Before spawning a lane, parent resolves ambiguities/contradictions and gives a very specific brief: owned files, exact symbols/types/data shapes/CSS/token/message keys, behavior and edge cases, invariants/non-goals, tests, and focused commands. The brief must not be "figure it out from the plan/code"; partial snippets are fine where useful, but broad research assignments are not. Fixers must not commit, change git state, edit roadmap/docs/plan/lockfiles/dependencies, run full gates, or start a dev server; they edit only assigned files and run focused tests for the slice. If code or plan contradicts the brief, fixer stops and reports file/line conflict instead of guessing or redesigning. Fixer lanes never audit Figma or reread roadmap/history; parent supplies resolved Figma facts and context. Parent waits for lanes, integrates, resolves overlaps, runs full required gates, commits, updates docs, and reports. Control still spawns only the parent, verifies one worktree, reviews one dev server, and merges one branch.
12. **Feedback loop.** If a Plannotator review was part of this work, implement all annotations and answers, then re-open Plannotator review and wait for approval before declaring done. If control sends verification or user-review feedback, address it in this same child session, update commits and docs, re-run gates, and report back. Do not skip re-review.
13. **Roadmap/docs closeout.** In the worktree, update the roadmap step checkbox, Progress log with files/decisions/verification, Current position/next up, Design notes if changed, plan status, and `AGENTS.md` architecture map for added/moved/deleted modules/components/styles/scripts. Record supersedes/removals.
14. **Verification cadence.** During edits and lane integration, run focused tests/checks for touched areas. Once the parent considers the step done, run the full required gates once in the worktree before reporting: `pnpm check`, `pnpm lint`, `pnpm test`, `pnpm build`; run `pnpm test:e2e` for user-flow/CSS/layout/visual changes; run `pnpm check:prior` if prior/trainer/corpus changed. Report pre-existing lint caveats explicitly (e.g. untracked `TODO.md`), and verify changed files with ESLint/Prettier. Control independently reruns required gates; do not treat parent logs as verification. Do not claim done with failing gates.
15. **Commits and report.** Use focused Conventional Commits. Do not merge, push, remove the worktree, or start a dev server. Leave the worktree clean with no scratch/user files. Final report: step done, commits/SHAs, files touched, commands/results, deviations/decisions, remaining issues, worktree path, blocking questions, whether the step has any visible UI changes, and not-merged status.

## Failure and escalation rules

- Verify fail → send defects to the same implementation child session; do not start dev server, plan next step, or merge; re-verify after the child fixes.
- User rejects dev-server review → do not stop the server here; send feedback to the same child, keep the server running, and re-verify after fixes.
- Plan incomplete or Figma facts missing → send a revision request to the existing plan oracle session; do not open Plannotator until the plan passes local checks.
- Plan review loop → reuse the existing oracle session for annotations/answers; revalidate and re-open Plannotator until approved. Stop tailscale serve when the review finishes.
- Unmerged/unconfirmed prerequisite worktree or stale base → stop; wait for confirmation (or the automatic confirm after verify PASS on a no-UI step) or ask the user to fix state.
- `redesign` advanced before confirm → attempt a normal merge commit automatically (keep stash); never force. Stop and report only if the merge conflicts, fails, or is blocked.
- Worktree already merged → stop dev server if running and remove worktree only.
- Main `redesign` stash fails → stop before merge and report; never merge with an unrecorded dirty workspace.
- Stash pop conflicts after merge → stop and report; leave the stash intact, never force restore or drop it.
- Dev server not running on confirm → ignore and proceed with merge/deletion.
- Step has no visible UI changes → verification skips starting the dev server; on PASS it automatically runs confirm mode and merges without waiting for `/step-confirm`. Confirm does not treat the absent server as a pending gate. Visible UI changes still require user review and `/step-confirm`.
- Dev-server process-group stop fails → ask user to stop it in OpenCode UI before removing worktree.
- Ambiguous step/worktree or missing plan → ask with the OpenCode `question` tool.
- No auto-merge, no force push, no force worktree removal, no destructive git commands.
