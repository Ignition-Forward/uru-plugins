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

The Gem starter uses `@uru-intelligence/app@2.2.4`. Its examples need this
package version or later. The package is public on npm. Install it in the Gem
project. A build that reads `packages/app` from this repository does not prove
that the published package works.

The server must provide the named Gem calls in the [operations
reference](skills/uru-gems/references/operations.md). Share and recovery flows
need `sharing.share_create`, `sharing.share_update`,
`sharing.share_set_consents`, `sharing.item_shares`, `gem.run_recover`, and
`gem.run_recovery_preview`. A server that lacks a needed call does not
support that flow.

## CLI compatibility

The CLI commands in Uru plugin 0.5.1 need `@uru-intelligence/cli` 0.6.1 or
later. Versions before 0.6.1 are not supported for these commands. The CLI is
optional. The plugin's MCP tools need no local CLI or source repository. They
use the Uru server after OAuth login.

Install CLI 0.6.1 from npm before you use CLI commands:

```sh
npm install --global @uru-intelligence/cli@0.6.1
uru --version
uru login
uru auth status
```

The CLI uses OAuth. Do not paste an Uru key into source or command history.

## Tool discovery

Call `tools.search({ query })` inside the fixed Executor `execute` tool. Use
`tools.describe.tool({ path })` for the returned path and input rules. Then
call the exact `tools.<path>(input)` path. Check the exact account and
workspace. Use `tools.executor.integrations.list({})` to list permitted
integration groups. Read its raw page fields, `items`, `total`, `hasMore`, and
`nextOffset`, and use `nextOffset` when `hasMore` is true. Ask for an account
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
