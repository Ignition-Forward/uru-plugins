# Changelog

All Uru plugin releases use Semantic Versioning.

## 0.4.0 - 2026-09-10

- Use exact visible tool pairs and one connection for each Gem tool role.
- Keep account-specific calls in separate roles and fingerprints inside Uru.
- Preserve newer source edits during a coordinated Gem source change.
- Wait for a ready saved Version before publication and retry failed Versions.
- Clarify how server programs start work that needs Uru access.
- Refresh all customer Skill packages from their current source.
- Check the current MCP discovery protocol during release.

## 0.3.0 - Prepared 2026-09-08, included in 0.4.0

- Pin Gem program examples to `@uru-intelligence/app@2.1.0`.
- Document background programs, progress, saved resume positions, and cancellation.
- Document release selection, timed starts, reported-change starts, and recovery.
- Document scoped files, source sync, and runtime log controls.

## 0.2.1 - 2026-08-07

- Require MCP `2026-07-28`.
- Use Client ID Metadata Documents for OAuth.
- Remove dynamic client registration and MCP sessions.

## 0.2.0 - 2026-08-07

- Rename the plugin from `uru-workspace` to `uru`.
- Migrate existing Claude Code installs to the new name.

## 0.1.2 - 2026-08-06

- Create the isolated Codex home before release validation.

## 0.1.1 - 2026-08-06

- Fix the release workflow dependency installation.

## 0.1.0 - 2026-08-06

- Add Uru Gems, Datasets, Library, Context, Agents, Prompts, and Friction
  Skills.
- Add Claude Code, OpenAI, and portable Agent Plugins package adapters.
- Add remote Uru OAuth MCP configuration.
- Add deterministic plugin and catalog release files.
