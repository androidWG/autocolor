---
description: Confirm a reviewed worktree, stop its dev server, merge it (fast-forward or merge commit), and delete it
---

Load the `roadmap-control` skill and run its **confirm** mode.

- Trigger from explicit `/step-confirm`, explicit user approval after the dev-server review checkpoint, or automatically from verify PASS when the step has no visible UI changes.
- If verification has not passed, or (if the step has visible UI changes) the dev server has not been started, ask the user with the OpenCode `question` tool to confirm proceeding with the merge despite the pending gate. Stop unless confirmed. If the step has no visible UI changes and verification passed, missing dev server is expected; proceed.
- Re-check the worktree is clean, HEAD still equals the verified SHA, and `redesign` base is unchanged before any merge.
- If main workspace is on `redesign` with local changes, stash them including untracked files (`git stash push --include-untracked -m "roadmap-control confirm <step>"`) before fast-forwarding or merging; restore with `git stash pop` after success. Never stash another branch or the verified worktree. Stop if stashing fails; if pop conflicts, leave the stash intact and report.
- If `redesign` advanced and fast-forward is impossible, automatically try a normal merge commit without asking for approval; never force or rewrite history. Stop and report only if the merge conflicts, fails, or is blocked, leaving the stash intact.
- If the worktree is already merged: stop the review dev server if running, then remove only the existing worktree/branch.
- Stop the review dev server only here, using process-group kill with the recorded PID: `kill -TERM -- -<PID>`. If no server is running, ignore and proceed. If it cannot be stopped, ask the user to stop it in the OpenCode UI first.
- Default merge is fast-forward into `redesign`; no push. Remove the worktree with native `tools.opencode.worktree_remove` without force. Delete the worktree-local branch if present; never delete `redesign`.
- Report merged SHA, stash restoration result, server stop, worktree removal, and not-pushed status.
- After confirming, show the full-scope overview of the next roadmap step: id, title, size (`S`/`M`/`L`/`XL`), plan state, and what will be added, changed, and removed (behavior/UI scope, not specific files).
- Wait for `/step-next` before advancing the roadmap.
