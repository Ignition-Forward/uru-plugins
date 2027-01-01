# Git-backed Gems

## Contents

- [Reads and changes](#reads-and-changes)
- [CLI](#cli)
- [Imports and retries](#imports-and-retries)
- [Edit in Uru](#edit-in-uru)
- [Lifecycle](#lifecycle)

A Git-backed Gem has a workspace-authorized source binding. The provider's
repository and exact commit are the source of truth for that Gem. Use the
Git source operations in the [platform operation reference](operations.md) so the tool and CLI
paths reach the same authority checks and durable state.

## Reads and changes

Use `gem_query` for Git source reads:

- inspect a repository before import; review the exact commit SHA, candidate
  Gem roots, resolved `uru.json`, source bounds, diagnostics, and resource needs;
- list authorized repositories (`git_source_connections_list`) and poll the
  GitHub setup (`git_source_connection_poll`);
- read source status, current and ready commit identity, policy, import stages,
  preview state, operation IDs, and refusal reasons;
- inspect an exact branch or fork preview head before approval, then open it
  only after its detached build is ready.

Use `gem_control_plane` for Git source changes:

- begin and complete the opaque GitHub setup continuation, and import only
  the inspected commit;
- refresh the bound ref, retry or cancel one exact import operation, change the
  source policy, disconnect the binding, or make a private editable copy;
- inspect a branch head before creating its private branch preview, and inspect
  a fork preview's exact head and resource policy before approving it.

The Git source operation names are `git_source_connections_list`,
`git_source_connection_poll`, `git_source_inspect`, `git_source_status`,
`git_source_preview_inspect`, and `git_source_preview_open` in `gem_query`;
`git_source_setup`, `git_source_connection_callback`, `git_source_import`,
`git_source_command`, and `git_source_copy` in `gem_control_plane`.

`git_source_copy` is its own operation, not a `git_source_command` action,
because it answers with a different Gem rather than with this Gem's state. It
takes no version argument: the server copies the latest Version the importer
saved. A linked Gem with no saved Version yet is refused with
`git_source_no_admitted_version`.

## CLI

For an already connected source, the CLI uses the same source authority with
`uru gems source status`, `refresh`, `retry`, `cancel`, `policy`,
`change-source`, `mode`, `disconnect`, and `copy`. Pass the Gem path or ID
where the command accepts it. `retry` and `cancel` both require `--import-id`;
`retry` also takes the optional `--idempotency-key`. `cancel`, `mode` and
`disconnect` also require `--yes`.

When a person imports a repository on the import screen, Publish automatically
starts on: a push updates the Gem when its build is ready. An import by an agent
starts with it off, and only a person turns it on, in the Source tab in Uru. From
chat, MCP or the CLI, pass
`automatic_publishing: false` to `git_source_import`; turning it on answers
`git_automatic_publishing_person_only`. You may turn it off with
`action=change_policy`.

## Imports and retries

The import response is an operation result, not proof that a Gem is ready. Keep
the returned operation and Gem identities, then read status until the
actual stage is `ready`, `needs_access`, `needs_configuration`,
`needs_resource_grant`, `failed`, `canceled`, or
`superseded`. A commit that changes resource requests can still build.
While its stage is `preparing`, keep checking status. A resource review
alone does not mean the Version is ready. If the import stops with an error,
resolve that error first.

When `resourceReviewRequired` is true, read `resourceReview.changes`.
A built Version can wait at `needs_resource_grant`. A live Version can
also have an open review. Tell the user what changed. If
`approvalBlockedReason` is `owner_only`, give the user `reviewUrl` for
`ownerName`, the Gem's owner. If there is no link, the owner can open
**Source → Commits → Review** for that commit. The link opens the review.
It gives no access.

Wait for `versionReady` and `canApprove` before offering approval. If
`changeNamed` is false, compare `uru.json` with the last approved commit
first. The owner can select **Approve and publish vN**. With the owner's
permission and as the owner, call `git_source_command` with `action=publish`,
the held `import_id`, and the current policy's `expected_revision`. This
approves the requests and publishes the Version. Grant any new access in
Connections. Only the owner can approve different requests when using
`change-source` to select another branch or directory.

A retry names the original import or attempt and carries a fresh
idempotency key for that user intent. The CLI accepts
`--idempotency-key`; when it is omitted, it creates a UUID. A ref can move
after an import, so retry uses the recorded exact commit rather than silently
following the ref.

Branch previews use the existing repository inspection first, then create a
detached preview for the reviewed branch and commit. Fork previews require a
new exact-head review when the fork moves. Approval includes the reviewed
resource-policy hash. Preview builds cannot write the Gem's Current source,
production source binding, production secrets or data, Releases, or Shares.
Preview URLs are private, short-lived, and revoked or expired with the preview.

Git source files are read-only through the regular Gem editor and source
operations. `uru push`, editor writes, agent edits, source restores, patches,
syncs, and other in-place writes return the shared refusal for a bound Gem
(`artifact_source_git_backed_read_only`). Use the Git provider to change the
source. Use `git_source_copy` (CLI: `uru gems source copy`) when you need an
unbound private Gem to edit.

## Edit in Uru

The code of a Gem imported from GitHub is changed only in GitHub. Uru never
writes to GitHub, and no operation lets this Gem be edited in Uru. To change
it, commit in the repository and push: the push updates the Gem.

To edit in Uru, make a separate Gem with `git_source_copy`. The original keeps
following GitHub. The copy is made from the latest saved Version, never from a
live GitHub read, so it still works after the branch is deleted or access is
lost. It does not inherit credentials, resource grants, schedules, live Shares,
or the Git binding; it records only which Gem, commit and Version it came from.

A Gem that was switched to Uru only in the past shows `binding.mode` `uru` in
`git_source_status`, and every other Git command answers `git_source_uru_only`.
Its owner or a workspace admin can make it follow GitHub again:
`git_source_command` `action=change_mode` `source_mode=github` with the current
`expected_revision` (CLI: `uru gems source mode <gem> --to github
--expected-revision N --yes`; app: Source, Settings, Follow GitHub). The next
import of the branch then replaces the edits made in Uru, which stay in their
saved Versions, so ask the person first. An editor who is not the owner or an
admin gets `git_source_mode_owner_only`.

## Lifecycle

The lifecycle remains explicit: admitting a Git commit atomically creates an
Edit and saves its normal Version; an asynchronous Build then builds that
Version; a hosted Release prepares it under the source and resource gates; a
Share advances only after the Release and publishing policy allow it. Failed
preparation keeps the last valid served Version available. A pinned Share stays
on its selected Version, while a Share that follows the Gem advances only when
a later Version passes the same gates. For a Git-backed Gem the source policy
is the publish step: no `version_publish` call is necessary. Use the normal
Version, Release, and Share operations to promote, roll back, and
verify.
