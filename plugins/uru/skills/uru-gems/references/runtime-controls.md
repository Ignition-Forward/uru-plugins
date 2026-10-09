## Runtime controls and run ledger

Use `capabilities_list` to read declared query, action, and job state. Use
`capability_set_enabled` to switch one declared capability on or off. A
disabled capability stays listed and bound, but runtime dispatch refuses it.

Call `api_describe` before `call_query`, `call_action`, or `job_start`. It lists
declared operation names and kinds. Its result has Gem, deployment, and build
IDs, contract hashes, and an operation list. Some identity values can be null.
It does not return a logical Release ID. Use `gem.releases_list` to read
Release IDs and `gem.release_get` to inspect one Release.

The plugin's MCP tools work after Uru OAuth and need no local CLI or source
repository. CLI examples need the Uru Library path and the installed CLI. A
path such as `library/name.gem` names a Gem in Uru; it is not a file path on
the user's computer.

Each operation entry has `name`, `kind`, `write`, `input_schema`, and
`input_schema_known`. Current entries return `input_schema: null` and
`input_schema_known: false`. This means the input shape is unknown, not that the
operation needs no input. Read the Gem's own contract before you send input.

Use this map to inspect a Gem Run and choose the ID for a supported action:

```mermaid
flowchart TD
  call["call_action / job_start"] --> request["request_id"]
  request --> logs["logs / uru gems logs --request-id"]
  pending["pending job_start result"] --> execution["executionId"]
  execution --> jobStatus["job_status with deployment_id + execution_id"]
  execution --> jobCancel["job_cancel with execution_id"]
  listing["runs_list"] --> run["run_id"]
  run --> inspect["run_get / uru gems runs show"]
  run --> runCancel["run_cancel / uru gems runs cancel"]
  inspect --> attempt["attempt_id"]
  attempt --> action["action_run_id / action_execution_id"]
  action --> provider["provider attempt: id / execution_id"]
```

Keep the runtime IDs separate:

- `request_id` identifies the agent call. Use it with `logs` or
  `uru gems logs <gem> --request-id <request-id>` to find its log lines.
- `executionId` in a pending job result identifies the runtime execution. Send
  the exact `deployment_id` and `executionId` value as `execution_id` to
  `job_status`. Pass the same `executionId` as `execution_id` to `job_cancel`
  while the execution is active.
- `run_id` identifies a durable Gem Run. Get it from `runs_list` and use it with
  `run_get` or `run_cancel`.
- A Run trace can link a job attempt, action run, and provider attempt. It may
  include `attempt_id`, `action_run_id`, `action_execution_id`, and the provider
  attempt's `id` and `execution_id`. Use them to read the trace. Use only the job
  result's `executionId` for `job_cancel`.

`call_action` and `job_start` need an `idempotency_key`. If the reply is lost,
send the same key with the same capability, input, and deployment. Uru returns
the saved result. A changed input needs a new key and is a new operation. Keep
the `request_id` and any returned `executionId` or `run_id` with the result.

A continuous worker is not a schedule. It starts with its server Release and
stays active. A scheduled job starts only from its cron expression or from
`schedule_run_now`.

Use `schedules_list` to read job schedules. Use `schedule_arm`,
`schedule_pause`, and `schedule_resume` to change schedule state. Use
`schedule_run_now` only for an active schedule and always send an idempotency
key. A ready Release shows declared schedules and event rules even before a
target exists. First select the Release for each job you want to run. The
selection creates a schedule or event rule paused. Later target changes keep
its active or paused state. A Share Version change does not move job targets.

Read `releases_list` for ready Releases and their logical `release_id` values.
Read `schedules_list` and `event_targets_list` for stored targets. Pass one
logical `release_id` to inspect that Release's declarations. Each read returns
only its own kind in `available`: `schedules_list` gives the schedules, and
`event_targets_list` gives the event rules. Read both to see every job the
Release declares.
Use `schedule_target_set` or `event_target_release_set` with the selected
`release_id`. Send the target's current `deployment_id` as
`expected_deployment_id`; send `null` for its first selection. If Uru reports
`gem_job_target_changed`, read the targets again before you choose. If it
reports `gem_job_release_unavailable`, choose a ready Release. If it reports
`gem_job_target_busy`, wait for the current schedule run to start or finish
before you choose again. Check the selected target and next run time after
the change. An accepted run keeps the Release it started with.
If a Release has a newer ready copy, select that same `release_id` again with
the current `expected_deployment_id`. Uru keeps the request safe if the copy
has already changed.

Every runtime effect first records a run ledger row. If admission cannot be
recorded, the effect does not start. Rows contain bounded summaries only, never
arguments, result content, secrets, or private data. Statuses are `queued`,
`running`, `succeeded`, `failed`, and `canceled`. Sources include `interactive`,
`public`, `schedule`, `run_now`, `job`, and `agent`.

Use `runs_list` and `run_get` for Run status, attempt count, and trace details.
The trace can link the job attempt, action run, and provider attempt. Use
`gem.analytics` for access-checked aggregate totals, status, duration, quota,
cache, source, and provider counts. Analytics does not expose Run content.

## Start and stop a program job

Start a tool job or program job with the same command:

```sh
uru gems api job library/name.gem sync_orders \
  --deployment <deployment-id> \
  --idempotency-key sync-orders-2026-09-08T09:00Z \
  --input-json '{"source":"orders","batchSize":100}'
```

