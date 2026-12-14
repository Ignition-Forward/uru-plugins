# Edits, Versions, Releases, and Publish

Uru Gems use one product model with progressive runtime capability:

```text
Current + Edits
  -> explicit saved Version
  -> exact build/package and ready proof
  -> runtime-required Release
  -> Share serving that exact ready Version to the people it names
```

A saved Version changes nothing that people see. A Share that follows the Gem
serves the Gem's published Version, and only a [publish](#publish) moves it.

## Contents

- [Edits And Current](#edits-and-current)
- [Draw The Version Boundary](#draw-the-version-boundary)
- [Publish](#publish)
- [Runtime Readiness](#runtime-readiness)
- [Preview And Open Behavior](#preview-and-open-behavior)
- [Check Before Publish](#check-before-publish)
- [Publish Checks](#publish-checks)
- [Retry or Redeploy a Release](#retry-or-redeploy-a-release)
- [Restore Versus Roll back](#restore-versus-roll-back)
- [Put a Gem's data back to one time](#put-a-gems-data-back-to-one-time)
- [Remove private text from a Gem's history](#remove-private-text-from-a-gems-history)

## Edits And Current

Every successful Gem source mutation creates exactly one Edit and moves Current
to that source state. This includes `fs_write`, `fs_patch`, and
`fs_batch_write`; a batch call is one Edit even when it changes several files.

Do not invent a Patch, Edit-group, Draft, or session layer. Source revisions are
internal immutable storage; call them Edits in lifecycle explanations.

## Draw The Version Boundary

Versions are explicit, commit-like save points. Both users and agents are
allowed and expected to draw the boundary.

After finishing a coherent unit of requested work, call `gem_control_plane`
`op="version_save"` once, with a concise name or message that describes the
completed outcome. Send the changed `files` and the Gem's `path` in the same
call, or save edits you already wrote by sending no `files`.

`version_save` builds first, then saves, then waits for the Build to seal:

- `ready: true`: the Version is built and can be shared or published. No
  Share moved.
- The call fails with `gem_source_tool_authority_uninspectable`: a file in
  `files` does not parse (a syntax error). The write is refused, so Current
  does not change and no Version is saved. The error names the file. Fix it
  and save again. `fs_batch_write` and `fs_sync` refuse such a file the same
  way.
- The call fails with `build_not_ready`: the source did not build. The
  details carry the build's diagnostics. No Version is saved, and with
  `files` the Edit stays in Current. Fix Current and save again.
- The call fails with `gem_build_timeout`: a long build is still running.
  Call again; it reuses the finished build.
- `failure` is set: the build passed but the Version cannot run as built (an
  unserved runtime capability, for example). Read the reason. A source fix
  belongs in Current and needs a new saved Version.
- `ready: false` with a `poll` object: call `gem_query` with
  `op="version_get"`, its `gem_id`, and its `version_id` until
  `version.lifecycle_state` is `ready` and `version.build_id` is set.

Use `version_retry` when a saved Version's source can succeed after a
temporary build or resource repair. Retrying the old Version never includes
later Edits.

Do not save a Version after every small source change. Do not finish a
completed Gem task while leaving its result only in Current. If the user is
still actively asking for related iterations, keep accumulating Edits and save
when that coherent unit is complete.

Version creation is not reserved for the literal user phrase "save a Version."
It is part of the agent's normal completion responsibility for Gem work.

In Uru chat there is a safety net: when a turn ends, Uru saves a Version of
each Gem that the turn changed and left unsaved (message "Saved by Uru at the
end of a chat turn."). It builds first, as `version_save` does, so a source
that does not build is not saved. It publishes nothing. It runs after the
turn, so the agent does not see its result: save yourself when the build
result matters. It saves the newest Edit the turn wrote, never a later one.
When an unsaved Edit that this chat did not write (another chat's or a
person's) is under the turn's Edit, it saves nothing, because the Version
would hold that unfinished work too; the chat note says the Gem was not
saved. It does not run for the CLI or for an MCP client.

## Publish

Publish is the one action that moves the Shares that follow a Gem. Call
`gem_control_plane` with `op=version_publish` (CLI: `uru publish
[library/name.gem] [--version <v>]`; operation id `gems.version_publish`).

- With no `version_id`, send the Gem's `path` and the `source_revision_id`
  of your last read or write. It builds and saves that exact state as
  `version_save` does. An unchanged state uses the Version it has. Then it
  moves every Share that follows the Gem to that Version, and Uru makes the
  Release a server Gem needs.
- With `path` and `files`, one call writes, builds, saves, and publishes. The
  rules of `version_save` with `files` apply: name the Gem by its `.gem`
  `path`, and send no `gem_id`, `source_revision_id`, or `version_id`.
- With `version_id`, it publishes that saved, ready Version and builds
  nothing. Use it when Current does not build but a saved Version is good.
- It moves Shares forward only. To go back, restore the older Version (a new
  Edit, `op="version_restore"` with `base_source_revision_id`) and publish, or
  pin one Share with `share_update`.
- It does not move a pinned Share, a schedule, or an event rule. Each keeps
  its own Version or Release target.

The result has these fields:

- `ready`, `failure`, `poll`: the same meaning as for `version_save`. When
  `ready` is false, `published` is false and no Share moved.
- `published`: Uru accepted the move.
- `live`: true when every Share that follows the Gem serves the Version.
- `shares_following`: the Shares that follow the Gem.
- `shares_waiting`: the Shares that do not serve the Version yet.
- `shares_changed`: true when at least one Share follows the Gem.
- `next`: the next step in plain words, or null when nothing remains.
- `scan`: the result of the check before Publish (see
  [Check before Publish](#check-before-publish)). When `scan.blocked` is
  true, `published` is false and no Share moved.

The call waits up to 20 seconds for the Shares to move. A server Gem can need
a new Release first, which takes longer. If `live` is false and `next` says
that Shares still move, call again with the same `version_id`. If `next` says
that some Shares did not move, they keep the Version they had; the same call
tries them again.

A Gem with no Share can be published. Its first publish makes the Version
live at the Gem's app address (`gem_query` `op="address_show"`), and only its
owner and editors can open it. `shares_following` is 0, and `next` tells you
to call `library_collab` `op="share_create"` once to let other people open it.
This is the same as the Gem page: **Publish for the first time** publishes,
then opens Share. Publish never changes who can open the Gem.

Do not publish half-done work. Publish when the user asks to publish the
change, or when the task is to update what people see.

A Git-backed Gem is the one exception. Its source policy (publish
automatically, or approve and publish) moves the Shares that follow the Gem
when the Version is ready. It needs no `version_publish` call.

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

A Gem's web address and its custom domains are in
[addresses and custom domains](shares-and-links.md#addresses-and-custom-domains).

A Share write and a publish make the Release their Version needs, so the
normal path has no `release_create` call. Use `op="release_create"` with the
saved `version_id` only to release a Version that no Share serves yet, or
after a failed Release. A Release moves no Share: a ready Release of a
Version that nobody published changes nothing that people see.

## Preview And Open Behavior

Uru does not serve the unsaved latest state. A Gem that runs on a server cannot
be opened until a Version is saved and has a ready Release. Library views show
that Version and offer **Save a Version…** in the Version picker when the
latest state has unsaved edits; Uru then makes the server Gem's Release ready.
This changes what the Library shows. It moves no Share: only a publish does.

The user should not need to understand iframe, worker, provider, or deployment
target details.

## Check Before Publish

One server check runs on the Version before it goes live (scan v1). It runs
on every door that can change what a Share serves or who can open it:
`version_publish`, the first Share of a Gem (it publishes Current), a Share
pinned or moved to a Version, a change of a Share's general access to a wider
one (the check uses the new access in place of the old one; a narrower access
is never checked, so you can always close a Share), and a Gem with a GitHub
source (below). The screen,
MCP and the CLI get the same result. A Share or Link write that the check
blocks fails with `gem_scan_blocked` (HTTP 409) and its `details.scan`, and
nothing changes. A Share manager who is not a Gem Editor gets only the rule
ids and counts there (`blocking_rule_ids`, `findings_hidden: true`); an Editor
runs `uru gems scan` to see each finding. A repeat `version_publish` of the published Version reports
its Share state and its check result in `scan`; nothing moves. When that check
now blocks (a rule switch went on after the Publish), `next` says to fix each
finding and publish the new Version, or to Roll back. When the rule switches
cannot be read, each keeps its last read value, else it reads off and the
result says `switches_known: false`. A result lists at most 20 findings for
each rule and file and 200 in all; `omitted_findings` counts the rest, and
`counts` and `hasCritical` cover every finding. To run the check alone, with no Publish, call
`gem_control_plane` `op=security_scan` with `version_id` (CLI:
`uru gems scan <version> [library/name.gem]`; operation id
`gems.security_scan`). The same Version and the same settings give the same
result. `uru gems checks <version>` only reads the recorded results.

A check that reads the Version's files counts against a limit for each person:
30 a minute for `security_scan`, `version_publish` and Share or Link writes
together. A check that reuses the known result of the same build does not
count. Past the limit, the call fails with 429 `rate_limited` and
`retry_after_seconds`: wait that long, then try again. A Share or Link write
that changes who can open the Gem reads no file and does not count while no
rule switch is on in the workspace. When the limit service is down, the check
runs while no rule switch is on, and the call fails with 503
`rate_limiter_unavailable` while a switch is on.

For the software parts list (SBOM) of a Version, call `gem_query`
`op=parts_list` (CLI: `uru gems parts [library/name.gem] [--version <id>]
[--out gem.cdx.json]`; operation id `gems.parts_list`). It answers a
CycloneDX 1.6 JSON document made from the Version's `bun.lock`: each package
with its version, package URL (`purl`), hash, and scope (`required` for a part
the Gem runs, `excluded` for a build-only part). With no `version_id` it reads
the published Version, else the newest saved one. With no `bun.lock` it lists
the ranges in `package.json`, marked unpinned, and says so in
`summary.warnings`. Editors only. The document holds no secret: a private
package address loses its user, password and query. The Gem page has the same
file under Advanced > Diagnostics.

A Gem with a GitHub source runs the same check before its new Version moves
a Link (automatic publishing, an approval, or a retry). When the check blocks,
no Link moves and the import shows the error `gem_scan_blocked` with the rule
ids, on the Source tab and in the GitHub check. Run `uru gems scan` on that
Version to see each finding, fix them, then retry the commit.

The answer's `scan` object has `blocked`, `hasCritical`, `counts`
(`critical`, `warning`, `info`), `rulesVersion` and `findings`. Each finding
has `ruleId`, `severity`, `path`, `line`, `reason`, `nextStep` and
`blocks`. A message names the file, line or setting. It never shows key text
or private data. In the `details.scan` of a `gem_scan_blocked` refusal the
same keys stay in snake_case (`has_critical`, `rule_id`, `next_step`).

| Rule | Finds | Severity |
|---|---|---|
| GS-C1 | Key text in a Gem file (a private key, a cloud access key, a model provider key, a service credential). Known example values and placeholders are skipped | Critical |
| GS-C2 | A server secret read in a browser file (`secrets.get`, or an env read of a declared or secret-like name) | Critical |
| GS-C3 | An open link (`anyone`) with a page action whose bound tool changes data, or whose tool has no marks that say it only reads | Critical |
| GS-C4 | `uru.json` sets an internal runtime field | Critical |
| GS-C5 | The check cannot finish: missing bytes, a text file that is not UTF-8 or is over 2 MB, incomplete input, or the 30 second limit. It stops Publish while its own switch or any other critical rule's switch is on | Critical |
| GS-C7 | People outside the workspace can open a Gem that declares `workspaceTables` (an open link, another workspace or the organization, or a named person who is not a member), and an `all_rows` row rule names the Gem on a table. Server code that calls as the Gem can show those rows to them | Critical |
| GS-W1 | An open link with AI on the page | Warning |
| GS-W2 | An open link with a page action on a personal account whose tool is marked read-only | Warning |
| GS-W3 | An open link with `dataset_mutation_allowed: true` | Warning |
| GS-W4 | Visitor text goes into raw HTML in a browser file | Warning |
| GS-W5 | A secret value goes to a log in a server file | Warning |
| GS-I1 | A declared secret that no server file reads | Info |
| GS-W6 | A viewer role this Version removes is still held by Share entries (people, domain entries or audiences). The next step names the default role to move them to with `shares.gem_role_move` | Warning |
| GS-W8 | The Gem declares `workspaceTables`, but no row rule names it, so every table call gets no rows | Warning |
| GS-W7 | A Gem with `roles`: a viewer role reaches an action or job that runs on a bound account (`toolRole`) only through `"all"` in its `actions` or `jobs`, so no viewer role names it. One finding for each role and kind. It never stops Publish | Warning |
| GS-W9 | A setting value (live, test or uru.json default) looks like a key or token. The finding names the setting and which value, never the value. It never stops Publish | Warning |
| GS-W10 | The live or test value of a flag setting (`"flag": true`) is not on or off, or not one of its `options`, so Gem code that reads it as a flag gets the default. It never stops Publish | Warning |
| GS-W11 | A server function with `mcp: true` that is not `readsOnly`: an Agent can call it, and it can change data. It never stops Publish | Warning |
| GS-W12 | An open link (`anyone`) and server functions that are not `readsOnly`: anyone with the link can call them. The function code decides what each caller may do. It never stops Publish | Warning |
| GS-I2 | A Published viewer role that this Version widens (new queries, actions, jobs, Datasets or storage) | Info |
| GS-I3 | A Published viewer role that this Version narrows, and each role of a Gem that had no roles (everyone had full access) | Info |
| GS-I4 | A Link pinned to an older Version still has a viewer role this Version removes | Info |
| GS-I5 | The Gem has viewer roles and server code: a call made during a request without the viewer proof is refused unless it comes from `createUruGemContext` | Info |
| GS-I6 | This Version changes the default viewer role, so people the Share gives no role get the new default | Info |
| GS-I7 | `bindings.secrets` uses the old list form; builds refuse it from 2027-01-06. Write it as an object keyed by name | Info |
| GS-I8 | Each server function in `capabilities.server_functions`, with its labels | Info |
| GS-I9 | A server function in `capabilities.server_functions` that no code file names, so a call of it gets `server_function_not_found` | Info |

Server files are job handler modules that `uru.json` declares, and files under
`server/`, `jobs/`, `api/`, `functions/`, `pages/api/` or `app/api/`, and
`*.server.*`, `server.*`, `worker.*` and `middleware.*` files. Other code files
are browser files.

A finding with `blocks: true` stops Publish. Only a critical finding can
block, and only when its rule is on. Each critical rule has its own start
switch, and each starts off: the check runs and records its findings, but no
finding stops Publish until the owner turns that rule on. Warnings and Info
never block. Nothing overrides a blocking finding: fix it and publish again.
Tell the user each finding's `reason` and `nextStep`.

When the `gem_scan_schedule` switch is on, Uru also runs the check once a day
on the Published Version of each live Gem. It writes no check row and never
blocks or changes the live Gem. When it finds a problem that the last daily
run or the Publish check did not see, the owner and editors get one Activity
notice from the Gem, titled `Daily check: ...`. When a user asks about that
notice, run `uru gems scan` (`op=security_scan`) on the published Version,
give each finding's `reason` and `nextStep`, fix them, and publish a new
Version. `gems.notices_set` turns the notice off for one person.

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

## Retry or Redeploy a Release

Use `op="release_retry"` with the same `release_id`. It keeps the logical
Release and Version and does not make a new Version.

- A failed or revoked Release: the retry builds a new attempt. Wait until no
  attempt of the Release is pending or running.
- A ready Release whose runtime is still live: the retry is a Redeploy. Uru
  builds a new attempt of the same Version beside the live one, and the
  Release stays `ready`. When the new attempt is ready, every active Share
  that serves the Version moves onto it: a pinned Share stays pinned, and a
  following Share keeps following. Nothing goes down while it builds. Use it
  to pick up a platform fix without a new Version. The answer names each
  Share that did not move in `redeploy.links_not_moved`; send the same
  request again to move it. A second Redeploy while one builds answers
  `release_redeploy_in_progress`: wait, then read the Release.
- A ready Release with no live runtime answers `release_already_ready`.

Send an `idempotency_key`. Reuse it only for the same retry request. If the
reply is lost after Uru reserves the key, send the same request again. Uru can
recover an old pending reservation after its timeout. A terminal result stays
linked to its key.

## Restore Versus Roll back

Roll back is a Publish of an older Version: `gem_control_plane
op="version_publish"` with that `version_id` (CLI: `uru rollback <version>
--yes`). It moves the Gem's Published pointer back, and every Share that
follows the Gem goes with it. It pins no Share, and pinned Shares stay where a
person put them. It does not rebuild or mutate history, and it does not move
data. On a Gem that publishes from Git, it pauses automatic publishing until
a person publishes again. To go forward, publish a newer Version; there is no
Resume step. In `versions_list`, the published Version carries
`rolledBackFrom` (`versionId`, `versionNumber`, `at`) while the Gem is rolled
back: the Version people saw before. Each Version carries
`lastPublishedAt`, the newest time a person published it, or `null`, and
`link_names` (the active Links on it) with `pinned_link_names` (the ones a
person pinned there). A Link on the published Version that is not pinned
follows Publish. To move one Share only, use `share_update` with
`version: {"mode": "pinned", "version_id": "<id>", "rollback": true}`, which
pins it.

A Uru update Version is one that Uru saved and published itself, to rename old
SDK option names in a Gem nobody edited for 30 days. Its `metadata` has
`actor: "uru_update"`, `base_version_id` (the Version people saw before) and
`renames`. Its owner and editors get a Gem notice "Uru updated this Gem" with a
Roll back button. To roll it back for a person who asks, publish
`base_version_id` with `version_publish`, as for any Roll back. Uru does not
update that Gem again until a newer Version is published.

Restore copies an old Version into Current as a new Edit so it can be changed.
It never reopens or mutates the historical Version. It moves no Share. To put
the restored state in front of every Share that follows the Gem, publish it.

Neither one changes data. Roll back moves code only. When the person also
wants the Gem's data as it was, offer the data restore as its own step, and
run it only when they ask for it. A Roll back answer carries
`rolledBackFrom` with `dataAt`, the newest time the Version people saw
before was published, and its `next` names that time: use it as `at` for
the data restore plan unless the person names another time. `versions_list`
gives the same time: the `lastPublishedAt` of the Version that
`rolledBackFrom` names. The data restore covers Datasets only. Workspace table rows keep
their values; to put one back, read its row history (`workspace_tables_query
op: history`) and undo that entry (`workspace_tables op: restore`), only when
the person asks.

Because Roll back moves code only, an older Version meets each Dataset as it
is now. Before any Publish, `version_publish` compares the fields each Dataset
had when the Version was saved with its fields now. It stops, with
`published: false` and `dataShape` listing each change, when a change is
likely to make that Version fail: a new field that needs a value, a field that
now needs one, or a removed, renamed or retyped field. A new optional field
only shows in `dataShape`. Tell the person what changed. The fix is a
Dataset field change (`datasets.update`: make the field optional, give back
its name or type, or add it back with its `property_id`); a data restore
cannot take back a field change. The same check reads the Version's uru.json
`tables` block against the workspace tables, because a Roll back deploys no new
Release and so skips the Release table check: `dataShape.tables` names each
retired field, changed type, field that is optional now, or plain table. The
fix is a table change on the table screen or with `workspace_tables`. To
publish anyway, the person must accept that the Version may fail: send
`accept_data_shape: true` (CLI: `uru rollback <version> --accept-data-shape
--yes`).

## Put a Gem's data back to one time

The data restore puts every Dataset the Gem uses back to its newest change at
or before one time. It is never part of Roll back.

1. Call `gem_query op="data_restore_plan"` with the Gem and `at`, an ISO date
   and time with its zone (`2026-12-04T09:30:00Z`). It changes nothing. For
   each Dataset it returns `action` (`restore`, `unchanged`, `not_made_yet`,
   `no_history`, `not_restorable`, `in_trash`, `deleted` or
   `too_many_changes`), `current` and `target` revisions, `changesAfter`
   (the changes the restore takes back), the newest of them in
   `recentChanges`, and `otherGems`: the other Gems of the workspace that
   use that Dataset and see the restore too. Each Dataset the restore
   leaves as it is has a `reason` to show the person. `not_restorable`
   means a restore job cannot take that Dataset back to that time: History
   lacks the exact rows, or the Dataset's columns changed after that time
   (a restore job keeps today's columns; pick a time after the change).
   The plan refuses (400 `invalid_request`, and the message names the slug)
   when the Gem names a Dataset by a slug that finds no one Dataset the
   person can open: fix the binding first.
2. Show the person the plan, the other Gems first. Restore only after they
   say yes to it.
3. Call `gem_control_plane op="data_restore"` with the same `at`, the
   `plan_token` and an `idempotency_key`. It refuses with
   `gem_data_restore_plan_stale` when the data or the bindings changed after
   the plan: make a new plan and show it again. A retry after a lost answer
   uses the same key.

The result has one entry for each Dataset in `datasets`, with `result`
`started`, `unchanged`, `skipped` or `failed`, and an `error` for a failure.
`started` gives the `jobId` of
the Dataset's restore job (`dataset_job_get` shows its state). A restore job
takes back a Dataset of at most 5,000 rows. A job that stops says why in its
error message: more than 5,000 rows, relation links that changed after the
time, or rows that History does not hold. A failed
Dataset does not undo the others. Each restore is a new revision of the
Dataset, so its History keeps the state before; `undo_revision` names the
revision that puts it back. To undo the restore of one Dataset, read its
current revisions with `dataset_get`, then call `dataset_restore` with
`expected_dataset_revision`, `expected_schema_revision`, `target_revision`
set to `undo_revision`, and a new `idempotency_key`.

CLI: `uru gems data-restore <gem> --at <time>` shows the plan; add
`--plan-token <token>` to restore. While the Gem is rolled back,
`--rolled-back` in place of `--at` picks the time the Version it rolled back
from was last published.

## Remove private text from a Gem's history

Use this when someone saved a password, a key or a person's details in a Gem
and it must leave every saved Version. Restore and Roll back cannot do it.
Only the Gem owner or a workspace admin can remove text, and the workspace
switch `gem_private_text_removal` must be on (`gem_text_removal_off`, 403).

1. Call `gem_query op="text_removal_preview"` with the Gem and `texts`: 1 to
   20 texts, each exactly as it appears, 4 to 1000 characters. It changes
   nothing. It names each file and the Versions that hold a text, the text
   fields and open chat copies, the live Links, the other Gems that hold the
   same file, and whether the Gem is linked to Git. Binary files are not
   searched.
2. Show the person that answer and say plainly that the removal cannot be
   undone.
3. Call `gem_control_plane op="text_remove"` with the same `texts`. Uru asks
   the person first. Each match becomes `***REMOVED***` in every saved
   Version, chat copy and text field. The old file bytes leave storage at
   once, unless another Gem holds the same file. Backups age out within 31
   days. Uru does not change a Git repository or other copies outside Uru:
   tell the person to clean those.
4. The answer counts files, Versions, chat copies, held builds, Versions that
   rebuild and bytes deleted. Live Releases that held the text stop serving
   until their clean rebuild is ready, then their Links move. A failed rebuild
   raises a Gem health notice.

A later save that brings a removed file back is refused (`gem_file_removed`).
