# Workspace tables in a Gem

## Contents

- [Workspace tables](#workspace-tables)
- [Change a table](#change-a-table)
- [Live updates](#live-updates)
- [Row rules on the Gem page](#row-rules-on-the-gem-page)
- [Declare tables in uru.json](#declare-tables-in-urujson)
- [Test data in a preview](#test-data-in-a-preview)
- [Row rules on Dataset bindings](#row-rules-on-dataset-bindings)

## Workspace tables

A workspace table is a typed table of the Gem's workspace: the same table an
Agent makes with `workspace_tables` and reads with `workspace_tables_query`.
Declare `"workspaceTables": "read"` or `"write"` in `uru.json`, then call
`uru.tables` from server code. No SQL text is sent: a call names the table, the
columns, the conditions and the order.

```ts
const uru = createUruServerContext(env, { request });
const { rows } = await uru.tables.read({
  table: 'orders',
  where: [{ column: 'status', op: 'eq', value: 'open' }],
  orderBy: [{ column: 'created_at', direction: 'desc' }],
  limit: 20,
});
await uru.tables.write({
  table: 'orders',
  op: 'update',
  set: { status: 'closed' },
  where: [{ column: 'id', op: 'eq', value: orderId }],
});
```

- Who the call runs as: the person viewing the Gem, when that person is a
  member of the Gem's workspace (pass the inbound `Request`). A job, or a
  context from `createUruGemContext`, runs as the Gem itself. A Share
  recipient, a public-link visitor and a call with no viewer proof are refused
  (401 or 403). A call never runs as the Gem's owner.
- Row rules: a Gem reaches a table only through a row rule that names the
  Gem. A table with no rule for the Gem gives `workspace_table_refused` or no
  rows. A workspace owner or admin sets one rule per Gem and table with the
  `set_row_rule` table change (`remove_row_rule` takes it away):
  - `all_rows`: every row, for every viewer of the Gem and for the Gem itself.
  - `own_rows` with a `column`: the rows whose column holds the viewer's Uru
    user id (a person field, or `created_by`).
  - `field_matches` with a `column` and a `viewerAttribute` (`user_id` or
    `email`): the rows whose column equals that fact of the viewer. `email` is
    the confirmed sign-in email and compares in lower case. `gem_role` is
    refused until people with a Gem role can use tables through a Gem.
  The database applies the rule to every read and write, whatever conditions
  the call sends, and refuses a write that would put a row outside the rule.
  A call as the Gem itself has no person, so only `all_rows` opens a table to
  it. Uru adds an index on each column that a rule compares, so a read under
  a rule does not scan the whole table. The rule column must be a text or uuid column, and it cannot be retired
  while a rule uses it.
- The check before Publish reads these rules. An `all_rows` rule on a Gem
  that people outside the workspace can open (an open link, another
  workspace or the organization, or a named person who is not a member) is
  GS-C7, a critical finding: code that calls as the Gem can show every row to
  them. Use `own_rows` or `field_matches`, or share the Gem only with members
  of the workspace. A Gem that declares `workspaceTables` with no rule that
  names it is GS-W8, a warning. The `set_row_rule` change checks the same
  thing when it adds an `all_rows` rule to a Gem that is already Published to
  people outside the workspace: the `workspace_tables` change answer carries
  the GS-C7 words in `warning`, and the change is refused while the GS-C7
  switch is on.
- Viewer roles do not grant table calls. Only full access (owner, editor, or a
  viewer of a Gem with no roles) or a call as the Gem passes; others get
  `role_refused`.
- Limits: a read returns at most 1000 rows (100 by default); an insert takes
  at most 100 rows; an update or delete needs at least one condition and
  changes at most 1000 rows. When more rows match, it saves nothing and fails
  with `workspace_table_too_many_rows` (422): narrow the condition or change
  the rows in parts. A workspace takes at most 20 table calls a second across
  Uru (`workspace_tables_rate_limited`, 429, with a retry time) and 4 at once
  (`workspace_tables_busy`, 429). When Uru cannot check the call count, the
  call fails with `workspace_tables_limit_unavailable` (503): try again. All
  published limits (tables, fields, rows, calls per second, time limits) are
  numbers at `GET /api/platform/workspace-tables/limits`.
- Pages: a read answers `{ rows, next }`. Send `next` as `after`, with the
  same `table`, `where` and `orderBy`, to read the rows after the page; `next`
  is null on the last page. Rows come in the `orderBy` order and then by `id`,
  so no row is skipped or read twice, past 1000 rows too. A `next` from
  another read fails with `workspace_table_bad_cursor` (422). Row rules apply
  on every page.
- Totals: `uru.tables.aggregate` counts, sums and groups rows in the database,
  so a report does not read every row into Gem code. Row rules decide which
  rows count.

  ```ts
  const { groups, truncated } = await uru.tables.aggregate({
    table: 'orders',
    where: [{ column: 'status', op: 'eq', value: 'paid' }],
    groupBy: ['region'],
    aggregates: { orders: { op: 'count' }, revenue: { op: 'sum', column: 'amount' } },
    orderBy: [{ column: 'revenue', direction: 'desc' }],
  });
  // groups: [{ region: 'north', orders: 14, revenue: 1200 }, ...]
  ```

  The totals are `count` (rows, or values of `column`), `count_distinct`,
  `sum`, `avg`, `min` and `max`. Every total except a row `count` names a
  `column`, and formula, lookup and rollup fields count too. `count`,
  `count_distinct`, `sum` and `avg` answer numbers; `min` and `max` answer
  the column's value. At most 5 `groupBy` columns and 10 totals; with no
  `groupBy` the answer is one group. `orderBy` names a `groupBy` column or a
  total. At most 1000 groups (100 by default); `truncated` is true when more
  matched. A sum of a text column fails with `workspace_table_bad_type` (422),
  and a formula that cannot compute for a counted row fails the call with
  `workspace_table_formula_failed` (422), so a total is never wrong.
- Linked rows: `with` reads a relation field as the linked rows in place of
  their ids, one level deep:
  `uru.tables.read({ table: 'orders', with: { customer: { columns: ['name', 'email'] } } })`.
  Each linked row has its `id` and the named columns (every field when
  `columns` is left out). Row rules apply to the linked rows, so the Gem needs
  a rule on both tables. A relation or lookup of a linked row reads as empty.
  At most 3 relation fields, and 1000 linked rows for each in one read
  (`workspace_table_too_many_linked_rows`: read a smaller page). A key that is
  not a relation field fails with `workspace_table_not_relation`.
- To save rows of one or more tables together, call `uru.tables.batch({
  batchKey, steps })` (needs `"write"`). A step inserts rows, or changes or
  deletes one row by `id` with the `row_version` you read (`expected`). All
  steps save, or none: when a row changed after you read it, the call fails
  with `workspace_table_row_changed` (409) and names the step, the row and its
  version now. Read again and send a new `batchKey`. A retry with the same
  `batchKey` and steps within 24 hours returns the first result
  (`replayed: true`) and saves nothing again; the same key with other steps
  fails with `workspace_table_batch_key_reused`. At most 100 steps and 1000
  rows. A table made before row versions refuses a change or delete in a batch
  (`workspace_table_not_versioned`).
- Rows can hold the Uru user ids of their writers (`created_by`). Keep them
  out of what visitors see. Uru sets `created_by`, `created_at` and
  `row_version` on each write, and an update cannot change `id`; a write that
  names them fails with `workspace_table_system_column`.
- Errors (`code`): `workspace_tables_not_declared`, `workspace_tables_read_only`
  (a write from a `"read"` Version), `workspace_table_not_found`,
  `workspace_table_refused` (a row rule refused), `workspace_table_duplicate`,
  `workspace_tables_busy` (429), `workspace_tables_rate_limited` (429: more
  than 20 table calls in one second for the workspace; wait
  `details.retryAfterSeconds`, or send the changes as one batch),
  `workspace_tables_not_placed` (the workspace
  has no tables yet). Outside a Gem: `workspace_table_is_dataset` (403: the
  table holds a moved Dataset; read and change it with the Dataset tools),
  `workspace_member_required` (403: guests and External people do not call
  the tables), `workspace_viewer_read_only` (403: a workspace Viewer only
  reads), `workspace_tables_export_dataset_refused` (403: the tables hold a
  Dataset that you cannot open) and `workspace_draft_copy_needs_admin` (403:
  only a workspace owner or admin copies live rows into a preview).
- Make or change a table with the Agent tool `workspace_tables`, never from
  Gem code. The declaration belongs to the Version: add it, save, and publish
  a new Version.

## Change a table

Only a workspace owner or admin changes a table, with the Agent tool
`workspace_tables` (`op: check_change`, then `op: apply_change`) or
`POST /api/platform/workspace-tables/changes`. Each change names the table
`version` it read (`expected_version`). A dry run makes the change in the
database and rolls it back, so it fails the same way the real change would.
When another change came first, the answer is `workspace_tables_version_moved`:
list the tables again (`workspace_tables_query` `op: list`).

- `create_dataset_table` makes a table with typed fields. `add_field` adds a
  field, `set_field_options` sets the options of a select or status field,
  and `rename_field_option` renames one option: every row that holds it
  changes with it.
- `change_field_type` moves a field between `text`, `number`, `select`,
  `status`, `date`, `datetime`, `url`, `email` and `phone`, and converts each
  value in place. When one row holds a value the new type cannot take, nothing
  changes (`workspace_table_values_do_not_convert`).
- `add_field` with type `formula`, `lookup` or `rollup` adds a computed
  field. It stores nothing: Uru computes it on each read, so it is never out
  of date. Pass the settings in `config`:
  - `formula`: `{ "expression": "prop(\"price\") * prop(\"qty\")" }`, at
    most 2000 characters. `prop("...")` reads a field of the same row by its
    column, or else by its display name; Uru stores the column. `join(list,
    ", ")` joins a list into text.
  - `lookup`: `{ "relation": "<relation column>", "field": "<column of the
    linked table>" }`. It lists that field of each linked row.
  - `rollup`: `{ "relation": "<relation column>", "field": "<column>",
    "aggregate": "sum" }`. The aggregates are `count`, `countValues`,
    `countUnique`, `sum`, `average`, `min` and `max`.
  A computed field takes no `required` or `options`
  (`workspace_table_call_computed_field_shape`).
- `change_formula` (table, column, config) gives a computed field a new
  definition. Each refusal is a 422 with a message that names the problem:
  `workspace_table_formula_syntax`, `workspace_table_formula_unknown_field`,
  `workspace_table_formula_unknown_function`, `workspace_table_formula_type`,
  `workspace_table_formula_cycle`, `workspace_table_formula_too_large`,
  `workspace_table_formula_field_not_allowed` and
  `workspace_table_formula_bad_config`.
- The table list shows a computed field with `storedType: "computed"` and
  `computed`: its `config` (a formula in display names), its `result` type
  (`number`, `text`, `checkbox`, `date` or `datetime`, with `[]` for a list)
  and `invalid` (a reason, or null). A field that stops compiling, for
  example because a field it reads was retired, reads as empty with its
  reason, and every other field still reads. Read, filter and sort a computed
  field like any other column.
- A lookup or rollup counts only the linked rows the reader may see: the row
  rules of both tables apply. A Gem gets real values only when it has a row
  rule on both tables; with a rule on one table only, a lookup or rollup reads
  as empty with an `invalid` reason.
- Link rows through a relation field with `workspace_tables` insert or
  update: the field takes a list of at most 100 row ids of the linked table.
  An insert links the new row. An update replaces the links of every row it
  changes, and `[]` removes them. An id that is not a row of the linked table
  stops the call (`workspace_table_missing_link`), and nothing is saved.
  A read returns the field as the ids of the linked rows the reader can see,
  or null when it links none. The REST write route and `uru.tables.write` in
  a Gem take the same lists.
- From a terminal: `uru tables add-field <table> <column> --name "Total"
  --type formula --expression 'prop("price") * prop("qty")'` and `uru tables
  change-formula <table> <column> --type rollup --relation lines --field
  amount --aggregate sum`. Add `--check` for a dry run.
- `uru tables watch <table> [--for <seconds>]` prints one line each time the
  table changes, with its new position. A line holds no row values: read the
  rows again with `workspace_tables_query`. An agent does not watch; it reads
  the table when it needs the rows.
- `retire_field` hides a field and keeps its values. Nothing is ever dropped.
  A field that a row rule uses cannot be retired
  (`workspace_table_field_in_row_rule`): remove the rule first.
- `set_row_rule` and `remove_row_rule` set or take away the row rule of one
  Gem on one table.
- Every change is recorded with who made it. Customer tables change only
  through this path, never from Gem code or SQL.
- A table keeps 30 days of row history: each insert, change and delete of a
  row, with who made it. An Agent reads it with `workspace_tables_query` `op:
  history` and undoes one entry with `workspace_tables` `op: restore`. A
  deleted row comes back with its id and with the relation links its delete
  removed, in both directions, where the other row still exists. Link changes
  are recorded but not shown in history yet. Gem server code reads the
  history of one row with `uru.tables.history({ table, id })` (send `next`
  as `before` for older entries) and undoes one entry with
  `uru.tables.restore({ table, id, entry })`, which needs `"workspaceTables":
  "write"` in uru.json. Row rules apply to both, and a hidden or deleted row
  has no history there. Gem code sees a row's history only from its newest
  insert.
- A workspace owner or admin exports every table into one JSON lines file
  that Uru keeps 7 days: `workspace_tables` `op: start_export`, then
  `workspace_tables_query` `op: exports` for progress and `workspace_tables`
  `op: export_link` for a 10-minute download link (asks first). CLI: `uru
  tables export --out <file>`. A Gem cannot export through a Uru tool role.

## Live updates

A Gem page can follow one workspace table and show its changes without a
reload. Uru sends a notice that says only "this table changed"; it carries no
row. The page then reads the rows again through the normal read, so row rules
decide what it sees.

- It needs the release switch `dataset_live_updates` for the workspace. While
  it is off, the call fails with `workspace_table_live_off`.
- It works on a published Version. A preview reads draft tables, which send no
  notices, so it fails with `workspace_table_live_preview`.
- The stream opens only when the same call could read the table: the Version
  declares `workspaceTables`, and the viewer is a member of the workspace or
  the call acts as the Gem. When the viewer loses access, the page gets
  `access_lost` and drops its rows.
- Server code (one route per table):

  ```ts
  const uru = createUruServerContext(env, { request });
  const live = await uru.tables.live(
    { table: 'orders', lastEventId: request.headers.get('last-event-id') },
    { signal: request.signal },
  );
  return live.toResponse();
  ```

- Page (React): `useLiveQuery` from `@uru-intelligence/app/react` loads the
  data, then loads again after each notice and each reconnect:

  ```tsx
  const { data, status } = useLiveQuery({
    events: '/api/orders/live',
    load: async (signal) => (await fetch('/api/orders', { signal })).json(),
  });
  ```

  `status` is `connecting`, `live`, `reconnecting`, `access_lost` or
  `unavailable`. Without React, use `watchTableLive({ api, onChange })` from
  `@uru-intelligence/app`.
- A stream opens only on a table where this Gem has its own row rule
  (`workspace_table_no_row_rule`, 403, otherwise), and only when that rule
  is "all rows". A rule that shows each viewer only some rows (own rows, or
  a field that matches the viewer) gets `workspace_table_live_rows_limited`
  (403): a notice would tell the viewer when rows they cannot see change.
  Read such a table again on a timer instead.
- A stream ends after 5 minutes and the browser reconnects by itself. A
  member holds at most 40 live streams. Streams that run as the Gem share 200
  for the Gem. A refused stream (busy, moving, too many streams) ends with
  `unavailable` and does not try again: show a retry that calls `reload`.

## Row rules on the Gem page

A workspace owner or admin sees a Row rules section in the Gem page's Data
panel. It lists each workspace table with this Gem's rule in plain words:
"Every viewer sees every row", "Each viewer sees rows that name their Uru
account", or "Each viewer sees rows that hold their sign-in email". Change
rule runs a dry run first, then saves the rule on the table version it read.

View as in that section shows the rows the Gem shows to one viewer: a member
of the workspace, a visitor email, or nobody signed in (what the Gem's jobs
read). It is read only, shows 20 rows by default and at most 50, and is
logged. The Agent tool `workspace_tables_query` `op: view_as` gives the same
read.

## Declare tables in uru.json

A Gem can name the tables it needs in `uru.json`, so its tables move with its
code. The block is the end state, not a list of steps:

```json
"workspaceTables": "write",
"tables": {
  "orders": {
    "fields": {
      "title": { "type": "title" },
      "status": { "type": "select", "options": ["open", "closed"] },
      "amount": { "type": "number" },
      "owner": { "type": "person", "name": "Owner" }
    }
  }
}
```

- When the Version is published, Uru compares the block with the workspace
  tables and adds only what is missing: a new table, a new field, a new
  option of a select, multiSelect or status field, or a new index. Saving a Version changes
  no table, and a preview adds the block only to its own test tables (see
  [Test data in a preview](#test-data-in-a-preview)).
- A publish never retires, renames, retypes or drops anything. A field that
  the block leaves out stays as it is, so an older Version keeps working.
  Retire a field or change its type on the table screen or with the
  `workspace_tables` change tool.
- Each addition runs as a dry run first, then through the same reviewed
  change path as the table screen, and goes to the table change log.
- When the block adds anything or does not fit, only a workspace owner or
  admin can publish the Version; anyone else gets
  `declared_tables_admin_required` with no detail. When nothing is missing,
  any editor can publish it.
- A block that does not fit stops the publish with `declared_tables_refused`
  and names each problem: a field with another type, a retired field, a
  required field that is optional in the workspace, a second title field, or
  a plain table (one made with `create_table`).
- `indexes` makes reads that filter or sort by a field fast as the table
  grows. Declare one for each filter or sort a page uses on a large table:

  ```json
  "orders": {
    "fields": { "title": { "type": "title" }, "status": { "type": "select", "options": ["open"] } },
    "indexes": [{ "fields": ["status", "created_at"] }, { "fields": ["title"], "unique": true }]
  }
  ```

  Each index names 1 to 8 fields in order: declared fields with a stored
  value (not relation, formula, lookup or rollup), or `created_at` and
  `created_by`. At most 10 indexes on a table. A publish adds a missing index
  and never drops one. `unique` refuses two rows with the same values; a
  publish fails when the rows hold such duplicates, or when the table has a
  plain index on the same fields (`declared_tables_refused`). A unique
  index refuses a write that repeats the values of any row, also a row the
  viewer cannot see, so keep it to values that do not tell about other rows.
  Row rule columns get an index without a declaration.
- Keys are lower-case names of letters, digits and `_`. At most 20 tables,
  and each table has at most the field limit of a workspace table.
- Declaring a table gives no Gem access to it. A workspace owner or admin
  still sets a row rule for the Gem (see [Workspace tables](#workspace-tables)).
- A declared table can start a Gem job when a row changes: write
  `"table": "<key>"` in a data trigger (`jobs.<name>.data`). The Gem needs an
  `all_rows` rule on the table. See
  [Data triggers](triggers.md#data-triggers).

## Test data in a preview

A preview of a Gem never reads or writes the live tables. Each Gem has one
set of test tables for all its previews. The first table call of a preview
makes them from the live tables and the preview's uru.json `tables` block,
with the live row rules and no rows. A newer preview adds its new tables to
them. A Release of the Gem drops them, and so do 14 days without a preview
call. Test rows are never copied back to live.

A Dataset bound to the Gem is not a test table: a preview reads its live
rows. With the release switch `gem_preview_dataset_isolation` on, a preview
cannot change it: a Dataset write from a preview answers 409
`preview_dataset_write_refused`. To test Dataset writes in previews, give
the bound Dataset a test Dataset:

1. Make a new Dataset with the same fields (and a few made-up rows).
2. Call `gems.preview_dataset_set` with `dataset_id` (the id in uru.json
   `bindings.datasets`) and `preview_dataset` (the test Dataset).
3. Make a new preview. The preview then reads and writes the test Dataset
   under the same id; the Gem code does not change. A Release always uses
   the live Dataset.

`gems.preview_datasets` lists them; `preview_dataset: null` clears one. The
test Dataset must not be a Dataset the Gem binds as live data.

You do the test data for the person, with the same tables tools. Each call
needs the person's edit right on the Gem, and each write asks first like any
table write.

- See them: `workspace_tables_query` with `op: "preview_status"` and
  `preview_gem: "<gem id>"`. The answer has the tables and fields, the last
  copy of live rows, and the copy limits.
- Read them: `op: "read"` or `op: "list"` with `preview_gem`.
- Fill them: `workspace_tables` with `op: "insert"`, `"update"`, `"delete"`
  or `"batch"` and `preview_gem`. Make test rows that match what the person
  wants to try: a few of each status, an empty table, a long name.
- Copy live rows: `op: "preview_copy_live"` with `preview_gem`. Only a
  workspace owner or admin can copy; for anyone else, fill the test tables
  with test rows. It empties the test tables, then copies the live rows, at
  most 10,000 rows of each table and 50 MB in all by default. Dataset tables
  are never copied. `cut: true` says
  a limit stopped it. A link to a row that was not copied is left out.
- Start again: `op: "preview_reset"` makes them again, empty;
  `op: "preview_discard"` drops them, and the next preview call makes them
  again.
- Limits: a workspace owner or admin sets `op: "preview_limits"` with
  `rows_per_table` (at most 100,000) and `bytes_per_preview` (at most
  524,288,000).

## Row rules on Dataset bindings

- A row rule on a Dataset that a Gem binds makes the server show and change
  only some rows to each viewer (release switch `gem_row_rules`, off by
  default). Two forms: `own_rows` (the field holds the viewer's Uru user id)
  and `field_matches` (the field equals one viewer attribute: `user_id`,
  `email` or `gem_role`). The field is one text, title, email, select or
  status field. Never filter rows for privacy in Gem code: the browser,
  headers and Gem code cannot change who the viewer is.
- The server applies the rule on every Gem read and write of that binding:
  in Uru, on links, in a hosted Gem, in jobs and from Agents. A new row gets
  the viewer's value in the rule field; a write to a row outside the rule is
  refused with `row_rule_row_refused`.
- A call with no verified viewer, such as a job or an anonymous link
  visitor, is refused with `row_rule_viewer_required`, never shown all rows.
  An owner or editor holds no Gem role, so a `gem_role` rule refuses them
  with `row_rule_attribute_missing`; use View as. Dataset SQL on a ruled
  Dataset is refused with `row_rule_sql_refused`: use `upsertRows` and
  `deleteRows`.
- `gem_row_rules` `op="save"` with `artifact_id`, `dataset_id`, `kind`,
  `field` and, for `field_matches`, `viewer_attribute` (CLI: `uru gems
  row-rules set <dataset-id> --kind --field --viewer-attribute`) sets the rule; `op="remove"` takes it off; `op="list"`
  shows the rules. `op="view_as"` with `as_user_id` or `as_role` shows the
  rows that person or role sees, read only, and is logged. Set, remove and
  view as need an editor of the Gem.
