# Sharing

One share model serves every kind of Library item, Gems included. The writes
are `library_collab` ops and the reads are `sharing_query` ops. Name the item
by its visible `path` or its `item_id`. A share of a shortcut is a share of its
target.

## What each kind takes

| Item kind | Roles (`kind`) | Settings of a viewer or commenter share |
| --- | --- | --- |
| Gem | `editor`, `viewer` | `version`, `gate`, `notify_on_open`, `search_indexing_disabled` (on `share_update`) |
| Collection | `editor`, `viewer` | `gate`, `notify_on_open`, `pack_consents` |
| Folder | `editor`, `commenter`, `viewer` | `gate`, `notify_on_open`, `download`, `pack_consents` |
| File, Dataset | `editor`, `commenter`, `viewer` | `gate`, `notify_on_open`, `download` |
| Prompt, Context, automation, Agent | `editor`, `viewer` | `gate`, `notify_on_open` |

- A field that the item's kind or the share's role does not take is refused
  with 422 `share_field_not_for_kind` and names the field.
- An editor share has no link settings. People outside the item's workspace
  may be Editors on every kind.
- A Gem editor share also takes `consents`: your own bound connections,
  Datasets and secrets that the editors may run. It has no expiry. See the
  `uru-gems` skill.
- Anyone with the link is always view only.

## Reads: `sharing_query`

| Op | Registry id | What it does | Required |
| --- | --- | --- | --- |
| `item_shares` | `sharing.item_shares` | List the shares on one Library item of any kind: each person, their role and their link, the general access, and what you may do. | `item_id` or `path` |
| `share_get` | `sharing.share_get` | Read one share with its people, each person's state and own link. | `share_id` |
| `share_opens` | `sharing.share_opens` | Read who opened a share, when and for how long. Only the person who added that person and the person who made the share see it. | `share_id` |
| `share_people_search` | `sharing.share_people_search` | Search the people of the item's workspace or organization, and your own contacts, to share an item with. | item, `q` |
| `audience_people` | `sharing.audience_people` | List the people who came in through one workspace or organization level of a share. | `share_id`, `audience_id` |
| `pack_gems` | `sharing.pack_gems` | List the Gems inside a folder or Collection and the connections and Datasets each one uses. | item |
| `received_list` | `sharing.received_list` | List everything shared with you, one card per item, from every workspace you are in. | none |
| `received_get` | `sharing.received_get` | Read one item shared with you and every way you can open it. | item |
| `sent_list` | `sharing.sent_list` | List what you shared, one row per person or general access level. | none |
| `share_counts` | `sharing.share_counts` | Count the shares that need you and the people you shared with who have not signed up yet. | none |
| `send_allowance` | `sharing.send_allowance` | Read how many more people you can email today. | none |

- `item_shares` answers `caller`: whether you may manage the shares, whether
  you see contact names and opens, your send allowance, and the item's
  "Editors can share" and copy settings. A general access level you may only
  remove carries `removeOnly`.
- `received_list` filters: `q` (2 to 200 characters), `kind`, `role`, `state`
  (`needs_you`, `open`, `expired`), `from_contact_id`,
  `placed_in_workspace_id`, and `sort` (`modified`, the default; `shared`;
  `name`). Folders come first. Each card has `itemId`, the item, your highest
  role, the sender, the message, its placement, whether you can place it,
  how to open it, its link's `gate`, and `copy` (whether you may make your
  own copy of a prompt or context with `received_copy`: `allowed` or
  `turned_off`).
- `sent_list` filters: `status` (`active`, `waiting_sign_up`, `expired`,
  `revoked`), `opened` (`opened`, `not_opened`), `kind`, `role` (`editor`,
  `commenter`, `viewer`), `to_contact_id`, `to_company_id`, `to_audience`
  (`anyone` for the Everyone links, `workspace_or_organization` for the
  workspace and Organization levels), `in_workspace_id`, and `q`. A person
  row no login holds says when its sign-up link ends (`pass_expires_at`); an
  older general access level says `remove_only`.
- Lists page with `cursor` and `limit` (at most 100). Pass the answer's
  `nextCursor` back as `cursor`.
