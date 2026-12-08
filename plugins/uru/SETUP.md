# Uru plugin setup

## First use

1. Install and enable the Uru plugin.
2. Ask the agent to find one item in your Uru Library.
3. Complete the Uru OAuth login when the client requests it.
4. Select the Uru workspace the user named.
5. For a Gem that uses a provider, confirm the named account and its owner.
   Ask the user when more than one connected account fits.
6. Confirm that a read returns data from the selected workspace.

Do not create or paste an Uru API key.

In Claude Code, open `/mcp` when the login flow does not start. In ChatGPT or
Codex, use the connection screen that the client shows.

Start with a read-only Library query. Test a write only after the read uses the
correct account and workspace.

## App and server support

The Gem starter that the `uru-gems` skill serves through the `skills` tool pins
`@uru-intelligence/app@2.4.0` for named Gem storage and the shared storage scope.
Version 2.4.0 is public as npm `latest`. The protected app release workflow
[published and verified the public archive](https://github.com/Ignition-Forward/uru-workspace-platform/actions/runs/46799210553).
Before shipping the starter, install it in a clean Gem project and run its build.
A build that reads this repository's `packages/app` is not a public install test.

The server must provide the named Gem calls in the operations reference of the
`uru-gems` skill (read it with the `skills` tool:
`{ "app": "uru", "name": "uru-gems", "file": "references/operations.md" }`). Share and recovery flows
need `shares.create`, `shares.update`, `shares.list`,
`gems.run_recover`, and `gems.run_recovery_preview`. A server that lacks a needed call does not
support that flow.

## CLI compatibility

The CLI commands prepared for Uru plugin 0.6.0 need `@uru-intelligence/cli` 0.6.2 or
later. Version 0.6.2 is public as npm `latest` and `next`, with a
[verified archive](https://github.com/Ignition-Forward/uru-workspace-platform/actions/runs/38308232949).
Production serves the new Executor interface. The CLI is optional.
The plugin's MCP tools need no local CLI or source repository. They
use the Uru server after OAuth login.

Install CLI 0.6.2 explicitly from npm before using these commands.
Use a server that supports this Executor interface:

```sh
npm install --global @uru-intelligence/cli@0.6.2
uru --version
uru login
uru auth status
```

The CLI uses OAuth. Do not paste an Uru key into source or command history.

## Tool discovery

Call `tools.search({ query })` inside the fixed Executor `execute` tool. Use
`tools.search.describe({ paths: [path] })` for the returned path and input rules. Then
call the exact `tools.<path>(input)` path. Check the exact account and
workspace. To list the permitted connections, call `tools.search({})` and read
its `namespaces`: each connection on the page once, with its app and account.
Pass `next` to `tools.search` until `next` is `null`. Ask for an account
choice when the permitted accounts remain unclear. Do not read private mail or
calendars merely to describe available tools.

For a client that uses the fixed Executor, use `uru mcp config` or `uru mcp
install` with `--tool-filter` and a JSON array of saved action references. Keep
this personal client setting outside the public plugin. The server uses this
filter only to reduce actions returned by `tools.search`. It does not grant
access or change approvals.

## Claude updates

Enable auto-update for the Uru catalog in `/plugin` → **Marketplaces**.
Third-party catalogs do not enable this setting by default.

When Claude reports a downloaded update, run `/reload-plugins`. A new session
also loads the new version.

For a manual update:

```text
/plugin marketplace update uru
/plugin update uru@uru
/reload-plugins
```

If a managed Claude installation supplies the plugin, ask the administrator to
set `autoUpdate: true` for the Uru catalog.

## OpenAI updates

OpenAI publishes reviewed Skill and MCP metadata snapshots. Uru must submit and
publish a new plugin version before a Skill or metadata change reaches public
ChatGPT and Codex installations.
