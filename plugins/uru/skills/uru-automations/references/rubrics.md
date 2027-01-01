# Rubrics and grades

A rubric is a Library item with the criteria that a good run meets. When a
workflow has a rubric, an AI grades its finished runs against it. A grade is a
report: a low grade never stops or changes a run. One rubric can grade more
than one workflow, so a change to it changes the grades of all of them.

## Read

- `automation_query` `op: rubrics_list` lists the rubrics of the person, or of
  one workflow. `op: rubric_get` reads one with its criteria.
- `op: evaluations_list` and `op: score_history` show the grades of a
  workflow. `op: evaluation_get` reads one grade with the evidence for each
  criterion.

## Write a rubric

1. Read what the workflow does and, if it ran, two or three of its runs.
2. Propose the criteria to the person before you save. Each criterion has a
   `name`, a `description` and a `weight` from 1 to 100. `scale_max` is the top
   score, from 2 to 10. `levels` says in plain words what each score looks
   like: `{ "level", "description" }`.
3. Write criteria that a reader can check from the run itself. Three to six
   clear criteria are better than ten that overlap.
4. Save with `automation_author` `op: rubric_create`: a `name` and the
   `criteria`.
5. Attach it with `op: rubric_assign`: the workflow by `item_id` or `path` (this
   op refuses `automation_id`), and from the answer of the create or of `op: rubric_get` the rubric's `id` as `rubric_id`, its
   `revision.id` as `rubric_revision_id` and its `state_version` as
   `expected_rubric_state_version`.

## Change a rubric

Read it with `op: rubric_get`. Send the `rubric_id`, the `name` (required, also
when it does not change) and the complete `criteria` with `op: rubric_update`, with the `current_revision_number` you read as
`expected_revision_number` and the `state_version` as
`expected_state_version`. The save makes a new version and moves
every workflow the person can edit to it. The answer lists, in
`graded_automations`, the version that grades each workflow now: tell the
person when one still uses an older version.

`op: rubric_unassign` takes a rubric off one workflow. Name the workflow by
`item_id` or `path`, and send `expected_rubric_state_version` and
`expected_assignment_version`. `op: rubric_archive` and
`op: rubric_delete` are for the whole rubric: send `rubric_id` and
`expected_state_version`, and a `reason` to archive. Use them only when the person
asks. Past grades stay.

`op: rubric_grader_set` changes how a rubric grades one workflow. Name the
workflow by `item_id` or `path`, send the `rubric_id`, and send only what
changes: `model_id`, `thinking_level`, `speed` or `pass_mark` (how many checks a
run must pass). `null` puts back the default.

## Grade a run

`automation_execute` `op: evaluation_start` with the workflow, the `rubric_id`
and a finished `run_id` grades one run. It costs AI credits, so do not grade
again unless the person asks.

To explain a grade, read it with `op: evaluation_get`, then read the steps
with `op: run_get` and `op: node_thread_get`. Then say whether the workflow or
the rubric should change.
