# Edits, Versions, Releases, And Links

Uru Gems use one product model with progressive runtime capability:

```text
Current + Edits
  -> explicit saved Version
  -> exact build/package and ready proof
  -> runtime-required Release
  -> Link selecting that exact ready Version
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

There are three current runtime classes, and each Link needs a ready Release:

- static hosted Gems require a ready edge Release;
- dynamic hosted Gems require a ready edge Release;
- server-web Gems require a ready server Release.

The two edge classes get a public URL and can take a custom domain. The domain
must be a public exact subdomain with at least three labels, such as
`app.example.com`. An apex, non-public, or serverful custom domain is refused.
`op="domains_set"` takes the hostname only and resolves the current ready
Release. A gated Link uses its Uru Link URL because a custom domain does not
carry the Link gate.

Use `op="release_create"` with the saved `version_id` only when the Version's
runtime profile requires a Release. Version and Release operations do not move
pinned Links.

## Runtime operations

For capabilities, schedules, runs, runtime state, domains, and Release retries,
read [runtime controls](runtime-controls.md). Keep those operations separate from Link publishing.

## Links

A Link always stores and serves one exact ready Version. It has one of two
selection policies:

- pinned: stays on the selected Version;
- latest: advances only after each newer Version is fully ready.

The user-facing latest control is **Stick to latest version**, with the
description **Automatically switches to each new version after it is ready.**
It is a checkbox outside the Version dropdown, not an entry in the dropdown.

For tools, `link_create` sets this ON by default: a new Link follows the Gem, so
you do not call `link_set_version` after every edit. Pass
`stick_to_latest_version=false` to pin the Link, and `version_id` to say which
Version it pins.

`version_id` is OPTIONAL on `link_create` and required only when pinning. A
following Link produces its own target — the write path saves Current and uses
that id — so a caller with nothing to name does not have to run `version_save`
first purely to obtain one. A pinned Link with no `version_id` is refused by
name.

`link_set_version` is the opposite — it defaults to false, always requires the
Version to move to, and changes only what you ask it to change. Pass
`stick_to_latest_version=true` there to start following; a rollback cannot
follow latest and is refused.

Every Link still serves one exact Version at a time. Do not describe latest mode
as serving mutable Current or resolving the newest row on each request.
Following moves forward only, and every move runs the same publish checks — a
failing gate leaves the previous Version serving.

Use `op="link_create"` to create a Link, `op="link_set_access"` to change its
access, and `op="link_set_version"` to change its exact target or pinned/latest
policy. Selecting an older Version with latest off is the rollback operation.
Do not change source intent or hidden runtime metadata to simulate lifecycle
state.

## Preview And Open Behavior

Uru does not serve Current. Hosted Current cannot be opened until it is saved
and deployed. Hosted Library views show the latest ready saved Version and
offer **Save Version and deploy** when Current has newer Edits.

The user should not need to understand iframe, worker, provider, or deployment
target details.

## Publish Checks

Before a Version can be selected by a Link, Uru checks the readiness required by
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

Blocking failures leave the previous Link target intact. Surface the failure and
fix path; never bypass readiness by pointing at Current, a source revision, a
deployment id, or a provider origin.

## Restore Versus Rollback

Rollback changes one Link to an older Version through `link_set_version` with
latest mode off. It does not rebuild or mutate history.

Restore copies an old Version into Current as a new Edit so it can be changed.
It never reopens or mutates the historical Version.
