# Apps, accounts, and tool rules

## Contents

- [Apps and accounts](#apps-and-accounts)
- [Tool rules](#tool-rules)

## Apps and accounts

An Agent holds no account. Each person who uses the Agent uses their own app
accounts. Use the `connections` family for the person's own accounts:

- `connections.list` reads their accounts (`source: "offered"` reads the
  accounts offered to this workspace), 100 for each page: send `next_cursor`
  back as `cursor` for the next page. `connections.get` reads one account and
  which of its actions it allows.
- `connections.connect` with `app` answers a link. Give the link to the person:
  they sign in in their browser. Never ask for a password or a key.
- `connections.update` renames an account. `connections.disconnect`
  disconnects one.
- `connections.connector_add` adds a custom connector by its `https` address and
  a name. A server that asks for sign-in is refused: add it on the
  Integrations page.
- `connections.adopt` with `offer` (an id from `connections.list`
  `source: "offered"`) asks to use an account another person offered to this
  workspace. An admin approves, then the person can use it in every chat.
  `connections.adoption_withdraw` with `offer` takes that ask back.
  `connections.adoption_revoke` with `adoption` ends one use of an offered
  account: the person who uses it withdraws it, or an admin revokes it.
- A workspace admin answers: `connections.offer_answer` (`offer`, `answer`:
  approve or reject), `connections.workspace_actions_set` (`offer`,
  `allowed_actions`, `denied_actions`) and `connections.adoption_answer`
  (`request`, `answer`). A member who is not an admin gets 403. Workspace
  membership alone never gives anybody an account.
- Use action IDs. For a shared account, call `connections.list` with
  `source: "offered"` and `offer` set to the offer ID. Read every page of
  `offerActions`. Pass `nextCursor` as `cursor` with the same filters until
  it is null. Approve only IDs with `offered=true`. For your own account,
  read `actions` from `connections.get`.
- Omit `denied_actions` to keep existing denials. Sending it replaces the
  entire list. Keep every ID with `denied=true` across all pages, even if
  `offered=false` or the action has no name. Remove a denial only when the
  user explicitly requests it. If the full list cannot fit, stop and explain
  the limit. Never send a partial list.
- `connections_query.workspace_accounts` lists the accounts that the workspace
  owns, such as a shared mailbox (`view: "account"` with `account` shows who
  and what may use one, `view: "requests"` the asks that wait). A member asks
  with `connections.workspace_account_ask` (`account`, `for`: person, gem or
  workflow, `id`, `access`: read or read_write). An Owner or Admin answers
  with `connections.workspace_account_answer`, gives a use with
  `connections.workspace_account_allow`, ends one with
  `connections.workspace_account_stop` and removes the account for everybody
  with `connections.workspace_account_remove`. Connecting one, a new sign-in
  and moving an account to the workspace need the person in Uru, on
  Integrations, Shared.
- `connections.gem_tool_offer` (`gem`, `tool`) lets the Gem owner offer one
  task of the Gem as a tool; `offered: false` stops offering it. Without its
  `definition` nothing is offered: the answer waits for `gem_owner` and gives
  the task, its current `definition` and, for a task that is offered and
  changed, `changed`. Show the person the task. Send that `definition` back
  only when they confirm it.
- `connections.gem_tool_ask` (`gem`, `tool`, for example `query:orders`) asks
  the Gem owner to let the person use one task of the Gem as a tool here.
  Only the Gem owner answers, with `connections.gem_tool_answer` (`request`,
  `answer`).
- `connections_query.gem_tools` (`view`) reads Gem tools and their ids:
  `mine` (the default: the tools the person uses, each with its `adoption`),
  `available` (the tasks they may ask for), `requests` (asks that wait for
  them as Gem owner, each with its `request`), `shared` (the tools of their
  Gems and who uses them), `askers` (with `gem`: the people the owner can
  give a tool to) and `switch` (whether Gem tools are on here).
- `connections.gem_tool_remove` ends a use or an ask: `adoption` alone, or,
  for the Gem owner, `gem` and `person` to end every use of that person.
  `connections.gem_tool_place` (`gem`, optional `workspace`) moves where the
  person's tools of a Gem show. `connections.gem_tool_grant` (`gem`,
  `people`, `tools`) lets the Gem owner give tools without an ask.
  `connections.gem_tools_switch` (`on`) turns Gem tools on or off in this
  workspace. Only an admin, and only in an Uru chat after they approve the
  card; from the CLI, a key or another MCP client it answers `needs_card`.
- An offer or an ask answers `status`. `approved` means the access is there.
  `waiting` means it waits for the person in `waiting_for`: `workspace_admin`
  for an account, `gem_owner` for a Gem tool. Tell the person who must
  answer. No card shows outside Uru chat.
- `connections.connect_ask` (`person`: a user id or email of a member of this
  workspace, `app`, an optional `note`) asks that person to connect an app of
  their own. They get an Uru notice with a link to connect. It gives no one
  access. One person asks another at most once a day for one app, and at
  most five times a day in all.
- Every `connections` write except `connect`, `update`, `disconnect`, the
  workspace account ops (`workspace_account_*`) and the Gem tool ops
  (`gem_tool_*` and `gem_tools_switch`) adds a server your agents call, changes who may use an
  account or what it may do, or asks a teammate in the person's name. In an
  agent run they answer `needs_person`: ask the person to do it in Uru. In an
  Uru chat the workspace account ops and the Gem tool ops run after the
  person approves the card. A card shows only while the chat asks before
  changes: on `needs_card`, ask the person to do it on Integrations.

On the CLI: `uru connections <operation> --data '{...}'`. A space works for
each underscore: `uru connections adoption answer --data '{...}'` runs
`connections.adoption_answer`.

To find an app for an Agent's needed apps or for a rule, use the `apps`
family. It reads the same list as the app picker in Uru:

- `apps.list` answers groups: the person's own apps and adopted accounts,
  company tools, Uru tools (`mode: "rule"`, the default), Gem tools, and apps
  they could connect. `mode: "need"` lists the apps an Agent can need.
  `mode: "account"` with `app` lists the accounts offered to this workspace for
  that app. `q` searches names; the apps to connect page: send `next_cursor`
  back as `cursor` with the same inputs.
- `apps.get` with the `key` of an app from `apps.list` reads its read and
  change actions.
- `disabled_reason` says why an app cannot be picked. The list is always the
  person's own, in this workspace.

On the CLI: `uru apps list [--mode need|rule|account] [--search <words>]` and
`uru apps get <key>`.

## Tool rules

Rules say which tools an Agent, the person or the workspace may use. Read
them with `rules_query` `op: "get"` and change them with `rules`. `target` is
`{"agent": "<item id or Library path>"}`, `"me"` or `"workspace"`.

- An Agent has a mode: `all` (every tool of the person who runs it),
  `all_except` (all but the `not_allowed` list) or `only_these` (only the
  `allowed` list). `rules.set_mode` changes it; rules the new mode does not
  keep go away. Send the `version` from `rules.get` as `expected_version`.
- `rules.add` and `rules.remove` take `list` (`not_allowed`, `allowed` or
  `ask_first`) and `rules`, each `{"app": "gmail", "action": "*"}`. Adding to
  `not_allowed` needs `all_except`, and adding to `allowed` needs
  `only_these`: else the call fails with `conflict` and nothing changes.
  `ask_first` works in every mode.
- In `only_these`, Uru's own tools are off too, unless the `allowed` list
  names them. With an empty `allowed` list the Agent can use no tool.
- An `ask_first` rule shows a card only in Uru chat, and only when the
  person who sends the message has an asking level other than Never ask.
  In a Workflow, the CLI or an outside app the action runs with no card.
- The app is a key from `apps.list`. `"action": "*"` covers every action of
  the app. A rule on one action (`gmail_send_email`) works for the workspace
  only. For Uru's own tools the app is `uru` and the action is one operation
  id, such as `library.write`. On an Agent, `{"app": "uru", "action": "*"}`
  covers every Uru tool, as Uru does in the app picker.
- Workspace rules are `not_allowed` only, and only a workspace admin changes
  them. A workspace rule wins over every Agent rule and every person's own
  rule. Each workspace `not_allowed` row of `rules.get` has `set_by`: the
  name of the admin who added it, or null for a rule saved before Uru kept
  who set it.
- The workspace also has one on/off rule, "Members and visitors can use
  their own accounts in Gems". It covers every app and custom MCP server,
  and it is on until an admin turns it off. `rules.get` with `"workspace"`
  reads it as `viewer_accounts`; `rules.viewer_accounts_set` with
  `"allowed": true|false` changes it. Off stops new connects and new Gem
  calls on people's own accounts at once; a call already sent finishes.
- Who may edit the Agent changes its rules. A locked Agent changes only by
  its owner. An agent run gets `needs_person` on every change: a Run cannot
  change the rules it runs under.
- Only the person, signed in to Uru, loosens rules: removes a `not_allowed`
  or `ask_first` rule, adds an `allowed` rule, chooses a wider mode,
  removes a workspace rule or turns own accounts in Gems on. The CLI, a key
  and an outside MCP client get `needs_person` for these; they can add
  `not_allowed` and `ask_first` rules, choose a narrower mode and turn own
  accounts in Gems off.

On the CLI: `uru rules get --agent <ref>|--me|--workspace-rules`,
`uru rules set-mode --agent <ref> all_except`, and
`uru rules add|remove --agent <ref> --not-allowed 'gmail:*'`, and
`uru rules viewer-accounts [on|off]`.

To work under an Agent's rules outside a chat, name it: `uru tools ls --agent
<ref>`, `uru tools run <address> --agent <ref>`, or the `agent` argument of
`execute` and `execute_read`. You get the same tools a chat with that Agent
gets: your own tools, minus what its rules take away. With `uru tools run
--agent`, a tool that a `not_allowed` rule takes away answers
`blocked_by_rule`. In `execute` and `execute_read`, that tool is not in the
listing, and a call to it answers that the tool is not found. An Agent you
cannot open answers `not_found`. If Agent rules outside chat are not on for
you, a call that names an Agent answers `forbidden`. `ask_first` rules do not
pause a call outside Uru chat.
