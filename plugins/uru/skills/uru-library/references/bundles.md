# Bundles

A Bundle is a live pack: a visible Library item that holds items from any
folders of its workspace, in one order, shared as one. The reads are
`bundles_query` ops and the writes are `bundles` ops. Name a Bundle by
`bundle` (its Library item id or its Library path), and each item by
`{ "item_id" }` or `{ "path" }`. A shortcut names its target.

The code name of a Bundle is `collection`. Some answer keys, refusal reasons
and error codes still say `collection` (for example `collectionId`,
`collection_forbidden`). They mean the Bundle.

## Contents

- [What a Bundle holds](#what-a-bundle-holds)
- [Who does what](#who-does-what)
- [Sharing a Bundle](#sharing-a-bundle)
- [Versions and Publish](#versions-and-publish)
- [Save an Agent as a Bundle](#save-an-agent-as-a-bundle)
- [Needs](#needs)
- [Where a Bundle loads](#where-a-bundle-loads)
- [Import a plugin](#import-a-plugin)
- [Check for updates](#check-for-updates)
- [Export a Bundle or an Agent](#export-a-bundle-or-an-agent)
- [Reads: `bundles_query`](#reads-bundles_query)
- [Writes: `bundles`](#writes-bundles)
- [Callers](#callers)
- [Old names](#old-names)
- [Examples](#examples)

## What a Bundle holds

- Files, Datasets, skills, Agents, Gems, workflows, and rubrics from the
  Bundle's own workspace. Only a rubric's owner can add the rubric.
- Another Bundle, one level deep: a Bundle that holds no Bundle can go in a
  Bundle that sits in no Bundle. A deeper add is refused with reason
  `collection`, and the add list marks that Bundle `too_deep`.
- A folder is not an item of a Bundle.
- At most 500 items, and at most 50 in one add.
- Each item stays in its own folder. Removing an item or deleting the
  Bundle never moves or deletes the item.
- An item stays only while the person who added it can still share it.

## Who does what

| Person | Can |
| --- | --- |
| Owner | Everything: add, remove, reorder, rename, describe, save a Version, publish, share, move, and delete. |
| Editor (an `editor` share of the Bundle) | Add, remove, and reorder items they can share, rename, describe, save a Version, and publish. Share it while "Editors can share" is on. An Editor from outside the workspace counts. |
| Viewer | Open the items they can see. See the live Version and the Versions before it. |

Only the owner deletes a Bundle; anyone else is refused with 403
`collection_forbidden`. An Editor share of a Bundle gives its people view
access to the items. To edit an item, a person needs a share of that item.

## Sharing a Bundle

- Share it with `library_collab op="share_create"` and the Bundle as the
  item. `kind` is `viewer` or `editor`, and anyone with the link is allowed
  (view only). `share_add_people` and `share_move_person` take the same two
  roles. CLI: `uru shares create <bundle> --role viewer|editor`.
- A Viewer can use and view the items. An Editor can change the Bundle's
  list, save Versions and publish; edit rights on an item still come from its
  own share. The answers of `share_create`, `share_update`,
  `share_add_people` and `share_move_person` on a Bundle carry
  `role_meaning` with these words, and a `dry_run` report names the role
  and says the same in `lines`.
- Everyone the Bundle is shared with can open its items at once, including
  items added later. `items_add` sends no email.
- A Gem in a Bundle opens as a view-only Gem link. It runs with what the Gem
  holds, as the person who put each one in. A Gem with no ready Version reads
  `openMode: "not_ready"` until its first Version is ready.
- The opens of a Bundle are in `distribution_query op="item_results"`, item
  by item.

## Versions and Publish

People get the live Version of a Bundle. A change to the list does not reach
them until an owner or Editor saves a Version and publishes it.

- `version_save` keeps the list as it is now as a new Version, with an
  optional `note`. It changes nothing people get. It takes an
  `idempotency_key`: a retry with the same key answers the first Version.
- `publish` makes a saved Version live for everyone the Bundle is shared
  with. Name the Version by number or id in `version`, and pass the live
  Version you last saw in `expected_live_version` (`null` when none was
  live). When another Version went live since, the publish is refused with
  409 `collection_version_conflict`; read `versions_list` again. Publishing
  an older Version puts it back live. A Version that is live already answers
  `published: false`.
- A Viewer is refused both with 403 `collection_forbidden`, and
  `versions_list` shows a Viewer no Version saved after the live one.
- `versions_compare` with no `to` compares with the list as it is now; only
  an owner or Editor may.

## Save an Agent as a Bundle

`create` with `agent` (the Agent's item id or path, in this workspace) puts
the Agent and each link that comes with it in a new Bundle and makes
Version 1 live. Leave out `items`. It works while Save as Bundle is on for
you; else it is refused with 422 `collection_invalid` ("Save as Bundle is not on for you yet.").

With `dry_run: true` nothing changes: the answer is `applied: false`,
`goesIn` (each item with `kind`, `name` and `private`) and `staysOut` (each
link with its `reason` and a `why` in plain words). A dry run only reads, so
it asks no approval.

| `reason` | `why` |
| --- | --- |
| `cannot_share` | You cannot share this item. |
| `personal_workspace` | Only you can see it here. Move it to the Bundle's workspace to add it. |
| `other_workspace` | It is not in this workspace. |

`items_add` with an Agent also answers `comesWith`: for each Agent added,
the `items` that came with it and the links `left_out`, with the same
`reason` and `why`.

## Needs

The Agents and Workflows in a Bundle need apps. `needs_list` lists each
Need (an app, an offered Gem tool or a connector) with your own status:
`connected`, `not_connected`, `can_adopt`, `waiting`, `not_allowed`,
`not_in_workspace` ("Not available to you") or `ask_gem_owner`. Only your
own accounts, adoptions and Gem tool requests count; nobody's account is
lent to you through a Bundle, and a Need grants nothing. Pass `version` to
read the Needs a saved Version kept.

A workspace admin can pick, for a Need, the account a person offers to the
workspace that people see first: `needs_map` with `app` and `offer` (the
`offerId` of the offer). `needs_unmap` clears the pick. A pick gives nobody
access: each person still asks to use the account with
`connections op="adopt"`, and an admin answers with
`connections op="adoption_answer"`. Anyone else is refused with 403
`collection_forbidden`, and an agent's own token (a Run's) is refused
with `needs_person`: the admin picks it in Uru or as themselves.

## Where a Bundle loads

A Bundle is off in your chats until a level turns it on, and then it loads
its live Version. `settings_get` reads where it loads, as you see it:
`inMyChats` (your own switch), `teams`, `wholeWorkspace`, `blocked` and
`blockReason`, and `can` (what you may change; `can.teams` lists the team
ids). `settings_set` changes it:

- `in_my_chats`: your own switch. Anyone who can open the Bundle sets it.
- `teams_add`, `teams_remove`, `whole_workspace`: a team admin or workspace
  admin who can edit the Bundle and share it. A Bundle loads for teams or
  for the whole workspace, not both (409 `skill_level_or_team`).
- `block` with an optional `block_reason` (at most 500 characters): a
  workspace Owner or Admin only, also for a Bundle they cannot open. A
  Block wins over every level: the Bundle never loads in the workspace.

Both follow the owner's Bundle settings switch: while it is off they are
refused with 422, as the Settings tab is. A Run's own token may change only
the caller's own `in_my_chats`: a team level, the whole workspace or a Block
is refused with `needs_person`. To Block an Agent, Gem, skill or Workflow,
or to list every item of the workspace, read `uru-workspace-admin`.

## Reads: `bundles_query`

| Op | Registry id | What it does | Required |
| --- | --- | --- | --- |
| `list` | `bundles.list` | List the Bundles in this workspace that you can change. | none |
| `get` | `bundles.get` | Read one Bundle and the items in it that you can open, in order. | `bundle` |
| `versions_list` | `bundles.versions_list` | List the saved Versions, newest first. | `bundle` |
| `version_get` | `bundles.version_get` | Read one saved Version, by number or id. | `bundle`, `version` |
| `versions_compare` | `bundles.versions_compare` | Compare a Version with another Version, or with the list now. | `bundle`, `from` |
| `version_preview` | `bundles.version_preview` | What Save version would keep now, and the next Version number. | `bundle` |
| `needs_list` | `bundles.needs_list` | The apps it needs, each with your own status. | `bundle` |
| `settings_get` | `bundles.settings_get` | Where it loads: In my chats, teams, the whole workspace, its Block. | `bundle` |
| `check_updates` | `bundles.check_updates` | The Source tab: pinned commit, new commits, last check. | `bundle` |

`list` takes `q`, `folder_path`, `contains_item_id`, `cursor`, and `limit` (at
most 100). With `contains_item_id`, each row says whether it holds the item,
and the answer says whether you can share the item into one.

`get` lists each item with its `openMode`: `item` (its own page),
`pack_gem` (a Gem reached only through the pack), or `not_ready`.

## Writes: `bundles`

| Op | Registry id | What it does | Required |
| --- | --- | --- | --- |
| `create` | `bundles.create` | Create a Bundle: a pack of files and other Library items from different folders, to share as one. | `name`, `idempotency_key` |
| `update` | `bundles.update` | Rename a Bundle or change its description. | `bundle`, `name` or `description` |
| `delete` | `bundles.delete` | Delete a Bundle. The items stay in their folders. | `bundle` |
| `items_add` | `bundles.items_add` | Add items you can share to a Bundle. Everyone with access to the Bundle can open them at once. | `bundle`, `items` |
| `items_remove` | `bundles.items_remove` | Remove items from a Bundle. The items stay in their folders. | `bundle`, `items` |
| `items_reorder` | `bundles.items_reorder` | Put the items of a Bundle in a new order. | `bundle`, `order` |
| `version_save` | `bundles.version_save` | Save the list as it is now as a new Version. | `bundle`, `idempotency_key` |
| `publish` | `bundles.publish` | Make a saved Version live for everyone the Bundle is shared with. | `bundle`, `version`, `expected_live_version` |
| `needs_map` | `bundles.needs_map` | Workspace admin: pick the offered account people see first for a Need. | `bundle`, `app`, `offer` |
| `needs_unmap` | `bundles.needs_unmap` | Workspace admin: clear that pick. | `bundle`, `app` |
| `settings_set` | `bundles.settings_set` | Change where it loads, or Block it (workspace admins). | `bundle`, one setting |

- `create` takes `description`, `folder_path` (a folder of this workspace you
  can edit; the Library root when left out), and `items` in order.
- `items_add` answers `added`, `already`, `refused`, and `reachedPeople`
  (how many people can now open the added items). Each refused item has a
  `reason`: `not_shareable` (you can open it but not share it), `folder`,
  `collection` (a Bundle), `trashed`, `other_workspace`, or `not_found`.
- `items_remove` answers `removed` and `notMembers`.
- `items_reorder` takes `order`: the `item_id` of every item you can see,
  once each, first to last. Any other list is refused with 409
  `collection_order_mismatch`.
- Move a Bundle with `library_fs op="mv"`.

In an Uru thread these ops ask the person first, with this text:

| Op | The question |
| --- | --- |
| `items_add` | Gives everyone the Bundle is shared with access to these items. |
| `items_remove` | Removes items people may still be opening. The items stay in their folders. |
| `delete` | Deletes a Bundle other people may still be opening. The items stay in their folders. |
| `publish` | Changes what everyone the Bundle is shared with gets: they get this Version. |
| `needs_map` | Changes the account people of this workspace see first for a Need of the Bundle. |
| `needs_unmap` | Clears the account people of this workspace see first for a Need of the Bundle. |
| `settings_set` | Changes where a Bundle loads for you, a team or the whole workspace, or Blocks it for everyone here. |

## Import a plugin

A plugin from Claude, Codex, Cursor, Copilot or Uru comes in through the
one Import door, `library.import` (`library_fs op=import`), up to 1 GB. A
plugin becomes a Bundle; one skill, agent or connector file becomes a
skill, an Agent, or a Bundle with one Need. There is no `bundles.import`.

1. Start from one source:
   - a zip or a folder: `filename` and `size_bytes` answer `upload`, where
     to send the bytes; then `upload_id` makes the import job;
   - a GitHub link: `git_url` (`https://github.com/<owner>/<name>`) and
     `ref` (the default branch when you leave it out); Uru reads one fixed
     copy;
   - a plugin from a plugin list: `job_id` of the ready list and `plugin`,
     a name from the plan's `listedPlugins`.
2. Read `library.import_plan` (`library_query op=import_plan`, `job_id`)
   until the job's `status` is `ready`. Show the person the plan: what is
   Imported, what Needs a connection, what is Kept but not used here, and
   what is Refused, each with its reason.
3. Import and publish: `library.import` with `job_id` alone. The Bundle is
   at Version 1, live. When the plan names `earlierImport`, send its
   `itemId` as `update_item_id` to save a new Version of that Bundle
   instead; the person publishes it when ready.
4. Read the end with `library.import_report` (`library_query
   op=import_report`): `resultItemId`, and `leftOut` for files that did not
   come in.

Nothing is connected for anyone and no permission is given: each person
connects their own account. Only a person signed in to Uru imports, on
their own sign-in. A chat gets `needs_person`: the person uses Import in the
Library or `uru library import <file.zip|folder|GitHub link>`.

## Check for updates

`check_updates` reads the Source tab of a Bundle you can open: `source`
(`kind` is `git`, `upload` or `plugin_list`; for a Git link, `git.url`,
`git.ref` and `git.commitSha`, the pinned commit of the live Version),
`updateAvailable` (the source has `newCommits` since that commit),
`checkedAt` and `checkProblem`, and `message` in plain words. It saves
nothing: Uru checks a Git link once a day, and the person who imported the
Bundle runs Check for updates on the Source tab. That only looks: it reads
the new commits into an update to review (`lastCheck.status` `ready`, only
for a person who can change the Bundle). Read what changes with
`library_query op=import_plan` and `lastCheck.jobId`. The person reviews it
and presses Save as Version N, which saves a new Version
(`lastCheck.savedVersionId`); nothing goes live until someone publishes. A zip cannot tell Uru about updates: import
the new zip with `update_item_id`. A Bundle made in Uru has no source and
answers 404 `import_source_not_found`. Only a person signed in to Uru reads
it; a chat gets `needs_person`, and the person runs
`uru bundles check-updates <bundle>`.

## Export a Bundle or an Agent

`library_query op=export_preview` reads what the plugin file of a Bundle
or an Agent will hold, before anything is written. Name it by `path` or
`item_id`. `for` names the outside apps (`claude`, `cursor`, `copilot`,
`codex`; all four when you leave it out; Uru is always written).
`version` picks a Bundle Version (the live one when you leave it out; an
Agent has no Version). `include_uru_connector` (true when you leave it
out) adds one connector named `uru`. `include_dataset_rows` adds the
Dataset rows the person may download. The answer is `report` (`goes`,
`staysHere` with a reason, `needs`, `toolRules`, `lost` for what each
outside app will not get, `datasets`, `nested`, `uruConnector`,
`fileParts`) and `message`, the same report as Export in the Library.

`op=export_file` makes the file: the same `report` and `file` (`name`,
`bytes`, `contentBase64` of the zip), up to 320 KB, so the answer fits
one tool result. A larger file answers 413 `export_too_large_for_tool`:
the person uses Export in the Library or
`uru bundles export <bundle>` / `uru agents export <agent>`, which write
files up to 200 MB.

An export changes nothing in Uru. The file never holds an account, a
credential or an Uru id; a Private item and the person's accounts stay
here. Only a person signed in to Uru exports, on their own sign-in. A chat
in Uru gets `needs_person`.

## Callers

A person and a thread token read and change Bundles in the call's
workspace. A workspace API key reads only. A Gem token is refused with 403
`personal_caller_required`.

## Old names

The `collections` and `collections_query` tools are now `bundles` and
`bundles_query`, and the `collections.*` registry ids are now `bundles.*`.
An old tool name is refused with `tool_renamed`, and an old id in
`uru operations run` is refused too; each refusal names the new one.
`collection_id` and `collection_path` are refused; pass `bundle`. The CLI
command `uru collections` is now `uru bundles`, and its `add`, `remove` and
`reorder` are now `uru bundles items add|remove|reorder`. The old op
`publish` (share the Bundle) is gone; `publish` now makes a saved Version
live.

The old ops of the first Collections are refused by name with
`collection_op_removed`, and the refusal names what to use:

| Removed | Use |
| --- | --- |
| `members_add`, `members_remove` | `items_add`, `items_remove` |
| `members_set` | `items_add` and `items_remove`, then `items_reorder` |
| `private_add`, `private_remove` | nothing: a Bundle holds one list for everyone who can open it |
| `link_create` | `library_collab share_create` |
| `link_update` | `library_collab share_update` |
| `unpublish`, `link_revoke` | `library_collab share_revoke` |
| `publication_get` | `sharing_query item_shares` |
| `analytics` | `distribution_query item_results` |

## Examples

Create a Bundle with two items:

```json
{
  "op": "create",
  "name": "Q3 Board Review",
  "items": [
    { "path": "library/Board/Q3 deck.pdf" },
    { "path": "library/Board/Minutes.md" }
  ],
  "idempotency_key": "q3-board-review"
}
```

Add an item:

```json
{
  "op": "items_add",
  "bundle": "library/Q3 Board Review",
  "items": [{ "path": "library/Finance/Q3 forecast" }]
}
```

Save a Version, then publish it:

```json
{ "op": "version_save", "bundle": "library/Q3 Board Review", "note": "Added the forecast", "idempotency_key": "q3-v3" }
```

```json
{ "op": "publish", "bundle": "library/Q3 Board Review", "version": 3, "expected_live_version": 2 }
```

Share it with a client as a Viewer:

```json
{
  "op": "share_create",
  "path": "library/Q3 Board Review",
  "people": [{ "email": "dana@alder.example", "display_name": "Dana Reyes" }],
  "message": "Everything for Thursday's board meeting.",
  "idempotency_key": "q3-board-review-dana"
}
```
