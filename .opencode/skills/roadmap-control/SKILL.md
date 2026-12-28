---
name: roadmap-control
description: Supervise an autocolor redesign step or audit redesign documentation. Use for status, planning, handoff, review of an implementation result or worktree, confirmation, and /step-cleanup.
---

# Roadmap control

Act on a user request or a result from this control session's child. No timers, unattended advancement, push, force, or history rewriting. Control reviews independently; it never edits application code or tests in an implementation worktree. The default base is `redesign`.

| Request                                           | Action                                                                                                                                     |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| status / where are we                             | Report step, size, plan, base, active child/worktree, review URL, gate status and next action. Read-only.                                  |
| `/step-next`                                      | Check prerequisites and missing behavior. Plan if required; otherwise dispatch.                                                            |
| plan / handoff a particular step                  | Run only that part of `/step-next`.                                                                                                        |
| `/step-verify` / child finished                   | Inspect the candidate and focused evidence. Visible: open review. No visible effect: run the final gate and confirm automatically on pass. |
| `/step-confirm` / explicit approval after preview | Verify the approved candidate, then merge and clean up. A request before a visible review does not waive review or verification.           |
| `/step-cleanup`                                   | Follow **Documentation cleanup**. Report candidates in chat; apply only explicitly approved items.                                         |

## Before dispatch

Read the active roadmap entry, its prerequisites and acceptance criteria. Check main workspace status, base SHA, active worktrees, and whether the prerequisite commits have landed. Do not advance past an unconfirmed prerequisite or incorporate dirty user files. Report actual step sizes; if unspecified, settle the size before dispatch.

Inspect the likely existing owner and its tests. Name the missing user-visible behavior (or missing non-UI outcome). If the work is already covered, show the evidence and close it as a documented supersession without spawning an implementation child. Do not infer completion from a similar component name.

## Plan and approval

- S: acceptance criteria. M: inline checkpoints. L and larger: approved `docs/plans/` plan. Decisions about scope, interaction, accessibility, persistence and superseded paths come before code. Ask blocking questions before drafting a long plan. For a plan review, a short decision sheet with Plannotator question blocks is enough for the first round; answers are inputs, not approval of an unwritten plan.
- Use one read-only `oracle` for a new plan; reuse its exact session ID for revisions. Give it a reading index (step, template, relevant prior decisions, targeted Figma nodes). Inspect `App` for design and `Animation` only for timing. Gather AutoLayout, gaps, semantics and comments once; revisit only disputed or changed references.
- Control writes the initial decision-complete plan. Follow `docs/plans/README.md`: resolved decisions, contracts, supersedes, slices, owned tests, risks. Ask the same oracle for **changed sections only** on revision. Apply and validate those sections in the complete file. Do not regenerate the whole plan for an annotation.
- Open the **complete** plan in Plannotator (`plannotator annotate <path> --gate --json`); serve its reported local port on the tailnet for the review. Record managed process, log and cleanup under `/tmp/opencode/`. Preserve unrelated serve mappings. On annotations incorporate answers and reopen; on dismissal or unresolved blockers stop. Require approval of the resulting plan via the review decision or explicit user approval of that reviewed version. Clean up the shell and only the mapping started for it. Update the plan marker after approval; wait for handoff.

## Implementation-session contract

Reference this section by path and heading; **do not paste it into briefs**.

1. For each implementation step, spawn a fresh writable child (`designer` for UI, `fixer` for bounded logic). Use native subagents, not handoff sessions. The child creates a dedicated `step-<id>-<slug>` worktree from the specified committed base. Verify the base before edits. Never work in the main checkout or advance a second step.
2. The brief supplies base SHA, worktree name, scope/non-goals, settled decisions, approved plan path, primary source/tests, focused checks, and any remaining uncertainty. Read the complete active spec once; consult linked feature sections only when needed. Do not attach or reread unrelated history. Confirm the intended UX; return unresolved decisions to control. Research authoritative sources for colour standards. Use the plan's targeted Figma audit; report material drift before editing.
3. Follow `AGENTS.md` and `test-authoring`. Preserve existing behavior outside scope. Run the owning specs and relevant checks; report failures and assumptions. Do not run the final gate or start the review server. Commit intentional snapshot changes separately after reviewing the diffs.
4. Optional fixer lanes are for independent, simultaneous slices on L or larger only. Give each lane exclusive paths, resolved decisions, invariants and a focused check in the **same worktree**. Lanes do not audit Figma, commit, run full gates, edit shared docs/baselines or spawn servers. One named integrator owns shared snapshots, generated outputs and closeout docs; include them when checking whether two steps can run in parallel.
5. The child integrates its work, commits focused changes, and returns step, exact session ID, base and HEAD, worktree, visible effects, focused evidence, remaining issues and dirty files. Update the active status and link one dated closeout entry, without claiming unrun merge gates. Keep one short recovery note in the control session: child ID, worktree, base/HEAD, completed slice, dirty paths and next failing check. On a missing session recover its ID once from the original dispatch. Never retry an unchanged invalid ID; if the session cannot resume, establish its worktree state before assigning a replacement.

## Verify and preview