- The answers use camelCase keys. The `rows` of `received_get` and
  `sent_list`, and a refusal's `details`, keep snake_case keys
  (`recipient_id`, `shared_at`, `details.link_off_for`).

## Writes: `library_collab`

| Op | Registry id | What it does | Required |
| --- | --- | --- | --- |
| `share_create` | `sharing.share_create` | Share any Library item with named people, general access, or both. Each person named gets their own link and one email unless notify is false. | item, `idempotency_key` |
| `share_update` | `sharing.share_update` | Change one share: its name, note, gate, expiry, open notices, download, general access, or a Gem's Version. | `share_id`, one field, `idempotency_key` |
| `share_add_people` | `sharing.share_add_people` | Name more people on one share, with its role. Each new person gets their own link and one email unless notify is false. | `share_id`, `people`, `idempotency_key` |
| `share_remove_person` | `sharing.share_remove_person` | Remove one person from a share. Their link stops working at once. | `share_id`, `recipient_id`, `idempotency_key` |
| `share_revoke` | `sharing.share_revoke` | Revoke one share. Every link it carries stops working at once. | `share_id`, `idempotency_key` |
| `share_rotate` | `sharing.share_rotate` | Replace a share's general access link, or on a Gem with scope all every person's link too. Each replaced link stops working at once. | `share_id`, `idempotency_key` |
| `share_set_consents` | `sharing.share_set_consents` | Lend or take back your connections, Datasets and secrets on a Gem editor share, or on a folder or Collection share for one Gem inside it. | `share_id`, `idempotency_key` |
| `share_resend_email` | `sharing.share_resend_email` | Send one named person their share email again. | `share_id`, `recipient_id`, `idempotency_key` |
| `received_place` | `sharing.received_place` | Put a shortcut to something shared with you in one of your workspaces. The item itself never moves. | item, `to_workspace_id` or `default` |
| `received_copy` | `sharing.received_copy` | Make your own copy of a prompt or context shared with you, in your Personal workspace, unless its owner turned copies off. | item |
| `received_remove` | `sharing.received_remove` | Take something shared with you off your list. Your access through the shares to you ends. | item |
| `sent_revoke` | `sharing.sent_revoke` | Close person rows and general access levels you shared, by id. | `recipient_ids` or `audience_ids` |

Every share write that takes `idempotency_key` needs it. A write that
answers `gem_share_route_pending` (503) or `share_replay_in_flight` (409) is
saved or still running: retry the same call with the SAME key. Reuse a key
only for the same request.

In an Uru thread these ops ask the person first, with this text:

| Op | The question |
| --- | --- |
| `share_create` | Gives people access to this work and emails them unless notify is false. |
| `share_add_people` | Gives more people access to this work and emails them unless notify is false. |
| `share_update` | Changes who can open this work, or how. |
| `share_set_consents` | Lends your connection, Dataset or secret to the people on a share. |
| `share_resend_email` | Emails this person again. |
| `share_remove_person` | Closes access one person may still be using. |
| `share_revoke` | Closes a share other people may still be using. |
| `share_rotate` | Replaces links other people may already be using. |
| `sent_revoke` | Closes access other people may still be using. |
| `set_share_settings` | Changes how widely this work is shared. |
| `transfer_ownership` | Gives Library work to somebody else. |

`received_place`, `received_copy` and `received_remove` ask nothing: they
change only your own list of what was shared with you, or add your own copy
to your Personal workspace.

### `share_create` fields

- `people`: at most 1,000 in one call. Each is `{ "email", "display_name"? }`
  or `{ "user_id" }` (a `user_id` from `share_people_search`).
- `message`: plain text, at most 500 characters. It goes in the email and in
  their Uru inbox.
- `notify`: `false` names the people without the email. They still get the
  share and the inbox card.
- `audience`: general access, the whole set; an absent key is off.
  `{ "anyone": true }` is anyone with the link, view only, behind the gate.
  `{ "organization": true }` is everyone in the item's organization after
  sign-in. `{ "workspace_ids": [...] }` is the members of up to 50 workspaces
  of the item's organization. On a kind other than a Gem, an organization or
  workspace level gives the share's role; `role`, when sent, must equal
  `kind`. A viewer share that names nobody and sends no `audience` opens to
  anyone with the link. Any other share names at least one person or opens
  general access, and a Gem editor share always names people.
