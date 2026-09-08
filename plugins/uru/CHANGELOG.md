# Changelog

All Uru plugin releases use Semantic Versioning.

## Unreleased

- Pin the hosted Gem template to `@uru-intelligence/app@2.0.0`, which contains
  the current decoder and Dataset runtime contract.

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
