---
description: Verify an implementation worktree, run checks, and start the review dev server
---

Load the `roadmap-control` skill and run its **verify** mode.

- Trigger automatically when an implementation subagent returns completion, or manually with `/step-verify`.
- Find the current implementation worktree; inspect its actual commits/diff and verify against the requested step, approved plan if present, `REDESIGN_ROADMAP.md`, and `AGENTS.md`.
- Check scope, tests, docs/roadmap/AGENTS map updates, supersedes/delete-after, worktree cleanliness, and user-file safety.
- Run the required gates in the worktree; report exact results and any lint caveat.
- On FAIL: report defects, and send them back to the same implementation subagent session when known; do not start a dev server, plan the next step, or merge. Re-verify after the child finishes.
- On PASS: start the review dev server in the verified worktree using the native OpenCode `shell` tool with `background: true`: `cd <absolute-worktree-path> && pnpm dev`. Record the returned `shellID`, `PID`, and output path; do not parse ports or require a ready-to-paste command. Report PASS and wait for the user's review. Do not stop the server or merge here.
- After verification, whenever mentioning the next roadmap step, always include its size (`S`/`M`/`L`/`XL`), never just its id or title.
- If the user rejects or sends feedback after review: forward it to the same implementation subagent session, keep the dev server running, and re-verify after fixes.
- Never edit the worktree, weaken tests, merge, or remove the worktree. Stop the review dev server only during `/step-confirm`.
