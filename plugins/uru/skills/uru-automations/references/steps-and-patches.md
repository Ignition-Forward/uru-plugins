# Steps and patches

The shapes that a graph and a patch must match. A patch that does not match
them is refused. Read this before you write or check a patch.

## Contents

- [The graph](#the-graph)
- [Trigger slots](#trigger-slots)
- [Agent step](#agent-step)
- [Human Approval, Decision and the other steps](#human-approval-decision-and-the-other-steps)
- [Run a step once for each item](#run-a-step-once-for-each-item)
- [Gem job and Tool steps](#gem-job-and-tool-steps)
- [Use data from an earlier step](#use-data-from-an-earlier-step)
- [Named answers of a step](#named-answers-of-a-step)
- [Patch ops](#patch-ops)
- [What you cannot fill in](#what-you-cannot-fill-in)
- [Check a patch before you apply it](#check-a-patch-before-you-apply-it)

## The graph

A workflow is a directed graph of `nodes` and `edges`. A patch
may add exactly six node types and no others: `trigger`, `agent`, `gem_job`,
`tool`, `human_approval` and `decision`.

- An edge never points into a trigger. Keep the graph readable, with no cycle
  and no edge from a step to itself.
- An edge that leaves a Decision has a `sourceHandle`: the id of one of its
  branches. From a Human Approval it is `approved` or `rejected`. From a Gem
  job step or a Tool step it is `success` or `failed`.
- Edges set the order of the steps. They do not carry data.
- Several edges that leave one step, or one `sourceHandle` of a step, start
  those steps at the same time.
- A step with several edges into it waits until every step before it ended. It
  runs when at least one of them ran. So a step after three steps waits for all
  three, and a step after two branches of a Decision runs after the branch that
  was taken. A reference to a step that did not run is empty text.
- When one step fails, Uru stops the steps that run beside it, and the run
  fails.
- A Human Approval is asked when no other step can run, and no step runs while
  it waits.
- Connect every step to the trigger or to another step.
- A workflow that still holds a `conditional`, `loop`, `parallel` or `merge`
  step cannot run or be saved. Replace them all and connect their neighbours in
  one patch: a Decision, `data.each_item`, or edges to the steps themselves.

## Trigger slots

A workflow has one trigger node. Every trigger is a slot in its
`data.triggers` array, never a `triggerType` or `config` directly on `data`:

`{ "id": "slot-N", "name": "…", "triggerType": "schedule" | "webhook" |
"app_event" | "platform_event", "config": { … } }`

`name` is optional. When you add a slot to a trigger node that has some, send
the complete array with the existing slots in it.

Find a slot's settings with `automation_query` `op: triggers_discover` and its
connection with `op: connections_list`. An app event slot needs `app_name`,
`connection_id` and `trigger_name`, with its options in `trigger_config`. A
platform event slot needs `event_type`, and can have the `filter_rules` that
the event supports.

## Agent step

| Fact | Where it is | Patch op |
| --- | --- | --- |
| Task | `data.config.task_text` | `set_task_text` |
| Skills | `data.config.skill_ids`: Library skill resource ids, put before the task | `attach_skills`, `detach_skills` |
| Values that a skill asks for | `data.config.skill_inputs`: an object with each skill's id as key, and in it a text value for each input name | `update_node` |
| Files | `data.config.file_ids`: Library file resource ids | `attach_files`, `detach_files` |
| Agent | `data.config.persona_id`: one at most | `set_persona` |
| Tools | `data.tool_rules`: `{ "mode": "all" \| "except" \| "only", "picks": [ … ] }` | `set_tool_rules` |
| Which account of an app | `data.tool_accounts` | `set_step_account` |
| Once for each item in a list | `data.each_item` | `update_node` |
| Limits | `data.limits`: `timeoutSeconds`, `disallowWriteActions`, `maxToolCalls` | `set_step_limits` |

- Each fact has one key, the key in this table. A patch that sends another key
  is refused with the key to write.
- Every new Agent step needs a task or a skill.
- Find skill and file ids with a Library search. Take an Agent's id from the
  Agent tools or a Library search.
- With `set_tool_rules`, `rules` is the simple form (see "Each step's tools"
  in the main skill). A `picks` entry is `{ "namespace": "platform",
  "subtools": [ "dataset_query" ] }`; `platform` is the Uru tools, and with no
  `subtools` it is the whole namespace. Mode `all` has no picks. On a step with an
  Agent, `only` also leaves out the Gem tools. Never put a
  dotted tool path or a label from the screen in `namespace`.
- `data.limits` is for Agent steps only. There is no `guardrail` step. A step
  with no `timeoutSeconds` stops after 3600 seconds.

## Human Approval, Decision and the other steps

**Human Approval**: `data.message` is the question the person reads. It can
hold references to earlier steps. `data.recipientType` is `self` (the person
who started the run) or `member` with a `recipientUserId`. `data.notify` is
optional: `{ "provider": "none" | "email" | "slack" }`. Email needs a
`connection_id` and `"app_name": "gmail" | "outlook"`: without it, Uru sends
through Gmail. Slack needs a `connection_id` and a `channel_id`.

**Decision**: `data.branches` holds two or more `{ "id", "label",
"description", "isDefault" }`. Exactly one has `"isDefault": true`; the run
takes it when nothing else matches.

- `"mode": "basic"` compares fields. `data.basicConfig.rules` holds
  `{ "branchId", "conditions": [ … ], "combineOperation": "and" | "or" }`.
- `"mode": "agentic"` lets an AI choose. `data.agenticConfig.inputFields`
  holds one or more `{ "label", "expression" }`, where each `expression` is one
  reference to an earlier step. `customPrompt` holds the instructions. The
  `description` of each branch tells the AI when to take it.

A condition is `{ "field": "{{nodes.NODE_ID.output.FIELD}}", "operator", "dataType",
"value" }`:

| `dataType` | `operator` |
| --- | --- |
| `string` | `equals`, `notEquals`, `contains`, `notContains`, `startsWith`, `endsWith`, `regex`, `isEmpty`, `isNotEmpty` |
| `number` | `equals`, `notEquals`, `greaterThan`, `greaterThanOrEqual`, `lessThan`, `lessThanOrEqual` |
| `boolean` | `isTrue`, `isFalse` |
| `array` | `contains`, `notContains`, `lengthEquals`, `lengthGreaterThan`, `lengthLessThan`, `isEmpty`, `isNotEmpty` |
| `object` | `hasKey`, `notHasKey`, `isEmpty`, `isNotEmpty` |
| `datetime` | `equals`, `notEquals`, `after`, `before` |

An operator that is not in the row of its `dataType` never matches.

## Run a step once for each item

`data.each_item` on an Agent step runs the step once for each item of a list:

`{ "list": "{{nodes.NODE_ID.output.clients}}", "at_once": 5, "max_items": 50,
"on_failure": "carry_on" }`

- `list` is one reference to an earlier step's answer. Declare that answer in
  the earlier step's `data.outputs` with type `json`, and ask for a list in its
  task. Only `list` is required.
- `at_once` is how many items run together, from 1 to 10. `max_items` is the
  most items of the list that run, from 1 to 200; the rest are left out.
- `on_failure` is `carry_on` (the other items still run) or `stop` (the run
  fails at the first item that fails). When every item fails, the run fails.
- In the task, `{{nodes.item.output}}` is the item that this turn works on, and
  `{{nodes.item.output.FIELD}}` is one field of it. When the task does not name
  the item, Uru puts it below the task.
- A later step gets every answer in list order. `{{nodes.NODE_ID.output.FIELD}}`
  is a list of `{ "item", "FIELD" }`, and an item that failed is
  `{ "item", "error" }`. A step with no declared answers gives a list of
  `{ "item", "answer" }` as `{{nodes.NODE_ID.output}}`.
- An empty list runs nothing, and the workflow goes on.
- Each item is one AI turn and uses AI credit. Say so for a long list.
- `"each_item": null` makes the step run once again. A trigger set to Many
  cannot start a workflow with such a step.

## Gem job and Tool steps

These two steps run with no Agent and no AI. Use a Gem job step (`gem_job`) to
start one job of a published Gem. Use a Tool step (`tool`) for one action of one
connected app when each value is typed or comes from an earlier step. When
something must be read, judged or written, use an Agent step.

Not every workspace has these steps yet. If the patch is refused because they
are not available, use an Agent step.

| Step | Where it is | Value |
| --- | --- | --- |
| Gem job | `data.config` | `{ "gem_id", "job", "input": { … }, "wait": true, "wait_seconds": 3600 }` |
| Tool | `data.tool_rules` | `{ "mode": "only", "picks": [ { "namespace": "gmail", "subtools": [ "GMAIL_SEND_EMAIL" ] } ] }`: exactly one action |
| Tool | `data.config` | `{ "arguments": { … } }` |

- Find a Gem's jobs and their input with `api_describe` of `gem_query`. Find an
  action's arguments in its tool schema.
- Name the account of a Tool step in the same patch, after its `add_node`:
  `set_step_account` `{ "node_id", "app": "gmail", "account": "Gmail - work" }`.
  `data` cannot carry a connection id. A wrong `app` or name is refused with
  the ones to pick from.
- Give each step a `data.name`. Put them in the main line or after a Decision
  or a Human Approval.
- A value can be a reference. A value that is only one reference keeps its
  type, such as a list or a number.
- `wait_seconds` is 86400 at most. With `"wait": false` the workflow goes on
  when the job has started, and no later step can read its result.
- `connect` from one of these steps needs a `sourceHandle`: `success` or `failed`.
- The result of an app that runs over MCP has its fields in `structuredContent`:
  `{{nodes.NODE_ID.output.result.structuredContent.notes.0}}`. Run the step once
  and read `controlSteps` to see the real fields.
- Later steps read `{{nodes.NODE_ID.output.result}}`. On the `failed` path they
  read `{{nodes.NODE_ID.output.error}}`. With no edge from `failed`, a failure
  stops the run and shows its reason.
- A result above 64 KB fails the step. Then the job must save its data in a
  Dataset or a file and return a short answer.
- The step shows no approval card. Put a Human Approval step before an action
  that a person must check first.
- You can add these steps and change their values. Only a person can change the
  action or the account of a Tool step that is there, or remove it: ask them to
  do it in the workflow builder.

## Use data from an earlier step

Write `{{nodes.NODE_ID.output.FIELD}}` in a task, an approval message or a condition,
with the step's own id and the field name.

- `{{nodes.NODE_ID.output}}` is the whole answer of a step.
- `{{nodes.NODE_ID.output.FIELD}}` is one named answer that the step declares.
- `{{nodes.trigger.output}}` is what started the run, whichever trigger it was.

A reference must name a step that runs before this one, and a field that this
step declares, or `output`. A wrong reference fails the step in a run.

## Named answers of a step

An Agent step can declare its answers in `data.outputs`, with `add_node` or
`update_node`: `{ "name", "type": "string" | "number" | "boolean" | "json",
"description" }`. The step then ends its answer with those fields, and Uru
checks them. A missing or wrong field fails the step with a sentence that
names it. Declare a field when a Decision or a later step reads
one exact value.

## Patch ops

A patch is an ordered list of ops: `add_node`, `remove_node`, `update_node`,
`connect`, `disconnect`, `set_persona`, `set_task_text`, `attach_skills`,
`detach_skills`, `attach_files`, `detach_files`, `set_tool_rules`,
`set_step_limits`, `set_step_account`, `set_trigger` and `layout`.

Each op is `{ "op", "payload" }`. The payloads:

- `add_node`: `id`, `type`, `position`, `data`. You choose the `id`.
- `update_node`: `id`, `data`. `remove_node`: `id`.
- `connect`: `source`, `target`, and `sourceHandle` when the step has branches.
  `disconnect`: the edge's `id`, or its `source` and `target`.
- `layout`: `positions`, an object with each step's id and its `{ "x", "y" }`.
- Every other op: `node_id` and the fact it sets.
- Do not use `set_trigger`: it writes `triggerType` and `config` on `data`, not
  in a slot. Use `update_node` with `data.triggers`, or the `trigger_create`,
  `trigger_update` and `trigger_delete` operations of `automation_author`.

Rules:

- Always send the `base_version` you read. A patch without one is refused.
- On an Agent step, `update_node` replaces each key you send in `data.config`
  and `data.limits`, and keeps the others. `"limits": null` removes all the
  limits. Any other `data` field you send, and the whole `config` of any other
  step, replaces that field. `data.triggers` is the exception: slots merge by
  `id`, so a slot that you leave out stays. Remove one with
  `op: trigger_delete`.
- Change a step with `update_node`. Never remove a step and add it again with
  the same id: that patch is refused.
- Order the ops by what depends on what. Put `layout` last.

## What you cannot fill in

Sometimes a value is not there after you looked: a connection, a channel, a
label, a folder or a Dataset.

- Never invent an id.
- In text, such as a task, leave a clear placeholder, for example
  `[CHOOSE: the Slack channel for the report]`.
- Leave an id field out. An Agent, a skill, a file, a connection and an
  account take only a real id from a tool.
- Do not turn the workflow on while a placeholder is in it.
- In your answer, name every gap, the step it is in, and what the person must
  do to close it. A workflow that looks finished but cannot run costs the
  person more than one that says what is missing.

## Check a patch before you apply it

- It is for the workflow you mean, with the `base_version` you read.
- Every node type is one of the ten.
- `data.triggers` still holds the triggers that were there.
- Every new Agent step has a task or a skill, and one Agent at most.
- Every id came from a tool answer.
- Every edge from a Decision has the id of a real branch.
- Every reference names an earlier step and a field that it declares, or
  `output`.
- It is the smallest patch that does the job.