- `gate`: the gate of the general access link. `type` is `none`, `email_otp`
  (the default), or `passcode`. A passcode gate needs `passcode`;
  `email_allowlist` lists the addresses and `@domains` an email code admits.
- `expires_at`: an ISO time when every link of the share stops working.
- `notify_on_open`: `off` (the default), `first_view_only`, or `every_view`.
- `download`: a file, folder or Dataset share. It is on by default, except on
  a share open to anyone.
- `version`: a Gem viewer share. `{ "mode": "latest" }` (the default) follows
  each newer ready Version; `{ "mode": "pinned", "version_id": "<uuid>" }`
  keeps one.
- `pack_consents`: a folder or Collection share. What the share lends each Gem
  inside it, as `[{ "artifact_id", "grant": [{ "kind", "id" }] }]`, from
  `pack_gems`. Only the owner of a connection, Dataset or secret may lend it.
- `name`: a name for the share.

The answer lists each person with `status` (`added` or `already`), their own
`linkUrl` where they have one, and `emailExpected`: `send`,
`test_environment` (outside Production only allowlisted addresses get email),
or `none`. It never says whether an address has an Uru account.

### `share_update` fields

`share_update` changes only the fields you send: `name`, `message` (`null`
clears it), `gate`, `expires_at` (`null` clears it), `notify_on_open`,
`download`, `audience`, `version`, and `search_indexing_disabled` (a Gem
viewer share). `audience` replaces the whole general access.

On a Gem, `version` moves the share. `{ "mode": "latest" }` starts following.
A rollback is `{ "mode": "pinned", "version_id": "<uuid>", "rollback": true }`
to an older Version that this share served before.
`expected_current_version_id` makes the move compare-and-set.

### Take a live link away

Two `share_update` changes take a link from people who have it, and both are
refused with 409 `share_link_off_confirmation_required`. Nothing changes.

- `details.link_off_for: "everyone"`: the change leaves no general access on
  a share whose link works.
- `details.link_off_for: "non_members"`: the change moves an anyone link to an
  organization or workspace level, so people outside lose it.

Tell the person you work for who will lose the link and how many opened it
(`details.people_opened`). Send the same change with
`audience_confirm_link_off: true` only after that person agrees. People the
share names keep their own links.

### Share an automation with Editors

An Editor share of an automation also shares, as Editor, each Library item
the automation uses that you may share: its Agents, prompts, contexts,
Datasets and files. It never shares a Gem. Three writes give Editor and ask
first: `share_create` with `kind: "editor"`, `share_add_people` on an Editor
share, and a `share_update` of an Editor share that adds an organization or
workspace level. Each is refused with 409
`share_used_items_confirmation_required`, and nothing changes.

- `details.items` lists every item the automation uses: `item_id`, `kind`,
  `title`, `owner_name` and `withheld_reason`. `withheld_reason` is `null`
  for an item the share passes on, `cannot_share` when you may not share
  it, and `gem` for a Gem, which shares from its own dialog.
- Tell the person you work for which items Editors get too and which they
  do not, with why. Editors see an item that is not shared on the automation
  as "Not shared with you", and can still save the automation.
- Only after that person agrees, send the same call again with
  `confirm_used_items`: the `item_id` of each item whose `withheld_reason`
  is `null`, or `[]` when there is none.
- A list that changed in between is refused again with the new list. Ask
  again; do not resend the old ids.
- On a share of another kind, `confirm_used_items` is refused with
  `share_field_not_for_kind`.

### Who may share

- Reading an item's shares needs edit access to the item. Every share write
  needs edit access and the right to share: the owner, or an Editor while
  "Editors can share" is on. An outside Editor counts.
- `library_collab op="set_share_settings"` with `writers_can_share: false`
  turns "Editors can share" off. When Editors added people or links, it is
  refused with 409 `share_settings_revoke_confirmation_required`
  (`details.people`, `details.links`) and changes nothing. Send
  `confirm_revoke_editor_shares: true` only after the owner agrees: the
  access those Editors gave ends.
