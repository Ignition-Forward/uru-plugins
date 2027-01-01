# Jobs in a Gem

Capabilities use Gem-local names. A query, action, or tool job that calls a
tool uses `toolRole` and `operation`; the role and operation must already be
declared by the selected binding. A job may also carry a `schedule`, a
`data` trigger that starts it when a row changes in a bound Dataset, a
`person` trigger that starts it when a person joins the Gem, a
`webhook` that an outside service calls, or a `button` trigger that a person
starts from the Gem, but an action or query may
not.

A job can also run code shipped in the Gem. A program job uses this shape:

```json
{
  "handler": { "module": "src/jobs.ts", "export": "syncOrders" },
  "input": { "source": "orders", "batchSize": 100 },
  "schedule": { "cron": "0 9 * * *", "timeZone": "America/Chicago" }
}
```

The handler module is a root-relative source path. The export is the named
program entry point. Uru bundles the handler with every Gem file it imports,
files the page imports too, and runs each attempt in an isolated machine. Do
not import the handler module from the page. The handler gets its runtime
environment, the saved input, the last checkpoint, and an abort signal. Create
the server context with `createUruServerContext(env)`. Use `context.jobs.progress(...)`
for bounded progress and `context.jobs.checkpoint(...)` for bounded resume
data; keep secrets and source rows out of both.

