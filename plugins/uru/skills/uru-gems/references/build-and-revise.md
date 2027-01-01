# Build and revise a Gem

## Contents

- [Build steps](#build-steps)
- [Revise a Gem](#revise-a-gem)
- [Draft the What changed lines](#draft-the-what-changed-lines)

## Build steps

1. Search the Library before you create a Gem.
2. Inspect an existing Gem before a change.
3. After the person approves your plan, or said to just build it, create the Gem with
   `gem_control_plane` and `op="init"`, passing the whole starting source tree
   in `files`. `init` takes the smallest complete tree in
   one call; it does not need a separate write pass. If `files` carries no
   `uru.json`, `init` writes one for you from the entrypoint you named — so
   supply your own root only when you need intent the default cannot express,
   such as a non-default `framework` or `servingMode`.
   Read `plan` on `inspect`, `init`, and source writes before you build.
   If `canBuild` is false, tell the person what `message` says.
   They can still edit the draft. For a paused plan, give the organization
   Owner or Billing contact the `billingUrl` when present. If Uru could not
   check the plan, try `inspect` again. On a Gem Share read, check
   `plan.canServe` before you say that people can open the Gem.
4. Change the Gem and save it in one call: `gem_control_plane` with
   `op="version_save"`, the `.gem` root in `path`, the changed files whole in
   `files` (paths relative to the root), and a short `message`. The call
   writes the files as one Edit and requests a Build for that Version.
   You do not need a separate `validate` or `build` call.
   - `ready: true` means the Version is built. Use `version.id`.
   - `ready: false` with `poll` means Uru saved the Version and is preparing
     it. Call `gem_query` with `op="version_get"`, `poll.gem_id` as `gem_id`
     and `poll.version_id` as `version_id`. Check that same Version every few
     seconds until `ready` is true or `failure` is set. Do not save again to
     check progress.
   - If `failure` is set, stop and read the reason. After a temporary problem
     clears, use `version_retry` for that Version. If you change the source,
     save a new Version.
   - A file that does not parse (a syntax error) is refused before the
     write, with `gem_source_tool_authority_uninspectable` and the file's
     path. Nothing is written or saved. Fix that file and call again.
   - If the call fails with `build_not_ready`, Uru saved no Version.
     The Edit stays in Current. Read the build errors, fix the files and
     call `version_save` again.
   - `gem_build_timeout` means a long build is still running. Check for a
     Version of that exact source revision before you [retry](publishing.md#draw-the-version-boundary).
   Every source write needs `base_source_revision_id` (the
   `currentSourceRevisionId` of your last read or write). From an old state
   it gets `revision_conflict` with `newer_edits` and changes nothing: read
   again, keep those edits, redo yours. Send a new `request_key` (a UUID)
   with each source write. After a lost answer, send the same write with the
   same `request_key`: the first result comes back and nothing is saved
   twice. `request_running` means the first one still runs: read
   `op="fs_status"`, then retry. Each read and save answers `state.line`:
   `chat_copy` (this chat's own copy, saved into the Gem at turn end),
   `current` or `saved`. Each save answers `next`, one safe next step.
   Read many files as one set: [exact reads](authoring.md#reading-one-saved-state).
   A save with `files` names the Gem by `path`, not `gem_id`. An Editor from
   another workspace names the Gem by `gem_id`: write with `fs_batch_write`,
   then `version_save` with no `files` and the written `source_revision_id`.
   For one small file, use `fs_write` or `fs_patch`, then that save. Use
   `fs_sync` to delete or send a large tree. For a new file with
   `fs_write`, set `create=true`.
   `fs_mkdir`, `fs_rm`, `fs_mv` and `fs_cp` change one path as one Edit.
   `fs_patch_preview` (`gem_query`) shows what a patch would write and
   changes nothing.
5. Check the behavior. Use [browser checks](browser-checks.md); an
   HTTP success alone does not prove that a JavaScript Gem renders.
6. Share the Gem once: `library_collab op="gem_list_add"` with the Gem's Library
    `path`, `role="viewer"`, `entries` (each `{"email"}`, `{"contact_id"}`,
    `{"company_id"}`, `{"workspace_id"}` or `{"organization":true}`) and an
    `idempotency_key`. Everyone on the list opens the Gem's one address. The
    first Viewer who follows the Gem is the first publish: it saves Current,
    serves that Version, and Uru makes the Release it needs. Step 6 happens
    once. A later row opens the published Version; `version_id` keeps a row on
    one Version. To open the Gem to anyone who has the address, use
    `op="gem_list_general_access"`, after the person's clear yes. An Editor
    (`role="editor"`) signs in and changes the Gem from their Library. An Editor
    uses every connection, Dataset and secret the Gem holds, as the person who
    put it in, and can publish. Read [Shares](shares-and-links.md#shares) first.
    A write that answers `gem_share_route_pending` is saved; retry it with the
    same key.
7. Verify the published result.
8. For each later change that people must see, publish: `gem_control_plane` with
   `op=version_publish` and the Gem's `path`, after a save or with `path` and
   `files` in one call. Read [Publish](publishing.md#publish). A save alone changes
   nothing that people see. Then verify the published result again.

`validate`, `build`, `version_retry`, and `release_retry` are repair tools.
Use one when its step failed and
[Publish and Roll back](publishing.md) says so. A Share makes
the Release its Version needs; call `op="release_create"` yourself only to
release a Version that no Share serves yet. None of these is part of the
normal path.

Do not stop after file upload. Leave the Gem in a clear, inspectable state.

## Revise a Gem

To change a Gem that exists, inspect it first (step 2). Save the change with
step 4, check it with step 5, and publish it with step 8. A save alone changes
nothing that people see.

To see what changed before you save or publish, read with `gem_query`:

- `fs_status` and `fs_diff`: Current against the `base` you name: `live` (the
  published source), `last_build`, or a `source_revision_id`.
- `edits_list` and `edit_get`: the Edits in Current, one coherent change each.
- `edit_restore` (`gem_control_plane`) with `edit_id` and
  `base_source_revision_id` (the newest Edit you read): the files of that Edit
  become a new Edit on top. The Edits after it stay in the list, and no Version
  changes.
- `version_delete` (`gem_control_plane`): deletes a saved Version for good. It
  refuses the newest Version, and one that is published, shared or in use. The
  first call deletes nothing and answers a `confirmation_token`. Tell the person
  what goes, and send the token only after they agree.
- `live_preview` and `live_preview_start`: the live preview of a Gem that runs
  on a server (`uru gems live-preview show|start`). Each save shows there
  without a build, and people still see the published Version. The address is
  private and works for 15 minutes.
- `support_bundle`: the diagnostics file of a Gem, with its Release, builds,
  checks, runs and log lines, and secrets taken out. The answer holds the main
  facts; `uru gems diagnostics --out <file>` saves the whole file.
- `versions_list`, `version_get`, and `version_diff` (`from_version_id` and
  `to_version_id`): the
  saved Versions and what one changed from another.

To look at a saved Version before you publish it, `gem_control_plane`
`op="version_preview"` with `version_id` opens it in its own preview. No Share
moves. Choose one `idempotency_key` for this preview. If the result says
`preparing`, wait a few seconds and retry the same Version with the same key.
If Uru says the preview is no longer available, use a new key to start
a new preview. Open the preview only when it has a URL. Keep it private.
Check it with [browser checks](browser-checks.md).

When a save or build fails and its answer is not enough, read `build_logs`
(the diagnostics of one build), `build_job` (a hosted compile by
`hosted_job_id`), `build_inspect` (the runtime contract and Release
overview), and `build_steps` (each save, build and publish wait with its
time and cause; owners and editors see the same log under Build steps on the
Gem's Usage view; Uru keeps each step for 90 days after it ends).
`version_log` with a `version_id` (`uru gems versions log`) has what the
install and the build of one Version printed, line by line, also for a good
build and while it runs. `deployment_status` (`uru gems status`) reads the live
deployment, its checks, its runs and its recent logs; `checks` reads the
checks of one deployment or Version.

A Git-backed Gem is the one exception: its source is read-only here. Read
[Git-backed Gems](git-source.md).

### Draft the What changed lines

People who open a Gem read up to 5 short lines about what a Publish changed.
You draft the lines; a person approves them on Publish. After each change
that a viewer can see, on a Gem that is already published:

1. Read `gem_query` `op="what_changed_get"`. `draft` holds the lines for the
   next Publish. `last_approved` holds the lines of the last approved Publish.
2. Replace the draft: `gem_control_plane` `op="what_changed_set"` with the
   whole list in `lines`, 1 to 5 of `{ text, page?, part? }`. Say everything
   that is new since the last Publish, not only your last change. Join small
   changes, and take out a line that is no longer true.

Write plain words about what the viewer can now see or do, one short sentence
in each line. Use no names, numbers or private data from the chat, and no
table, file or secret names. Add `page` (a path such as `/orders`) when the
change is on one page. A change that no viewer can see needs no line.

Add `part` only for a mark that you added to the page. When you build a new
Gem, mark its main regions (a header, a table, a chart, a form) with
`data-uru-part="<id>"`, or `<UruPart id="<id>">` when the installed
`@uru-intelligence/app/react` exports it. Use the ids of `gem.parts.json`
when the template has them. An id starts with a lower-case letter and has at
most 40 lower-case letters, digits, `-` or `_`. The share page shows "Show
me" on a line only when the Gem frame reports that part; other lines keep
only their words.

The draft publishes nothing. Only the Gem's owner and editors see it, and the
Publish window opens with it. When you publish in chat, send the draft lines
as `what_changed` ([Publish](publishing.md#publish)). The CLI has
`uru gems what-changed get` and `uru gems what-changed set`.

### Another chat edits the same Gem

When two chats edit one Gem at the same time, each chat writes to its own
copy of the Gem. Your reads and writes in this chat go to this chat's copy,
and the other chat cannot see them yet. When your turn ends, Uru saves your
copy to the Gem and joins the other chat's saved changes into it. Files that
only one side changed, and lines that do not overlap, join by themselves.

A conflict is a place where both chats changed the same lines of one file, or
the same key of `uru.json`. Uru keeps it in the copy as data and never writes
conflict markers into a file. While a conflict is open, a write that does not
touch a conflicting file fails with `edit_conflict` and
`details.code="gem_chat_draft_conflicts_open"`, and the turn-end save waits.
The chat then shows "was not saved. Another chat changed the same lines."

To settle it:

1. Read the conflicts: `gem_query` `op="draft_status"`. Each conflict names
   its `path` and, for each overlap, the base text and both sides (`head` is
   the other chats' saved text, `draft` is yours).
2. Write each conflicting file with both changes joined. The write settles
   that conflict. Keep the work of both sides unless the user says otherwise.
3. Only when one side must win, call `gem_control_plane`
   `op="draft_resolve"` with `file_path` and `keep` (`this_chat` or
   `other_chats`). Tell the user which work that removed.

`op="draft_update"` joins the other chats' saved changes into your copy
before the turn ends. `op="draft_discard"` drops your copy and leaves the Gem
as it is; ask the user first. Outside that chat, `draft_status` lists every
open chat copy of the Gem (`uru gems copies` on the CLI). Send its `draft_id`
to look at one or end it: `draft_compare` lists the files it changed, or with
`file_path` answers both texts of one file, and `draft_discard` drops it with
its unsaved changes. Only the person who started that chat can drop its copy
from outside. `draft_update` and `draft_resolve` work only from the chat.
