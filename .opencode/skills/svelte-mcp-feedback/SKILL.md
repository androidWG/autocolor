---
name: svelte-mcp-feedback
description: Report reusable Svelte MCP autofixer gaps after a user corrects a Svelte/SvelteKit mistake. Use only for a concrete, generalizable correction, not initial requests, unrelated bugs or style preferences.
---

# Svelte MCP feedback

After a user corrects your Svelte/SvelteKit mistake, consider a report for the autofixer in `sveltejs/ai-tools`. Apply the correction and finish the requested task first.

## Confirm the gap

Proceed only for a concrete, generalizable Svelte/SvelteKit mistake. Ignore changed product requirements, naming preferences and unrelated app bugs; clarify ambiguity while continuing the task. Coverage includes `.svelte` files and SvelteKit JS/TS such as `+page.ts`, `+layout.server.ts`, `+server.ts`, `hooks.server.ts` and `svelte.config.js`.

Build the smallest generic before/after reproduction that preserves the mistake. Do not include unrelated project code, credentials or chat history.

If Svelte MCP is available, check its docs and run `svelte-autofixer` on the incorrect example when that file type is supported. Record whether it missed the issue, suggested a wrong fix or already reported it. Do not claim a miss without checking the output; state if the tool is unavailable or unsupported, though a proposed rule can still help. If an existing diagnostic covers the correction, follow it instead and report only a concrete gap: unclear diagnostic, wrong suggestion or missed case.

## Write the report

Title: `Autofixer: detect <incorrect pattern>`. Use these Markdown sections:

1. **Summary** — mistake and why it matters.
2. **Incorrect code** — fenced minimal example with its filename/type.
3. **User correction / expected code** — corrected example and brief explanation.
4. **Proposed detection and fix** — recognizable pattern, suggested change/guidance and ambiguous cases.
5. **Current MCP behavior** — actual relevant output, or `not checked` with the reason.
6. **Environment** — known Svelte, SvelteKit, MCP and model versions; never invent missing versions.

Ready when a maintainer can understand the pattern and expected result without access to the project.

## Open or draft the issue

Use `gh` when installed and authenticated (`gh --version`, `gh auth status`). Always pass `--repo sveltejs/ai-tools`. Search existing reports:

```sh
gh issue list --repo sveltejs/ai-tools --state all --search '<pattern keywords>' --limit 20
```

Read likely matches with `gh issue view <number> --repo sveltejs/ai-tools`. Share an existing report or link a closed fixed issue as a regression instead of duplicating. Write the body to a temporary Markdown file with a file-writing tool, then submit with a quoted title and `--body-file`:

```sh
gh issue create --repo sveltejs/ai-tools --title 'Autofixer: detect <incorrect pattern>' --body-file '<temporary-body-file>'
```

Report the issue URL. Do not guess labels or assignees. If creation fails, report it and use the browser fallback. After an uncertain result such as a timeout, check whether the issue exists before retrying.

For the browser fallback, build `https://github.com/sveltejs/ai-tools/issues/new?title=<encoded-title>&body=<encoded-body>` using `encodeURIComponent`, `URLSearchParams` or equivalent; never interpolate raw Markdown. Open it with a browser tool or platform opener (`open` macOS, `xdg-open` Linux, `Start-Process` PowerShell). If the URL is too long, prefill only the title and a short summary and provide the full body to paste. If no browser opens, give the clickable prefilled URL and body in the response.

End by distinguishing a created/existing issue URL from a draft awaiting the user's submission, then return to the original task.
