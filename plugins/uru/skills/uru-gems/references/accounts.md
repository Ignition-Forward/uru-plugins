# Accounts, tools, and secrets

- Declare tool needs as logical roles and live operation keys. Get the
  `integration` and `operations` values from the selected action's
  `gemDeclaration`. Read [tool setup](#tool-discovery-to-gem-calls)
  for the complete search, declaration, account binding, and Gem call example.
  Do not copy an Executor path, `act_*` name, or service label into source.
- Match each role to the provider account and owner the user named. Check the
  workspace, adoption, and allowed operations. Ask the user to choose if more
  than one connection fits. Do not select one by list order or provider name.
- For `gemDeclaration.binding.kind="connection"`, bind the role to that exact
  connection before the build. Bind `kind="platform"` (Uru's own tools) the
  same way under the returned `binding.role`: its choice is `Uru`. Uru resolves the
  current enabled capability, access witness, approval policy, and risk at the
  build and again at execution. No connector family has a coded allowlist.
  Calls that need different accounts must use separate roles, even when the
  provider and operation names match.
- A Uru tool role runs as its binder, so it skips row rules. A Gem reads and
  changes workspace table rows only with `uru.tables`, and refuses
  `gem_tool_role_table_rows_refused` through a role. It reads and changes the
  rows of a Dataset that has a row rule only through its Dataset bindings
  (`row_rule_tool_refused` or `gem_tool_role_dataset_rows_refused` through a
  role). For a Dataset with no rule, use a tool that takes one Dataset, such as
  `dataset_query` or `dataset_rows`, with the Dataset's own id as
  `dataset_id`. While the Gem has a rule on any Dataset, these are refused:
  Dataset SQL, `dataset_manage`, the outside source tools, and a call that
  names the Dataset by a path or a Library item. A Gem never sets, removes or
  views as row rules through a role (`gem_tool_role_row_rule_change_refused`).
- A Gem has ONE set of tool bindings. Its preview builds and its releases use
  them alike. Bind a role once, and every build and every Release of that Gem
  resolves it. A preview only reads with them until the binder allows more
  ([binding status](#binding-status)).
- A Gem secret has a live value (the Released Gem) and an optional test value
  (previews). A preview uses the test value, else the live value, unless the
  secret is Live only: then a preview with no test value fails and names it.
  A preview starts without a secret that has no value at all: `secrets.has`
  is `false` and `secrets.get` throws. A Release waits for the value, unless
  `uru.json` marks the secret `"optional": true`.
  `store_secret` and `delete_secret` take `value_for` (`live`, the default, or
  `test`); `store_secret` takes `live_only`, and `secret_live_only` sets or
  clears the mark. A test value is for a test key: owners and editors can pull
  it to their computer with `uru env pull`. Live values never leave Uru.
- An agent never sends a secret value: Uru refuses `store_secret` from an
  agent or MCP caller, and a key-like value in `setting_set` too. Ask with
  `op="request_secret_value"` (`secret_name`, `value_for`, `reason`,
  `where_to_find`; no key in the reason): the person types the value in the
  secure box (see `viewer.md`). With no chat, the Gem's owners get the request
  in Activity and on the Secrets and settings tab.
- `gem_query` `op="secret_history"` (optional `secret_name`) lists who set,
  replaced or removed each value, when, which value and how; never a value.
  Uru keeps each old value, encrypted, until the secret is removed. A line's
  `kept_value_id` goes to `secret_put_back` (make it current again; the value
  it replaces is kept) or `secret_erase_kept_value` (erase it for good, for a
  key that leaked). Both need the person's yes.
- To bind a role, call `gem_query` `op="inspect"` with
  `include_binding_choices=true`. Send the returned
  `tool_role_binding_choices.expected_binding_set_version`,
  `tool_role_binding_choices.expected_binding_set_hash`, and a selected
  `tool_role_binding_choices.available_connections[].connection_ref` per
  connection role back through `gem_control_plane`
  `op="upsert_binding"`. The `binding_choices` map is a complete replacement:
  keep every role you still want. Never send a raw connection id.
- The person who binds an account lends it to the Gem, and the binding keeps
  the actions they chose: what `uru.json` asked of the role then. When the code
  asks a bound role for a new operation, the build fails with
  `Ask <binder> to add <action>`, unless the binder saved that code. Only the
  binder allows it: they send the complete `binding_choices` map with
  `allow_actions: ["<role>"]`, or click Allow on the Gem's Connections tab
  (Settings > Connections and keys for a person who turned on New Gem page in
  Settings > You > Early features; their code and GitHub are in Settings > For
  developers). A plain map save widens no role. All bindings in one view: `gem_query op="bindings"`.
  Status and the reads-only preset: [binding status](#binding-status).
  Jobs that outlast a Binder who leaves: [Gem jobs on a workspace account](jobs.md#gem-jobs-on-a-workspace-account).
  Rows each viewer sees: [row rules on Dataset bindings](tables.md#row-rules-on-dataset-bindings).
- After a build, `gem_control_plane` `op="resolve_safe_bindings"` with
  `build_id` binds the parts that need no person's choice: the Datasets and the
  Gem's own storage that the build asks for and that are not bound yet. It
  binds no connected account. It answers the new bindings and the binding
  diagnostics; bind each account role yourself as above.
- A link anyone can open lends a bound account to its visitors only when the
  link's publisher owns that account or owns the Gem. To let anonymous
  visitors of one link use one tool operation within limits, the link's
  publisher calls `op="public_tool_delegation_enable"` with `share_id` (from
  `sharing_query op="item_shares"`), `tool_role`, `tool_operation`, an
  `idempotency_key`, and `viewer_request_limit`, `deployment_request_limit`,
  `connection_request_limit` and `binder_cost_limit`.
  `op="public_tool_delegation_revoke"` turns it off on every Version the link
  serves or moves to; the account's owner and the Gem's owner can revoke it
  too.
- Keep an existing generic tool target exactly as returned by Gem inspection.
  New tool roles use the reviewed `binding_choices` map above. A direct action
  call name is not a binding target. Do not build a target from account labels,
  descriptions, schema versions, or fingerprints.
- Do not send `environment_key` to `upsert_binding`, `inspect`, `store_secret`
  or `delete_secret`. There is one binding set, so the parameter is refused.
  A secret names its value with `value_for`.
- Do not ask the user for an Uru key or hosting-provider key.
- Never write secret values into source. Uru refuses a Gem save that adds one
  (code `gem_source_secret_detected`): an API key or token (Stripe live,
  OpenAI, Anthropic, Slack, GitHub, GitLab, AWS, npm, SendGrid, Uru), a private
  key, or a password in a database address. The refusal names the file and
  line, never the value, and nothing is saved. Move the value to a Gem secret and read it in server code. There
  is no bypass. If the text is not a secret, change it so that it does not
  look like one.
- Declare a custom secret only for a server secret no resource connection or
  [outside database](authoring.md#outside-postgres-database) gives. The address
  of [the app's own database](authoring.md#the-apps-own-postgres-or-mysql-database)
  is such a secret.

Before a build, bind each tool role. An unbound role fails the build with
`capability_binding_missing`: ask the person which account to use and send
`binding_choices`. After the build, inspect unresolved bindings. Use the returned continuation or
binding operations. Do not invent connection ids, integration keys, or
operation keys. After a reconnect or account change, confirm the provider
account and workspace before you replace the binding.

When the Gem needs a key for an outside service that no connection covers,
follow the [private app recipe](viewer.md#recipe-a-private-internal-app-for-named-people):
the key is a Gem secret, and only server code reads it.

## Contents

- [Tool discovery to Gem calls](#tool-discovery-to-gem-calls)
- [Binding status](#binding-status)

## Tool discovery to Gem calls

The assistant uses Executor to find tools. The Gem uses its own declared
capabilities. Do not copy `tools.<path>(...)` or an `act_*` name into Gem source.

1. Search for the required action. Select its workspace, owner, and account.
   Ranking does not select an account. Inspect the selected action with
   `tools.search.describe({paths: [path]})` and read the matching item's
   signature.
2. Read the action's `gemDeclaration` with the `gems.tool_declaration`
   tool. Inside `execute`, search for it ("Gem declaration of tool paths"),
   call it with `{ tool_paths: [path] }` and take
   `result.declarations[0].gem_declaration` from its answer. With a shell,
   `uru tools search "<task words>" --json` returns the same value in the
   `definitionGroups[].choices[]` entry with the same path. It supplies the
   exact `integration`, `operation`, and `binding`. If it is null or absent,
   do not invent a Gem binding.
3. Declare a local role and a local action in the existing `uru.json`.
   Use a chosen role name for a connection, or the returned `binding.role`
   for a native platform action. Merge these entries with existing source:

```ts
const declaration = answer.result.declarations[0].gem_declaration;
const role = declaration.binding.kind === "platform"
  ? declaration.binding.role
  : "mail";
gemSource.bindings.tools[role] = {
  integration: declaration.integration,
  operations: [declaration.operation],
};
gemSource.capabilities.actions.readMail = {
  toolRole: role,
  operation: declaration.operation,
};
```

For several operations on one role, retain all operations and sort the array.
Use a local action name that describes the selected operation. `readMail` is
only an example. Keep separate roles for separate accounts.

4. For every role, Uru's own tools included, inspect the Gem with
   `include_binding_choices=true`. Read `tool_role_binding_choices`, whose
   fields are `expected_binding_set_version`, `expected_binding_set_hash`,
   `binding_choices`, and `available_connections`. Each available connection
   has a `connection_ref` and `label`. Select the account the user requested;
   ask if the choices remain unclear. Never select by row order.
5. Send `upsert_binding` the two expected values and the full `binding_choices`
   map, preserving existing roles and adding the chosen role's `connection_ref`.
   Do not send physical connection IDs. A native platform role needs a choice
   too: its choice is labelled `Uru`, and the role runs with the Uru access of
   the person who picks it.
6. Build and inspect the resolved capability. Call that Gem-local action with
   the Gem SDK client, after configuring the client for the current deployment:

```ts
const response = await client.action("readMail", {
  ...input,
  ...declaration.input,
});
const value = response.result;
```

The last snippet describes the generated source: save any returned fixed
`declaration.input` fields as literal input in that source. Do not search again
at runtime or store the discovery response. For example, a native Library
listing uses the shared Library operation with fixed `op: "ls"`. Include that
field on every call and do not let user input replace it. The selected schema
still controls the remaining input. Connector operations normally need no
fixed input fields.

A native platform `operation` names one `op` of the tool: `tool:op`, for
example `library_query:ls` or `dataset_rows:upsert`. The role runs only the
ops its `operations` list names, so a viewer cannot send another `op` of the
same tool with the Binder's access. A plain tool name (`dataset_rows`) runs
only the tool's read ops, or its one op when it has only one: a one-op tool
such as `dataset_sql_write` runs in full under its plain name. Any other call
is refused with `gem_uru_tool_op_not_declared`, and the message names the
`tool:op` to add. To run several ops of one tool, list each `tool:op`.

The SDK result is separate from Executor's result. Preserve the Gem SDK's
error handling and use its declared response contract. Keep an existing Gem's
saved role and exact account unless the user requests a change.

## Binding status

- `gem_query op="bindings"` (CLI: `uru gems bindings`, `--json` for the raw
  result) shows the Gem's bindings in one place, from the same read as the
  Gem's Connections tab. `slots` has one entry for each tool role of the live
  Version (`live_version`, the newest ready Release): `mode` (`binder` or
  `viewer`), `whose` and `account` (the Binder's name; for a viewer slot
  "Each viewer's own account" and, for an editor, `viewer_links`, the number
  of viewers who connected; a viewer is never named), `connection` and
  `provider`, `status` (`state`, `label`, `message`) and the allowed
  `actions`, each with its `effect` (`reads_only` or `may_change_data`) and
  `blocked_by` when the Gem may not run it. `datasets` has one entry for each bound Dataset:
  its `dataset` (`id`, `name` for an editor, `state`: `available`,
  `in_trash` or `deleted`), whose access it uses and its `status`. A state
  other than `ready` means the Gem cannot use that binding now (the binder
  left, the account is disconnected or removed, the binder's account was
  deleted, it was taken out). Tell the person the `message`. Do
  not judge binder health from `op="inspect"`. An editor reads a bound
  Dataset's name here even without Library access to it; do not open the
  Dataset to learn its name.
- A deleted binder account shows as `account_deleted: true` with no name:
  Uru keeps no copy of a deleted person's name.
- A Dataset binding reads its binder from the live Release, as the runtime
  does. A later change says "Changes apply at the next release."
- Only an editor of the Gem and the binder see why a binding does not run. A
  viewer sees `not_available`.
- `needs_approval` means the account is in use now for everyone and needs
  approval before the next release.
- `gem_control_plane op="binding_preset"` with `source_ref` (the tool role)
  and `reads_only: true` limits the role to the actions its provider
  classifies as reads (CLI: `uru gems bindings preset --role <role>
  --reads-only`). It is an Uru filter on the Gem's actions: never tell the
  person that the provider grant is narrower. "Reads only" comes from the
  provider's own read-only hint, and a custom MCP server can mark a write
  tool as a read. An action with no read classification counts as "may
  change data". The binder or an editor can turn it on; only the binder can
  turn it off (`reads_only: false`).
- A preview reads with the same accounts as the live Gem, but a call that may
  change data is held: 403 `preview_change_held`, and nothing changed. That is
  the expected answer, so do not change the code because of it. To test such
  a call for real, ask the person who added the account. After their yes,
  `binding_preset` with `source_ref` and `preview_changes: true` (CLI:
  `uru gems bindings preset --role <role> --preview-changes`) lets every
  preview of the Gem change data in that account. Only the binder can turn it
  on; the binder or an editor can turn it off. A new account starts with it
  off. A viewer's own account is not held: the viewer allowed it.
