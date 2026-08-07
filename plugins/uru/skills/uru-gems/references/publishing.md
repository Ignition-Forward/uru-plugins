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

Do not save a Version after every source-writing call. Do not finish a completed,
validated Gem task while leaving its result only in Current. If the user is
still actively asking for related iterations, keep accumulating Edits and save
when that coherent unit is complete.

Version creation is not reserved for the literal user phrase "save a Version."
It is part of the agent's normal completion responsibility for Gem work.

## Runtime Readiness

The backend derives the runtime profile. Do not ask the user to choose a
provider.

- embedded Gems require a ready immutable Build and do not have a Release;
- static hosted Gems require a ready edge Release;
- dynamic and server-web Gems require a ready hosted Release;
- non-web or typed-renderer Gems require a ready server Release but do not get
  a hosted URL.

Use `op="release_create"` with the saved `version_id` only when the Version's
runtime profile requires a Release. Version and Release operations do not move
pinned Links.

If a hosted Release fails or is revoked, use `op="release_retry"` with the
same `release_id`. The retry keeps the logical Release and Version identity;
it is not a new Version. Do not retry while an attempt is pending, running, or
ready because the server returns a retryable active-attempt conflict. Provide
an `idempotency_key` and reuse that same key when replaying the same retry
request; use a new key only for a distinct retry operation. If the request is
interrupted after it reserves the key, the same key can recover a stale pending
reservation after the orphan timeout. Reservation cleanup retains the key on a
terminal Release, so replaying it returns that terminal result rather than
starting another deployment.

## Links

A Link always stores and serves one exact ready Version. It has one of two
selection policies:

- pinned: stays on the selected Version;
- latest: advances only after each newer Version is fully ready.

The user-facing latest control is **Stick to latest version**, with the
description **Automatically switches to each new version after it is ready.**
It is a checkbox outside the Version dropdown, not an entry in the dropdown.

For tools, pass `stick_to_latest_version=true` to `link_create` or
`link_set_version` when the user requests that behavior. The Link still requires
an exact `version_id` as its current safe target. Do not describe latest mode as
serving mutable Current or resolving the newest row on each request.

Use `op="link_create"` to create a Link, `op="link_set_access"` to change its
access, and `op="link_set_version"` to change its exact target or pinned/latest
policy. Selecting an older Version with latest off is the rollback operation.
Do not change source intent or hidden runtime metadata to simulate lifecycle
state.

## Preview And Open Behavior

Uru chooses the serving mode:

- embedded and typed-renderer Current can render inside Uru;
- hosted Current cannot be opened faithfully until it is saved and deployed;
- hosted Library views show the latest ready saved Version and offer **Save
  Version and deploy** when Current has newer Edits.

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
