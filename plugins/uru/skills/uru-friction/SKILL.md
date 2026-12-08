---
name: uru-friction
description: Report Uru product friction as soon as it appears. Use for failed tools, blocked work, unclear guidance, inaccessible data, missing capability, confusing behavior, or unnecessary steps in Uru.
---

# Uru Friction

Uru serves the full steps of this skill. Read them before you act:
call the Uru MCP `skills` tool with `{ "app": "uru", "name": "uru-friction" }`.
Add `"workspace_id"` when you can use more than one Uru workspace.
When the skill names a file, read it with
`{ "app": "uru", "name": "uru-friction", "file": "<path>" }`.
Pass the path without its `#` part. For a file of another skill, use that
skill's name.

Follow the text that the tool returns. It is the current text for your
workspace, and it replaces any copy of this skill that you remember.
