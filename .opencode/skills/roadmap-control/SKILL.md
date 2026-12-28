---
name: roadmap-control
description: Supervise an autocolor redesign step or audit redesign documentation. Use for status, planning, handoff, review, implementation-result/worktree inspection, confirmation, and /step-cleanup.
---

# Roadmap control

Act only on a user request or a child result. No timers, unattended advancement, push, force, or history rewriting. Review independently; never edit app code or tests in an implementation worktree. Base: `redesign`. Load `test-authoring` before planning, writing, or reviewing tests, fixtures, or snapshots.

| Request                                  | Action                                                                                                          |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| status / where are we                    | Report step, size, plan, base, active child/worktree, review URL, gate status, next action. Read-only.          |
| `/step-next`                             | Check prerequisites and existing behavior. Plan if needed; otherwise dispatch.                                  |
| plan / handoff a particular step         | Run only that part of `/step-next`.                                                                             |
| `/step-verify` / child finished          | Inspect candidate and focused evidence. Visible: open review. No visible change: gate and auto-confirm on pass. |
| `/step-confirm` / approval after preview | Verify approved candidate, merge and clean up. No preview before visible work waives review or verification.    |
| `/step-cleanup`                          | Follow **Documentation cleanup**. Report candidates; apply only approved items.                                 |

## Before dispatch

Read the active roadmap entry, prerequisites and acceptance criteria. Check main-workspace clean state, base SHA, active worktrees and whether prerequisite commits landed. Never advance past an unconfirmed prerequisite or include dirty user files. Settle unspecified step size before dispatch.

Inspect the likely owner and tests. State the missing user-visible behavior or non-UI outcome. If already covered, show evidence and close as a documented supersession without spawning an implementation child. Do not infer completion from a similar component name.

## Plan and approval

- **S:** acceptance criteria. **M:** inline checkpoints. **L+:** approved `docs/plans/` plan. Resolve scope, interaction, accessibility, persistence and superseded paths before code. Ask blocking questions first. A short Plannotator decision sheet is input, not plan approval.
- Use one read-only `oracle` for a new plan; reuse its session ID for revisions. Give it a reading index: step, template, prior decisions, targeted Figma nodes. Inspect `App` for layout/look and `Animation` only for timing. Gather AutoLayout, gaps, semantics and comments once; revisit only disputed or changed references.
- **Motion:** inspect Figma prototype playback or a frame sequence before implementation. In the existing plan review or inline checkpoints, show the reference and state what moves, what stays still, the midpoint, exit, interruption and the existing app pattern to reuse. Figma layers are not a web implementation mandate. If only endpoints are available or the transition is ambiguous, request a recording or decision before coding.
- Control writes the complete plan per `docs/plans/README.md`. On annotations, the same oracle returns **changed sections only**; apply and validate them in the complete file, never regenerate the whole plan.
- Open the **complete** plan with `plannotator annotate <path> --gate --json`; serve its local port on the tailnet. Record process, log and cleanup under `/tmp/opencode/`; preserve unrelated mappings. Apply annotations and reopen; stop on dismissal or unresolved blockers. Require the review decision or explicit approval of the reviewed version. Stop only the process and mapping started for it, update the plan marker, then await handoff.

## Implementation-session contract

Reference this section by path and heading; **do not paste it into briefs**.

1. Spawn a fresh writable child per step: `designer` for UI, `fixer` for bounded logic. Use native subagents, not handoff sessions. Create a dedicated `step-<id>-<slug>` worktree from the specified committed base; verify the base before edits. Never edit the main checkout or advance a second step.
2. Brief: base SHA, worktree, scope/non-goals, settled decisions, approved plan, owner sources/tests, focused checks and uncertainty. Read the active spec once; consult linked sections only when needed, not unrelated history. Confirm UX; return unresolved decisions to control. Use authoritative colour standards; perform only the plan's targeted Figma audit and report material drift before editing.
3. Run named owner specs: `pnpm exec vitest --run tests/<name>.spec.ts` or `pnpm exec playwright test e2e/<name>.spec.ts`. Load `test-authoring` for test work and name the assertion that would fail without the fix. Broad suites and `pnpm verify` need approval; control owns the review server and final gate. For a suite-only failure, return the focused result, hypothesis and evidence one broader run would collect. Control can run it or approve one diagnostic command; narrow the next check from its output. No retry loops or standing approvals.
4. Optional fixer lanes handle independent simultaneous slices on L+ only. They share the worktree, with exclusive paths, resolved decisions, invariants and a focused check. Every child and lane follows `AGENTS.md` and `test-authoring`. Lanes do not audit Figma, commit, run full gates, edit shared docs/baselines or spawn servers. One named integrator owns shared snapshots, generated outputs and closeout docs; include them when checking cross-step parallelism.
5. Hand off the step, exact child ID, worktree, base/HEAD, visible effects, focused evidence, remaining issues and dirty paths. Keep one recovery note in the control session: feedback, current candidate, next failing check. Leave the plan, shipped-contract updates, roadmap status and dated closeout for confirmation. Missing session: recover the ID once from dispatch; establish worktree state before assigning a replacement.

## Verify and preview

Inspect `git status --short`, base-to-candidate diff and commits. Check scope, preserved invariants, supersedes, test ownership, snapshot intent and docs. No unrelated work, scratch, skipped assertions or secrets. A clean, focused-tested candidate with an intelligible diff is **ready for review**, not a merge PASS. Send defects to the same child; keep its server running during fixes.