- `copy_requires_writer_permission: false` lets Viewers make a copy in their
  own Library. There is no share-as-copy.
- A person or level lives only while the person who added it can still share
  the item.

### Roles and removal

- To change a person's role, call `share_create` with the new `kind` for that
  person, then `share_remove_person` on the old share.
- You cannot remove one person who came in through general access with
  `share_remove_person`. Remove the level instead.
- `share_remove_person`, `share_revoke` and `sent_revoke` send no email.
- `share_resend_email` works on any named row. A person with no Uru account
  gets a new sign-up pass in the email. The email counts toward the daily
  limit.

### The email limit

You can email at most 1,000 people in any 24 hours, across every kind. An
address you already emailed in that window does not count again. Over the
limit, the whole call is refused with 429 `share_send_limit` (`limit`,
`remaining`, `resets_at`) and nothing changes. A call that names more than
1,000 people is refused with 422 `share_people_too_many`. A workspace key's
emails count against the person who made the key.

## Packs: folders and Collections

A folder or Collection share reaches everything inside it, and the items added
later. A Collection share gives its people view access to the members; to edit
a member, a person needs a share of that member.

A Gem inside a pack opens as a view-only Gem link. It runs your connections,
Datasets and secrets only with a pack consent:

1. Call `sharing_query op="pack_gems"` on the folder or Collection. It lists
   each Gem (at most 200) with what it uses and whether you can lend it.
2. Pass `pack_consents` on `share_create`, or later call
   `share_set_consents` with `share_id`, `artifact_id`, and `grant` or
   `revoke`.

Without a consent, the Gem opens without that data and the call answers 403
`gem_share_consent_required`. Nothing starts lent.

## What was shared with you

- One card per item, from every workspace you are in. The role is the highest
  of every way you reach the item.
- `received_place` with `to_workspace_id` puts a shortcut in that workspace;
  `default: true` puts it back in its default place. An Editor from outside
  the item's workspace gets a shortcut in their Personal workspace by default;
  a Viewer or Commenter gets none until they place one. Placing never moves
  the item, its folder, its connections or its edit rights, and every call on
  the item runs in the item's workspace.
- A Gem viewer card cannot be placed: 422 `share_placement_not_available`.
  Its card and pins already reach every workspace.
- `received_copy` makes your own copy of a prompt or context whose card says
  `copy: "allowed"`. The copy lands at the root of your Personal workspace,
  named "{name} (copy)", or "(copy 2)" and on when that name is taken. It
  answers `itemId`, `title`, `workspaceId` and `workspaceName`. Each call
  makes another copy. To retry a call safely, send an `idempotency_key`
  (optional here) and send the same key again: the retry answers the copy
  the first call made. The same key with another item answers 409
  `share_idempotency_conflict`. A card that says
  `turned_off` answers 403 `share_copy_turned_off`; any other card answers
  409 `share_copy_not_available`. A credential bound to one workspace copies
  only when that workspace is your Personal one.
- `received_remove` answers `accessKeptThrough` when a workspace level
  still lets you in.
- `home_pins_manage op="pins_add"` with `kind="share"` and `target_id` set to
  the card's `itemId` pins it in the call's workspace. The pin stays where
  you pin it, and goes when your last way in ends.

## Credentials

| Caller | Share writes | Item share reads | `share_opens` | Received, sent, counts |
| --- | --- | --- | --- | --- |
| A person (sign-in, OAuth, cross-workspace key) | yes | yes | the row's sender and the share's creator | yes, every workspace |
| A thread token | items in its workspace; `audience.workspace_ids` only that workspace | items in its workspace | the same, items in its workspace | items in its workspace |
| A workspace API key | named Viewers and Commenters only (`people` with `kind` `viewer` or `commenter`); no `audience`, Editor or consents | items in its workspace, with no contact names or opens | refused | refused |
| A Gem token | refused | refused | refused | refused |

- A refused person-only read answers 403 `personal_caller_required`.
- A workspace key whose maker left the workspace or was deactivated is
  refused on every write with 403 `key_creator_inactive`. A key resends only
  the rows it added.

## Refusals

