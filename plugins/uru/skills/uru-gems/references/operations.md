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

## gems

| Operation | Call | Safety | Availability | Summary |
|---|---|---|---|---|
| `gem.analytics` | `gem_query.get_gem_analytics` | read | universal | Read access-checked Share view summaries and run-ledger totals for a Gem without returning customer content. |
| `gem.api_describe` | `gem_query.api_describe` | read | universal | Describe what a Gem OFFERS an agent: its declared queries, actions, jobs and datasets at the current Release, with the release identity the description is true of. An op whose input shape the platform does not know reports it as unknown rather than guessing — a Gem declares op NAMES, not parameter schemas, and a guessed schema is worse than none because an agent will trust it. A Gem that declares nothing callable says so explicitly instead of looking broken. |
| `gem.browser_verify` | `gem_control_plane.browser_verify` | write | universal | Run browser verification for a Gem deployment. |
| `gem.build` | `gem_control_plane.build` | write | universal | Enqueue a durable hosted compile, or reuse a ready Build. Returns hosted_job_id immediately (or status succeeded with build_id when a ready Build already exists). Poll gem.build_job until terminal. Pass force=true to rebuild. |
| `gem.build_inspect` | `gem_query.build_inspect` | read | universal | Inspect a Gem runtime contract and release overview. |
| `gem.build_job` | `gem_query.build_job` | read | universal | Read hosted compile status by hosted_job_id. Reports queued, pending, running, succeeded, failed, or expired, plus build_id when a durable Build was persisted, plus compact logs and failure_kind. |
| `gem.build_logs` | `gem_query.build_logs` | read | universal | Read build diagnostics for a Gem build. |
| `gem.call_action` | `gem_control_plane.call_action` | write | universal | Run one of a Gem's declared actions. This performs the action's real effect and writes a durable audit row BEFORE doing so — if the row cannot be written the call does not happen. |
| `gem.call_query` | `gem_query.call_query` | read | universal | Run one of a Gem's declared queries and return its result. Read-only. Use gem_query op='api_describe' to list what this Gem declares; a name it does not declare is refused rather than guessed at. |
| `gem.capabilities_list` | `gem_query.capabilities_list` | read | universal | List a Gem's declared capabilities with their live state: switched on or off, whether a deployment has materialized them, and what each one last did. |
| `gem.capability_set_enabled` | `gem_control_plane.capability_set_enabled` | write | universal | Switch one declared query, action or job capability on or off. A switched-off capability stays listed and stays bound; the runtime refuses to dispatch it. |
| `gem.checks` | `gem_query.checks` | read | universal | Inspect registered checks for a Gem deployment or immutable version. |
| `gem.components_get` | `GEM_COMPONENTS_GET` | read | universal | Fetch one verified Gem component definition. |
| `gem.components_list` | `GEM_COMPONENTS_LIST` | read | universal | List verified Gem component templates. |
| `gem.debug_token` | `gem_control_plane.debug_token` | write | universal | Mint a short-lived, single-deployment debug session for live Gem inspection. |
| `gem.domains_check` | `gem_control_plane.domains_check` | write | universal | Check one custom domain and refresh its provider state. |
| `gem.domains_delete` | `gem_control_plane.domains_delete` | destructive | universal | Delete one custom domain after provider cleanup succeeds. |
| `gem.domains_list` | `gem_query.domains_list` | read | universal | List custom domains for a Gem. |
| `gem.domains_set` | `gem_control_plane.domains_set` | write | universal | Attach or update a custom domain for a Gem. Pass the hostname only; the current Release is resolved for you. Requires a ready Release. |
| `gem.edit_get` | `gem_query.edit_get` | read | universal | Inspect one coherent Gem Edit. |
| `gem.edits_list` | `gem_query.edits_list` | read | universal | List coherent Gem source edits. |
| `gem.event_target_release_set` | `gem_control_plane.event_target_release_set` | write | universal | Select one ready Release for one event-started Gem job. Other event rules keep their targets. |
| `gem.event_target_run_now` | `gem_control_plane.event_target_run_now` | write | universal | Run one active Gem event rule now. |
| `gem.event_target_update` | `gem_control_plane.event_target_update` | write | universal | Update one Gem event rule's paused state or job input. |
| `gem.event_targets_list` | `gem_query.event_targets_list` | read | universal | List a Gem's event rules that start jobs from reported platform events. |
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
| `gem.git_source_command` | `gem_control_plane.git_source_command` | write | universal | Apply a bounded Git source command such as refresh, retry, policy change, publish, or preview approval. |
| `gem.git_source_connection_callback` | `gem_control_plane.git_source_connection_callback` | write | universal | Complete a nonce-bound GitHub installation or OAuth callback. |
| `gem.git_source_connection_poll` | `gem_query.git_source_connection_poll` | read | universal | Read the state of a GitHub source setup continuation. |
| `gem.git_source_connections_list` | `gem_query.git_source_connections_list` | read | universal | List GitHub installations and repositories available to the current workspace actor. |
| `gem.git_source_copy` | `gem_control_plane.git_source_copy` | write | universal | Make a new, unlinked, editable Gem from a GitHub-linked Gem's latest saved Version. The copy carries no Shares, secrets, tool grants, schedules or Git binding. |
| `gem.git_source_import` | `gem_control_plane.git_source_import` | write | universal | Import an inspected exact Git commit as a Git-backed Gem. |
| `gem.git_source_inspect` | `gem_query.git_source_inspect` | read | universal | Inspect an exact GitHub ref before importing it as a Gem. |
| `gem.git_source_preview_inspect` | `gem_query.git_source_preview_inspect` | read | universal | Inspect the exact preview head and resource policy before approval. |
| `gem.git_source_preview_open` | `gem_query.git_source_preview_open` | read | universal | Mint an authenticated URL for a ready Git source preview. |
| `gem.git_source_setup` | `gem_control_plane.git_source_setup` | write | universal | Begin the nonce-bound GitHub source connection flow for the current workspace. |
| `gem.git_source_status` | `gem_query.git_source_status` | read | universal | Read Git source binding, policy, import, preview, and allowed-action state for a Gem. |
| `gem.init` | `gem_control_plane.init` | write | universal | Create a Gem project at a visible library/<name>.gem path. |
| `gem.inspect` | `gem_query.inspect` | read | universal | Inspect Gem release readiness, bindings, secrets, and setup checks. |
| `gem.job_cancel` | `gem_control_plane.job_cancel` | write | universal | Stop a job started by job_start, naming the execution_id it returned. This is NOT run_cancel, which cancels a durable bounded Run by run_id — two different objects that share a word. Writes a durable audit row before cancelling. |
| `gem.job_start` | `gem_control_plane.job_start` | write | universal | Start one of a Gem's declared jobs. Writes a durable audit row before starting, and returns the request id that row is filed under. |
| `gem.job_status` | `gem_query.job_status` | read | universal | Read the pending or terminal result for one job started by job_start. Supply the exact deployment_id and execution_id returned by that call. The result remains available after the short-lived status cache expires. |
| `gem.logs` | `gem_query.logs` | read | universal | Read server-side Gem runtime logs with filters. |
| `gem.public_tool_delegation_enable` | `gem_control_plane.public_tool_delegation_enable` | write | universal | Enable one bounded anonymous public-tool delegation for a Gem tool on one Share. |
| `gem.public_tool_delegation_revoke` | `gem_control_plane.public_tool_delegation_revoke` | destructive | universal | Revoke one bounded anonymous public-tool delegation. |
| `gem.release_change_apply` | `gem_control_plane.release_change_apply` | write | universal | Save one Release change for selected Viewer Shares, schedules, and event rules. The change affects future viewers and work only. |
| `gem.release_change_get` | `gem_query.release_change_get` | read | universal | Read one saved Release change and the delivery state of its targets. |
| `gem.release_change_resume` | `gem_control_plane.release_change_resume` | write | universal | Resume one saved Release change for targets that are safe to retry. |
| `gem.release_create` | `gem_control_plane.release_create` | write | universal | Create or reuse a hosted Release for one Version without changing Shares. |
| `gem.release_get` | `gem_query.release_get` | read | universal | Inspect one Release and its attempts. |
| `gem.release_retry` | `gem_control_plane.release_retry` | write | universal | Retry a failed or revoked logical Release with the same Version and Release identity; every retry key keeps its own durable result, active attempts are rejected, and stale pending reservations can recover after the orphan timeout. |
| `gem.releases_list` | `gem_query.releases_list` | read | universal | List logical hosted Releases. |
| `gem.resolve_safe_bindings` | `gem_control_plane.resolve_safe_bindings` | write | universal | Resolve deterministic safe bindings for a ready Gem build. |
| `gem.run_cancel` | `gem_control_plane.run_cancel` | destructive | universal | Cancel one running Gem execution when supported. |
| `gem.run_get` | `gem_query.run_get` | read | universal | Inspect one bounded Gem execution. |
| `gem.run_recover` | `gem_control_plane.run_recover` | destructive | universal | Recover one stuck Gem job by reusing its saved admission after a current safe recovery plan is checked. |
| `gem.run_recovery_preview` | `gem_query.run_recovery_preview` | read | universal | Preview recovery for a stuck Gem job whose provider create is known not to have succeeded. |
| `gem.runs_list` | `gem_query.runs_list` | read | universal | List bounded server Gem executions. |
| `gem.runtime_restart` | `gem_control_plane.runtime_restart` | destructive | universal | Restart the machine a serverful Gem serves from. The usual remedy for a runtime that has wedged, and far cheaper than republishing the Gem. In-flight requests are dropped. |
| `gem.runtime_start` | `gem_control_plane.runtime_start` | write | universal | Start the machine a serverful Gem serves from, without waiting for a visitor request to wake it. |
| `gem.runtime_stop` | `gem_control_plane.runtime_stop` | destructive | universal | Stop the machine a serverful Gem serves from, right now. This is not an off switch: the platform starts the machine again on the next visitor request. Use it to clear a wedged runtime, not to take a Gem offline. Revoke its Shares for that. |
| `gem.schedule_arm` | `gem_control_plane.schedule_arm` | write | universal | Arm one declared Gem job schedule. |
| `gem.schedule_pause` | `gem_control_plane.schedule_pause` | write | universal | Pause one declared Gem job schedule. |
| `gem.schedule_resume` | `gem_control_plane.schedule_resume` | write | universal | Resume one declared Gem job schedule. |
| `gem.schedule_run_now` | `gem_control_plane.schedule_run_now` | write | universal | Run one active Gem job schedule now. |
| `gem.schedule_target_set` | `gem_control_plane.schedule_target_set` | write | universal | Select one ready Release for future runs of one Gem schedule. A Share Version change does not change this target. |
| `gem.schedules_list` | `gem_query.schedules_list` | read | universal | List a Gem's declared job schedules and their current runtime state. |
| `gem.security_scan` | `gem_control_plane.security_scan` | write | universal | Run a Gem security scan. |
| `gem.status` | `gem_query.deployment_status` | read | universal | Read Gem deployment status, checks, runtime runs, and recent logs. |
| `gem.store_secret` | `gem_control_plane.store_secret` | write | universal | Store a user-supplied Gem secret value server-side. |
| `gem.upsert_binding` | `gem_control_plane.upsert_binding` | write | universal | Bind a declared Gem need to an approved platform resource. Keep an existing generic tool target exactly as returned by Gem inspection. New tool roles use the expected binding-set version and hash with a complete binding_choices map of opaque connection_ref values read from gem.inspect. A direct action call name is not a binding target. A Gem has one set of tool bindings: its preview builds and its releases use it alike. |
| `gem.validate` | `gem_query.validate` | read | universal | Enqueue a read-only hosted compile of the current Gem source. Returns hosted_job_id immediately. Poll gem.build_job until queued, pending, running, succeeded, failed, or expired. Never creates a durable Build, Version, Release, or Share change. Does not accept force. |
| `gem.version_diff` | `gem_query.version_diff` | read | universal | Compare two frozen Gem Versions. |
| `gem.version_get` | `gem_query.version_get` | read | universal | Inspect one frozen Gem Version. |
| `gem.version_preview` | `gem_control_plane.version_preview` | write | universal | Open or provision an isolated preview for one Version without changing Shares. |
| `gem.version_restore` | `gem_control_plane.version_restore` | write | universal | Restore one Version into Current as a new Edit without changing Shares. |
| `gem.version_retry` | `gem_control_plane.version_retry` | write | universal | Re-queue the build of a Version that failed and never sealed a Build, keeping the same Version identity and source snapshot. Available for every Gem, whether its source is Uru or GitHub. Only a failed Version qualifies, and a build already in flight is refused. |
| `gem.version_save` | `gem_control_plane.version_save` | write | universal | Save Current as a frozen Version without changing Shares. |
| `gem.versions_list` | `gem_query.versions_list` | read | universal | List frozen Gem Versions. |

## secrets

| Operation | Call | Safety | Availability | Summary |
|---|---|---|---|---|
| `secret.list` | `gem_query.inspect` | read | universal | List Gem secret metadata without returning secret values. |
| `secret.put` | `gem_control_plane.store_secret` | write | universal | Store a Gem secret value through the canonical CLI/MCP operation registry; values are write-only and never returned. |
| `secret.rm` | `gem_control_plane.delete_secret` | destructive | universal | Revoke a Gem secret and delete its encrypted value. |

## When a tool is not visible

Tool visibility derives from GRANTS, not from an environment flag. If an
operation listed above is absent from `tools.search`:

1. Call `tools.search({ query })` inside the fixed Executor `execute` tool. It
   searches permitted platform operations and connected actions, and returns
   exact paths.
2. Call `tools.describe.tool({ path })` for the selected path. Then call
   `tools.<path>(input)` with the returned input rules.
3. Check the exact workspace or Gem binding when the action is hidden.
   Search cannot add access. Platform-internal operations stay hidden.

Each action keeps its exact connection and account. Use an explicit
choice or reviewed Gem binding. Do not select an account by list order.
