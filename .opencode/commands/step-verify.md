---
description: Verify the latest implementation worktree, report pass/fail, and prepare the next step
---

Load the `roadmap-control` skill and run its **verify** mode.

- Find the current/latest implementation worktree, inspect its actual commits/diff, and verify it against the requested step, approved plan if present, `REDESIGN_ROADMAP.md`, and `AGENTS.md`.
- Check scope, tests, docs/roadmap/AGENTS map updates, supersedes/delete-after, worktree cleanliness, and user-file safety.
- Run the required gates in the worktree; report exact results and any lint caveat.
- Never edit/merge/delete the worktree. Never weaken tests.
- On FAIL: report defects and stop. Do not plan or hand off.
- On PASS: report the next roadmap step. If the next step is L/XL with `Plan: pending`, run the plan mode (fresh plan subagent, validate, then Plannotator gate) and stop for review/approval. Otherwise report readiness and wait for `/step-next` or an explicit handoff request.
- If a verified prerequisite worktree is unmerged, stop and tell the user to merge it before next-step work.
