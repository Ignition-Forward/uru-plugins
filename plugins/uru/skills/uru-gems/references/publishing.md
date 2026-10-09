# Edits, Versions, Releases, And Shares

Uru Gems use one product model with progressive runtime capability:

```text
Current + Edits
  -> explicit saved Version
  -> exact build/package and ready proof
  -> runtime-required Release
  -> Share serving that exact ready Version to the people it names
```

## Edits And Current

Every successful Gem source mutation creates exactly one Edit and moves Current
to that source state. This includes `fs_write`, `fs_patch`, and
`fs_batch_write`; a batch call is one Edit even when it changes several files.

Do not invent a Patch, Edit-group, Draft, or session layer. Source revisions are
internal immutable storage; call them Edits in lifecycle explanations.

## Draw The Version Boundary

Versions are explicit, commit-like save points. Both users and agents are
allowed and expected to draw the boundary.

After finishing a coherent unit of requested work:

1. inspect the final Current source;
2. build or validate it and fix related failures;
3. call `gem_control_plane` `op="version_save"` once with a concise name or
   message that describes the completed outcome.

`version_save` can return while the Version is still preparing. When its
response has a `poll` object, call `gem_query` with `op="version_get"`, its
`gem_id`, and its `version_id` until `version.lifecycle_state` is `ready` and
`version.build_id` is set. Inspect a failed Version and use `version_retry`
when its saved source can succeed after a temporary build or resource repair.
A source fix belongs in Current and needs a new saved Version. Retrying the
old Version never includes later Edits. Do not repeat `version_save` while a
Version is preparing or to retry unchanged source.

Do not save a Version after every source-writing call. Do not finish a completed,
validated Gem task while leaving its result only in Current. If the user is
still actively asking for related iterations, keep accumulating Edits and save
when that coherent unit is complete.

Version creation is not reserved for the literal user phrase "save a Version."
It is part of the agent's normal completion responsibility for Gem work.

## Runtime Readiness

The backend derives the runtime profile. Do not ask the user to choose a
provider.

There are three current runtime classes, and each Share needs a ready Release:

- static hosted Gems require a ready edge Release;
- dynamic hosted Gems require a ready edge Release;
- server-web Gems require a ready server Release.

Two Share refusals name a Version that a Release cannot repair, and both have
the same remedy: save a new Version, release it, then share that one.
`gem_version_build_outdated` means the Version's build predates the current
runtime-profile rules, so no Release of it can be a canonical Share target.
`gem_release_not_servable` means its Release reads ready but has no canonical
deployment to serve a Share from. Neither is retryable as sent.

The two edge classes get a public URL and can take a custom domain. The domain
must be a public exact subdomain with at least three labels, such as
`app.example.com`. An apex, non-public, or serverful custom domain is refused.
`op="domains_set"` takes the hostname only and resolves the current ready
Release. A gated Share uses its Uru URL because a custom domain does not carry
the Share's gate.

Use `op="release_create"` with the saved `version_id` only when the Version's
runtime profile requires a Release. Version and Release operations do not move
pinned Shares.

## Runtime operations

For capabilities, schedules, runs, runtime state, domains, and Release retries,
read [runtime controls](runtime-controls.md). Keep those operations separate from sharing.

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
  that person's addresses; `email_allowlist` applies to the anyone URL;
- an optional expiry, open notifications (`notify_on_open`), and a note
  (`message`).

A viewer Share reads the Gem's Datasets live (`dataMode: "live"`); the share
ops take no data mode. A Share always serves one exact ready Version. It has one of two policies:

- pinned: stays on the selected Version;
- latest: advances only after each newer Version is fully ready.

The user-facing latest control is **Stick to latest version**, with the
description **Automatically switches to each new version after it is ready.**
It is a checkbox outside the Version dropdown, not an entry in the dropdown.

`share_create` follows latest by default: a new Share follows the Gem, so you
do not move it after every edit. Pass `version={"mode":"pinned",
"version_id":"<uuid>"}` to pin it, with a Version id from `gem_query
op="versions_list"`. A following Share produces its own target, since the
write path saves Current and uses that id, so a caller with nothing to name
does not run `version_save` first. A pinned Share with no `version_id` is
refused by name.

`share_update` changes only the fields you send: `name`, `message`,
`version`, `gate`, `expires_at`, `notify_on_open`, `audience`, or
`search_indexing_disabled`. `audience` replaces the whole general access.
Send `version={"mode":"latest"}` to start following. A rollback is
`version={"mode":"pinned","version_id":"<uuid>","rollback":true}`; it cannot
follow latest and is refused. `expected_current_version_id` inside `version`
makes the move compare-and-set.

Every Share still serves one exact Version at a time. Do not describe latest
mode as serving mutable Current or resolving the newest row on each request.
Following moves forward only, and every move runs the same publish checks. A
failing gate leaves the previous Version serving.

### General access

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
share" is on. A Gem in a starter (Personal) Organization cannot use the
Organization or workspace levels (`share_audience_needs_organization`).
`sharing_query op="item_shares"` returns `organization`: its name, kind,
whether you are in it, its member count, and the workspaces you may choose.

For the Organization and workspace levels the Share's `url` is one sign-in URL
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
| Close every URL of a Share | `library_collab op="share_revoke"` |
| Replace the anyone URL, or every URL with `rotate_scope="all"` | `library_collab op="share_rotate"` |
| Lend or take back your connections, Datasets and secrets on an editor Share | `library_collab op="share_set_consents"` |
| Email a named person again | `library_collab op="share_resend_email"` |
| List what other people shared with you | `sharing_query op="received_list"` |

