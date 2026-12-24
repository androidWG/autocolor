---
description: Confirm a reviewed worktree, stop its dev server, fast-forward merge, and delete it
---

Load the `roadmap-control` skill and run its **confirm** mode.

- Trigger only from explicit `/step-confirm` or explicit user approval after the dev-server review checkpoint.
- If verification has not passed or the dev server has not been started, ask the user with the OpenCode `question` tool to confirm proceeding with the merge despite the pending gate. Stop unless confirmed.
- Re-check the worktree is clean, HEAD still equals the verified SHA, and `redesign` base is unchanged before any merge.
- If `redesign` advanced and fast-forward is impossible, inform the user and offer a normal merge-commit fallback; never force or rewrite history.
- If the worktree is already merged: stop the review dev server if running, then remove only the existing worktree/branch.
- Stop the review dev server only here, using process-group kill with the recorded PID: `kill -TERM -- -<PID>`. If no server is running, ignore and proceed. If it cannot be stopped, ask the user to stop it in the OpenCode UI first.
- Default merge is fast-forward into `redesign`; no push. Remove the worktree with native `tools.opencode.worktree_remove` without force. Delete the worktree-local branch if present; never delete `redesign`.
- Report merged SHA, server stop, worktree removal, and not-pushed status. Wait for `/step-next` before advancing the roadmap.
