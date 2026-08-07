<!--
    GENERATED FILE — do not edit by hand.
    Source: packages/platform-operations (the canonical operations registry).
    Regenerate: bun scripts/generate-uru-gems-operations-reference.ts
    Verified in CI by the same script with --check.
-->

# Gem Operations Reference

Every Gem operation the platform exposes to agents, derived from the
operations registry rather than written by hand. If an operation is
missing here it is missing from the registry, not from the docs.

`safety` is the platform's own classification: a `read` never mutates, a
`write` does. `availability` says whether the operation is universal or
gated by workspace configuration.

## env

| Operation | Call | Safety | Availability | Summary |
|---|---|---|---|---|
| `env.pull` | `gem_query.inspect` | read | universal | Materialize environment metadata locally without downloading secret values. |

## gems

| Operation | Call | Safety | Availability | Summary |
|---|---|---|---|---|
| `gem.analytics` | `gem_query.get_gem_analytics` | read | universal | Read Gem view analytics. |
| `gem.browser_verify` | `gem_control_plane.browser_verify` | write | universal | Run browser verification for a Gem deployment. |
| `gem.build` | `gem_control_plane.build` | write | universal | Create or reuse a ready server-side Gem build. |
| `gem.build_inspect` | `gem_query.build_inspect` | read | universal | Inspect a Gem runtime contract and release overview. |
| `gem.build_logs` | `gem_query.build_logs` | read | universal | Read build diagnostics for a Gem build. |
| `gem.checks` | `gem_query.checks` | read | universal | Inspect registered checks for a Gem deployment or immutable version. |
| `gem.components_get` | `GEM_COMPONENTS_GET` | read | universal | Fetch one verified Gem component definition. |
| `gem.components_list` | `GEM_COMPONENTS_LIST` | read | universal | List verified Gem component templates. |
| `gem.domains_list` | `gem_query.domains_list` | read | universal | List custom domains for a Gem. |
| `gem.domains_set` | `gem_control_plane.domains_set` | write | universal | Attach or update a custom domain for a Gem. |
| `gem.edit_get` | `gem_query.edit_get` | read | universal | Inspect one coherent Gem Edit. |
| `gem.edits_list` | `gem_query.edits_list` | read | universal | List coherent Gem source edits. |
| `gem.fleet_migrate` | `gem_control_plane.fleet_migrate` | write | universal | Propose or execute the owner-approved one-way migration of a legacy Gem tool contract to portable logical roles. |
| `gem.fs_batch_write` | `gem_control_plane.fs_batch_write` | write | universal | Write multiple Gem files atomically through the server source layer. |
| `gem.fs_cp` | `gem_control_plane.fs_cp` | write | universal | Copy a Gem project file. |
| `gem.fs_diff` | `gem_query.fs_diff` | read | universal | Read a git-like diff for Gem source changes. |
| `gem.fs_mkdir` | `gem_control_plane.fs_mkdir` | write | universal | Create a directory inside a Gem project. |
| `gem.fs_mv` | `gem_control_plane.fs_mv` | write | universal | Move or rename a Gem project file. |
| `gem.fs_patch` | `gem_control_plane.fs_patch` | write | universal | Apply a patch to Gem source files. |
| `gem.fs_patch_preview` | `gem_query.fs_patch_preview` | read | universal | Preview a patch to Gem source files without creating a source revision. |
| `gem.fs_read` | `gem_query.fs_read` | read | universal | Read a file from a Gem project directory. |
| `gem.fs_rm` | `gem_control_plane.fs_rm` | destructive | universal | Remove a file or directory from a Gem project. |
| `gem.fs_status` | `gem_query.fs_status` | read | universal | Compare current Gem source against live, last build, or another version. |
| `gem.fs_sync` | `gem_control_plane.fs_sync` | write | universal | Synchronize Gem files and deletions atomically through the server source layer. |
| `gem.fs_tree` | `gem_query.fs_tree` | read | universal | List files in a Gem project directory. |
| `gem.fs_write` | `gem_control_plane.fs_write` | write | universal | Write a file inside a Gem project directory. |
| `gem.init` | `gem_control_plane.init` | write | universal | Create a Gem project at a visible library/<name>.gem path. |
| `gem.inspect` | `gem_query.inspect` | read | universal | Inspect Gem release readiness, bindings, secrets, and setup checks. |
| `gem.iterate` | `gem_control_plane.iterate` | write | universal | Apply one closed non-destructive Gem mutation, build and preview its exact witnesses, then return actionable diagnostics and a continuation. |
| `gem.link_create` | `gem_control_plane.link_create` | write | universal | Create a Link selecting one explicit Version. |
| `gem.link_revoke` | `gem_control_plane.link_revoke` | destructive | universal | Revoke one explicit Link. |
| `gem.link_rotate` | `gem_control_plane.link_rotate` | destructive | universal | Rotate the URL token for one explicit Link. |
| `gem.link_set_access` | `gem_control_plane.link_set_access` | write | universal | Update the access policy for one explicit Link. |
| `gem.link_set_notifications` | `gem_control_plane.link_set_notifications` | write | universal | Update view notifications for one explicit Link. |
| `gem.link_set_version` | `gem_control_plane.link_set_version` | write | universal | Move one explicit Link to one explicit Version; forward publishes are scanned, while rollback is allowed only to an older Version previously served by that Link. |
| `gem.links_list` | `gem_query.links_list` | read | universal | List published links for a Gem. |
| `gem.logs` | `gem_query.logs` | read | universal | Read server-side Gem runtime logs with filters. |
| `gem.public_tool_consent_grant` | `gem_control_plane.public_tool_consent_grant` | write | universal | Record the connected credential owner’s explicit consent for one public Gem tool binding. |
| `gem.public_tool_consent_revoke` | `gem_control_plane.public_tool_consent_revoke` | destructive | universal | Revoke the connected credential owner’s public Gem tool consent. |
| `gem.public_tool_delegation_enable` | `gem_control_plane.public_tool_delegation_enable` | write | universal | Enable one bounded anonymous public-tool delegation after credential-owner consent. |
| `gem.public_tool_delegation_revoke` | `gem_control_plane.public_tool_delegation_revoke` | destructive | universal | Revoke one bounded anonymous public-tool delegation. |
| `gem.release_create` | `gem_control_plane.release_create` | write | universal | Create or reuse a hosted Release for one Version without changing Links. |
| `gem.release_get` | `gem_query.release_get` | read | universal | Inspect one Release and its attempts. |
| `gem.release_retry` | `gem_control_plane.release_retry` | write | universal | Retry a failed or revoked logical Release with the same Version and Release identity; every retry key keeps its own durable result, active attempts are rejected, and stale pending reservations can recover after the orphan timeout. |
| `gem.releases_list` | `gem_query.releases_list` | read | universal | List logical hosted Releases. |
| `gem.resolve_safe_bindings` | `gem_control_plane.resolve_safe_bindings` | write | universal | Resolve deterministic safe bindings for a ready Gem build. |
| `gem.run_cancel` | `gem_control_plane.run_cancel` | destructive | universal | Cancel one running Gem execution when supported. |
| `gem.run_get` | `gem_query.run_get` | read | universal | Inspect one bounded Gem execution. |
| `gem.run_retry` | `gem_control_plane.run_retry` | write | universal | Retry one failed Gem execution when supported. |
| `gem.runs_list` | `gem_query.runs_list` | read | universal | List bounded server Gem executions. |
| `gem.security_scan` | `gem_control_plane.security_scan` | write | universal | Run a Gem security scan. |
| `gem.status` | `gem_query.deployment_status` | read | universal | Read Gem deployment status, checks, runtime runs, and recent logs. |
| `gem.store_secret` | `gem_control_plane.store_secret` | write | universal | Store a user-supplied Gem secret value server-side. |
| `gem.upsert_binding` | `gem_control_plane.upsert_binding` | write | universal | Bind a declared Gem need to an approved platform resource. |
| `gem.validate` | `gem_query.validate` | read | universal | Validate and build-check the current Gem source without creating a Version, Release, or changing any Link. |
| `gem.version_diff` | `gem_query.version_diff` | read | universal | Compare two frozen Gem Versions. |
| `gem.version_get` | `gem_query.version_get` | read | universal | Inspect one frozen Gem Version. |
| `gem.version_preview` | `gem_control_plane.version_preview` | write | universal | Open or provision an isolated preview for one Version without changing Links. |
| `gem.version_restore` | `gem_control_plane.version_restore` | write | universal | Restore one Version into Current as a new Edit without changing Links. |
| `gem.version_save` | `gem_control_plane.version_save` | write | universal | Save Current as a frozen Version without changing Links. |
| `gem.versions_list` | `gem_query.versions_list` | read | universal | List frozen Gem Versions. |

## secrets

| Operation | Call | Safety | Availability | Summary |
|---|---|---|---|---|
| `secret.list` | `gem_query.inspect` | read | universal | List Gem secret metadata without returning secret values. |
| `secret.put` | `gem_control_plane.store_secret` | write | universal | Store a Gem secret value through the canonical CLI/MCP operation registry; values are write-only and never returned. |
| `secret.rm` | `gem_control_plane.delete_secret` | destructive | universal | Revoke a Gem secret and delete its encrypted value. |

## When a tool is not visible

Tool visibility derives from GRANTS, not from an environment flag. If an
operation listed above is absent from your client's tool list:

1. Call `search_tools` — the proxy-native search covers platform tools
   plus every connected namespace, and returns the exact tool name.
2. Check the workspace grant for the operation's family. An operation you
   lack a grant for is hidden deliberately, not broken.
3. Platform-internal operations are never exposed over MCP by design;
   `availability` above tells you which those are.

Execution still works through the `platform` namespace passthrough even
when a tool is absent from `tools/list`, so a missing entry is a
discovery problem rather than a capability one.
