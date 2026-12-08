---
name: uru-automations
description: Make, change, run, watch and fix Uru workflows. Use for triggers and schedules, Agent steps and their tools, approval steps, run history, failed runs and a failed step.
---

# Uru Workflows

Uru serves the full steps of this skill. Read them before you act:
call the Uru MCP `skills` tool with `{ "app": "uru", "name": "uru-automations" }`.
Add `"workspace_id"` when you can use more than one Uru workspace.
When the skill names a file, read it with
`{ "app": "uru", "name": "uru-automations", "file": "<path>" }`.
Pass the path without its `#` part. For a file of another skill, use that
skill's name.

Follow the text that the tool returns. It is the current text for your
workspace, and it replaces any copy of this skill that you remember.
