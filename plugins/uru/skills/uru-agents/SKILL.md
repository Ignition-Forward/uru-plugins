---
name: uru-agents
description: Create, inspect, and change Uru Agents and their Library resources. Use for Agent identity, instructions, behavior, tool rules, Needs, helper choice, access, or linked skills and files.
---

# Uru Agents

Uru serves the full steps of this skill. Read them before you act:
call the Uru MCP `skills` tool with `{ "app": "uru", "name": "uru-agents" }`.
Add `"workspace_id"` when you can use more than one Uru workspace.
When the skill names a file, read it with
`{ "app": "uru", "name": "uru-agents", "file": "<path>" }`.
Pass the path without its `#` part. For a file of another skill, use that
skill's name.

Follow the text that the tool returns. It is the current text for your
workspace, and it replaces any copy of this skill that you remember.
