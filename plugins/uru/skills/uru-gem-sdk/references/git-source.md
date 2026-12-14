# Git source

A Gem can take its source from a GitHub repository. Then the repository and
its exact commit are the source of truth, and the Gem's source policy saves
and publishes Versions. Connect and import a repository with the
`uru-gems` skill's Git-backed Gems steps; this page covers the coding loop
after that.

## Work in the repository

- Change the source with normal Git: commit and push to the branch the Gem
  follows. Uru imports each new commit, saves it as a Version and builds it.
- `uru push`, Gem editor writes and agent file writes are refused for a
  Git-backed Gem. Use the repository.
- Keep `uru.json` at the Gem's root in the repository, with the same fields
  as any Gem.
- Read the import with `uru gems source status`: the current and ready
  commit, the import stage, and the policy. An import is done at `ready`,
  `needs_access`, `needs_configuration`, `needs_resource_grant`, `failed`,
  `canceled` or `superseded`.
- `uru gems source refresh` reads the branch again now. `retry --import-id`
  and `cancel --import-id --yes` act on one import.

## When a commit asks for new access

A commit that changes what the Gem needs (accounts, Datasets, secrets) comes
back `ready` with `resourceReviewRequired: true`. Uru does not publish it by
itself. Tell the person what changed (`resourceReview`). Only the Gem's
owner approves, in the app (Source > Commits > Review > Approve and publish)
or with `gem_control_plane` `op=git_source_command` `action=publish`.

## Previews and copies

- A branch or fork preview builds a private, short-lived preview of one
  reviewed commit. It cannot write the Gem's source, production data,
  Releases or Shares.
- `uru gems source copy` makes an unlinked private Gem from the latest saved
  Version, to edit without the repository. It carries no Shares, secrets,
  grants or schedules.
