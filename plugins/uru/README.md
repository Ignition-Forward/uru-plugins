# Uru plugin

This plugin gives Claude, ChatGPT, and Codex the same Uru Skills and the same
remote Uru MCP connection.

The plugin includes the instructions, references and templates for each Skill.
Update the plugin to get new instructions. Uru still supplies live data and
checks access. The plugin checks the workspace's list of permitted Skills
before use. Blocking a Skill cannot remove files you already downloaded.

It contains these customer Skills:

- `uru-gems`
- `uru-datasets`
- `uru-library`
- `uru-home`
- `uru-skills`
- `uru-agents`
- `uru-friction`
- `uru-automations`
- `uru-gem-sdk`
- `uru-workspace-admin`

## Claude Code

Add the public Uru catalog. Then install the plugin:

```text
/plugin marketplace add Ignition-Forward/uru-plugins
/plugin install uru@uru
```

Claude keeps installed plugins in a local cache. Enable auto-update for the Uru
catalog in `/plugin` → **Marketplaces**. Claude then checks for a new version
after startup. Run `/reload-plugins` after an update, or start a new session.

If auto-update is off, update manually:

```text
/plugin marketplace update uru
/plugin update uru@uru
/reload-plugins
```

## Codex

Add the same public catalog and install the plugin:

```sh
codex plugin marketplace add Ignition-Forward/uru-plugins
codex plugin add uru@uru
```

The public OpenAI Plugins Directory uses a separate OpenAI review and publish
flow. One approved listing works in supported ChatGPT and Codex surfaces.

CLI examples in plugin 0.6.0 need Uru CLI 0.6.2 or later. See
[SETUP.md](SETUP.md#cli-compatibility).

## Authentication

Uru uses OAuth. Do not add an API key to this plugin.

Claude asks for login after the first protected Uru tool call. Use `/mcp` if
Claude does not open the login flow. Codex or ChatGPT opens its supported
connection flow.

The public MCP surface uses fixed entry tools. Use `tools.search` inside
`execute`, then `tools.search.describe({ paths: [path] })` and the exact returned
`tools.<path>(input)` call. Read the `namespaces` of `tools.search({})` for
the permitted connections, and pass `next` to `tools.search` until it is `null`.

See [SETUP.md](SETUP.md) for first-use checks.

## Support

Read the [Uru documentation](https://uruintelligence.com/docs), or email
support@uruintelligence.com.

Use of Uru is subject to the
[Uru terms](https://uruintelligence.com/terms) and
[privacy policy](https://uruintelligence.com/privacy-policy).
