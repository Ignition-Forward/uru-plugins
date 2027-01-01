# Runs and failed steps

## Run history

| Status | Screen | Meaning |
| --- | --- | --- |
| `queued` | Queued | The run waits to start. |
| `running` | Running | Steps run now. |
| `requires_action` | Waiting for approval, or Needs input in a list | A Human Approval step waits for a person. |
| `completed` | Succeeded, or Completed with problems | The run ended. "Completed with problems" means a step had tool warnings. |
| `failed` | Failed, or Waiting on you | A step or a check failed. "Waiting on you" means a step asked the person a question. |
| `interrupted` | Stopped | A person or Uru stopped the run. |

Read runs with `automation_query`:

- `op: runs_list` lists runs of Workflows you can open in this workspace, newest first.
  Use `limit: 1` for the latest run. Each row names the Workflow and gives its ID.
  Send `automation_id`, `item_id` or `path` for one Workflow.
  Pass `nextCursor` as `cursor` to get the next page.
- `op: run_get` reads one run and each step: `nodeExecutions` has the Agent
  steps, and `controlSteps` the other steps, with their result or reason.
- `op: run_debug` reads one run, each step and the recent log lines. Start
  here for a failed run.
- `op: run_logs` and `op: run_timeline` read the log lines and the order of
  events.
- `op: node_thread_get` reads the real chat thread of one step: its messages
  and tool calls. Pass `run_id` and `node_id`.
- `op: node_thread_file_read` reads one file that a step wrote.

When runs stop with no failed run, read the workflow with `op: get`. A trigger
in its `triggers` with `loop_stopped_at` was stopped by the loop guard:
runs of the workflow kept changing the data that starts it, so Uru did not
start the next run. The workflow page shows "Loop stopped". Change the data or
the trigger, or raise the Loop stop limit in the workflow's Settings. The next
run that starts clears it.

Loop stop takes 1 to 25 runs in a row (`chain_depth`), or No limit
(`chain_depth: 0`) when a person wants the workflow to start itself on
purpose. With No limit the workflow can run forever and spend credits until
someone stops it, so set it only when the person asks for it. `null` gives
back the default 10.

## Why a step fails

| What you see | What it means |
| --- | --- |
| The run reads **Waiting on you** and the step asks a question | The step wrote a `NEEDS_A_PERSON:` line. Only the person answers, on the run page or the Home item. The answer starts a new run. |
| The step wrote a `COULD_NOT_FINISH:` line | The step said why it could not do the task, as `COULD_NOT_FINISH: <kind>: <reason>`. The kind is one of `missing_tool`, `missing_connection`, `no_access`, `no_input`, `unclear_step`, `tool_failed` or `other`, and the step reading carries it as `couldNotFinishKind`. Fix what the kind names: add the tool to the step's tools, connect the account, give the account access, check the data that comes into the step, or make the step's instructions clear. When the step's tool list refused a tool, the reason also names that tool. |
| Every Uru tool call of the step failed, was refused, or has an unknown result | The step fails as could not finish. |
| A tool warning with reason `not_allowed` | A rule refused the call. Error code `tool_not_allowed`: the tool is not in the step's tool list, so add it there. |
| A tool warning with reason `tool_error` or `unknown_outcome` | The tool failed, or its result is not known. Check the result before you try again. |
| `automation_node_output_invalid` | The step's answer did not fill its output fields: a field is missing or has the wrong type or value. Make the step's instructions or its output field descriptions clearer. After 3 runs in a row fail this way, Uru pauses the workflow; turn it on again after the fix. |
| `step_tool_unavailable` | The step names a tool that the person the workflow runs as cannot use, usually because its app is not connected. Reconnect the app in Integrations, or pick another tool in the step. When the message says the app was saved under an old name, remove its pick and add the app again: a reconnect does not help. Turning a workflow on is refused with the same code while a step names such a tool. After 3 runs in a row fail this way, Uru pauses the workflow; turn it on again after the fix. |
| `step_skill_unavailable` | The person the workflow runs as cannot use a skill that the step names. Share the skill with them, or remove it from the step. |
| The step reads **This step ran without some of its items** | The step's saved files, Gems and Datasets are suggestions, not limits. The person the workflow runs as could not open one, or it is not a Library item, so the step ran without it. The note names the item by its type and place, not by its name. Share the item with that person, or pick it again in the step. The note also names a tool that the step names but that only another account has than the one the step uses for that app. The step never uses that other account. Pick the other account in the step, or pick the tool of the account it uses. |
| The workflow stopped because a connected account did not work | Ask the owner to reconnect the account in Integrations. Then run `automation_author` `op: connection_resume` (`workflows.connection_resume`): it checks the account again and starts the workflow. |
| `automation_connection_rebind_required` | The workflow has a new owner. The new owner must pick their own connection in the builder. |

## Fix a failed step

1. Read the run with `op: run_debug`. Find the failed step and its reason.
2. Read that step's thread with `op: node_thread_get`. Find the first tool
   call or message that went wrong.
3. Find the cause:
   - The task text is not clear, or it asks for data that the trigger does
     not send: change the task text.
   - A tool was not allowed: ask the person to add the tool to the step's
     tools (**Only these**), take it out of **All except**, or choose **All
     tools**, in the Workflow builder. If a rule took the tool away, tell the
     person which rule.
   - A connection is missing or belongs to another person: the person the
     workflow runs as must connect or pick their own.
   - A skill or file is missing or not shared: attach one that the owner can
     open.
   - The step asked a question: the person answers it on the run page.
4. Read the workflow with `op: get`, patch only that step, and check with
   `op: validate`.
5. Ask the person before a new run. A test run acts for real.
6. Read the new run with `op: run_debug`. Say what changed and what you
   checked.

If an Uru tool or a guide blocked you, report it with `uru-friction`.
