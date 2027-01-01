# Schedules and triggers

A Gem job can carry a `schedule`, a `data` trigger that starts it when a row
changes in a bound Dataset, a `person` trigger that starts it when a person
joins the Gem, a `webhook` that an outside service calls, or a `button` trigger
that a person starts from the Gem. This page covers all five.
The job itself is in [jobs](jobs.md).

## Contents

- [Scheduled jobs](#scheduled-jobs)
- [Data triggers](#data-triggers)
- [Join triggers](#join-triggers)
- [Button triggers](#button-triggers)
- [Webhooks](#webhooks)

## Scheduled jobs

A Gem declares its own recurring work in its own file (ruling D45, 2026-08-13).
Do not build a separate workflow that points back at the Gem.

Choose a Gem job or a workflow by the work:

| The work | Use |
| --- | --- |
| Bounded work that belongs to one Gem: refresh its data, call a tool its binding declares, or run a handler from its source | A Gem job in `capabilities.jobs`. It ships with the Gem's Release and writes a run row that `runs_list` reads. |
| That Gem work at set times | A Gem job with `schedule`. The schedule takes only `cron` and `timeZone`, and a Release creates it paused. |
| That Gem work when a row in one of its Datasets is created, changed or deleted | A Gem job with `data`. Read [data triggers](#data-triggers). |
| That Gem work when a person signs in to the Gem for the first time: a welcome, a starter row, a note to the team | A Gem job with `person`. Read [join triggers](#join-triggers). |
| That Gem work when a person presses a button in the Gem, with the row and who pressed it | A Gem job with `button`. Read [button triggers](#button-triggers). |
| That Gem work when an outside service sends a request: a payment, a form, a repository push | A Gem job with `webhook`. The job gets the full body. Read [webhooks](#webhooks). |
| Work that starts from an event in a connected app, or a webhook that an agent must read and judge | A workflow. Its trigger slots are `schedule`, `webhook`, `app_event` and `platform_event`. |
| Work where an agent decides the steps, with tools, Library skills and files | A workflow. Its agent steps run tools with skills and files. A Gem job runs one tool operation or one handler. |
| Work that waits for a person to approve before it goes on | A workflow, with a `human_approval` step. A Gem job has no approval step. |
| A program that must stay active between runs | `runtimeIntent.backgroundProcess`, not a job. |

A scheduled job is not a continuous worker. Use a schedule for bounded work at
a set time. Use `runtimeIntent.backgroundProcess` only when the program must
stay active between runs.

`schedule` sits on `capabilities.jobs.<name>` and **nowhere else** — not on
`capabilities.actions`, not on `capabilities.queries`, and not at the root. A
job is the only capability that already writes a durable run row and already
dispatches through Temporal, so a scheduled job can report what it did. Writing
`schedule` on an action is refused by that object's `.strict()` as an
unrecognized key.

**A declared schedule becomes a real row, and that row starts paused.** A
Release derives a durable schedule row beside the capability rows it names and
the scheduler keeps one matching Temporal schedule. The schedule controls arm,
pause, resume, or run an active schedule once.

Five things about that row are worth knowing before you rely on it:

- **Only a Release derives it.** A preview deployment writes nothing at all. A
  schedule is a property of what the Gem published, so iterating on Current
  never reaches in and changes when the published Gem fires.
- **The first Release creates it paused.** Use `schedule_arm` or
  `schedule_resume` to make it active. Use `schedule_pause` to stop future
  clock fires. Use `schedule_run_now` for one immediate run; it requires an
  active schedule and an idempotency key.
- **`schedules_list` reports the row and its state.** `schedule_arm`,
  `schedule_pause`, and `schedule_resume` change that state only for the
  declared job. A schedule change does not change the Gem Version.
- **Republishing never changes whether it is armed.** The paused/active state is
  the author's, and neither the insert nor the update names that column, so a
  new Release, a retry, or a Roll back cannot re-arm a schedule you paused or pause
  one you armed.
- **Deleting the `schedule` key deletes the row** in the same Release, rather
  than leaving it behind for a reaper. Removing the declaration is how you
  remove the schedule; commenting it out is not a way to keep it around.

A schedule's identity is the workspace, the Gem, and the job's capability name,
so renaming a job is a new schedule, not a renamed one.

```json
"capabilities": {
  "queries": [],
  "actions": {},
  "jobs": {
    "nightly_refresh": {
      "toolRole": "google",
      "operation": "googlesuper_get_profile",
      "schedule": {
        "cron": "0 9 * * 1-5",
        "timeZone": "America/New_York"
      }
    }
  }
}
```

A schedule is a single object, never a list. It carries exactly two keys,
`cron` and `timeZone`, both required. Any other key inside it is refused and the
refusal names the key. At most **10** jobs in one Gem may carry a schedule;
paused schedules count too, because a schedule that is switched off is still one
somebody has to keep track of.

### The cron grammar is hand-rolled, and small

There is no cron library behind this. The backend hand-rolls a next-occurrence
calculator over a deliberately small grammar, and the authoring surface refuses
everything outside it **when the file is written** — not at build, and not at
fire time. Write only this:

- exactly five space-separated fields, in the order
  `minute hour day-of-month month day-of-week`;
- each field is a comma list of entries;
- each entry is `*`, a number, a range `a-b`, or any of those followed by a step
  `/n`;
- field ranges are minute `0-59`, hour `0-23`, day-of-month `1-31`, month
  `1-12`, day-of-week `0-6` where `0` is Sunday;
- two fires must be at least **5 minutes** apart;
- the whole expression is at most 256 characters.

Accepted, as examples: `0 9 * * 1-5`, `0 9 * * *`, `*/15 * * * *`,
`0,30 * * * *`, `0 */6 * * *`, `30 8 1 * *`, `0 0 1 1 *`, `0 9 * * 0`,
`15 6-18/2 * * 1-5`, `0 12 1,15 * *`.

Not supported, in any spelling: macros (`@daily`, `@hourly`, `@every 5m`), a
sixth seconds field, names (`MON`, `JAN`), and the Quartz operators `?`, `#`,
`L` and `W`.

**Day-of-week `7` may not appear inside a range.** A bare `7` is fine and means
Sunday. Inside a range it is a trap: the calculator normalizes `7` to `0` on
both endpoints, so `0 9 * * 1-7` becomes the reversed range `1-0` and never
fires at all, and `0 9 * * 0-7` becomes `0-0` and fires on Sunday only. Write
`*` for every day, or `0-6`, or list the days.

### `timeZone` is always explicit

A schedule names its `timeZone` as an IANA zone. It is never inferred from the
workspace, the browser, or the server, because a schedule with no zone fires at
the wrong hour and nothing reports it.

Write the region form, such as `America/New_York`, or the literal `UTC`. Zone
abbreviations (`EST`, `GMT`), fixed offsets (`+05:30`), and `Etc/*` zones are
refused: they carry no daylight-saving rule, and `Etc/GMT+5` is in fact UTC−5.
The spelling must be canonical, so `america/new_york` is refused **with** the
correct spelling rather than silently rewritten.

### Every refusal has a name

Each rejection carries a greppable `gem_schedule.<code>` token and says what to
write instead, so a refusal reads as an authoring mistake rather than a platform
bug.

| Refusal code | What you wrote |
| --- | --- |
| `gem_schedule.schedule_must_not_be_a_list` | An array of schedules. A job has exactly one; declare a second job for a second cadence. |
| `gem_schedule.schedule_must_be_an_object` | `null`, a bare cron string, a number, a boolean — or an unknown key inside the schedule, which the message names. |
| `gem_schedule.cron_required` | No `cron`, an empty `cron`, or a non-string. |
| `gem_schedule.cron_too_long` | A cron expression over 256 characters. |
| `gem_schedule.cron_macro` | `@daily`, `@hourly`, `@every 5m`, or any other `@` macro. |
| `gem_schedule.cron_field_count` | Not exactly five fields; six usually means a leading seconds field. |
| `gem_schedule.cron_named_value` | Letters in a field: `MON`, `JAN`, or a value like `5abc`. |
| `gem_schedule.cron_nonstandard_operator` | The Quartz operators `?`, `#`, `L`, or `W`. |
| `gem_schedule.cron_token_malformed` | An entry that is not a cron value at all, or an empty entry in a comma list. |
| `gem_schedule.cron_step_invalid` | A step of zero or less, such as `*/0`. |
| `gem_schedule.cron_range_reversed` | A range with the larger number first, such as `5-1`. |
| `gem_schedule.cron_value_out_of_range` | A number outside its field's range, such as minute `99` or weekday `9`. |
| `gem_schedule.cron_day_of_week_seven_in_range` | `7` inside a day-of-week range, such as `1-7` or `0-7`. |
| `gem_schedule.cron_interval_below_floor` | Fires can land under 5 minutes apart, such as `* * * * *` or `0,3 * * * *`. |
| `gem_schedule.cron_never_occurs` | A date that does not exist, such as `0 9 30 2 *` (February 30). |
| `gem_schedule.time_zone_required` | No `timeZone`, an empty one, a non-string — or the mis-cased key `timezone`. |
| `gem_schedule.time_zone_fixed_offset` | A fixed offset such as `+05:30`, or an `Etc/*` zone. |
| `gem_schedule.time_zone_abbreviation` | An abbreviation such as `EST` or `GMT`. |
| `gem_schedule.time_zone_not_canonical` | The right zone spelled wrong, such as `america/new_york`, or with stray whitespace. |
| `gem_schedule.time_zone_unknown` | A zone the IANA database does not carry, such as `America/Nowhere`. |
| `gem_schedule.too_many_scheduled_jobs` | More than 10 jobs in this Gem carry a schedule. |

## Data triggers

A Gem job can start when a row changes in one Dataset that the Gem binds, or
in one workspace table that the Gem declares. This works like a Supabase database webhook with an Airtable-style condition: one run
for each changed row that matches, with the row before and after the change.

```json
"capabilities": {
  "jobs": {
    "notify_on_close": {
      "handler": { "module": "src/jobs.ts", "export": "notifyOnClose" },
      "input": { "channel": "support" },
      "data": {
        "dataset": "6ba7b810-9dad-41d1-80b4-00c04fd430c8",
        "on": ["updated"],
        "fields": ["status"],
        "where": [{ "field": "status", "op": "eq", "value": "closed" }]
      }
    }
  }
}
```

- A Publish that adds the trigger turns it on. A trigger that the Gem already
  has keeps its state, and a new event of a paused job is added paused. A
  Version without the trigger removes it, a Roll back too: the next Publish
  that has it turns it on again. The publish answer lists each
  job in `jobs` with `paused`, and `next` names the jobs that are on and the
  jobs that are paused. Tell the person. While the Release starts, check with
  `version_get`. A row saved before the trigger is on starts nothing.
- To pause it or turn it on, read `gem_query` `op="event_targets_list"` and set
  each of its rules with `gem_control_plane` `op="event_target_update"`,
  `target_id` and `state`. A job with two events in `on` has two rules.
- `dataset` is a lowercase Dataset UUID. It must be in `bindings.datasets`.
- To watch a workspace table, write `table` in place of `dataset`: the table
  key, which must be in `tables` in uru.json. Name one of them, never both.
- `on` lists one or more of `created`, `updated` and `deleted`, each once.
- `where` is optional: at most 10 conditions, and every condition must hold.
  `field` is a column name or a property id. `op` is one of `eq`, `neq`, `gt`,
  `gte`, `lt`, `lte`, `in`, `nin`, `is_null` and `contains`. `in` and `nin`
  take a list. `is_null` takes `true` (the default) or `false`.
- `fields` is optional and needs `updated` in `on`: at most 32 columns. An
  update starts a run only when one of these columns changed.
- `batch` is optional and lets one run take many rows. See
  [Many rows in one run](#many-rows-in-one-run).
- A created or updated row is checked as it is after the change. A deleted row
  is checked as it was before the change.

The job gets its saved `input` plus `input.trigger`:

```json
{
  "kind": "data",
  "event": "updated",
  "event_id": "<event id>",
  "occurred_at": "<ISO time>",
  "dataset_id": "<Dataset id>",
  "row_ids": ["<row id>"],
  "old": { "status": "open" },
  "new": { "status": "closed" },
  "truncated": true
}
```

A table trigger sends `"table": "<table key>"` in place of `dataset_id`.
`old` is absent on `created`, and `new` is absent on `deleted`. Values are keyed
by column name. Uru cuts a row over 64 KB and then sets `truncated`. The whole
job input stays within 64 KB: when it would not, Uru leaves out the old values
first, then the new ones, and sets `truncated`. Read the row from the Dataset
when you need all of it. Do not write `trigger` in `input`. When the job has an
`inputSchema`, it must accept `trigger`. Uru owns `input.trigger`: it drops a
`trigger` that a page, an Agent or Gem code sends when it starts the job, so a
run that has one was really started by a row change.

### Many rows in one run

Without `batch`, each changed row starts its own run, and each run counts in
`limits.runsPerHour`. Add `batch` when many rows can change at once, such as an
import or a bulk edit. This works like a batch in Cloudflare Queues or Inngest.

```json
"data": {
  "table": "orders",
  "on": ["created"],
  "batch": { "maxRows": 100, "waitSeconds": 10 }
}
```

- `maxRows` is 1 to 100. `waitSeconds` is 1 to 60, or 5 when you leave it out.
- The run starts when `maxRows` rows wait, or `waitSeconds` after the first
  row. Uru looks at the line every few seconds, so a run can start a little
  later.
- One batch is one run in the hourly run limit.
- The job gets a list, also when only one row changed. `trigger` then has
  `rows` in place of `old` and `new`:

```json
{
  "kind": "data",
  "event": "created",
  "event_id": "<event id of the first row>",
  "occurred_at": "<ISO time>",
  "table": "orders",
  "row_ids": ["<row id>", "<row id>"],
  "rows": [
    { "event_id": "<event id>", "occurred_at": "<ISO time>", "row_id": "<row id>", "new": { "status": "open" } }
  ]
}
```

- The whole job input stays within 64 KB. Rows that do not fit get the next
  run. A row with `truncated` has values that Uru left out: read that row.
- `rows` is sorted by the time of the change. Uru does not promise the order of
  two runs: when the order matters, compare `occurred_at`.
- One run holds one kind of change. A trigger with `on: ["created", "updated"]`
  starts separate runs for new and for changed rows.
- When the start of a run fails, Uru tries again with the same rows. When your code
  fails for one row, catch the error and go on, and make the work safe to do
  twice: use each `event_id` as the key of the work.
- Only a job with a `handler` takes `batch`.

Rules that keep a trigger safe:

- The run reads the row as the Gem owner. After a change of owner, and until the
  next Publish, it reads the row as the person who lends the Dataset to the Gem
  (the one who bound it). When that person loses
  read access to the Dataset, the trigger stops and the run is refused.
- A data trigger on a Dataset with no row rule runs. When the Gem has row
  rules on that Dataset, it runs only while one of them lets the Gem's own
  jobs read every row: `appliesTo` has `gem`, `actions` has `read`, `match` is
  `all_rows`, with no `roles`. Else Uru refuses the delivery
  (`row_rule_viewer_required`), and no job runs for it later. So add the `gem`
  rule at the same time as the first rule for people. A button trigger carries
  the viewer, and the row it reads is held to that viewer's rules.
- A table trigger runs only while a rule of the Gem lets a job read every row
  of that table, because a job has no viewer: the `all_rows` rule, or a named
  rule with `appliesTo` that has `gem`, `actions` that has `read`, `match`
  `all_rows` and no `roles`. With `appliesTo: ["gem"]` alone, that rule opens
  no row to people. The Publish answer `jobs:own` or `jobs:email:<column>` sets
  it next to own rows for people. With no such rule, Uru refuses the delivery (`row_rule_viewer_required`).
- A table trigger reads the table's row history, so it sees every insert,
  change and delete, including ones from the table screen, an Agent or
  another Gem. A row change starts a run a few seconds after it is saved,
  never before its transaction ends.
- A changed link is an `updated` change of the row that holds the relation
  field. All link changes of one save start one run, also when the save changes
  other columns of the row. The relation field holds the list of linked row ids
  in `old`, `new`, `fields` and `where`: `contains` finds one id, and `is_null`
  finds a row with no links. The field is there only when the Gem's jobs may also
  read every row of the linked table; a trigger whose `where` names another
  relation field never starts. In a row or a job input over 64 KB the relation fields go first, and
  `truncated` is true: read the links with `uru.tables.read` then. A new or deleted row with links starts only its
  `created` or `deleted` run. A deleted linked row changes the rows that link
  to it. The same links saved again start no run.
- A table row's values never leave the workspace database until the job
  starts: Uru reads the change from row history then. For an update, the
  columns that did not change show their value at the job's start.
- Only a Release creates or changes a trigger. A preview writes nothing.
- A job that writes to its own Dataset can start itself again. The loop limit
  ends such a chain, and the per-Gem run limit (`limits.runsPerHour`) slows it.
  Use `where` or `fields` so that the job's own write does not match.
- `events: ["dataset.row_created"]` and the other `dataset.row_*` names are
  refused. A row event needs one named Dataset, so use `data`.

## Join triggers

A Gem job can start when a person finishes their first sign-in to the Gem.
Use it to add the person's starter rows, send a welcome or tell the team. This
works like a database trigger on the users table in Supabase or a
`user.created` webhook in Clerk, except that the job runs after the sign-in and
can never block it.

```json
"auth": { "providers": ["email_code", "google"] },
"capabilities": {
  "jobs": {
    "welcome": {
      "handler": { "module": "src/jobs.ts", "export": "welcome" },
      "person": { "on": ["joined"] }
    }
  }
}
```

- `person` takes only `{ "on": ["joined"] }`. The Gem must declare `auth`,
  its own sign-in. A visitor of a Share or a member who opens the Gem in Uru
  without that sign-in is not a join.
- Only a job with a `handler` takes `person`. It may also have `schedule`,
  `events`, `data` or `webhook`, but not `button`.
- The first Publish leaves the rule paused. Read `gem_query`
  `op="event_targets_list"`, find the rule with
  `eventType: "gem_person.joined"`, and set it to `active` with
  `gem_control_plane` `op="event_target_update"`, `target_id` and
  `state: "active"`.

The job gets its saved `input` plus `input.trigger`:

```json
{
  "kind": "person",
  "event": "joined",
  "event_id": "<event id>",
  "occurred_at": "<ISO time>",
  "person": {
    "id": "<per-Gem id>",
    "email": "ana@example.com",
    "name": "Ana Silva",
    "role": "editor"
  },
  "signed_in_with": "google"
}
```

`person.id` is the id that `viewer.id` has in the Gem: key the person's rows on
it. `name` is null when no sign-in gave one, and `role` is the key of the
person's role in `roles`, or null. `signed_in_with` is `email_code`,
`password`, `google` or `uru_account`. When the job has an `inputSchema`, it must accept
`trigger`.

What to know before you rely on it:

- One person starts the job once for each Gem. A later sign-in starts nothing,
  also after the person was removed and let in again. An invitation starts
  nothing until the invited person signs in.
- The person can see the first page before the job is done. Do not make the
  page wait for it: show an empty state, or make the starter row in the page's
  own request when it must be there at once.
- People who joined while the rule was paused start nothing later. Add their
  rows with a job that reads who has none.
- Uru reads the person when the job starts. A person who was removed before
  that starts nothing. The email address and the name are in the input of the
  run: do not write them to progress, checkpoints or logs.
- The name is the person's own text. Never decide access on it.
- A delivery can come twice after a fault. Uru starts one run for it, and a
  retry runs the handler again, so write rows with a key on `person.id`.
- Each join counts in `limits.runsPerHour`.
- `event_target_run_now` starts the job with no `trigger`, so it does not test
  a join. Sign in to the Gem as a new person to test it.
- Join triggers are off until the `gem_person_jobs` switch is on for the
  workspace. Most workspaces have it in Production:
  read `gem_query op="features"`.

## Button triggers

A Gem job can start when a person presses a button in the Gem. The job gets
who pressed it, as Uru checked it, and optionally one row. This works like an
Airtable button field or a Retool button that runs a workflow, except that the
page never names the person.

```json
"capabilities": {
  "jobs": {
    "close_ticket": {
      "handler": { "module": "src/jobs.ts", "export": "closeTicket" },
      "button": { "dataset": "6ba7b810-9dad-41d1-80b4-00c04fd430c8" }
    }
  }
}
```

- `button` is `{}` for a button with no row, or `{ "dataset": "<uuid>" }` for a
  button on a row. The Dataset must be in `bindings.datasets`.
- A button job has no `schedule`, `events`, `data`, `person` or `webhook`. Declare a second job for
  those.
- The page starts it like any job and names the row only:
  `uru.jobs.start("close_ticket", { trigger: { row_id: rowId } })`. Uru drops
  every other key of `trigger` that the page sends.

The job gets its input plus `input.trigger`:

```json
{
  "kind": "button",
  "viewer": {
    "kind": "app_user",
    "id": "<per-Gem id>",
    "audience": "named",
    "details": {},
    "gem_role": "agent"
  },
  "record": {
    "dataset_id": "<Dataset id>",
    "row_id": "<row id>",
    "values": { "status": "open" }
  }
}
```

`viewer` is the same viewer the page reads from `uru.viewer.get()`. `id` is a
per-Gem id, never an Uru user id or an email. It has no `person`: a job
start does not get the viewer's address. It has no Uru access (owner,
editor): gate on `gem_role`, the key of the viewer's role in `roles`, or null
for full access, never on `kind`. `record` is present only on
a button with a Dataset. Values are keyed by column name and cut at 64 KB, with
`truncated: true`.

Uru checks the start before the job runs:

- The person must be a viewer Uru checked: a signed-in member in Uru, a Share
  visitor, a visitor of a link-shared page, a person signed in with the Gem's
  own sign-in, or the viewer of a hosted Gem request. An Agent, a
  schedule or a job cannot press a button (`403 button_viewer_required`). A
  hosted request with no valid viewer token fails with `401 viewer_not_proved`.
- The viewer's role must allow the job (`roles[].jobs`) and must read the
  Dataset (`roles[].datasets`), or the start fails with `403 role_refused`.
- The person who lends the Dataset to the Gem (the one who bound it) must still
  read it, or the start fails with `403 button_record_refused`.
- The row must exist and pass the viewer's row rule, or the start fails with
  `404 button_record_not_found`. Uru reads the row as the person who
  lends the Dataset. On a Dataset of a connected Postgres, `row_id` is the
  `id` that the list of rows gives, and the table needs one key column.
- A start with no `trigger.row_id` on a button with a Dataset fails with
  `400 button_record_required`.

Uru owns `input.trigger` on every job. On a job without `button`, Uru drops a
`trigger` that the page or Gem code sends, so only Uru can say why a run
started. When the job has an `inputSchema`, it must accept `trigger`.

## Webhooks

A Gem job can start when an outside service sends a request, such as Stripe
after a payment. Uru gives the job its own address, checks the sender's
signature, and starts the job with the body. This works like a Supabase
Edge Function or a Vercel route that receives a webhook, except that Uru does
the signature check and the job runs in the background.

```json
"capabilities": {
  "jobs": {
    "stripe_paid": {
      "handler": { "module": "src/jobs.ts", "export": "stripePaid" },
      "webhook": { "signature": "stripe", "secret": "STRIPE_WEBHOOK_SECRET" }
    }
  }
}
```

- `signature` is `stripe`, `slack`, `github` (the `X-Hub-Signature-256`
  header, which Meta and WhatsApp also send) or
  `standard_webhooks` (the `webhook-signature` header, which Clerk, Resend,
  Svix and others send). `secret` names the Gem secret that holds the
  sender's key. Do not add it to `bindings.secrets`: only Uru reads it, and a
  bound secret with no value stops the first Publish unless it is optional. Write both, or neither.
- `"webhook": {}` checks no signature. Then anyone who knows the address can
  start the job, so use it only when the service cannot sign, and never let
  such a job pay, delete or send something on the word of the body alone.
- Only a job with a `handler` takes `webhook`. It may also have `schedule`,
  `events` or `data`, but not `button`.

To turn it on:

1. Publish the Gem. The first Publish makes the address and leaves it paused.
2. Read `gem_query` `op="event_targets_list"`. The rule can take some seconds
   to appear after the Publish: read again. The rule with
   `eventType: "gem_webhook"` has `webhookUrl`, and `webhookSecretName` when it
   checks a signature. Give that address to the person or the service. The
   person also finds it, with Copy, on the Gem's Activity tab under Runs. It
   stays the same for each later Publish. To get a new address, for example
   when the old one leaked, Publish once without `webhook` and then with it.
3. The service shows its signing secret when it saves the address. Ask the
   person for it with `gem_control_plane` `op="request_secret_value"`, the
   `secret_name` from `uru.json` and `value_for: "live"`. Uru reads the saved
   value at each request, so you do not Publish again, also when it changes.
4. Set the rule to `active` with `gem_control_plane`
   `op="event_target_update"`, `target_id` and `state: "active"`. Read
   `explanation` in the answer: `active` means that the address is open and a
   signing secret is saved. Only a test (step 5) proves that the secret is the
   right one. `webhook_secret_missing` means that step 3 is not done.
5. Send a test from the service and read the run with `runs_list`.
   `event_target_run_now` starts the job with no `trigger`, so it does not test
   a delivery.

The job gets its saved `input` plus `input.trigger`:

```json
{
  "kind": "webhook",
  "id": "evt_1Pabc",
  "event": "invoice.paid",
  "content_type": "application/json",
  "body": { "id": "evt_1Pabc", "type": "invoice.paid", "data": {} }
}
```

`body` is the parsed JSON for Stripe, for Standard Webhooks and for a JSON
content type, and the text as sent for any other: read a form with
`new URLSearchParams(trigger.body)`. `id` is the sender's delivery id. `event`
is Stripe's `type`, GitHub's `X-GitHub-Event`, the type of the Slack event or
the `type` of a Standard Webhooks body, and `null` without a signature. `content_type` is `null` when
the sender names none. For a sender with no signature, make one job for each
kind of event.

What to know before you rely on it:

- The answer is `202 {"accepted": true}` as soon as the run is saved. The
  service never gets the job's result. When it needs an answer in the same
  request, let a function
  [write the answer](#write-the-answer-to-a-webhook).
- Stripe and Standard Webhooks senders send a delivery again when they get no
  `2xx` answer. GitHub does not: a person or a script must send it again, so
  add a schedule that reads what was missed. The same `id` starts no second
  run.
- GitHub signs the body only, not the event name or the delivery id. So the
  same body starts one run, also under a new `id`, and `event` is a hint: read
  the facts from the body.
- Without a signature, Uru takes `id` from the `webhook-id` or
  `idempotency-key` header, or makes a new one each time.
- Deliveries can come late or out of order. For money or access, use the body
  as a sign that something changed, and read the current state from the
  service's API.
- The run acts as the Gem, as a scheduled job does. It has no viewer: find the
  customer from the body, never from `uru.viewer`.
- The body and the input together stay within 64 KB. A larger delivery gets
  `413`.
- Each delivery counts in `limits.runsPerHour` (120 when `uru.json` names
  none). Over that limit the service still gets `202`: Uru keeps the delivery
  and starts the run when its turn comes, up to 24 hours later. The same
  delivery sent again waits only once. Gem health shows how many starts wait.
  Up to 1,000 deliveries wait for one address, and the last one within 12
  hours. A delivery that does not fit gets `429`, and so does a service that
  sends more than 300 requests a minute. Set `runsPerHour` for the busiest
  hour.
- A wrong signature gets `401`. A paused job, a Gem in the Trash or an unknown
  address gets `404`. A signing secret with no saved value, or a Stripe, Slack
  or GitHub key shorter than 16 characters, gets `503`.
- A Publish that removes `signature` from an active webhook pauses it. Set it
  to `active` again only when an unsigned sender is what you want.

### Write the answer to a webhook

Slack asks a new address to send back a `challenge`, a Slack command shows the
text of the answer, and WhatsApp checks an address with a `GET`. Name a
[server function](authoring.md#sdk-3-core-server-functions-and-the-test-fake)
of the Gem in `answer`. This works like "Respond to Webhook" in n8n or a
Vercel route that answers first and works after.

```json
"webhook": { "signature": "slack", "secret": "SLACK_SIGNING_SECRET", "answer": "slackAnswer" }
```

```ts
slackAnswer: defineFn({
  mcp: false,
  readsOnly: true,
  run: async (_uru, input: any, caller) => {
    if (caller.kind !== "gem") throw fnError("server_function_not_allowed", "Only for the webhook.");
    const body = input.trigger?.body;
    if (body?.type === "url_verification") return { body: body.challenge, startJob: false };
    return { body: "" };
  },
}),
```

- List the function in `capabilities.server_functions`, with no `input` schema
  or one that accepts `{ method, query, trigger }`. Check `caller.kind`: only
  a webhook, a job and the Gem's own server code call it as `gem`.
- The function gives `{ status?, contentType?, body?, startJob? }`. `status` is
  200 when you leave it out, and may be 200 to 299 or 400 to 599. `contentType`
  is `text/plain`, `application/json` (the standard for a `body` that is not
  text) or `text/xml`. An answer holds up to 64 KB.
- Uru checks the signature first. The job starts a few seconds after the
  answer. `startJob: false` starts none.
- Keep the function small: Slack waits 3 seconds, and Uru waits 10. When it
  fails or gives another shape, the service gets `502` and no job starts.
- A delivery that the service sends again calls the function again, but the
  job runs once.
- A `GET` to the address calls the function with `method: "GET"`, the `query`
  and `trigger: null`. It never starts the job, and nobody signs it. For
  WhatsApp, compare `query["hub.verify_token"]` with a secret and give back
  `query["hub.challenge"]`. Without `answer`, a `GET` gets `404`.
  A `GET` has no signature, so an address answers at most 30 of them a minute.