Inspect `git status --short`, base-to-candidate diff and commits. Check actual behavior against scope, preserved invariants, supersedes, test ownership, snapshot intent, and doc changes. No unrelated work, scratch, skipped assertions or secrets. A clean, focused-tested candidate with an intelligible diff can be **ready for review**; this is not a merge PASS. Send concrete defects to the same child. Leave its server running during fixes.

For visible changes (including interaction, copy, motion or browser output), start or reuse one review server in the candidate worktree with native `shell`, `background: true`, `pnpm dev`. Record URL, worktree, shell ID, PID and output path. Show the route/state and what to try, including touch or keyboard when that is the risk. Wait for explicit approval of what the user saw. For a settled spacing or typography correction, use this same child, worktree and URL: inspect the named node, check the owner, show the delta. No new plan, full Figma pass, or full suite between feedback and preview. Escalate new behavior, cross-consumer regressions or changed scope; reopen plan approval only for a material departure from an approved plan.

For no visible change, record why a preview is unnecessary. Do not ask for UI approval. Docs-only work needs applicable formatting, links and scope checks; tooling changes need real execution.

## Final gate and confirm

1. Select the **actual merge candidate** before spending a full run. If base has advanced and is not an ancestor of the candidate, integrate the current base on the step branch (child owns integration and conflict resolution), or use a dedicated integration worktree for grouped changes. Do not merge untested content into `redesign`. Review the combined diff; obtain fresh UI approval for any visible difference. If integration is blocked, stop without touching the main workspace.
2. Control owns the final `pnpm verify` run. Select the applicable profile in `AGENTS.md`; record base, commit and Git tree SHA, profile, environment, log and outcome. A failure blocks merge. Send it to the child; recheck affected behavior and run the gate on the repaired candidate. A focused check, green branch before conflict resolution, running server or approval alone is never a merge pass.
3. Reuse an existing control PASS only for identical candidate contents, gate scope, inputs and environment. Do not repeat a suite after a fast-forward of that tree. Recheck worktree cleanliness, candidate SHA/tree, current base and approval immediately before merge. If the base changes again, reassess integration. Never bypass failed or pending gates.
4. On confirm only, stop the recorded review process group (`kill -TERM -- -<PID>`); verify it stopped before removing the worktree. Handle an already-merged step idempotently. Merge by fast-forwarding `redesign` to the verified candidate (which may itself contain a normal integration merge commit). If the main `redesign` checkout is dirty, stash including untracked files **only immediately before landing**, record the stash, and restore it including index state after landing. Never stash another branch or the candidate. Stop and report on stash/restore or merge failure; retain unresolved stashes. Never force cleanup.
5. Remove only the merged step worktree and its branch. Report merged SHA, gate results, server/cleanup and stash status, next step's title, size, scope and plan state. Wait for `/step-next`. No visible UI merges automatically; verified non-UI work may auto-confirm.

For the first two real visible review cycles, record feedback-to-preview time, final-suite starts per accepted tree, defects found at review/integration, and input/cache-read tokens separately if available. Use the existing session report; no telemetry or synthetic pilot runs.

## Documentation cleanup

The first run is read-only. A scope such as `history` narrows the audit. Report in chat; do not create an audit file, dispatch a step, or use the non-UI auto-confirm path.

1. **Inventory.** Record HEAD, staged and unstaged paths, and active step worktrees. Defer dirty files and documents in use by another step. Inspect tracked redesign prose: `REDESIGN_ROADMAP.md`, `docs/{plans,history,reference}/`, `AGENTS.md`, and relevant project commands and skills. Leave code, tests, snapshots, configuration, generated files, `TODO.md`, IDE files, and user media alone. Keep planning and review instructions out of the root `README.md`.
2. **Find the owner.** Start with headings, sizes, and references; read candidate sections and their proposed replacements. Reduce completed roadmap entries to outcomes and links. Keep shipped contracts in the behavior reference, dated evidence in the progress log, and workflow rules in their owning skill or guide. Preserve manual checks, deferred decisions, approval and supersession history, and the distinction between focused checks and final gate evidence. Flag contradictions for verification rather than silently resolving them.
3. **Prefer fewer archives.** Compare actual entries across dated snapshots, the log, and completed plans. Check inbound links, backticked paths, anchors, and step-number references. A partial correction does not retire the whole plan. Retire a redundant snapshot or finished plan rather than creating a new archive or per-file stub. First verify its exact contents are retrievable from a reachable `commit:path`; keep a dated pointer in an existing log or index and identify any unique facts still needed in live docs. If evidence or a safe destination is missing, keep it.
4. **Return a numbered decision list and stop.** For each candidate, give the file/section, recommendation (trim, retire, keep, or defer), evidence, surviving location, and what would otherwise be lost. Distinguish bytes removed from routinely read docs from archive files retired. Size or age alone is not evidence.
5. **Apply only on explicit approval of identified items.** Recheck the baseline and worktree overlap first; return changed candidates for review. Preserve every unchecked and on-hold roadmap entry **byte-for-byte**, including its phase heading, order, plan path, tests, and acceptance criteria. Compare those blocks against the pre-edit checkout. Verify the diff covers only approved paths and sections, live links and anchors resolve, and historical pointers retrieve the promised originals. Pending plan paths may intentionally not exist. Report the actual removals and anything deferred.
