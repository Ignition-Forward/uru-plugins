# Triggers and schedules

## Triggers and schedules

A run starts in one of these ways:

- A person or a chat turn starts it: `automation_execute` `op: start`, or
  the workflow page.
- A schedule.
- A webhook: an outside service sends a request to the workflow's URL. When a
  Gem must get the exact data, use a Gem job with `webhook` (`uru-gems`).
- An app event: an event in a connected app, such as a new email.
- A platform event: an event in Uru, such as a changed Dataset row.

In a Trigger step slot (`triggerType`) and in the trigger ops (`type`),
these kinds are `schedule`, `webhook`, `app_event` and `platform_event`.

Rules:

- One Trigger step holds every trigger of the workflow. When you add a
  trigger, keep the triggers that are there.
- Take a trigger's settings from `automation_query` `op: triggers_discover`
  and the connection from `op: connections_list`. Do not write a trigger's
  settings from memory.
- Triggers start runs only while the workflow is active.
- Read `op: triggers_list` after a change. It shows each trigger and its
  state.
- A new webhook URL turns on only in the app, because it needs the person's
  password. After that, `automation_execute` `op: webhook_test_delivery`
  sends a signed test and starts a test run of the saved workflow.
- The `start` op needs `mode`: `test` or `real`. Run history marks a test
  run as Test and a real run as Run now. Only the label differs: both modes
  run every step for real. A test run can send, write and spend like a real
  run.

A Gem has its own jobs, with their own schedules. To choose between a Gem job
and a workflow, read "Scheduled jobs" in the `references/triggers.md` file of
`uru-gems`. Do not make a workflow only to do a Gem's own work at set times.
