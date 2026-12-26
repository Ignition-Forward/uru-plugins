# Shares, Links, and addresses

## Contents

- [Shares](#shares)
- [The one share list](#the-one-share-list)
- [General access](#general-access)
- [Who is viewing, and sign-in](#who-is-viewing-and-sign-in)
- [When a tool refuses a Gem shared with you](#when-a-tool-refuses-a-gem-shared-with-you)
- [Editor Shares](#editor-shares)
- [Gems in a shared folder or Bundle](#gems-in-a-shared-folder-or-bundle)
- [Gems linked on a shared Agent](#gems-linked-on-a-shared-agent)
- [Shares you received](#shares-you-received)
- [The Links list and the app address](#the-links-list-and-the-app-address)
- [Addresses and custom domains](#addresses-and-custom-domains)
- [Where a Link opens, and the Gem's own sign-in](#where-a-link-opens-and-the-gems-own-sign-in)
- [Workspace approval and link rules](#workspace-approval-and-link-rules)
- [Trust page](#trust-page)

## Shares

A Share is one decision about who may open a Gem. The word "link" names
only the URL a person opens. A Gem shares the way every Library item shares:
the writes are `library_collab` ops and the reads are `sharing_query` ops.
Name the Gem by its Library `path` (`library/<folder>/<gem-name>.gem`) or its
Library `item_id`. The `uru-library` skill's sharing reference has every share
op and refusal. A viewer Share of a Gem has:

- people: each person you name gets their own URL and one email, so each
  view is theirs;
- general access, one level at a time (see [general access](#general-access));
- one Version policy (below);
- one gate: `none`, `passcode`, or `email_otp`. A person's own URL admits only
  that person's addresses; `email_allowlist` applies to the anyone URL and
  takes full addresses and whole `@company.com` domains (exact domain only;
  consumer mail domains are refused);
- a reader session length (`reader_session_seconds`, 1 hour to 30 days,
  default 7 days), and `op=share_sign_out` to end one person's sessions;
- an optional expiry, open notifications (`notify_on_open`), and a note
  (`message`).

A viewer Share reads the Gem's Datasets live. A Share always serves one exact
ready Version. It has one of two policies:

- pinned: stays on the selected Version;
- latest: follows the Gem. It serves the Gem's published Version and moves
  only when you [publish](publishing.md#publish). The published Version is the highest
  Version that an active Share in latest mode serves.

The user-facing control is the Version select in the Share screen. Its first
choice is **Published Version**. The other choices
are the saved Versions.

`share_create` uses latest by default: a new Share follows the Gem. Pass
`version={"mode":"pinned","version_id":"<uuid>"}` to pin it, with a Version
id from `gem_query op="versions_list"`. The first Share that follows a Gem is
its first publish: the write path saves Current and serves that Version, so a
caller with nothing to name does not run `version_save` first. After that, a
new Share that follows the Gem starts on the published Version and saves
nothing. A pinned Share with no `version_id` is refused by name.

`share_update` changes only the fields you send: `name`, `message`,
`version`, `gate`, `expires_at`, `needed_by`, `notify_on_open`, `download`,
`audience`, `search_indexing_disabled`, `link_preview_enabled`, or
`reader_session_seconds`. `audience` replaces the whole general access.
Send `version={"mode":"latest"}` to start following: the Share goes to the
published Version. To move and pin one Share to an older Version it served,
send `version={"mode":"pinned","version_id":"<uuid>","rollback":true}`; that
is a person's pin, and a pin to latest is refused. To roll back the whole
Gem, publish the older Version (below). `expected_current_version_id` inside `version`
makes the move compare-and-set.

On a Gem viewer link, set `search_indexing_disabled=true` on `share_create`,
`share_items` or `share_update`. This asks search engines to skip the Uru
page and the Gem's own public address. This leaves the Gem's `robots.txt`
file and visitor access unchanged. Use a gate to restrict access.
Read `gem.search_indexable` for the public address. If false,
`gem.search_indexing_reason` explains why. Private links stay out of search.

Every Share still serves one exact Version at a time. Do not describe latest
mode as serving mutable Current, the newest saved Version, or the newest row
on each request. A publish moves every following Share to the Gem's
Published pointer, forward or back, and every move runs the same publish
checks. A failing gate leaves the previous Version
serving.

## The one share list

A Gem also has one share list: every row that may open it, in one place, as
the Share screen shows it. The list is a front over the Gem's Shares, so
each write keeps the share checks (who may share, emails, the send limit).
Each write answers the whole list after the change. Name the Gem by `path`
or `item_id`.

| Task | Op | CLI |
| --- | --- | --- |
| Read the list: rows, General access, waiting requests | `sharing_query op="gem_list"` | `uru shares gem-list get <gem>` |
| Find people, contacts, companies, workspaces or the Organization | `sharing_query op="gem_list_search"` with `q` | `uru shares gem-list search <gem> <text>` |
| Add rows as Editors or Viewers | `library_collab op="gem_list_add"` | `uru shares gem-list add <gem>` |
| Change one row's role, Version, end date or pause | `library_collab op="gem_list_change"` | `uru shares gem-list change <gem> <row-id>` |
| Remove one row | `library_collab op="gem_list_remove"` | `uru shares gem-list remove <gem> <row-id> --yes` |
| Set General access and the settings for everyone | `library_collab op="gem_list_general_access"` | `uru shares gem-list access <gem> restricted\|anyone` |

- Each of the `rows` of `gem_list` has `id` (send it as `row_id`), `kind`
  (`person`, `contact`, `workspace`, `organization`), `role` (`owner` on the
  owner's own row, `editor`, `viewer`), `version` (null: the newest
  published), `expires_at`, `paused_at`, `added_at`, `added_by` (`user_id`
  and `name` of who added the row; null for the owner row and older rows),
  and `source_company` when a company added it. `general` has `access`,
  `passcode`, `ask_email`, `read_receipts`, `allow_questions`,
  `viewers_can_copy`, `link_preview_enabled` and `editors_can_share`.
  `can_share` says whether you may change the list.
- `gem_list_add` takes `entries`, each one of `{"email"}`,
  `{"contact_id"}`, `{"company_id"}` (its contacts that have an email,
  added once; later contacts are not added), `{"workspace_id"}` or
  `{"organization":true}`, and `role` (`editor` or `viewer`). A workspace or
  the Organization can only view. Optional: `version_id` (null: the newest
  published), `expires_at`, `message`, and `notify` (default true: each new
  person gets one email).
- On a Gem with a share list, `share_create` adds the people to the list. It
  takes `people`, `kind`, `version`, `expires_at`, `notify`, `message` and
  `gem_role_key`. Set anything else with the `gem_list` ops: a workspace,
  Anyone, a passcode.
- `gem_list_change` takes `row_id` and any of `role`, `version_id`,
  `expires_at` (null: no end) and `paused`. Only a Viewer row pauses. A role
  change of a person keeps their Version and end date and sends no email.
- `gem_list_remove` takes `row_id`. The owner row cannot be removed.
- `gem_list_general_access` takes `access` (`restricted` or `anyone`).
  `passcode` (at least 6 characters) needs `anyone`; null clears it and
  leaving it out keeps it. `ask_email` true asks each visitor for an email
  before the Gem opens: it needs `anyone` and can be on with a passcode;
  false turns it off and leaving it out keeps it (CLI `--ask-email` or
  `--no-ask-email`). A workspace key may not open General access or turn the
  email ask off.
- The same op sets the settings for everyone. They cover the whole Gem, work
  with `restricted` and `anyone`, and leaving one out keeps it:
  - `read_receipts` (CLI `--read-status` or `--no-read-status`): true shows
    who opened the Gem, when and for how long; false counts the opens and
    names nobody. Off for a new list.
  - `allow_questions` (`--questions` or `--no-questions`): Viewers can send a
    question from the Gem to its owner's inbox. Off for a new list.
  - `viewers_can_copy` (`--viewers-can-copy` or `--viewers-cannot-copy`):
    Viewers can copy the Gem.
  - `link_preview_enabled` (`--show-thumbnail` or `--hide-thumbnail`): the
    Gem's thumbnail shows in link previews and on the card at its address.
  Each works before the first Viewer: the list keeps it. On a Gem with a list,
  `share_update` refuses `read_receipts` and `allow_questions`: set them here.
- Teams and email domains are not list rows: use the Share ops above.

## General access

`audience` is the Share's whole general access. Send one level; an absent key
is off, and two levels on are refused:

- `{"anyone":true}`: one anyone URL, no sign-in. Leave `audience` out on
  create to get it only when `people` is empty.
- `{"organization":true}`: every Owner, Admin and Member of the Gem
  workspace's Organization opens the Gem after they sign in. Guests and
  Billing people do not. You must be an Owner, Admin or Member yourself.
- `{"workspace_ids":["<id>",…]}`: the members of up to 50 workspaces open it
  after they sign in, guests of those workspaces included. Each workspace must
  be an active workspace of the Gem's Organization, and you must be in it.
- `{"anyone":false}`: only the people you name.

The owner sets general access, and so does an Editor while "Editors can
share" is on. Nobody else reads who has the Gem. A Gem in a starter (Personal) Organization cannot use the
Organization or workspace levels (`share_audience_needs_organization`).
`sharing_query op="item_shares"` returns `organization`: its name, kind,
whether you are in it, its member count, and the workspaces you may choose.

For the Organization and workspace levels the Share's `link.url` is one sign-in URL
on the app host (`https://<app host>/s/<key>`). Send that URL to the members.
Each person who opens it gets their own `general_access` row, and each open is
theirs.

Taking a live link from people who have it takes a confirmation. Two
`share_update` changes do that, and both are refused with
`share_link_off_confirmation_required`. Nothing changes.

- `details.link_off_for: "everyone"`: `audience` leaves no level
  (`{"anyone":false}`) on a Share whose URL works. The URL stops working for
  everyone who has it. `details.people_opened` counts who opened it.
- `details.link_off_for: "non_members"`: `audience` moves a Share whose anyone
  URL works to `{"organization":true}` or `{"workspace_ids":[…]}`. The URL
  then asks for a member's sign-in, so clients and everyone else outside
  those members lose it. `details.people_opened` counts who opened it without
  signing in.

Tell the person you work for who will lose the link and how many opened it
(`details.people_opened`). Send the same change with
`audience_confirm_link_off: true` only after that person agrees. After a
`"everyone"` change the result has `linkTurnedOff: true`. People the Share
names keep their own URLs. To turn the link on again, send `share_update`
with `audience={"anyone":true}` (or the level it had): the Share keeps its
key, so the old URL works again. Email-gated viewers verify their email
again.

When a level is removed, everyone who came in through it loses access at
once. The same happens when a person leaves the Organization or the workspace,
or when the Gem or the workspace moves to another Organization. You cannot
remove one `general_access` person with `share_remove_person`: remove the
level instead. People outside the Organization's Owners, Admins and Members
see only a count, not who opened through general access.

| Task | Op |
| --- | --- |
| List a Gem's Shares | `sharing_query op="item_shares"` |
| Read one Share with its people and their URLs | `sharing_query op="share_get"` |
| Read who opened a Share | `sharing_query op="share_opens"` |
| Share a Gem | `library_collab op="share_create"` |
| Change a Share's Version, gate, expiry or access | `library_collab op="share_update"` |
| Add people, each with their own URL | `library_collab op="share_add_people"` |
| Remove one person; their URL stops at once | `library_collab op="share_remove_person"` |
| Change one person's role or settings in one step | `library_collab op="share_create"` naming them again |
| Close every URL of a Share | `library_collab op="share_revoke"` |
| Replace the anyone URL, or every URL with `rotate_scope="all"` | `library_collab op="share_rotate"` |
| Make a Link anyone may open the app address (`gem.app_address` on `item_shares` marks it) | `library_collab op="share_app_address"` (CLI: `uru shares app-address`) |
| Pause one Link for a while, or resume it as it was (`gem.paused` marks it; to end it for good, revoke) | `library_collab op="share_pause"` / `op="share_resume"` (CLI: `uru shares pause`, `uru shares resume`) |
| Email a named person again | `library_collab op="share_resend_email"` |
| List what other people shared with you | `sharing_query op="received_list"` |

Send only `share_id` and `email` with `op="share_sign_out"`. This operation
rejects an `idempotency_key`. The owner's own link does not allow sign-out.
To verify your own email again, open the full link in a private window
and request a new code. Keep the entire address when copying a private
link, including the part after `/l/`.

A Share write that takes an `idempotency_key` can answer
`gem_share_route_pending` (503) while its public URL settles: the Share is
saved, so retry the identical call with the SAME key. A `share_update` that
moves a working link to a new Release can answer `gem_release_address_pending`
(503) until the new Release's address answers: nothing changed and the link
keeps its Version, so wait a few seconds and retry the identical call with the
SAME key. The Gem tools' old
share ops (`gem_control_plane op="share_create"` and the rest,
`gem_query op="shares_list"`, `share_get`, `share_analytics`), the removed
`link_*` ops and the `link_id` parameter are refused, and the error names the
op to use.

## Who is viewing, and sign-in

Uru signs people in, through the Share or the Gem's own sign-in, and enforces
each viewer's app role on every path; Gem code can only narrow it. A Share
gives app roles only the old way, while `gem_link_roles_retired` is off. What
Gem code knows about the viewer, sign-in, roles, and the recipe for a private
app for named people are in [who is viewing](viewer.md).

## When a tool refuses a Gem shared with you

A tool that cannot find a Gem you name by id (`gem_id`, `artifact_id` or
`item_id`) answers `resource_not_found` (404). When you hold a share of that
Gem, it answers `gem_shared_with_you` (403) instead: the error says why the
tool cannot act and names one next step in `details.next_step`. It is not a
sign-in failure: the CLI exits 6 (`forbidden`), not 4, so do not run
`uru login`; do the next step.

| `next_step` | Why | What to do |
| --- | --- | --- |
| `ask_for_edit_access` | The Gem was shared with you to view or comment only, and tools need edit access. | Ask the person who shared it for an editor share. `details.open_href` is your own link to view it. |
| `switch_workspace` | You are a member of the Gem's workspace, and the call names another workspace. | Call again in `details.workspace_id` (CLI `--workspace <id>`, MCP `X-Uru-Workspace-Id`). |
| `open_link` | You edit it through a share, but you are not a member of its workspace, and this step cannot reach it from there. | Open `details.open_href` in Uru. |

A person with no share of the Gem still gets `resource_not_found`, so the
answer never shows that a Gem exists. The refusal changes words only: it
gives no access.

## Editor Shares

An editor Share (`share_create` with `kind="editor"`) lets people change the
Gem, not only open it.

- Name each person in `people`. An editor Share of a Gem needs at least one
  person. Each person signs in. Nobody gets a URL. The share gives each
  person a card in Shared with me and makes no shortcut. An editor from
  outside the Gem's workspace can add it to the Libraries of workspaces of
  theirs (`library_collab op="received_place"`), as one shortcut at the top
  level of each; an editor who is a member sees the Gem where it lives. The
  Gem itself never moves.
- An editor Share has no Version, gate, general access, expiry or open
  notifications. `share_create` refuses `version`, `gate`, `audience` and
  `notify_on_open` on it by name (`share_field_not_for_kind`); an editor
  Share of a Gem has no expiry.
- A login that has not proved the invited address must prove it in the app
  first: an email code, or a sign-in with that address. Until then the
  person's received card has `needsYou: true` (state `verify_email`). A card
  in state `other_login` is held by another login of the same person: they
  open it from that login.
- An editor uses every connection, Dataset and secret the Gem holds, as the
  person who put it in. Nothing is lent per Share. The person who put an
  account in takes it out on the Gem's Connections tab. That tab names whose
  account each line uses and what the Gem can do with it; before an editor
  connects or allows an account, it says the same, with an amber warning when
  the Gem has a public link. The owner sees an `Editor's account` tag on each
  line that lends an editor's account.
- `gem_query op="inspect"` (and `uru gems inspect`) returns the same
  facts as `account_use` to the Gem's owner and editors, and `null` to a
  viewer: `hasPublicLink` and `account_use.accounts`, one line for each need
  that lends a person's account or Dataset access: whose it is (`whose`,
  `accountOf`, `addedBy`), what the Gem can do with it (`actions`, `canDo`),
  and its `state` (`in_use`, `taken_out`, `stopped_working`, with
  `stoppedBecause` and `stateNotice`). A taken-out line stays until someone
  connects the need again. Before you bind a role or allow a new action, tell
  the person whose account the Gem will use and what it can then do, in the
  `canDo` words. Uru warns and never blocks.
- An editor's saved Version does not go live by itself, like the owner's own
  Versions. An editor may publish (`op=version_publish`). A publish by the
  owner or an editor moves the owner's own link and each viewer Share that
  follows the Gem.
- `sharing_query op="item_shares"` returns `capabilities`: each account,
  company tool and secret the Gem holds, whose account it is
  (`owner_display_name`), whether it is yours (`owned_by_you`), and whether
  it is a company tool (`company`). Before you add an editor from outside the
  workspace, tell the person what that editor can use.
- A Library copy of a shared Gem is refused (`gem_share_copy_refused`).
- To change a person from viewer to editor, or back, or to change their
  gate, Version, expiry or open notice, call `library_collab
  op="share_create"` for them again with the `kind` and settings you want. A
  setting you leave out takes the create default. When their Share names
  only them and the role stays, that Share changes in place. Otherwise their
  row moves onto the new Share. Either way they keep their URL and their
  card, no email goes, and their other links end in the same step
  (`status: "updated"`). `op="share_move_person"` on their row changes only
  the role: their end and note stay.

## Gems in a shared folder or Bundle

A folder or Bundle share reaches the Gems inside it. Each such Gem opens
as a view-only Gem link that follows the Gem. It starts on the Gem's published
Version, or on its newest ready Version when the Gem has no published Version.
After that only a publish moves it. Nobody reaches its source through the
pack. It runs with what the Gem holds, as the person
who put each one in. A Gem with no ready Version opens once its first
Version is ready. The Gem's own `item_shares` lists these as
`throughPacks`: one read-only entry per pack, managed on the pack's share.

## Gems linked on a shared Agent

A share of an Agent also shares each Gem linked on it, view only, with the
people and workspace levels whose adder may share the Gem (its owner, or an
Editor while "Editors can share" is on). It is a Viewer Gem Share also on an
Editor share of the Agent. The person opens it from the Agent's Links tab.
It ends with the Agent share, the person's row, the link or the Gem's Trash.
The Gem's own `item_shares` lists the Agent in `throughPacks`, with the
people its Gem share reaches.

## Shares you received

- `sharing_query op="received_list"` lists everything other people shared
  with you, one card per item, from every workspace you are in. A Gem viewer
  card opens your own URL; an editor card opens the Gem in the app.
  `received_get` shows every way you can open one item.
- Each Share also arrives as a Home Activity row and an email that carry the
  note.
- A new share makes no shortcut. Use the card's `item_id` from
  `received_list`: a shared item has no Library path until it is added.
- `library_collab op="received_place"` with `workspace_ids` sets which of your
  workspace Libraries hold the card's item, one shortcut at the top level of
  each. The list is the full set: a Library you leave out loses its shortcut,
  and an empty list takes the item out of every Library. The card and your
  access stay. A Gem you can only view can be added too; its shortcut opens
  the shared Gem. One you can view only because everyone in a workspace can
  is refused (`share_placement_not_available`).
- Pin one on Home with `home_pins_manage op="pins_add"`, `kind="share"`,
  `target_id` set to the card's `item_id` and the `section_id` of a pin
  widget (the `uru-home` skill). You can pin it in any workspace; it stays
  where you pin it, and goes when your last way in ends.
- `library_collab op="received_remove"` ends your access and takes the card
  off your list. Access a workspace gives you stays.
- `library_collab op="received_save"` with `gem` (address or id) saves a Gem
  you can only view, with `to_workspace_ids` and `pin`
  (`uru shares save <gem> [--to-workspace <id>]... [--pin]`). A signed-in
  visitor of a Gem that is open to anyone can save it too: the card says
  `opened_by_address: true`, has no sender, and writes no share row. It opens
  only while Anyone stays on; while Anyone is off the card, shortcuts and pins
  are gone and a new save is refused. The release switch `gem_anyone_save`
  of the Gem's workspace turns the address save on.

Do not change source intent or hidden runtime metadata to simulate lifecycle
state.

## The Links list and the app address

A Link is the URL side of one viewer or commenter Share. The Gem page's Share
tab lists them as **Links**: the app address first, then one row for each
active viewer or commenter Share that has not ended. Editor Shares have no
Link. Read the same list with `sharing_query op="item_shares"` (`uru shares
list`). Each Share carries what a row shows:

- `gem.version`: `mode` (`latest` follows Publish, `pinned` stays) and
  `gem_version_number`. A pinned Link on a Version older than the published one
  is **Behind Published**. Only a person moves it: `library_collab
  op="share_update"` with `version={"mode":"pinned","version_id":"<published
  version id>"}` (`uru shares update`). It stays there on the next publish.
- `gem.app_address`: `true` on the one Link the app address serves.
- `link.url`: the Link's address. An Organization or workspace Share has one
  sign-in URL on the app host; a Share with no general access has none (each
  named person has their own URL).

The app address is the Gem's own web address (below) and each Live custom
domain. Its bare root serves one Link: the active Link that anyone may open
and that holds the reserved name `Primary`, else the oldest active Link that
anyone may open. The root has no door of its own, so only a Link with an
active `anyone` level can serve it. That Link's gate still runs there: a
passcode or email-code Link asks for its code at the app address too.
`gem_query op="address_show"` answers who can open each address
(`who_can_open`, below).

`library_collab op="share_app_address"` with the Share (`uru shares
app-address`) makes its Link the app address. The caller must be able to
share the Gem. It is refused for an editor Share, for the owner's own link,
and for a Link that anyone may not open ("Set its general access to Anyone
with the link first"). The Link that served the root before keeps working at
its own `/l/<key>` address. The write needs an `idempotency_key` and can
answer `gem_share_route_pending` like every Share write. Before you call it,
tell the person that the app address and the custom domain will open that
Link, behind its gate, and the Version it opens.

## Addresses and custom domains

The two edge classes get a public URL and can take a custom domain. The domain
must be a public exact subdomain with at least three labels, such as
`app.example.com`. An apex, non-public, or serverful custom domain is refused.
`gem_control_plane op="domains_set"` takes the hostname only and resolves the
current ready Release. Add the CNAME and TXT records that `gem_query
op="domains_list"` shows, then run `gem_control_plane op="domains_check"` with
the domain's `app_domain_id` from `domains_list` until the domain is `active`. The first active domain (or
the primary one) becomes the Gem's address: the Uru Gem host and every other
active domain redirect to it, and Share URLs use it. The Shares still decide
who can open the Gem there: a gated Share keeps its gate on the domain, and the
Gem's sign-in works there with third-party cookies blocked. Hosting on a custom
domain is included, with fair use, and has no separate price: tell the person
so when they ask what a domain costs, and do not quote a price.

Each Gem has a web address on Uru: `<label>.<apps zone>`. A new Gem gets its
label from its slug and a short id tail, and a rename never changes it. A
person who can publish the Gem (the owner and editors) can choose another
label before the first Share or later: `gem_query op="address_show"` reads the
address and its old addresses, and `gem_control_plane op="address_set"` with
`label` changes it (`uru gems address show|set`). The label has 3 to 63
lowercase letters, digits and hyphens, with no hyphen at the start or end.
The old address forwards (308, same path and query) to the new one for 90
days, then shows Uru's not-found page. Uru never gives a label that a Gem used
to another Gem, so `address_taken` means: choose another label. While the
release flag is off, `address_set` refuses with `address_change_off`.

`address_show` lists every web address of the Gem in one answer: the Uru
address, the old Uru addresses that still forward, and each custom domain with
its `status`, the DNS `records` to create and the `failure_reason` of a failed
check. `serving_host` is the host that serves the Gem. Each address has
`serves` (`address`: it serves the Gem; `forwards`: it answers 308 to
`forwards_to`; `none`: it serves nothing yet) and `who_can_open`, which the
server reads from the Gem's Shares: `anyone` (an open Share with no gate and no
allowlist), `shared` (only the
people and audiences the Shares name; a gated Share still asks for its email
code on a custom domain), `owner` (only the owner's own link) or `nobody`. Use
it to tell the person where the Gem answers and who can open it there before
and after a domain change. Add, check and remove a domain with the `domains_*`
operations: `op="domains_delete"` with its `app_domain_id` removes it after the
provider cleanup succeeds, and the Gem then answers only at its other
addresses. `gem_control_plane op="domains_set_primary"` with `hostname`
(`uru gems domains primary <hostname>`) makes one Live domain the primary: it
serves the Gem, and the Uru address and the other Live domains forward to it.
The old primary stays Live. A domain that is not Live is refused. Uru has no
way to make the Uru address serve while a domain is Live. `who_can_open` does
not count an expired link, and while the Gem's owner is not a member of its
workspace it counts only the workspace's own people.

## Where a Link opens, and the Gem's own sign-in

Two moves change how a Link opens. Each Share has its own undo.

- Where it opens (`published_page_links.opens_on`, URU-1986, URU-2431): a
  Link opens on its framed Uru page (`uru_page`, the default) or at the Gem's
  own address (`gem_address`). A moved Link still starts on Uru and runs its
  gate, then sends the visitor to the Gem's address. On the Gem's own address
  the visitor loses the Uru bar, what's new, ask the sender, install, the Uru
  watermark and time on page; opens still count. With the release switch
  `gem_bar_on_address` (off by default), the bar with these controls shows
  there too, except on a Gem with its own sign-in. Only a Link whose Gem address
  serves exactly what it serves moves: a pinned Link, a Fly Release, or a page
  that calls Uru inside the page stays framed. A Share moves only when a person
  who can change it opts in: in the Share's menu (**Open on the Gem's own
  address**), or with `gem_control_plane op="opens_on_set"` (`gem_id`,
  `share_id`, `opens_on`), which asks the person first in a chat.
  `gem_query op="opens_on_list"` answers each Share's `opens_on`,
  `can_open_on_gem_address` and, when it cannot move, `stays` (each with a
  `code` and a `reason`). Both ops need a person who can change the Gem's
  sharing: its owner, or an Editor while "Editors can share" is on.
  Operator runbook: `packages/docs/operations/gem-address-move.md`.
- The Gem's own sign-in for an email-code Link (URU-2028, URU-2327; release
  switch `gem_link_sign_in_move`, off by default): on a Gem that turned its own
  sign-in on, a moved email-code Link asks for the Gem's sign-in in place of
  its code, and the move puts the Share's people on the Gem's people list. A
  passcode Link, a Link with an Organization or workspace level, or a Gem
  without its own sign-in keeps its email code. Runbook:
  `packages/docs/operations/gem-link-sign-in-move.md`.

## Workspace approval and link rules

A workspace Owner or Admin can make a Gem wait for approval before it opens
to anyone with the link, adds a person outside the workspace, or uses an
account it did not use before. The rules hold on every door: Gem shares,
Bundle, folder and Agent shares, Gem sign-in invites and account bindings.
Owners and Admins never wait. Read the rules with `gem_query`
`op="admin_rules_show"` (CLI: `uru gems admin-rules show`).

- A write that a rule holds answers `gem_admin_approval_required` with
  `details.needs` (each `kind`, `subject`, `label`, `state`) and
  `details.approvers` (names). Do not retry it unchanged. Tell the person
  who can approve, then ask with `gem_control_plane` `op="approval_ask"`,
  the Gem, `asks` (`[{ kind, subject }]`; `public_link` takes no subject)
  and an optional `note` (CLI: `uru gems approvals ask`). Try the write
  again after an admin approves.
- `gem_query` `op="approvals_list"` lists requests (`approval_status`
  waiting, approved, denied, withdrawn, revoked, live or all); name a Gem
  for its requests. An Editor who cannot change the Gem's sharing sees only
  the outside people they asked for. `gem_control_plane` `op="approval_decide"` with `request_id` and
  `decision` approves, denies or revokes (Owners and Admins), or withdraws
  your own waiting request. A revoke keeps what the Gem has now.
- The link rule `anyone_links` (`allowed`, `code_required`, `off`) binds
  everyone, Owners and Admins too. A write it refuses answers 403 with
  `details.reason` `gem_link_rule`: choose another general access or a
  code gate. `new_link_default` is the general access a new Gem share starts
  with.
- `gem_control_plane` `op="admin_rules_save"` changes the rules, and `op="anyone_links_pause"`
  ends every anyone link at once with `op="anyone_links_resume"` to undo
  (Owners and Admins; each asks the person first in a chat).

## Trust page

Every published Gem has a trust page at `/p/<slug>/trust`: who runs the
Gem, its contact, what it uses, and a form where a visitor reports a
problem. A report reaches the contact in Activity.

- `gem_query` `op="trust_show"` with the Gem reads the page settings and
  the newest 20 open reports (CLI: `uru gems trust show`).
- `gem_control_plane` `op="trust_save"` with the Gem changes it:
  `trust_hidden` hides or shows the page, `contact_user_id` names a
  workspace member as the contact (`owner` for the Gem owner), and
  `close_report_id` closes one open report after you act on it (CLI:
  `uru gems trust save`). Only people who can change the Gem read or
  change it.
