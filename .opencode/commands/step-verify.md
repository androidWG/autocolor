---
description: Verify an implementation worktree, run checks, and start the review dev server when the step has visible UI changes
---

Load the `roadmap-control` skill and run its **verify** mode.

- Trigger automatically when an implementation subagent returns completion, or manually with `/step-verify`.
- Find the current implementation worktree; inspect its actual commits/diff and verify against the requested step, approved plan if present, `REDESIGN_ROADMAP.md`, and `AGENTS.md`.
- Check scope, tests, docs/roadmap/AGENTS map updates, supersedes/delete-after, worktree cleanliness, and user-file safety.
- Run the required gates in the worktree; report exact results and any lint caveat.
- On FAIL: report defects, and send them back to the same implementation subagent session when known; do not start a dev server, plan the next step, or merge. Re-verify after the child finishes.
- On PASS: start the review dev server only if the step has visible UI changes, using the native OpenCode `shell` tool with `background: true`: `cd <absolute-worktree-path> && pnpm dev`. Record the returned `shellID`, `PID`, and output path; do not parse ports or require a ready-to-paste command. If the step has no visible UI changes at all, skip starting the server, report PASS, and automatically proceed with **confirm** mode (merge/cleanup) if verification passed. With visible UI changes, report PASS and wait for the user's review or `/step-confirm`.
- After verification, whenever mentioning the next roadmap step, always include its size (`S`/`M`/`L`/`XL`), never just its id or title.
- If the user rejects or sends feedback after review: forward it to the same implementation subagent session, keep the dev server running, and re-verify after fixes.
- Never edit the worktree, weaken tests, or force-remove the worktree. Merge only through confirm mode; stop the review dev server only during confirm.
