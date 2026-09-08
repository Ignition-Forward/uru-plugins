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
