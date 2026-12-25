---
description: Advance the roadmap to the next action (plan gate or implementation subagent)
---

Load the `roadmap-control` skill and run its **next** mode.

- Inspect roadmap state, plans, worktrees, and main workspace dirty state first.
- Stop if a prerequisite worktree is unconfirmed/unmerged or the base branch is stale.
- If the next step is L/XL with `Plan: pending`: run plan mode with a fresh `oracle` subagent, validate the plan, then open the Plannotator gate as a background shell and serve its local port with `tailscale serve --bg --https=443 http://127.0.0.1:<port>` using the port Plannotator provides. Reuse the same `oracle` session to revise after annotations (reopen only affected Figma nodes unless feedback challenges earlier audit facts), re-open Plannotator until approved, then stop tailscale serve and update the roadmap plan marker and stop.
- If the next step is S/M, or L/XL has an approved plan and prerequisites are confirmed/merged: run handoff mode and spawn a fresh implementation **subagent** directly using `designer` for UI work or `fixer` for bounded logic. Pass the full implementation contract and a reading index of primary file paths; the `subagent` tool has no attachment argument. Every implementation step creates its own worktree via `tools.opencode.worktree_create`. No prompt-preview confirmation; never use `tools.handoff_session`.
- L/XL approved plans own the targeted Figma audit; parent checks referenced nodes only. Fixer lanes never audit Figma or reread unrelated roadmap/history.
- During iteration run focused checks; parent runs full required gates once before reporting. Control independently reruns required gates.
- On L/XL, the implementation parent may delegate concurrent, disjoint slices to `fixer` lanes in the same step worktree with specific briefs and resolved decisions. Sequential, coupled, or single-slice work stays in the parent; control spawns only the parent and verifies one worktree.
- After spawning, return immediately; when the implementation child sends its completion result, verify its worktree automatically. On PASS with visible UI changes start the background review dev server and wait for `/step-confirm`; on PASS with no visible UI changes skip the dev server and automatically run confirm mode (merge/cleanup).
- For any plan review, always use Plannotator; ask the plan subagent to put blocking questions in Plannotator question blocks (`:::question`, `:::question-multi`, `:::question-text`).
- Never implement source yourself. Start a fresh plan oracle only for a new plan/step; reuse it for plan revisions. Never reuse an implementation child except for fixes to that same step.
