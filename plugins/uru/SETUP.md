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

Use the `@uru-intelligence/app` version in your starter’s `package.json`.
The [standard starter](skills/uru-gems/templates/tanstack-start-app/package.json)
and [signed-in starter](skills/uru-gems/templates/tanstack-start-app-options/signed-in/package.json)
each specify the version they need. Before shipping a starter, install it
in a clean project from npm and run its build outside the Uru repository.

The server must provide the named Gem calls in the installed
[operations reference](skills/uru-gems/references/operations.md). Share and recovery flows
need `shares.create`, `shares.update`, `shares.list`,
`gems.run_recover`, and `gems.run_recovery_preview`. A server that lacks a needed call does not
support that flow.

## CLI compatibility

The plugin’s MCP tools work with OAuth and need no local CLI.
For the command examples, install the current Uru CLI from npm.

```sh
npm install --global @uru-intelligence/cli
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
