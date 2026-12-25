# Steps and patches

The shapes that a graph and a patch must match. A patch that does not match
them is refused. Read this before you write or check a patch.

## Contents

- [The graph](#the-graph)
- [Trigger slots](#trigger-slots)
- [Agent step](#agent-step)
- [Human Approval, Decision and the other steps](#human-approval-decision-and-the-other-steps)
- [Use data from an earlier step](#use-data-from-an-earlier-step)
- [Named answers of a step](#named-answers-of-a-step)
- [Patch ops](#patch-ops)
- [What you cannot fill in](#what-you-cannot-fill-in)
- [Check a patch before you apply it](#check-a-patch-before-you-apply-it)

## The graph

A workflow is a directed graph of `nodes` and `edges`. A patch
may add exactly eight node types and no others: `trigger`, `agent`,
`human_approval`, `decision`, `conditional`, `loop`, `parallel` and `merge`.
`tool`, `action`, `start`, `end` and `code` are not node types: an Agent step
runs the tools, and there is no step of their own for them.

- An edge never points into a trigger. Keep the graph readable, with no cycle
  and no edge from a step to itself.
- An edge that leaves a Decision has a `sourceHandle`: the id of one of its
  branches. From a Condition it is `true` or `false`. From a Human Approval it
  is `approved` or `rejected`.
- Edges set the order of the steps. They do not carry data.
- A step has one incoming edge at most, except the Merge of a Parallel, which
  has one from each branch step. After a Decision, a Condition or a
  Human Approval, each branch keeps its own steps to the end: branches cannot
  meet again at one step or at a Merge. An Agent step has one outgoing edge at
  most. A graph that breaks these rules can save, but it cannot run.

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

**Condition**: `data.conditions` and `data.combineOperation`, with the same
conditions as a Decision.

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

**Loop**: `data.bodyNodeIds` (the Agent steps it repeats) and
`data.maxIterations`, a whole number from 1 to 1000. Both are required.
`data.arrayPath` is a reference to a list from an earlier step. It only sets how
many times the loop runs, once for each item. The steps do not receive the
current item, so the task must say how to find the next one.

**Parallel**: `data.nodeIds` names the Agent step of each branch, one step each.
Pair it with one **Merge**: draw an edge from each branch step to the Merge, and
none from the Parallel to the Merge. A workflow can hold one Parallel and one
Merge. Steps can come before the Parallel and after the Merge. A second step
inside a branch fails the run. A step after the Merge can read each branch the
Merge waits for, and the joined result as `{{nodes.MERGE_ID.output.merged}}`.

## Use data from an earlier step

Write `{{nodes.NODE_ID.output.FIELD}}` in a task, an approval message or a condition,
with the step's own id and the field name.

- `{{nodes.NODE_ID.output}}` is the whole answer of a step.
- `{{nodes.NODE_ID.output.FIELD}}` is one named answer that the step declares.
- `{{nodes.trigger.output}}` is what started the run, whichever trigger it was.

A reference must name a step that runs before this one, and a field that this
step declares, or `output`. A wrong reference fails the step in a run. In a Condition it does not
fail: the value is empty, and the run usually takes `false`.

## Named answers of a step

An Agent step can declare its answers in `data.outputs`, with `add_node` or
`update_node`: `{ "name", "type": "string" | "number" | "boolean" | "json",
"description" }`. The step then ends its answer with those fields, and Uru
checks them. A missing or wrong field fails the step with a sentence that
names it. Declare a field when a Decision, a Condition or a later step reads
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
- Every node type is one of the eight.
- `data.triggers` still holds the triggers that were there.
- Every new Agent step has a task or a skill, and one Agent at most.
- Every id came from a tool answer.
- Every edge from a Decision has the id of a real branch.
- Every reference names an earlier step and a field that it declares, or
  `output`.
- It is the smallest patch that does the job.
