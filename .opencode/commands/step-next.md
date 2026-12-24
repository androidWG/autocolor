---
description: Advance the roadmap to the next action (plan gate or implementation handoff)
---

Load the `roadmap-control` skill and run its **next** mode.

- Inspect roadmap state, plans, worktrees, and main workspace dirty state first.
- Stop if prerequisite work is unmerged or the base branch is stale.
- If the next step is L/XL with `Plan: pending`: run plan mode with a fresh subagent, validate the plan, then open the Plannotator gate; revise and re-open Plannotator after annotations until approved, then update the roadmap plan marker and stop.
- If the next step is S/M, or L/XL has an approved plan and prerequisites are merged: run handoff mode and spawn the implementation session directly with `tools.handoff_session` using the skill's implementation-session contract. No prompt-preview confirmation.
- For any plan review, always use Plannotator; ask the plan subagent to put blocking questions in Plannotator question blocks (`:::question`, `:::question-multi`, `:::question-text`).
- Never implement or merge yourself. Never reuse a subagent session.