Every Share write needs an `idempotency_key`. A write can answer
`gem_share_route_pending` (503) while its public URL settles: the Share is
saved, so retry the identical call with the SAME key. The Gem tools' old
share ops (`gem_control_plane op="share_create"` and the rest,
`gem_query op="shares_list"`, `share_get`, `share_analytics`), the removed
`link_*` ops and the `link_id` parameter are refused, and the error names the
op to use.

### Editor Shares and consents

An editor Share (`share_create` with `kind="editor"`) lets people change the
Gem, not only open it.

- Name each person in `people`. An editor Share of a Gem needs at least one
  person. Each person signs in. Nobody gets a URL. An editor from outside the
  Gem's workspace finds a shortcut to it in their Personal workspace and can
  place that shortcut in another workspace of theirs; an editor who is a
  member sees the Gem at its place. The Gem itself never moves.
- An editor Share has no Version, gate, general access, expiry or open
  notifications. `share_create` refuses `version`, `gate`, `audience` and
  `notify_on_open` on it by name (`share_field_not_for_kind`); an editor
  Share of a Gem has no expiry. A viewer Share refuses `consents` the same
  way.
- A login that has not proved the invited address must prove it in the app
  first: an email code, or a sign-in with that address. Until then the
  person's received card has `needsYou: true` (state `verify_email`). A card
  in state `other_login` is held by another login of the same person: they
  open it from that login.
- Editors run the Gem on the owner's connections, Datasets and secrets only
  with a consent. Name them on create with
  `consents=[{"kind":"connection","id":…}]`, or later with
  `op="share_set_consents"` and `grant` or `revoke`. `kind` is `connection`,
  `dataset` or `secret`.
- Only the owner of each one can consent: the connection's owner, the
  Dataset's owner, or the person who set the secret. A connection adopted from
  someone else's offer, or a company connection, cannot be lent.
  `sharing_query op="item_shares"` returns `capabilities`: each connection,
  Dataset and secret the Gem binds, who can consent to it
  (`consenterDisplayName`), whether you can (`consentableByYou`), and why
  nobody can (`blockedReason`).
- Without a consent, the editor sees what is missing instead of a result:
  "Connect X to run this.", "Ask <owner> for <Dataset>." or
  "Set X to run this." The code is `gem_share_consent_required`.
- A Version that includes changes by an editor cannot become what a viewer
  Share serves until each connection, Dataset and secret the Gem binds has a
  consent for that editor. The refusal reads "Version N includes changes by
  <editor>, and connection X has no consent for them." A Share that follows
  latest keeps its previous Version, and the Gem's activity records the
  refused move. Grant the consent, then save or move the Share again.
- A Library copy of a shared Gem is refused (`gem_share_copy_refused`).
- To change a person from viewer to editor, `share_create` an editor Share
  for them, then `share_remove_person` on the viewer Share.

### Gems in a shared folder or Collection

A folder or Collection share reaches the Gems inside it. Each such Gem opens
as a view-only Gem link that follows its latest ready Version; nobody reaches
its source through the pack. It runs the sharer's connections, Datasets and
secrets only after a pack consent: read `sharing_query op="pack_gems"` on the
folder or Collection, then pass `pack_consents` on `share_create`, or call
`share_set_consents` with `artifact_id`. A Gem with no ready Version opens
once its first Version is ready. The Gem's own `item_shares` lists these as
`throughPacks`: one read-only entry per pack, managed on the pack's share.

### Shares you received

- `sharing_query op="received_list"` lists everything other people shared
  with you, one card per item, from every workspace you are in. A Gem viewer
  card opens your own URL; an editor card opens the Gem in the app.
  `received_get` shows every way you can open one item.
- Each Share also arrives as an inbox card and an email that carry the note.
- `library_collab op="received_place"` puts the card's shortcut in another of
  your workspaces. A Gem viewer card cannot be placed
  (`share_placement_not_available`); its card and pins reach every workspace
  already.
- Pin one on Home with `home_pins_manage op="pins_add"`, `kind="share"` and
  `target_id` set to the card's `itemId`. You can pin it in any workspace;
  it stays where you pin it, and goes when your last way in ends.
- `library_collab op="received_remove"` takes the card off your list.

Do not change source intent or hidden runtime metadata to simulate lifecycle
state.

## Preview And Open Behavior

Uru does not serve the unsaved latest state. A Gem that runs on a server cannot
be opened until a Version is saved and goes live. Library views show the live
Version and offer **Save a Version…** in the Version picker when the latest
state has unsaved edits; a server Gem then gets ready and goes live.

The user should not need to understand iframe, worker, provider, or deployment
target details.

## Publish Checks

Before a Version can be served by a Share, Uru checks the readiness required by
its runtime:

- a ready build/package exists;
- build proof comes from produced output, not source intent alone;
- declared connections are bound or intentionally blocked;
- declared datasets are accessible by the Gem owner;
- secret refs are server-only and bound;
- no service-role keys or secrets are in client bundles;
- the runtime contract matches source intent;
- public or prerendered routes do not include private workspace data;
- budgets and rate limits are set;
- the requested access mode is approved.

Blocking failures leave the previous Share target intact. Surface the failure and
fix path; never bypass readiness by pointing at Current, a source revision, a
deployment id, or a provider origin.

## Restore Versus Rollback

Rollback moves one Share to an older Version through `library_collab
op="share_update"` with `version={"mode":"pinned","version_id":"<uuid>",
"rollback":true}`. It does not rebuild or mutate history.

Restore copies an old Version into Current as a new Edit so it can be changed.
It never reopens or mutates the historical Version.