Use `--deployment` when more than one published deployment exists. It binds the
start to one published Release. The result has a `request_id`; a pending result
also has the `deployment_id` and `executionId` for `job_status` and
`job_cancel`. A durable `run_id` comes from `runs_list`. A later Release does
not change the Release selected for that Run.

Use the Runs commands to inspect durable work and get its `run_id`:

```sh
uru gems runs list library/name.gem --status running
uru gems runs show library/name.gem <run-id>
uru gems runs cancel library/name.gem <run-id> --yes
```

`runs cancel` takes the durable `run_id`. It records the cancel request, stops
the selected attempt, and keeps the run pending until Uru confirms the stop.
The replacement attempt cannot start while the old attempt can still write.

`gem.job_cancel` stops the active runtime execution from `job_start`. It takes
the returned `executionId` as `execution_id`. `runs cancel` takes the durable
`run_id`. These IDs have different uses. The CLI exposes `job_cancel` through
`uru operations run`:

```sh
uru operations run gem.job_cancel --params-json \
  '{"path":"library/name.gem","execution_id":"<execution-id>"}'
```

Poll a pending job with `gem_query` `op="job_status"` and its exact
`deployment_id` and `executionId`. The CLI exposes the same read:

```sh
uru operations run gem.job_status --params-json \
  '{"path":"library/name.gem","deployment_id":"<deployment-id>","execution_id":"<execution-id>"}'
```

Program code sends live updates through the app library. Inside the handler,
call `context.jobs.progress` after a completed batch. Call
`context.jobs.checkpoint` after saving the matching resume position. Progress
does not complete a Run. The Run reports success only after the handler returns.
Advance the checkpoint only after the matching write is confirmed. If a write
reply is lost, read the affected data before you replay it. Reuse the same write
key when the operation supports one.

Uru may retry program attempts under its runtime policy. A new attempt receives
the saved checkpoint only after Uru confirms that the old attempt can no longer
write. Make each batch safe to replay. Stop work when the handler's `AbortSignal`
is aborted. No public `run_retry` operation exists. After a terminal failure,
inspect the Run, output, and trace. If an external write may have succeeded but
its result is unknown, do not start another job or use a new key. Check the
destination first, or repeat the exact write with its original idempotency key
when the destination supports one. Start a new job with a new key only after
you know the earlier write's effect and the retry is safe.

Program jobs have a server deadline. `run_get` shows state and attempt times,
not the deadline. A job can outlive the request that started it. A client
timeout does not stop the job. Keep its IDs and inspect it with `runs_list` or
`run_get`. Retry only when the error says it is retryable. Wait for
`retry_after_seconds` when the error returns it. Inspect the Run and logs before
repeating an action that can change outside data.

## Recover a stuck job

Use recovery only when the user asks to recover a stuck program job. First call
`gem_query` `op="run_recovery_preview"` with the Gem ID and `run_id`. Apply the
plan only when it returns `eligible: true`, `retrySafety: "safe"`,
`action: "resume_saved_admission"`, a `planToken`, and a future `expiresAt`.
This plan is safe because Uru knows that the provider create did not succeed.
If safety is `unknown` or `blocked`, explain that Uru has no safe recovery for
this run.

After the user requests the recovery, call `gem_control_plane`
`op="run_recover"` with the same Gem and `run_id`, plus that `planToken`. The
plan can become stale or expire. If that happens, read `run_get` and preview
again before any new attempt. Poll `run_get` until the run is terminal. Do not
start a second job to replace a run that may still be active.

The CLI uses the same operations; it needs no local Gem checkout:

```sh
uru operations run gem.run_recovery_preview --params-json \
  '{"path":"library/name.gem","run_id":"<run-id>"}'
uru operations run gem.run_recover --params-json \
  '{"path":"library/name.gem","run_id":"<run-id>","plan_token":"<plan-token>"}' --yes
```

## Explain a failure

Use the returned safe message as the basis for the explanation. Say what was
saved, what may still be running, and the next safe step. A queued or accepted
request is not proof of success or cancellation; poll until the Run is terminal.
Keep an `error_id` for support. Do not show internal code names, secrets, raw
provider replies, or private trace data.

Use `runtime_stop`, `runtime_start`, and `runtime_restart` for a serverful Gem.
Stop wakes on the next visitor request. Restart drops in-flight requests. To
keep the Gem offline, revoke its Shares.

Before changing a domain, read the supported runtime classes and hostname
rules in [publishing](publishing.md#runtime-readiness).

## Operation checks

Use the [behavior checks](browser-checks.md#behavior-checks) after runtime changes.

For a rollback, move the Share to a previously served Version with
`library_collab op="share_update"` and
`version={"mode":"pinned","version_id":"<uuid>","rollback":true}`. Do not
rebuild old source to simulate a rollback.
This moves the Share only. Schedules keep their selected Release, and a Run
already accepted keeps the Release it started with. Change each schedule target
separately when the user asks for that change.

## Retry a Release

If a hosted Release fails or is revoked, use `op="release_retry"` with the
same `release_id`. This keeps the logical Release and Version. It does not make
a new Version. Wait until no Release attempt is pending, running, or ready.
Send an `idempotency_key`. Reuse it only for the same retry request. If the
reply is lost after Uru reserves the key, send the same request again. Uru can
recover an old pending reservation after its timeout. A terminal result stays
linked to its key.