| Code | Status | Meaning |
| --- | --- | --- |
| `share_field_not_for_kind` | 422 | A field the kind or role does not take; `details.field` names it. |
| `share_audience_needs_organization` | 422 | A workspace or organization level on an item outside a real organization, or a change to a level you may only remove. |
| `share_people_too_many` | 422 | More than 1,000 people in one call. |
| `share_message_too_long` | 422 | A note over 500 characters. |
| `share_send_limit` | 429 | Over 1,000 people emailed today. Nothing changed. |
| `share_link_off_confirmation_required` | 409 | The change takes a live link away. Confirm with the person first. |
| `share_used_items_confirmation_required` | 409 | An Editor share of an automation also shares the Library items it uses. Confirm `details.items` with the person first. |
| `share_settings_revoke_confirmation_required` | 409 | Turning "Editors can share" off ends access Editors gave. |
| `share_placement_not_available` | 422 | A Gem viewer card cannot be placed. |
| `share_copy_turned_off` | 403 | The owner lets only people who can edit the item make a copy. |
| `share_copy_not_available` | 409 | The card offers no copy: not an open View only or Can comment card of a prompt or context that a row you hold reaches. |
| `gem_share_consent_required` | 403 | A Gem runs a connection, Dataset or secret nobody lent. |
| `gem_share_route_pending` | 503 | The share is saved and a Gem link is settling. Retry with the same key. |
| `share_replay_in_flight` | 409 | The same key is still running. Retry with the same key. |
| `personal_caller_required` | 403 | The op belongs to a person, not a key or a Gem. |
| `key_creator_inactive` | 403 | The workspace key's maker left or was deactivated. |

## Removed ops

A removed op is refused by name (`share_op_removed`, `gem_op_removed`) and the
refusal names the op to use.

| Removed | Use |
| --- | --- |
| `gem_control_plane` `share_create`, `share_update`, `share_add_people`, `share_remove_person`, `share_revoke`, `share_rotate`, `share_set_consents` | the same op on `library_collab` |
| `gem_query` `shares_list`, `share_get`, `share_analytics` | `sharing_query` `item_shares`, `share_get`, `share_opens` |
| `sharing_query list_shares` | `item_shares` for one item, `received_list` for what was shared with you |
| `library_collab share`, `set_permissions` | `share_create` (a role change is `share_create`, then `share_remove_person`) |
| `library_collab unshare` | `share_remove_person`; with no item, `received_remove` |

## Examples

Share a folder with a client, as Viewers, with a note:

```json
{
  "op": "share_create",
  "path": "library/Clients/Alder Board Pack",
  "kind": "viewer",
  "people": [{ "email": "dana@alder.example", "display_name": "Dana Reyes" }],
  "message": "The board pack for Thursday.",
  "idempotency_key": "share-board-pack-dana"
}
```

Open a prompt to anyone with the link, behind an email code for one domain:

```json
{
  "op": "share_create",
  "path": "library/Prompts/Intake Questions.md",
  "audience": { "anyone": true },
  "gate": { "type": "email_otp", "email_allowlist": ["@alder.example"] },
  "idempotency_key": "intake-questions-alder-link"
}
```

Let the whole organization edit a Dataset after sign-in:

```json
{
  "op": "share_create",
  "path": "library/Data/Pipeline",
  "kind": "editor",
  "audience": { "organization": true, "role": "editor" },
  "idempotency_key": "pipeline-org-editors"
}
```

Make Dana an Editor where she was a Viewer:

```json
{ "op": "share_create", "path": "library/Clients/Alder Board Pack", "kind": "editor", "people": [{ "email": "dana@alder.example" }], "idempotency_key": "board-pack-dana-editor" }
```

```json
{ "op": "share_remove_person", "share_id": "<viewer share id>", "recipient_id": "<Dana's row>", "idempotency_key": "board-pack-dana-viewer-off" }
```

Put a file shared with you into one of your workspaces:

```json
{
  "op": "received_place",
  "item_id": "<itemId from received_list>",
  "to_workspace_id": "<one of your workspaces>"
}
```

Close two rows you shared, from `sent_list`:

```json
{ "op": "sent_revoke", "recipient_ids": ["<row id>", "<row id>"] }
```
