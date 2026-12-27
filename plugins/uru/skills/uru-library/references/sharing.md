# Sharing

Files, folders, Datasets, skills, workflows, Agents, Bundles and rubrics share
with `share_create`. A Gem has one share list instead: read
[Share a Gem](#share-a-gem) first when the item is a Gem. The writes
are `library_collab` ops and the reads are `sharing_query` ops. Name the item
by its visible `path` or its `item_id`. A share of a shortcut is a share of its
target.

## Contents

- [Share a Gem](#share-a-gem)
- [What each kind takes](#what-each-kind-takes)
- [Reads: `sharing_query`](#reads-sharing_query)
- [Writes: `library_collab`](#writes-library_collab)
- [Packs: folders and Bundles](#packs-folders-and-bundles)
- [What a link opens](#what-a-link-opens)
- [What was shared with you](#what-was-shared-with-you)
- [Credentials](#credentials)
- [Refusals](#refusals)
- [Removed ops](#removed-ops)
- [Examples](#examples)

## Share a Gem

A Gem has one list of who may open it, and one address that they all open.
Change the list with these ops (CLI: `uru shares gem-list`):

| Task | Op |
| --- | --- |
| Read the list, General access and waiting requests | `sharing_query op="gem_list"` |
| Find people, contacts, companies, workspaces or the Organization | `sharing_query op="gem_list_search"` |
| Add Viewers or Editors | `library_collab op="gem_list_add"` |
| Change a row's role, Version, end date or pause | `library_collab op="gem_list_change"` |
| Remove a row | `library_collab op="gem_list_remove"` |
| Restricted or Anyone, a passcode, and the settings for everyone | `library_collab op="gem_list_general_access"` |

- `share_create` and `share_items` also put people on a Gem's list when they send
  only `people` with a role, a Version, an end date and a note. With no `people`,
  an open `audience`, a passcode, an email allowlist or another link setting,
  they are refused (`share_invalid`), and the error names the op to use.
- `share_get`, `item_shares`, `share_opens`, `share_resend_email` and
  `share_sign_out` work on a Gem's list too.
- Teams and email domains are not on a Gem's list. Add people, a company's
  contacts or a workspace.
- `share_pause`, `share_resume`, `share_rotate`, `share_app_address`,
  `share_team_add`, and `share_update` with a `gate` or an `audience` are only for
  the few older Gems whose `gem_list` answers `unmoved_shares` above 0. Do not
  use them on another Gem.

The `uru-gems` skill's Shares reference has the fields of each op.

## What each kind takes

| Item kind | Roles (`kind`) | Settings of a viewer or commenter share |
| --- | --- | --- |
| Gem | `editor`, `viewer` | See [Share a Gem](#share-a-gem) |
| Bundle | `editor`, `viewer` | `gate`, `notify_on_open` |
| Folder | `editor`, `commenter`, `viewer` | `gate`, `notify_on_open`, `download` |
| File, Dataset | `editor`, `commenter`, `viewer` | `gate`, `notify_on_open`, `download` |
| Skill | `editor`, `viewer` | `gate`, `notify_on_open`, `download` |
| Workflow, Agent | `editor`, `viewer` | `gate`, `notify_on_open` |
| Rubric | `editor`, `viewer` | `gate`, `notify_on_open` |

- A field that the item's kind or the share's role does not take is refused
  with 422 `share_field_not_for_kind` and names the field.
- An editor share has no link settings. People outside the item's workspace
  may be Editors on every kind.
- An Editor of a Gem uses every connection, Dataset
  and secret the Gem holds, as the person who put it in. See the `uru-gems`
  skill.
- Anyone with the link is always view only.
- A share of a rubric you neither own nor edit is refused as not found, and
  nothing is written.

## Reads: `sharing_query`

| Op | Registry id | What it does | Required |
| --- | --- | --- | --- |
| `item_shares` | `shares.list` | List who has access to one Library item of any kind, such as a file, folder, rubric or Gem: each person, their role and their link, the general access, and what you may do. Only for people who can change its sharing. | `item_id` or `path` |
| `share_get` | `shares.get` | Read one share with its people, each person's state and own link. | `share_id` |
| `share_opens` | `shares.opens` | Read who opened a share, when and for how long. Only the person who added that person and the person who made the share see it. | `share_id` |
| `share_people_search` | `shares.people_search` | Search the people of the item's workspace or organization, and your own contacts, to share an item with. | item, `q` |
| `audience_people` | `shares.audience_people` | List the people who came in through one workspace or organization level of a share. | `share_id`, `audience_id` |
| `received_list` | `shares.received_list` | List everything shared with you (received and incoming), one card per item, from every workspace you are in. | none |
| `received_get` | `shares.received_get` | Read one item shared with you and every way you can open it. | item |
| `sent_list` | `shares.sent_list` | List what you shared, one row per person or general access level. | none |
| `share_counts` | `shares.counts` | Count the shares that need you and the people you shared with who have not signed up yet. | none |
| `send_allowance` | `shares.send_allowance` | Read how many more people you can email today. | none |
| `link_open` | `shares.link_open` | Open a share link by its address or key under the link's own gate: its state, item kind and name, your role, the sharer's first name, and its content when it needs no code or passcode. A folder link lists its entries as they are now; item_id opens one entry that is not a folder or a Gem. A skill link lists its files; file reads one (text opens, other files give name and size only). A link that needs a code or passcode answers its gate only: open that one in a browser. | `link` |
| `share_team_choices` | `shares.team_choices` | List the teams of a Gem's workspace you can share it with, with how many people each has. | item |
| `gem_parts` | `shares.gem_parts` | List the parts of a Gem that people you made its Editors cannot open: its Datasets and the files and Datasets in its folder, each with its owner and whether you may share it, and the accounts the Gem runs. Changes nothing. | item, `emails` |
| `gem_list` | `shares.gem_list` | Read a Gem's one share list: each row (a person, a contact, a workspace or the Organization) with its role, Version, end date and pause, the Gem's General access with its settings for everyone (`read_receipts`, `allow_questions`, `viewers_can_copy`, `link_preview_enabled`), and the requests that wait. | item |
| `gem_list_search` | `shares.gem_list_search` | Find people, contacts, companies, workspaces and the Organization to add to a Gem's share list. Changes nothing. | item, `q` |

- Only the owner, and an Editor while "Editors can share" is on, read who has
  an item: `item_shares`, `share_get`, `audience_people`, `gem_list` and
  `list_permissions` refuse everyone else with 403.
- `item_shares` answers `caller`: whether you may manage the shares, whether
  you see contact names and opens, your send allowance, and the item's
  "Editors can share" and copy settings. A general access level you may only
  remove carries `removeOnly`. On a Gem, `anyonePausedByWorkspace: true`
  means a workspace Owner or Admin paused every "Anyone with the link" Gem
  link, so this link's anyone access is off until they resume the pause.
  Tell the person that, and do not change the share to work around it.
- `received_list` filters: `q` (2 to 200 characters), `kind`, `role`, `state`
  (`needs_you`, `open`, `expired`), `from_contact_id`,
  `placed_in_workspace_id`, and `sort` (`modified`, the default; `shared`;
  `name`). Folders come first. Each card has `itemId`, the item, your highest
  role, the sender, the message, its placement, whether you can place it,
  how to open it, and its link's `gate`.
- `sent_list` filters: `status` (`active`, `waiting_sign_up`, `expired`,
  `revoked`), `opened` (`opened`, `not_opened`), `kind`, `role` (`editor`,
  `commenter`, `viewer`), `to_contact_id`, `to_company_id`, `to_audience`
  (`anyone` for the Everyone links, `workspace_or_organization` for the
  workspace and Organization levels), `in_workspace_id`, and `q`. A person
  row no login holds says when its sign-up link ends (`pass_expires_at`); an
  older general access level says `remove_only`.
- `link_open` takes the full address (`https://.../s/<key>`) or the key.
  It drops anything after `#`. It answers `state` (as the share page reads
  it: `needs_code`, `needs_passcode`, `open`, `signed_in_redirect`,
  `gem_redirect`, `expired`, `removed` and the rest), `kind`, `name`,
  `role`, `gate`, `sharedByFirstName`, `nextStep` (what to tell the
  person), and `content` (the page's `view` and the `preview` of its one
  item) only when the state is `open`. A link that needs an email code or a
  passcode answers its gate and no content, also for an agent: it sends no
  code and takes no passcode, so tell the person to open it in a browser. A
  link shared with the person themselves answers `signed_in_redirect` with
  the `itemId` to read with the Library tools. A Gem link answers its
  `openUrl`. It counts no open, and a workspace key or a Gem token may not
  call it.
- A folder or Bundle link's `content.view.entries` are its items as they are
  now, each with `ownerName` and `modifiedAt` when they are known.
  `ownerName` is the full name for an item of the person who sent the
  share, and only the first name for an item of anyone else.
  Send `item_id` with one entry's `itemId` to get that entry's `preview`.
  A folder or Gem entry gives the view with `preview` null: a folder's
  items are already in `entries`, and a Gem opens only in a browser.
- A skill link's `preview.files` lists the other files of the skill (path,
  size, type). Send `file` with one path to read it in `content.file`: a text
  file answers its text (at most 1 MB), any other file its name and size
  only. A file that is not part of the shared skill is not found. A skill
  inside a folder or Bundle link needs its `item_id` too. No answer carries a
  download address, also when the share allows downloads.
- Lists page with `cursor` and `limit` (at most 100). Pass the answer's
  `nextCursor` back as `cursor`.
- The answers use camelCase keys. The `rows` of `received_get` and
  `sent_list`, and a refusal's `details`, keep snake_case keys
  (`recipient_id`, `shared_at`, `details.link_off_for`).

## Writes: `library_collab`

| Op | Registry id | What it does | Required |
| --- | --- | --- | --- |
| `share_create` | `shares.create` | Share any Library item, such as a file, folder, rubric or Gem, with named people such as a client, with general access, or both. Each new person gets their own link and one email unless notify is false. A person who already has access keeps one access, changed to this role and these settings. A rubric takes Editor or Viewer, never Commenter or download. A Bundle takes Editor or Viewer: an Editor changes the Bundle's list, saves Versions and publishes, and gets no edit on an item through the Bundle; the answer carries `role_meaning`. | item, `idempotency_key` |
| `share_update` | `shares.update` | Change one share: its name, note, gate, expiry, open notices, download, general access, or a Gem's Version. | `share_id`, one field, `idempotency_key` |
| `share_add_people` | `shares.people_add` | Name more people on one share, with its role and settings. Each new person gets their own link and one email unless notify is false. A person who already has access moves onto this share. | `share_id`, `people`, `idempotency_key` |
| `share_remove_person` | `shares.people_remove` | Remove one person from a share. Their link stops working at once. | `share_id`, `recipient_id`, `idempotency_key` |
| `share_move_person` | `shares.people_move` | Change one person's role on an item in one step, by their row. They keep their link, and their end, note, gate, download and open notices stay. Their other links end. | `share_id`, `recipient_id`, `role`, `idempotency_key` |
| `share_revoke` | `shares.revoke` | Revoke one share. Every link it carries stops working at once. | `share_id`, `idempotency_key` |
| `share_rotate` | `shares.link_rotate` | Replace a share's general access link, or on a Gem with scope all every person's link too. Each replaced link stops working at once. | `share_id`, `idempotency_key` |
| `share_app_address` | `shares.app_address` | Make a Gem share's Link the Gem's app address: the Gem's own address and its custom domain open that Link, behind its gate. Only a Link anyone may open. The Link that was the app address keeps its own address. | `share_id`, `idempotency_key` |
| `share_pause` | `shares.pause` | Pause a Gem share's Link: it answers "This link is paused" and serves nothing until it is resumed. Its address, people, gate, Version and app address stay. | `share_id`, `idempotency_key` |
| `share_resume` | `shares.resume` | Resume a paused Gem share's Link: it serves again as it was. | `share_id`, `idempotency_key` |
| `share_resend_email` | `shares.email_resend` | Send one named person their share email again. | `share_id`, `recipient_id`, `idempotency_key` |
| `gem_role_set` | `shares.gem_role_set` | Set the Gem role of one person, General access level or email domain on a Gem Viewer share, only while it holds `expected_gem_role_key`. | `share_id`, `entry`, `gem_role_key`, `expected_gem_role_key` |
| `gem_role_move` | `shares.gem_role_move` | Move everyone who holds one Gem role on a Gem to another Gem role, in one step. | item, `from_gem_role_key`, `to_gem_role_key` |
| `received_place` | `shares.received_place` | Choose which of your workspace Libraries hold a file or other item someone shared with you, or take it out of all of them. The item itself never moves. | item, `workspace_ids` |
| `received_remove` | `shares.received_remove` | Remove something shared with you: your access ends and its card leaves your list. Access a workspace gives you stays. | item |
| `sent_revoke` | `shares.sent_revoke` | Close person rows and general access levels you shared, by id. | `recipient_ids` or `audience_ids` |
| `share_team_add` | `shares.team_add` | Share a Gem with a team of its workspace on one viewer share, with a viewer role. Who is in the team is read at each open: a person who joins gets access at once, and a person who leaves loses it at once. | `share_id`, `team_id` |
| `share_team_remove` | `shares.team_remove` | Take a team off a Gem viewer share. Access that came through the team ends at once, and its open sessions end. | `share_id`, `team_id` |
| `gem_parts_share` | `shares.gem_parts_share` | Give a Gem's Editors Editor access to the parts of it you pick, in one step, with no email. Only an Editor of the Gem gets a part, and a part only its owner may share is refused. | item, `emails`, `item_ids`, `idempotency_key` |
| `gem_list_add` | `shares.gem_list_add` | Add people, contacts, a company's contacts, workspaces or the Organization to a Gem's share list as Editors or Viewers. A workspace or the Organization can only view. | item, `entries`, `role`, `idempotency_key` |
| `gem_list_change` | `shares.gem_list_change` | Change one row of a Gem's share list: its role, Version, end date, or pause (a Viewer row only). | item, `row_id`, `idempotency_key` |
| `gem_list_remove` | `shares.gem_list_remove` | Remove one row from a Gem's share list. Their access ends at once. | item, `row_id`, `idempotency_key` |
| `gem_list_general_access` | `shares.gem_list_general_access` | Set a Gem's General access: `restricted` or `anyone`, an optional passcode, `ask_email`, and the settings for everyone: `read_receipts` (who opened it), `allow_questions`, `viewers_can_copy`, `link_preview_enabled`. | item, `access`, `idempotency_key` |

Every share write that takes `idempotency_key` needs it. A write that
answers `gem_share_route_pending` (503) or `share_replay_in_flight` (409) is
saved or still running: retry the same call with the SAME key. Reuse a key
only for the same request.

In an Uru thread these ops ask the person first, with this text:

| Op | The question |
| --- | --- |
| `share_create` | Gives people access to this work and emails new people unless notify is false. A person who has access already gets this role and these settings, and their other links to it close. |
| `share_add_people` | Gives more people access to this work and emails new people unless notify is false. A person who has access already gets this share's role and settings, and their other links to it close. |
| `share_update` | Changes who can open this work, or how. |
| `share_resend_email` | Emails this person again. |
| `share_remove_person` | Closes access one person may still be using. |
| `share_move_person` | Changes one person's role, which can lower it, and closes their other links to this work. |
| `gem_role_set` | Changes what one person, level or email domain can do inside this Gem. |
| `gem_role_move` | Changes what everyone who holds one Gem role can do inside this Gem. |
| `share_revoke` | Closes a share other people may still be using. |
| `share_rotate` | Replaces links other people may already be using. |
| `share_app_address` | Changes which Link the Gem's own address and custom domain open. |
| `share_pause` | Stops a Link other people may be using until it is resumed. |
| `share_resume` | Opens a paused Link again for everyone who has it. |
| `sent_revoke` | Closes access other people may still be using. |
| `share_team_add` | Gives everyone in a team access to this Gem, and everyone who joins the team later. |
| `share_team_remove` | Closes access the people of a team may still be using. |
| `gem_parts_share` | Gives a Gem's Editors Editor access to the Library items it uses that they cannot open yet. |
| `gem_list_add` | Gives people, workspaces or the Organization access to this Gem and emails new people unless notify is false. |
| `gem_list_change` | Changes one row of this Gem's share list: its role, Version, end date or pause. |
| `gem_list_remove` | Closes access one person, workspace or the Organization may still be using. |
| `gem_list_general_access` | Changes who can open this Gem without being on its list, or a setting for everyone: who opened it, questions, copying or the thumbnail. |
| `set_share_settings` | Changes how widely this work is shared. |
| `transfer_ownership` | Gives Library work to somebody else. |

`received_place` and `received_remove` ask nothing: they change only your
own Library shortcut and your own list of what was shared with you.

### `share_create` fields

- `people`: at most 1,000 in one call. Each is `{ "email", "display_name"? }`
  or `{ "user_id" }` (a `user_id` from `share_people_search`).
- `message`: plain text, at most 500 characters. It goes in the email and in
  their Home Activity.
- `notify`: `false` names the people without the email. They still get the
  share and the Activity row.
- `audience`: general access, the whole set; an absent key is off.
  `{ "anyone": true }` is anyone with the link, view only, behind the gate.
  `{ "organization": true }` is everyone in the item's organization after
  sign-in. `{ "workspace_ids": [...] }` is the members of up to 50 workspaces
  of the item's organization. On a kind other than a Gem, an organization or
  workspace level gives the share's role; `role`, when sent, must equal
  `kind`. A viewer share that names nobody and sends no `audience` opens to
  anyone with the link. Any other share names at least one person or opens
  general access.
- `gate`: the gate of the general access link. `type` is `none`, `email_otp`
  (the default), or `passcode`. A passcode gate needs `passcode`;
  `email_allowlist` lists who an email code admits: full addresses
  (`ada@acme.com`) and whole domains (`@acme.com`, every address at exactly
  that domain; `@acme.com` does not admit `ada@eu.acme.com`, which needs its
  own entry). A consumer mail domain such as `@gmail.com` or `@outlook.com` is
  refused as a domain entry: add each person there by their full address. At
  most 500 entries. An empty list admits anyone who proves an address.
  Each person outside the workspace who proves an address counts once
  toward the workspace's free outside visitor limit. While that limit is on
  and reached, a new person is refused with 403
  `outside_visitor_limit_reached`; people already counted and the Gem itself
  keep working. Read the count with `workspace.outside_visitors`.
- `reader_session_seconds` (`op=share_update`): how long a reader stays
  signed in after a gate, from 3600 (1 hour) to 2592000 (30 days); a new share
  has 604800 (7 days). A shorter value also ends sessions older than it.
- `expires_at`: an ISO time when every link of the share stops working.
- `notify_on_open`: `off` (the default), `first_view_only`, or `every_view`.
- `download`: a file, folder or Dataset share. It is on by default, except on
  a share open to anyone.
- `version`: a Gem viewer share. `{ "mode": "latest" }` (the default) follows
  the Gem: the share serves the Gem's published Version, and only a publish
  (`gem_control_plane` `op=version_publish`) moves it. A saved Version does
  not. The first share that follows a Gem publishes its Current.
  `{ "mode": "pinned", "version_id": "<uuid>" }` keeps one.
- `name`: a name for the share.

To end one person's open sessions on a share, call `library_collab`
`op=share_sign_out` with `share_id` and their full `email` (CLI
`uru shares sign-out <share-id> --email <address> --yes`). Their next request
is refused and they prove their address again; their access stays. To end
access, remove the person (`op=share_remove_person`) or take their address or
domain off `email_allowlist`: each takes effect on their next request.

### An older Gem shared with a team

Do not start a new team share: a Gem's list has no team rows. An older Gem
viewer share can name teams of the Gem's own workspace. List them with
`sharing_query` `op=share_team_choices` (CLI `uru shares team list <gem>`),
then call `library_collab` `op=share_team_add` with `share_id`, `team_id` and
an optional `gem_role_key` (CLI
`uru shares team add <share-id> <team-id> [--role <key>]`). Without a key the
Version's default role applies. A role that manages people is refused for a
team. Only the Gem's owner or a member of its workspace adds or removes a
team, and only members of the workspace see the team names on
`op=item_shares` (`teams` on the share).

Who is in the team is read at each open, never copied into the share: a
person who joins the team gets access at once, and a person who leaves the
team or the workspace loses it at once and their open Gem sessions end. A
person named on the share keeps their own role over the team's. When a
newer Version drops the team's role, its people are refused
(`role_not_in_version`) until you set a role the Version has. Deleting the
team closes its access. `op=share_team_remove` (CLI
`uru shares team remove <share-id> <team-id> --yes`) takes the team off and
ends the access that came through it. Neither sends email.

### Give a Gem's new Editors its parts

After you give people Editor access to a Gem, offer them its parts in one
step. `sharing_query` `op=gem_parts` with the Gem and their `emails` (CLI
`uru shares parts list <gem> --email <address>...`) lists each Dataset the Gem
binds and each file and Dataset in its folder that one of them cannot open,
with `ownerName`, `canShare` and `cannotOpen`, and the accounts the Gem
runs. Tell the person you work for what each part is and who owns it. Only
after they pick, call `library_collab` `op=gem_parts_share` with the same
`emails` and the picked `item_ids` (CLI
`uru shares parts share <gem> --email <address>... --part <item-id>...`): each
part gets one Editor share for the people who cannot open it, with no email.
A name with no Editor share of the Gem is refused (409
`gem_parts_not_editor`), and a part with `canShare: false` is refused (403
`gem_part_owner_must_share`): ask its owner to share it. A refusal shares
nothing. The Gem's accounts are never shared. Until the release switch is
on, both answer 404 `gem_parts_not_available`.

The answer lists each person with `status`, the `shareId` and
`recipientId` of the link that holds them now, their own `linkUrl` where it
is on the answer's share, and `emailExpected`: `send`, `test_environment`
(outside Production only allowlisted addresses get email), or `none`. It
never says whether an address has an Uru account.

One person has one access per item, as in Google Drive. You may change
the links you added, and, when you are a member of the item's workspace,
every link of the person on the item. A person whose every link someone
else gave, while you are outside the item's workspace, is refused
(`share_forbidden`): ask the item's owner to change their access.

- `added`: they had no access. A new link names them.
- `already`: a link of theirs already gives this `kind` with these settings
  (gate, Version, end, open notices, download). Nothing changes and no email
  goes.
- `updated`: their access had another role or other settings, and now has
  yours. They keep their link, their card and their Home pin, and no email
  goes. When a share named only them with the same `kind`, and this create
  names only them and opens no general access, that share changes in
  place: no new share. Otherwise their row moves onto this
  share. Their other links end in the same transaction
  (`closedRecipientIds`, and `revokedShareIds` for a share left with
  nobody).

A setting you leave out takes the create default (an email code, the
published Version, no end, notices off, download on), so send every setting you want
the person to keep. A create that names nobody new and opens no general
access makes no share.

### `share_update` fields

`share_update` changes only the fields you send: `name`, `message` (`null`
clears it), `gate`, `expires_at` (`null` clears it), `notify_on_open`,
`download`, `audience`, `version`, and `search_indexing_disabled` (a Gem
viewer share). `audience` replaces the whole general access. On a Gem's list,
`gate`, `audience`, `read_receipts` and `allow_questions` are refused.

A gate, Version, expiry, open notice or download change for a person is
`share_update` on the share that names them, never a second `share_create`.
It changes that share for every person it names. To change one person of a
share that names others, call `share_create` for that person alone with the
new settings: their row moves onto the new share and they keep their link.
Never call `share_remove_person` and then `share_create` for a change.

On a Gem, `version` moves the share. `{ "mode": "latest" }` starts following:
the share goes to the Gem's published Version.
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

### Pause a person or an older Gem Link

To pause one Viewer or workspace of a Gem, send `gem_list_change` with the
`row_id` and `paused: true`, and `paused: false` to resume. The steps below are for
an older Gem that still has Links. To end a Link for good, revoke it
(`share_revoke`).

1. `library_collab` `op=share_pause` with `share_id` and `idempotency_key`
   (CLI `uru shares pause <share-id> --yes`).
2. A visitor who opens the Link sees "This link is paused" and "Its owner
   paused it for now. Try again later." The Link serves nothing: a request
   through it answers 410 with the code `link_paused`.
3. The Link keeps its address, its people, its gate, its Version and its app
   address. `share_get` and `item_shares` show `gem.paused: true` on it.
4. `library_collab` `op=share_resume` with `share_id` and a new
   `idempotency_key` (CLI `uru shares resume <share-id> --yes`) opens it
   again as it was.

Only a Gem share has a Link to pause: on another kind both ops are refused
with 422 `share_field_not_for_kind`. In an Uru thread both ops ask the person
first. `anyonePausedByWorkspace` is a different pause: a workspace
Owner or Admin stopped every "Anyone with the link" Gem link at once, and
only an Owner or Admin can resume it (`gem_control_plane`
`op=anyone_links_resume`).

### Share a workflow with Editors

An Editor share of a workflow also shares, as Editor, each Library item
the workflow uses that you may share: its Agents, skills,
Datasets and files. It never shares a Gem. Three writes give Editor and ask
first: `share_create` with `kind: "editor"`, `share_add_people` on an Editor
share, and a `share_update` of an Editor share that adds an organization or
workspace level. Each is refused with 409
`share_used_items_confirmation_required`, and nothing changes.

- `details.items` lists every item the workflow uses: `item_id`, `kind`,
  `title`, `owner_name` and `withheld_reason`. `withheld_reason` is `null`
  for an item the share passes on, `cannot_share` when you may not share
  it, and `gem` for a Gem, which shares from its own dialog.
- Tell the person you work for which items Editors get too and which they
  do not, with why. Editors see an item that is not shared on the workflow
  as "Not shared with you", and can still save the workflow.
- Only after that person agrees, send the same call again with
  `confirm_used_items`: the `item_id` of each item whose `withheld_reason`
  is `null`, or `[]` when there is none.
- A list that changed in between is refused again with the new list. Ask
  again; do not resend the old ids.
- On a share of another kind, `confirm_used_items` is refused with
  `share_field_not_for_kind`.

### See a share before you make it

`share_create`, `share_add_people` and `share_items` take `dry_run: true`.
The call makes every check the write makes, then answers what it would do.
It writes nothing and sends no email, so it asks no approval and a
read-only credential may send it.

- The answer has `applied: false`, `role`, `people` (`email`, `name`),
  `emailed: 0`, `goes_along`, `stays_here`, `contents` and `lines`. `share_items`
  answers `status: "would_share"` for each item, with that item's answer.
- `goes_along` lists what the share carries: an Agent's own links you may
  share, and the items an Editor share of a workflow passes on.
  `view_only: true` marks a Gem, which goes view only.
- `stays_here` lists what it leaves: `reason` is `private` (your own
  Private link on the Agent), `cannot_share`, `editors_only` (only an
  Editor share carries it) or `gem`. `title` is `null` for an item you
  cannot open.
- An item outside the workspace a pinned key works in has `item_id` and
  `title` `null`, in either list. It still goes along when the share
  carries it.
- `contents` is set for a Bundle (`goes_along`: how many of its items go
  along; Private items stay with you) and a folder (everything in it goes
  along). Neither is listed item by item.
- `lines` is the report to show the person you work for, for example
  "Goes along: Board (view only)" and "Stays here: My notes (Private)".
  For a Bundle, the second line says what the role lets people do, such as
  "Editor: Can change the Bundle's list, save Versions and publish. Edit
  rights on an item still come from its own share.", and `role_meaning`
  holds the same words.
- A dry run never asks for `confirm_used_items`: it lists the items. The
  real write still asks.

### Who may share

- Reading an item's shares and every share write need the same right: edit
  access and the right to share. That is the owner, or an Editor while
  "Editors can share" is on. An outside Editor counts. Other Editors and
  every Viewer get 403 and see only the owner.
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

- To change one person's role or settings, call `share_create` for them
  again with the `kind` and settings you want (see `share_create` above).
  To change only the role, call `share_move_person` with the `share_id` and
  `recipient_id` of their row and the new `role`: it is a `share_create` of
  that role naming them that keeps their end, their note, and, between
  Viewer and Commenter, their gate, download and open notices. Send
  `message`, `expires_at` or `confirm_used_items`
  (a workflow Editor) to change those too. Either way they keep their
  link, their other links end in the same transaction, with the links those
  links invited, and a share left with nobody and no general access is
  revoked. A caller outside the item's workspace changes only the links they
  added. Never call `share_create` and then `share_remove_person` for a
  change.
- You cannot remove one person who came in through general access with
  `share_remove_person`. Remove the level instead.
- `share_remove_person`, `share_revoke` and `sent_revoke` send no email.
- `share_resend_email` works on any named row. A person with no Uru account
  gets a new sign-up pass in the email. On a Gem's one share list the email
  carries no pass: it opens the Gem's one address, and a Restricted Gem then
  asks the person for a code sent to their email. The email counts toward the daily
  limit.

### Gem roles

A Gem can declare Gem roles in `uru.json` `roles`. They decide what a Viewer
can do inside the Gem. Owner, Editor and Commenter are Uru rights, not Gem
roles, and a Gem role never changes them.

- `item_shares` lists the roles of each Viewer share's served Version in
  `gem.roles` (`key`, `label`, `default`, `assignable`, `managesPeople`).
  Each person row, General access level and `gem.domainRoles` entry has a
  `gemRole`: the stored `key` and `needsNewRole` (the served Version no
  longer lists that key). A person row also has `appliedKey` and `source`
  (`person`, `domain`, `audience` or `default`).
- `gem_role_key` on `share_create`, `share_add_people` and
  `share_move_person` gives the people the call names that role. Left out,
  a new person gets the default role, and a person who already has a role
  keeps it, also when they become an Editor and then a Viewer again. Do
  not send `null` to clear a role here: use `gem_role_set`.
- `gem_role_set` changes one entry. `entry` is `{kind: "person",
  recipient_id}`, `{kind: "anyone"}`, `{kind: "organization"}`,
  `{kind: "workspace", workspace_id}` or `{kind: "domain", domain:
  "@example.com"}`. Send the key you read as `expected_gem_role_key`. When
  someone changed it since, nothing changes and the answer is 409
  `role_changed` with `details.current_gem_role_key`: read the share again
  and tell the person. That key can differ from the row's `gemRole` when
  the Gem's own people list holds another role for the person. A person
  with two logins can hold two roles there: when a second try names
  another key, clear first, then set with `expected_gem_role_key: null`.
  `null`
  clears the entry, so the next entry or the default role applies.
- `gem_role_move` moves every entry on every live Viewer share of the Gem
  that holds `from_gem_role_key` to `to_gem_role_key`, in one transaction.
  Use it when a new Version drops a role that people still hold. It answers
  the counts it moved. It can also reach an Editor who holds
  `from_gem_role_key`, only when the Gem's published Version lists the new
  role. Else they stay as they are, so check them after the move.
- The key must be in the Version each share serves: 422
  `role_not_published`. A workspace key cannot give a role that manages
  people. Only the Gem's owner changes the role of Anyone with the link
  (403 `share_forbidden`). Only a named person can hold a role that
  manages people: Anyone with the link, the Organization, a workspace and
  an email domain cannot (422 `role_manages_people_needs_person`). Only
  the owner and members of the Gem's workspace move a role.
- CLI: `uru shares create|add ... --gem-role <key>`,
  `uru shares role set <share-id> <entry> <key>|--clear --expected <key>|--expected-none`
  (entry `person:<recipient-id>`, `anyone`, `organization`,
  `workspace:<id>` or `@domain`) and
  `uru shares role move <item> <from> <to> --yes`.

### The email limit

You can email at most 1,000 people in any 24 hours, across every kind. An
address you already emailed in that window does not count again. Over the
limit, the whole call is refused with 429 `share_send_limit` (`limit`,
`remaining`, `resets_at`) and nothing changes. A call that names more than
1,000 people is refused with 422 `share_people_too_many`. A workspace key's
emails count against the person who made the key.

## Packs: folders and Bundles

A folder or Bundle share reaches everything inside it, and the items added
later. A Bundle share gives its people view access to its items; to edit an
item, a person needs a share of that item.

A Gem inside a pack opens as a view-only Gem link. It runs with what the Gem
holds, as the person who put each one in.

## What a link opens

Use this section to tell a person what the other side sees before they share,
or what a link they got will show.

General access decides who opens the link and where:

| General access | Who opens it | Where it opens |
| --- | --- | --- |
| Restricted | Only the people you added | Their own link, behind its gate |
| Everyone in my organization, Selected workspaces | People there, after they sign in | Inside Uru |
| Everyone | Anyone with the link, with no account | The share page |

A person the item is shared with who is signed in opens it inside Uru, on the
item's own page (`signed_in_redirect`). Signed in with another account, they
see the account the link is for (`wrong_account`). An organization or
workspace link asks a stranger to sign in (`needs_sign_in`). A link behind an
email code or a passcode shows its gate first.

On the share page, each kind shows this:

| Kind | The share page shows |
| --- | --- |
| File | The whole file in a reader. |
| Skill | Its name, description and the `SKILL.md` steps, and its other files. Each opens in place. |
| Agent | Its name, description and instructions, and what is attached. |
| Dataset | The columns and the first rows, 50 at a time. With download off, the first 50 rows only. |
| Workflow | An outline of its trigger and steps. |
| Folder | Its items as they are now. Open an item inside it to see it. |
| Bundle | Its items on the left, one open on the right. |
| Rubric | Its criteria and levels. |
| Gem | No share page view. Everyone opens the Gem's own address, and Uru asks there for an email code, a passcode or nothing. |

An item that has no owner has no full view (`full_view: false` in the
`link_open` answer): a file shows a picture of its first page, and a skill
shows only a count of its other files. A link never gives a download
address to a tool, also when the share allows downloads.

What a link does not show today (a product choice for later; do not promise
it):

- File: no video or sound player.
- Gem: no share page view.
- Folder: no view of its own; open an item inside it.

A link that does not open shows one card. Tell the person what it says:

| State | Card | What to do |
| --- | --- | --- |
| `expired` | This link expired | Ask the sharer to share it again. |
| `removed` | Your access was removed | Ask the sharer if you still need it. |
| `trashed` | This item is in the trash | Ask the sharer if you still need it. |
| `deleted` | This item was deleted | It cannot be opened again. |
| `not_found` | This link does not work | Check that the whole link was copied. |

Read a link with `link_open` (see [Reads](#reads-sharing_query)); it answers
the same `state`.

## What was shared with you

- One card per item, from every workspace you are in. The role is the highest
  of every way you reach the item.
- A new share makes no shortcut, for every role. A shared item has no
  Library path until you add it, so use the card's `itemId` from
  `sharing_query op=received_list`.
- `received_place` with `workspace_ids` sets which of your workspace
  Libraries hold the item: one shortcut at the top level of each. The list is
  the full set, and a Library you leave out loses its shortcut. To add one,
  send the ids in the card's `placement.workspaces` plus the new one. An
  empty list takes the item out of every Library; the card and your access
  stay. One workspace that cannot hold it refuses the whole call. Later
  shares of the item keep your shortcuts. Adding never moves the item, its
  folder, its connections or its edit rights, and every call on the item runs
  in the item's workspace. A credential bound to one workspace names only
  that workspace, and your shortcuts in other Libraries stay.
- The card's `canPlace` says whether you can add it, and `placeOnlyIn`
  says where: `null` for any of your workspaces but the item's own, or the
  only Libraries a card that comes only from "Everyone in {workspace}" can go
  in. Any other workspace answers 422 `share_placement_workspace_not_allowed`.
- A Gem you can only view goes in your Libraries as any other item does. The
  shortcut opens the shared Gem and gives no other access.
- An item you edit where it lives, a Gem you can only view because everyone
  in a workspace can, and a card that only "Everyone in" the item's own
  workspace shows (`place_only_in` is empty) cannot be added: 422
  `share_placement_not_available`.
- `received_remove` ends your access and takes your shortcuts out. It answers
  `accessKeptThrough` when a workspace level still lets you in; the card
  says so first in `removeKeepsAccessIn`.
- `home_pins_manage op="pins_add"` with `kind="share"`, `target_id` set to
  the card's `itemId` and the `section_id` of a pin widget pins it on Home.
  The pin stays where you pin it, and goes when your last way in ends. The
  `uru-home` skill has the other Home tools.

## Credentials

| Caller | Share writes | Item share reads | `share_opens` | Received, sent, counts |
| --- | --- | --- | --- | --- |
| A person (sign-in, OAuth, cross-workspace key) | yes | yes | the row's sender and the share's creator | yes, every workspace |
| A thread token | items in its workspace; `audience.workspace_ids` only that workspace | items in its workspace | the same, items in its workspace | items in its workspace |
| A workspace API key | named Viewers and Commenters only (`people` with `kind` `viewer` or `commenter`); no `audience` or Editor | items in its workspace, with no contact names or opens | refused | refused |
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
| `share_used_items_confirmation_required` | 409 | An Editor share of a workflow also shares the Library items it uses. Confirm `details.items` with the person first. |
| `share_settings_revoke_confirmation_required` | 409 | Turning "Editors can share" off ends access Editors gave. |
| `share_placement_not_available` | 422 | The card cannot be added to a Library: a card that is not open, a Gem you can only view because everyone in a workspace can, an item you edit where it lives, or a card only its own workspace's audience shows. |
| `gem_share_route_pending` | 503 | The share is saved and a Gem link is settling. Retry with the same key. |
| `gem_release_address_pending` | 503 | A Gem link move waits for the new Release's address. Nothing changed. Retry with the same key after a few seconds. |
| `share_replay_in_flight` | 409 | The same key is still running. Retry with the same key. |
| `role_changed` | 409 | Someone changed the entry's Gem role since you read it. `details.current_gem_role_key` holds it. |
| `role_not_published` | 422 | The Gem role is not in the Version the share serves. |
| `personal_caller_required` | 403 | The op belongs to a person, not a key or a Gem. |
| `key_creator_inactive` | 403 | The workspace key's maker left or was deactivated. |

## Removed ops

A removed op is refused by name (`share_op_removed`, `gem_op_removed`) and the
refusal names the op to use.

| Removed | Use |
| --- | --- |
| `gem_control_plane` `share_create`, `share_update`, `share_add_people`, `share_remove_person`, `share_revoke`, `share_rotate` | the same op on `library_collab` |
| `gem_query` `shares_list`, `share_get`, `share_analytics` | `sharing_query` `item_shares`, `share_get`, `share_opens` |
| `sharing_query list_shares` | `item_shares` for one item, `received_list` for what was shared with you |
| `library_collab share` | `share_create` |
| `library_collab set_permissions` | `share_move_person` |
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

Open a file to anyone with the link, behind an email code for one domain:

```json
{
  "op": "share_create",
  "path": "library/Notes/Intake Questions.md",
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

Make Dana an Editor where she was a Viewer (she keeps one access, her row and her card):

```json
{ "op": "share_create", "path": "library/Clients/Alder Board Pack", "kind": "editor", "people": [{ "email": "dana@alder.example" }], "idempotency_key": "board-pack-dana-editor" }
```

Share a Gem with Dana until the end of the year:

```json
{ "op": "gem_list_add", "path": "library/Gems/Board Dashboard.gem", "role": "viewer", "entries": [{ "email": "dana@alder.example" }], "expires_at": "2026-12-31T23:59:59Z", "idempotency_key": "board-dashboard-dana" }
```

Keep a file shared with you in two of your workspace Libraries:

```json
{
  "op": "received_place",
  "item_id": "<item_id from received_list>",
  "workspace_ids": ["<one of your workspaces>", "<another of your workspaces>"]
}
```

Take it out of every Library. The card and your access stay:

```json
{ "op": "received_place", "item_id": "<item_id from received_list>", "workspace_ids": [] }
```

Close two rows you shared, from `sent_list`:

```json
{ "op": "sent_revoke", "recipient_ids": ["<row id>", "<row id>"] }
```