For visible changes (interaction, copy, motion or browser output), start or reuse `pnpm dev` in the candidate worktree with native `shell`, `background: true`. Record URL, worktree, shell ID, PID and output path. State the route/state to test, including touch or keyboard when relevant. Wait for explicit approval of what the user saw. For a settled spacing or typography correction, use the same child, worktree and URL: inspect the named node and owner, show the delta. Add no new plan, full Figma pass or full suite between feedback and preview. Escalate new behavior, cross-consumer regressions or changed scope; reopen plan approval only for a material departure.

No visible change: record why no preview is needed; do not ask for UI approval. Docs need applicable formatting, link and scope checks; tooling needs real execution.

For a correction, send the observed defect, owner file or symbol and invariant to the same child. Check that delta and affected consumers independently rather than repeating initial recon. Once it works and its named behavioral check passes, notify the user on the running URL; do not wait for bookkeeping or baseline updates. For motion, show the actual pointer/keyboard sequence through midpoint and exit, including interruption when relevant. After appearance approval, review intentional snapshot diffs and commit baselines separately.

## Final gate and confirm

1. Select the **actual merge candidate** before spending a full run. If base advanced and is not an ancestor of the candidate, integrate it on the step branch (child owns conflicts) or use a dedicated integration worktree. Do not merge untested content into `redesign`. Review the combined diff; obtain fresh UI approval for visible differences. Stop without touching the main workspace if integration is blocked.
2. Before gating, have the same child update shipped contracts and roadmap status and write **one** dated progress entry with decisions and focused evidence. If the step has a plan, verify `git show <full-sha>:docs/plans/<file>.md`, retire it from `HEAD` and replace live references with that pointer. Preserve unique decisions and dirty user-owned plans. If gate repair changes the result, amend that entry; never claim an unrun pass. Batch unrelated workflow changes between landings when practical.
3. Control runs the final `pnpm verify` with the profile required by `AGENTS.md`. Record base, commit and tree SHA, profile, environment, log and outcome. A failure blocks merge: send it to the child, recheck affected behavior and gate the repaired candidate. A focused check, green pre-integration branch, running server or approval is not a merge pass.
4. Reuse a control PASS only for identical contents, scope, inputs and environment. Do not rerun after fast-forwarding that exact tree. Immediately before merge recheck cleanliness, candidate SHA/tree, current base, approval and plan archive/pointer. If base moved, reassess integration. Never bypass failed or pending gates.
5. On confirm only, stop the recorded review process group (`kill -TERM -- -<PID>`) and verify it stopped before removing the worktree. Handle an already-merged step idempotently. Fast-forward `redesign` to the verified candidate (which may contain a normal integration merge). If main is dirty, stash including untracked files **only immediately before landing**, record the stash and restore it with index state afterward. Never stash another branch or the candidate. On stash/restore or merge failure, stop and report; retain unresolved stashes. Never force cleanup.
6. Remove only the merged step worktree and branch. Report merged SHA, gate results, server/cleanup, stash status, archived plan pointer if any, and next step title, size, scope and plan state. Wait for `/step-next`. No visible UI auto-merges; verified non-UI work may auto-confirm.

Confirmation report: gate manifest/outcome; feedback-to-preview time per correction; broad-suite starts (diagnostics versus final gates, by candidate); input and cache-read tokens separately when available. Separate user wait from agent/tool time; mark unavailable measurements rather than estimate. Use session timestamps and existing evidence, with no new telemetry or post-gate docs commit.

## Documentation cleanup

The first run is read-only. A scope such as `history` narrows it. Report in chat; do not create an audit file, dispatch a step or use non-UI auto-confirm.

1. **Inventory.** Record HEAD, staged, unstaged, untracked and overlapping-worktree state first. Inspect tracked workflow Markdown: `REDESIGN_ROADMAP.md`, `docs/{plans,history,reference}/`, `AGENTS.md`, relevant commands and skills. Exclude code, tests, snapshots, runtime/config, generated reports, `TODO.md`, `.idea/` and user media. Skip dirty files and documents under active step work. Keep planning/review instructions out of root `README.md`.
2. **Find the owner.** Start with headings, sizes and references; read candidate sections and proposed replacements. Reduce completed roadmap entries to outcomes and links. Keep shipped contracts in the behavior reference, dated evidence in the progress log, and workflow rules in their owning skill/guide. Preserve unresolved decisions, manual checks, approval and supersession history, and the focused-check/final-gate distinction. Flag contradictions; do not silently resolve them.
3. **Default to Git-only archives.** Compare dated snapshots, log and completed plans, checking local Markdown links, backticked paths, anchors, step references, partial supersessions, unresolved decisions and manual checks. Pending plan paths may not exist; a partial supersession does not retire a whole plan. Retire redundant snapshots and finished plans from `HEAD` by default when exact contents are retrievable at an immutable `commit:path` (full SHA, not branch or relative revision). Move unique needed facts to live docs and leave a dated pointer plus relevant implementation commits. Keep a working-tree copy only if actively read, needed for a browsable link, or required in shallow/exported checkouts; state why. Keep files without evidence or a safe pointer.
4. **Return a numbered decision list and stop.** For each candidate: `path/section → action (trim, retire, keep, defer) → surviving owner or commit:path → what would be lost`, with evidence. Size or age alone is not evidence. Do not create an audit file. Report active-doc savings separately from archive bytes removed.
5. **Apply only explicitly approved items.** Recheck baseline and worktree overlap first; return candidates changed since the report for review. Preserve every unchecked and on-hold roadmap entry **byte-for-byte**, including phase headings, entry order, plan paths, tests and acceptance text. Compare against the checkout immediately before applying, not an old archive. Skip dirty files and active-step documents. Verify protected blocks are unchanged, the diff is limited to approved paths/sections, live links and anchors resolve, and historical pointers retrieve the originals. Report removals, active-doc savings, archive bytes removed and deferred items.
