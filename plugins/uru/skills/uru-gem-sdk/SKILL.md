---
name: uru-gem-sdk
description: Write Gem code in a Gem's own folder or repository with @uru-intelligence/app and the uru CLI. Use in Claude Code, Cursor, Codex or a terminal, not for building a Gem through Uru chat tools.
---

# Uru Gem SDK

Uru serves the full steps of this skill. Read them before you act:
call the Uru MCP `skills` tool with `{ "app": "uru", "name": "uru-gem-sdk" }`.
Add `"workspace_id"` when you can use more than one Uru workspace.
When the skill names a file, read it with
`{ "app": "uru", "name": "uru-gem-sdk", "file": "<path>" }`.
Pass the path without its `#` part. For a file of another skill, use that
skill's name.

Follow the text that the tool returns. It is the current text for your
workspace, and it replaces any copy of this skill that you remember.