Each run keeps its selected deployment and Release. A later Release affects
future starts only. Keep the `requestId` from an action or job call. The job
answer has `deploymentId` at the top level; a pending job has
`result.executionId`. Send these as
`deployment_id` and `execution_id` to `job_status`. Use `executionId` as
`execution_id` with `job_cancel`. Get a durable `run_id` from `runs_list`
before using `run_cancel`. Read
[operate a live Gem](operate.md) for IDs and retries, and
[recover a stuck job](#recover-a-stuck-job) for recovery.

For the full handler contract and an example handler, read
[program job handlers](#program-job-handlers) and
[program jobs](#program-jobs). For the cron grammar, time zones,
and when to use a Gem job or a workflow, read
[scheduled jobs](triggers.md#scheduled-jobs). For row triggers, read
[data triggers](triggers.md#data-triggers). For a person's first sign-in, read
[join triggers](triggers.md#join-triggers). For buttons, read
[button triggers](triggers.md#button-triggers). For a request from an outside
service, such as a payment service, read [webhooks](triggers.md#webhooks).

## Contents

- [Continuous workers](#continuous-workers)
- [Program jobs](#program-jobs)
- [Program job handlers](#program-job-handlers)
- [Check who may start a job](#check-who-may-start-a-job)
- [Start and stop a program job](#start-and-stop-a-program-job)
- [Start a job later](#start-a-job-later)
- [Recover a stuck job](#recover-a-stuck-job)
- [Gem jobs on a workspace account](#gem-jobs-on-a-workspace-account)

## Continuous workers

Use a continuous worker only when code must stay active between operations.
Use `server_function`, `top_level_app`, and `backgroundProcess: true` together:

```json
{
  "schema": "uru.gem.v2",
  "schemaVersion": 2,
  "framework": "server_function",
  "entry": "src/server.ts",
  "servingMode": "top_level_app",
  "runtimeIntent": { "backgroundProcess": true }
}
```

The server bundle must export a named `fetch` function. The runtime calls it
once with the private worker request. Public traffic cannot call this path.

```ts
export async function fetch(request: Request): Promise<Response> {
  const path = new URL(request.url).pathname;
  if (path === "/_uru/background") {
    while (!request.signal.aborted) {
      await syncOnce();
      await pauseUntilNextSync(request.signal);
    }
    return new Response(null, { status: 204 });
  }
  return new Response("Server is ready");
}
```

The worker starts once for each Machine start. Fly keeps one Machine active.
Fly restarts the process if the worker returns or throws before shutdown. Code
must make repeated writes safe. The abort signal is the only shutdown notice.

This `fetch` handler can call Uru. The private worker request has no visitor,
so use `createUruGemContext(process.env)` there: it calls as the Gem. For a
visitor's request, use `createUruServerContext(process.env, { request })`.
`jobs.progress`, `jobs.checkpoint` and `jobs.step` need a
[program job](#program-jobs).

## Program jobs

A program job runs a named function from the Gem source. It uses the same job
record, schedule controls, access checks, and run history as a tool job. Put the
declaration under `capabilities.jobs.<name>`:

```json
{
  "capabilities": {
    "jobs": {
      "sync_orders": {
        "handler": {
          "module": "src/jobs.ts",
          "export": "syncOrders"
        },
        "input": {
          "source": "orders",
          "batchSize": 100
        }
      }
    }
  }
}
```

`handler.module` is a root-relative POSIX path. It cannot be absolute or move
above the Gem root. `handler.export` is one JavaScript export name. Do not add
`toolRole` or `operation` to the same object. Do not point a job at a URL or a
file outside the Gem.

The build packages the handler and every Gem file it imports into a private
job bundle. A job cannot import a file outside the Gem. The handler may import
a file that the page also imports: that file goes into both bundles, so it is
public. In a `single_file_html`, `static_site`, or `react` Gem, a file that
only the job imports is not served, and the handler module itself stays
private: a page that imports it fails the build, and the error names the file.
Move the shared code into another module that both import. A job file that
does not parse fails the build too, even when the handler never uses it. A run selects one
published deployment and release before it starts. A later Release affects
future runs only. Uru checks the bundle digest before it imports the handler.

The handler receives `(env, input, checkpoint, signal)`:

```ts
import {
  createUruServerContext,
  type UruJobCheckpoint,
  type UruProviderRuntimeEnvironment,
} from "@uru-intelligence/app";

type SyncInput = { source: string; batchSize: number };

export async function syncOrders(
  env: UruProviderRuntimeEnvironment,
  input: SyncInput,
  checkpoint: UruJobCheckpoint | null,
  signal: AbortSignal,
): Promise<{ processed: number }> {
  const uru = createUruServerContext(env);
  let processed = 0;
  for await (const page of readOrderPages(input, checkpoint, signal)) {
    if (signal.aborted) return { processed };
    await writeOrderPage(uru, page);
    processed += page.length;
    await uru.jobs.progress({ completed: processed, message: "Orders saved" });
    await uru.jobs.checkpoint({ processed });
  }
  return { processed };
}
```

The example's `readOrderPages` and `writeOrderPage` are application code. They
must honor the signal and use only declared Uru resources. `input` and
`checkpoint` are JSON objects. A checkpoint is saved resume data, not a result
or a secret. Keep it small and safe to replay. Progress reports completed work;
it does not mark the run successful. Returning marks success, throwing marks
failure, and an aborted signal marks cancellation.

`jobs.progress` accepts a non-negative integer `completed`, an optional integer
`total` that is at least `completed`, and an optional string `message`.
`jobs.checkpoint` accepts one JSON object. Uru stores bounded summaries only.
Do not put credentials, raw connector responses, or private row values in
progress messages or checkpoints.

## Program job handlers

Use a program job when the Gem must run its own bounded server code. Declare the
handler in `uru.json`:

```json
{
  "capabilities": {
    "jobs": {
      "refresh": {
        "handler": {
          "module": "src/jobs.ts",
          "export": "refresh"
        },
        "input": { "mode": "continue" }
      }
    }
  }
}
```

The handler module is part of the Gem source. It must use a root-relative path.
Uru packages it into the selected published release and runs each attempt in an
isolated machine. The handler does not receive provider credentials.

The handler can import any other file of the Gem. A file that the page imports
too, such as shared formatting or types, ships in both the job bundle and the
page, so keep secrets out of it. Do not import the handler module from the
page: in a `single_file_html`, `static_site`, or `react` Gem the build fails
and names the file.

Use `createUruServerContext(env)` from `@uru-intelligence/app` to access declared
Datasets, actions, jobs, and server secrets:

```ts
import {
  createUruServerContext,
  type UruJobCheckpoint,
  type UruProviderRuntimeEnvironment,
} from "@uru-intelligence/app";

export async function refresh(
  env: UruProviderRuntimeEnvironment,
  input: { mode: "continue" | "refresh" },
  checkpoint: UruJobCheckpoint | null,
  signal: AbortSignal,
) {
  const uru = createUruServerContext(env);
  const rows = await loadNextBatch(uru, input, checkpoint, signal);
  if (signal.aborted) return { processed: 0 };
  await saveBatch(uru, rows);
  await uru.jobs.progress({ completed: rows.length, message: "Batch saved" });
  await uru.jobs.checkpoint({ next: rows.at(-1)?.id ?? null });
  return { processed: rows.length };
}
```

`loadNextBatch` and `saveBatch` are application code. Check the abort signal
before each external write. Save a checkpoint after the matching write. Keep
checkpoint data small, private, and safe to replay. Do not put secrets or raw
source rows in progress messages or checkpoints. See [the `uru.json` program
job reference](#program-jobs) for the full handler contract.

## Check who may start a job

A job has no viewer. Inside a job, `viewer.get()` throws
`viewer_unavailable_in_job`. The handler has no trusted field that identifies
the person, Agent, schedule or trigger that started it. Never use a name,
ID or role from job input, a checkpoint or a run key as proof. An Agent can
act for a person. That person's ID cannot identify the Agent.

If a write needs a specific person, check the incoming request before
starting the job. In a server request handler with a runtime token, use
`const context = createUruServerContext(env, { request })` and
`const viewer = await context.viewer.get()`. Stop if the call fails or
`viewer.id` is null. On the server, compare that ID with the IDs your Gem
allows for this write. Keep the write in that request. Never copy the
viewer proof or personal details into the job.

Use `context.jobs.start(...)` for work that can run without that proof.
A direct job call or a schedule can skip your request handler. Set
[viewer roles](viewer.md#viewer-roles) for the job and the data it uses.
Scheduled work runs [as the Gem](viewer.md#work-as-the-gem).

## Start and stop a program job

Start a tool job or program job with the same command:

```sh
uru gems api job library/name.gem sync_orders \
  --deployment <deployment-id> \
  --idempotency-key sync-orders-2026-09-08T09:00Z \
  --input-json '{"source":"orders","batchSize":100}'
```

Use `--deployment` when more than one published deployment exists. It binds the
start to one published Release. The answer has `requestId` and
`deploymentId`; a pending job also has `result.executionId` for `job_status`
and `job_cancel`. A durable `run_id` comes from `runs_list`. A later Release does
not change the Release selected for that Run.

Use the Runs commands to inspect durable work and get its `run_id`:

```sh
uru gems runs list library/name.gem --status running
uru gems runs show library/name.gem <run-id>
uru gems runs cancel library/name.gem <run-id> --yes
uru gems runs retry library/name.gem <run-id> --idempotency-key <key>
```

`runs retry` (MCP `gems.run_retry`) starts a failed or canceled run again with
its saved input, its source and the Gem owner's identity. It works for runs
that a schedule, an event or Run now started; start other runs again with
`job_start`. Keep the same key when you repeat the call, so only one new run
starts. The new run names the old one as `retry_of`.

The new run starts from the beginning, so its finished steps run again. One case
is different: a run that failed after a `jobs.sleep` or `jobs.waitForEvent` keeps
its saved steps and carries on after the wait.

`runs cancel` takes the durable `run_id`. It records the cancel request, stops
the selected attempt, and keeps the run pending until Uru confirms the stop.
The replacement attempt cannot start while the old attempt can still write.

`gems.job_cancel` stops the active runtime execution from `job_start`. It takes
the returned `executionId` as `execution_id`. `runs cancel` takes the durable
`run_id`. These IDs have different uses. The CLI exposes `job_cancel` through
`uru operations run`:

```sh
uru operations run gems.job_cancel --data \
  '{"path":"library/name.gem","execution_id":"<execution-id>"}'
```

Poll a pending job with `gem_query` `op="job_status"` and its exact
`deployment_id` and `execution_id` (the `result.executionId` value). The CLI
exposes the same read:

```sh
uru operations run gems.job_status --data \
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
is aborted.

Set `"retries": 0` to `10` on a program job in `uru.json` (default 3). A run
also starts again after its handler throws, after 10 s, 20 s, 40 s, then 60 s. `"retries": 0` stops every
automatic retry, also after a lost machine. Use 0 for a job whose writes are
not safe to replay. `run_retry` repeats only a failed or canceled run that a schedule,
an event or Run now started. After a terminal failure,
inspect the Run, output, and trace. If an external write may have succeeded but
its result is unknown, do not start another job or use a new key. Check the
destination first, or repeat the exact write with its original idempotency key
when the destination supports one. Start a new job with a new key only after
you know the earlier write's effect and the retry is safe.

Two more fields of a program job in `uru.json` say how much it gets:

```json
{
  "handler": { "module": "src/jobs.ts", "export": "makeReports" },
  "size": "medium",
  "concurrency": 3
}
```

- `size` is the machine of each run: `"small"` (256 MB of memory, the
  default), `"medium"` (1 GB) or `"large"` (2 GB and a CPU of its own). Keep
  small for calls and row writes. Choose medium for large files, PDFs or
  pictures, and large for long heavy work. A run that uses up its memory
  fails, and its failure names the next size: set that size, then save and
  release a new Version. Uru never moves a run to a larger machine by itself.
- `concurrency` is how many runs of this job may work at the same time, 1 to
  10 (default 1). The other runs wait in line, the oldest first, for at most
  7 days. Above 1, make sure that two runs can't write the same row.

`gems.run_get` shows the memory, the seconds and the estimated cost of each
machine under `trace.attempts`.

Program jobs have a server deadline. `run_get` shows state and attempt times,
not the deadline. A job can outlive the request that started it. A client
timeout does not stop the job. Keep its IDs and inspect it with `runs_list` or
`run_get`. Retry only when the error says it is retryable. Wait for
`retry_after_seconds` when the error returns it. Inspect the Run and logs before
repeating an action that can change outside data.

## Start a job later

Gem code can start one of its jobs once, at a later time: 1 minute to 30 days
from now. Uru saves the start before the call returns, so it survives a
restart. Use it to wait hours or days between the steps of a piece of work:
the job saves what the next step needs in `input` and asks for its next start.

```ts
await context.jobs.startLater("send_reminder", {
  key: `reminder-${order.id}`,
  startInMs: 3 * 24 * 60 * 60_000,
  input: { orderId: order.id },
});
```

- Give one `key` for each start. A call with the same job, key and input
  again finds that start and keeps its first time. Other input with the same
  key fails with `job_later_key_reused`. Every person who can open the Gem
  sees the keys on the Gem page, so a key must not hold personal data such as
  an email address: use a row id.
- Send `startAt` (a `Date`, or an ISO 8601 time with a time zone) or
  `startInMs`, never both.
- The job starts on the published Release, as the Gem owner, like a
  schedule. A Gem with no published Release fails with
  `job_later_needs_published`.
- In a request of a viewer with one of the Gem's roles, the role must list the
  job in `jobs`, as for `jobs.start`. The same rule holds for a `job_start`
  step of a table batch. A key belongs to the whole Gem: put the viewer's id
  in the key when each person has their own start, and never take the key from
  the browser.
- A start asked for from the Gem's page in Uru fails with
  `not_available_here`, because no Link admits that person. The person opens
  the Gem at its own address. A job that the page started can ask for one.
- When a Link visitor, an app user, a person on the Gem's page in Uru or a
  viewer with an Uru tool started the chain that asks for the start (a
  visitor's request, or a job they started), the later job keeps that person.
  It starts only while they still have access, with the same role as before,
  and that role lists the job. It changes only the Library files that their
  role may change. Else the start fails with `role_refused`.
- `context.jobs.listLater()` lists the starts: waiting ones first by time.
  `context.jobs.cancelLater(key)` cancels a waiting start. A start that is
  already starting fails with `job_later_starting`; stop its run with
  `gems.job_cancel`.
- A Gem holds at most 1,000 waiting starts, and one Link visitor at most 50
  of them (`job_later_too_many`). The Gem's own code counts only toward the
  1,000. Anonymous visitors of one Link share one cap of 50.

People see the starts under "Waiting to start" on the Gem page, and an editor
can cancel one there. Agents and the CLI use the same operations:

```sh
uru operations run gems.job_later_list --data '{"path":"library/name.gem"}'
uru operations run gems.job_later_cancel --data \
  '{"path":"library/name.gem","later_key":"reminder-123"}'
```

## Let a job wait

A program job can wait between its steps, for 1 minute to 30 days, and then
carry on. `jobs.sleep` waits for a time. `jobs.waitForEvent` waits for an
event that Gem server code sends with `jobs.sendEvent`, or for its timeout.

```ts
export async function runJob(env, input) {
  const context = createUruServerContext(env);
  const quote = await context.jobs.step("send-quote", () => sendQuote(input.orderId));
  const answer = await context.jobs.waitForEvent("quote-answer", {
    event: "quote.answered",
    match: input.orderId,
    timeoutMs: 7 * 24 * 60 * 60_000,
  });
  if (answer === null) {
    await context.jobs.sleep("before-reminder", { forMs: 60 * 60_000 });
    return await context.jobs.step("remind", () => sendReminder(input.orderId));
  }
  return await context.jobs.step("close", () => closeQuote(quote, answer.data));
}

// In a server function, when the client answers:
await context.jobs.sendEvent("quote.answered", { match: orderId, data: { accepted: true } });
```

- A wait holds no machine. The job's run ends at the wait with the output
  `{ waitingFor: { step, until, event, continuesWith } }`. Uru saves the next
  part as a later start of the same job (`listLater` shows it under its
  `continuesWith` key, with `wait`). That part runs the job's code again from
  its start, with the same input: each `jobs.step` before the wait returns
  its saved result, and the wait returns at once. So do the work in steps,
  and keep code outside steps free of writes.
- `waitForEvent` returns `{ event, match, data, sentAt }`, or `null` when the
  wait timed out. Give `timeoutMs` or `until`. With `match`, only an event
  with that match ends the wait. An event reaches only the waits that wait
  when it is sent: nothing keeps it for a later wait, so start the wait
  before you ask for the answer, or check the answer in a step after a
  timeout. `sendEvent` answers how many waits it ended (at most 100, oldest
  first). Event data holds at most 8 KB.
- In a request of a viewer with one of the Gem's roles, `sendEvent`,
  `listLater` and `cancelLater` fail with `role_refused`, whatever the role
  lists: they reach the starts and waits of every person. Check in
  your code that this viewer may give this answer, then send it as the Gem:
  `createUruGemContext(env).jobs.sendEvent(...)`. A job that the viewer
  started can send, start later and wait. The event does not say who sent
  it, so treat its data as input to check, and give a `match` that only the
  right sender knows (for example an order id and a token).
- A Release published during a wait runs the next part. Keep the names of
  the steps before a wait when you change the job.
- Cancelling a waiting run stops its next part.
- The next part stays the job of the person who started it. Uru checks that
  person's access and role again before it starts and on each call, so a
  person who lost the Gem during the wait does not carry on (`role_refused`).
- The wait ends the job by throwing a wait signal. Do not catch it; in a
  `catch`, rethrow when `isUruJobWait(error)` is true.
- Each wait name runs once per job, like a step name. Wait between steps,
  not inside one. The saved checkpoint of a waiting job holds at most 48 KB.
- To stop a waiting job, cancel its later start (`cancelLater` with the
  `continuesWith` key, or "Waiting to start" on the Gem page).
- A wait works only on the published Release. A job with a result Dataset
  writes its row when its last part ends.

## Recover a stuck job

Use recovery only when the user asks to recover a stuck program job. First call
`gem_query` `op="run_recovery_preview"` with the Gem ID and `run_id`. Apply the
plan only when its `recovery` has `eligible: true`, `retrySafety: "safe"`,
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
uru operations run gems.run_recovery_preview --data \
  '{"path":"library/name.gem","run_id":"<run-id>"}'
uru operations run gems.run_recover --data \
  '{"path":"library/name.gem","run_id":"<run-id>","plan_token":"<plan-token>"}' --yes
```

## Gem jobs on a workspace account

- A tool role runs as the person who bound it, so its jobs stop when that
  person leaves. An account that the workspace owns, such as a shared
  mailbox, stays: use one for work that must outlast people.
- List them with `connections_query` `op="workspace_accounts"`. An Owner or
  Admin connects one in Uru (Integrations, Connected), or
  opens the "..." menu of an account they connected and picks "Move to
  workspace". Both need their sign-in.
- The Gem may use it only after an Owner or Admin allows it. Ask with
  `connections` `op="workspace_account_ask"` (`account`, `for="gem"`, `id`,
  `access`: `read` or `read_write`). An Owner or Admin answers with
  `op="workspace_account_answer"` or allows it without an ask with
  `op="workspace_account_allow"`. In an Uru chat each of these runs after the
  person approves the card. Then choose the account for the role.
- Every call of the role then runs on that account, never on a person's.
  The Gem owner leaving still stops the jobs until the Gem has a new owner.
- While the account needs a new sign-in, a job that calls it keeps its run
  and saved steps and waits, for up to 7 days. It goes on after an Owner or
  Admin signs in again. A call that was already sent is not sent again. A job
  with `"retries": 0` does not wait: it fails with `connection_unavailable`.
