## Runtime controls and run ledger

Use `capabilities_list` to read declared query, action, and job state. Use
`capability_set_enabled` to switch one declared capability on or off. A
disabled capability stays listed and bound, but runtime dispatch refuses it.

A continuous worker is not a schedule. It starts with its server Release and
stays active. A scheduled job starts only from its cron expression or from
`schedule_run_now`.

Use `schedules_list` to read job schedules. Use `schedule_arm`,
`schedule_pause`, and `schedule_resume` to change schedule state. Use
`schedule_run_now` only for an active schedule and always send an idempotency
key. The first Release creates a declared schedule paused; later Releases keep
the existing active or paused state.

Every runtime effect first records a run ledger row. If admission cannot be
recorded, the effect does not start. Rows contain bounded summaries only, never
arguments, result content, secrets, or private data. Statuses are `queued`,
`running`, `succeeded`, `failed`, and `canceled`. Sources include `interactive`,
`public`, `schedule`, `run_now`, `job`, and `agent`.

Use `runs_list` and `run_get` for run details. Use `run_cancel` when a supported
active run must stop. Use `gem.analytics` for access-checked aggregate totals,
status, duration, quota, cache, source, and provider counts. Analytics does not
expose run content.

## Start and stop a program job

Call `api_describe` before you start a job. It returns the declared job names and
the deployment identity they describe. The platform does not guess an input
schema, so read the Gem's job contract before you form `--input-json`.

Start a tool job or program job with the same command:

```sh
uru gems api job library/name.gem sync_orders \
  --deployment <deployment-id> \
  --idempotency-key sync-orders-2026-09-08T09:00Z \
  --input-json '{"source":"orders","batchSize":100}'
```

Use `--deployment` when more than one published deployment exists. It binds the
start to one published release. Keep the returned `request_id`, `run_id`, and
`execution_id` when the response contains them. A later release does not change
the selected release for that run.

Use the Runs commands to inspect durable work:

```sh
uru gems runs list library/name.gem --status running
uru gems runs show library/name.gem <run-id>
uru gems runs cancel library/name.gem <run-id> --yes
```

`runs cancel` takes the durable `run_id`. It records the cancel request, stops
the selected attempt, and keeps the run pending until Uru confirms the stop.
The replacement attempt cannot start while the old attempt can still write.

`gem.job_cancel` is the lower-level cancel operation for an active app-runtime
execution. It takes the `execution_id` returned by `job_start`, not the durable
`run_id` used by `runs cancel`. Do not swap these ids. The CLI exposes this
lower-level operation through `uru operations run` when a direct execution id is
needed:

```sh
uru operations run gem.job_cancel --params-json \
  '{"path":"library/name.gem","execution_id":"<execution-id>"}'
```

Program code sends live updates through the app library. The CLI does not write
progress or checkpoints. Inside the handler, call `context.jobs.progress` after
a completed batch and `context.jobs.checkpoint` after saving the matching resume
position. A progress update does not complete a run. A checkpoint does not
authorize a retry. The run record reports success only after the handler returns.

When a run is retried, the new attempt receives the saved checkpoint only after
Uru fences the old attempt. The handler must make each batch safe to replay and
must stop work when its `AbortSignal` is aborted.

Use `runtime_stop`, `runtime_start`, and `runtime_restart` for a serverful Gem.
Stop wakes on the next visitor request. Restart drops in-flight requests. To
keep the Gem offline, revoke its Link.

Before changing a domain, read the supported runtime classes and hostname
rules in [publishing](publishing.md#runtime-readiness).

## Operation checks

Use the [behavior checks](browser-checks.md#behavior-checks) after runtime changes.

For a rollback, move the Link to a previously served Version when the tool
permits it. Do not rebuild old source to simulate a rollback.

## Retry a Release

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
