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

`version_save` can return a saved Version before the Build starts.
Some workspaces wait for the Build. Read the result before you retry.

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
- The call fails with `gem_build_timeout` when a long build is still running.
  Check for the saved Version first. Retry only if no Version exists.
- If `ready` is false and `poll` is set, Uru is preparing the saved Version.
  Call `gem_query` with `op="version_get"` and the `gem_id` and `version_id`
  from `poll`. Check that Version until `ready` is true or `failure` is set.
  On the CLI, use `uru gems versions show <gem> <version>`.
- If `failure` is set, stop checking. Uru could not prepare the saved
  Version. Read the reason. A source fix belongs in Current and needs a
  new saved Version.

If a save times out, check the Versions list for the exact source revision.
For a save without files, retry with the same source revision and the same
key if you supplied one. Do not write the files again to check a save.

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
end of a chat turn."). This automatic save builds first, so a source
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
  of your last read or write. It saves that exact state and prepares the build.
  An unchanged state uses the Version it has. Then it
  moves every Share that follows the Gem to that Version, and Uru makes the
  Release a server Gem needs.
- With `path` and `files`, Publish saves the files as one Edit first. The
  rules of `version_save` with `files` apply: name the Gem by its `.gem`
  `path`, and send no `gem_id`, `source_revision_id`, or `version_id`.
- With `version_id`, it publishes that saved, ready Version and builds
  nothing. Use it when Current does not build but a saved Version is good.
- It moves Shares forward only. To go back, restore the older Version (a new
  Edit, `op="version_restore"` with `base_source_revision_id`) and publish, or
  pin one Share with `share_update`.
- Pinned Shares and jobs stay on their targets. Jobs that follow the Gem move
  by default. Send `move_jobs: false` to keep them on their current Release.

The result has these fields:

- `ready`, `failure`, `poll`: the same meaning as for `version_save`. When
  `ready` is false, `published` is false and no Share moved.
  If the answer includes a build poll, read that exact Version with `version_get`.
  Stop on failure or if a newer Version has replaced it.
  When ready, finish Publish with that `version_id`, the same options and the
  original request key. Omit the files and source fields. The CLI does this
  for a Publish of Current. A missing reply is not a request to publish again.
- `published`: Uru accepted the move.
- `live` confirms that the links that follow this Version have moved and
  the Gem address check passed. This does not change access.
- With publish verification on, the owner can get `owner_link_only: true`.
  Only the private owner link follows this Gem. The counts exclude this
  link. Check `live` and `reaches_viewers.state` for that private address.
- `reaches_viewers.state` gives the address check result. Zero waiting
  Shares alone does not mean the address works.
- `shares_following`: the Shares that follow the Gem.
- `shares_waiting`: the Shares that do not serve the Version yet.
- `shares_changed` stays false when the call only checks an existing publish.
- `next`: the next step in plain words, or null when nothing remains.
- `scan`: the result of the check before Publish (see
  [Check before Publish](#check-before-publish)). When `scan.blocked` is
  true, `published` is false and no Share moved.

Publish can return while Shares are still moving. A Release can take
longer. Check the same Version with `gem_query` and
`op="version_get"`, or `uru gems versions show <gem> <version>`.
Do not publish again to check progress. If `published` becomes false,
check which Version is current before you do more work.

When `shares_moving` is true, wait for the move to finish. If it stops with
Shares still waiting, those Shares keep their previous Version. Retry Publish
for that Version to move them. If the address check fails, inspect the Release
before retrying or rolling back.

You can publish with no viewer Shares. Check the address and access with
`gem_query` and `op="address_show"`. A ready Release alone does not prove
that an address works. With no following link, there is no address check
for that Version. Pinned links keep their Versions. Share only when the
user asks you to give someone access.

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
| GS-W13 | The Version has `tableSteps`: the finding lists each table and field that its Release renames, retires or fills, so the person who publishes sees them. It never stops Publish | Warning |
| GS-I2 | A Published viewer role that this Version widens (new queries, actions, jobs, Datasets, storage or bound tools) | Info |
| GS-I3 | A Published viewer role that this Version narrows, and each role of a Gem that had no roles (everyone had full access) | Info |
| GS-I4 | A Link pinned to an older Version still has a viewer role this Version removes | Info |
| GS-I5 | The Gem has viewer roles and server code: a call made during a request without the viewer proof is refused unless it comes from `createUruGemContext` | Info |
| GS-I6 | This Version changes the default viewer role, so people the Share gives no role get the new default | Info |
| GS-I7 | `bindings.secrets` uses the old list form; builds refuse it once Uru turns the refusal on. Write it as an object keyed by name | Info |
| GS-I8 | Each server function in `capabilities.server_functions`, with its labels | Info |
| GS-I9 | A server function in `capabilities.server_functions` that no code file names, so a call of it gets `server_function_not_found` | Info |
| GS-I10 | A Gem with `roles`: a tool role of `bindings.tools` that no action or job uses (so the page calls it with `uru.tools.execute`) and that a viewer role does not name in `tools`. The next step names the grant to add, `"tools": { "<tool role>": "all" }`. It never stops Publish | Info |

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

## Put a Gem's tables back to one time

The table restore puts every workspace table the Gem uses back to its state
at one time inside the 30 days of row history. The tables are the ones the
newest Release declares (its `tables` block and table aliases) and the ones
that give the Gem a row rule. A table renamed after that Release shows under
its current name, and the restore uses the current table and field names: it
puts rows back, never names. It is never part of Roll back. Only an owner or
editor of the Gem runs it, and only where the workspace switch
`gem_table_restore_point` is on (`gem_table_restore_point_off`, 403).

1. Call `gem_query op="table_restore_plan"` with the Gem and `at`, an ISO date
   and time with its zone. It changes nothing. `window` gives the `earliest`
   time you can pick and the database `now`. For each table it returns
   `state` (`restore`, `unchanged`, `not_found`, `no_history` or
   `dataset_copy`), the rows that come back (`inserted`), change back
   (`changed`) and go away (`deleted`), `links_added`, `links_removed`, and
   `other_gems`: the other Gems that use the table and see the restore too.
   A table that holds a Dataset stays as it is: use the data restore for it.
   `mode` is `one_transaction` (up to 5,000 changed rows: all tables go back
   or none), `pages` (up to 50,000: table by table, in pages) or `too_large`.
2. Show the person the plan, the other Gems first. Restore only after they
   say yes to it.
3. Call `gem_control_plane op="table_restore"` with the same `at`, the
   `plan_token` and an `idempotency_key`. It refuses with
   `gem_table_restore_plan_stale` when a table changed after the plan: make
   a new plan and show it again. A retry with the same key gives the first
   result (`replayed: true`).

The result gives each table's `result` (`restored`, `unchanged`, `skipped`,
`partial`, `not_started`, `failed`) with its counts, `complete`, and
`undo_point`. Every row that goes back writes row history. To undo the restore,
plan and restore again with `at` set to `undo_point`: that puts back the state
just before the restore. After a `partial` result, the same undo takes back
the pages that went in.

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
