# Uru plugin setup

## First use

1. Install and enable the Uru Workspace plugin.
2. Ask the agent to find one item in your Uru Library.
3. Complete the Uru OAuth login when the client requests it.
4. Select the correct Uru workspace.
5. Confirm that the read returns data from that workspace.

Do not create or paste an Uru API key.

In Claude Code, open `/mcp` when the login flow does not start. In ChatGPT or
Codex, use the connection screen that the client shows.

Start with a read-only Library query. Test a write only after the read uses the
correct account and workspace.

## Claude updates

Enable auto-update for the Uru catalog in `/plugin` → **Marketplaces**.
Third-party catalogs do not enable this setting by default.

When Claude reports a downloaded update, run `/reload-plugins`. A new session
also loads the new version.

For a manual update:

```text
/plugin marketplace update uru
/plugin update uru-workspace@uru
/reload-plugins
```

If a managed Claude installation supplies the plugin, ask the administrator to
set `autoUpdate: true` for the Uru catalog.

## OpenAI updates

OpenAI publishes reviewed Skill and MCP metadata snapshots. Uru must submit and
publish a new plugin version before a Skill or metadata change reaches public
ChatGPT and Codex installations.
