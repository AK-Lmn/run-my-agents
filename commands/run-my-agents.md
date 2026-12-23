---
description: Show which Claude sessions hold which files right now (read-only)
allowed-tools: Bash(node:*)
---

Run this command and show its output as it is. Do not edit anything.

!`node "${CLAUDE_PLUGIN_ROOT}/hooks/status.mjs"`

If the list is empty, say that no other session has edited a file in this repository in the last few minutes.
