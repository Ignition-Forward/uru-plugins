# Workspace tables in a Gem

## Contents

- [Workspace tables](#workspace-tables)
- [Change a table](#change-a-table)
- [Live updates](#live-updates)
- [Tables from the Gem's page](#tables-from-the-gems-page)
- [Row rules on the Gem page](#row-rules-on-the-gem-page)
- [Declare tables in uru.json](#declare-tables-in-urujson)
- [Test data in a preview](#test-data-in-a-preview)
- [Row rules on Dataset bindings](#row-rules-on-dataset-bindings)

## Workspace tables

A workspace table is a typed table of the Gem's workspace: the same table an
Agent makes with `workspace_tables` and reads with `workspace_tables_query`.
Declare `"workspaceTables": "read"` or `"write"` in `uru.json`, then call
`uru.tables` from server code. Except for `uru.tables.sql`, no SQL text is sent: a call names the table, the
columns, the conditions and the order.

A Gem with no server code calls the same tables from its page. See
[who a page call runs as](#tables-from-the-gems-page).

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
  context from `createUruGemContext`, runs as the Gem itself. A call
  with no viewer proof is refused (401 or 403). A call never runs as the Gem's
  owner. A person signed in to the Gem, a person on the share list and a visitor
  of an open Gem pass too, and only named row rules for their kind open rows to
  them (see below).
- Row rules: a Gem reaches a table only through a row rule that names the
  Gem. A table with no rule for the Gem gives `workspace_table_refused` or no
  rows. A workspace owner or admin sets one rule per Gem and table with the
  `set_row_rule` table change (`remove_row_rule` takes it away):
  - `all_rows`: every row, for every viewer of the Gem and for the Gem itself.
  - `own_rows` with a `column`: the rows whose column holds the viewer's Uru
    user id (a person field, or `created_by`).
  - `field_matches` with a `column` and a `viewerAttribute` (`user_id` or
    `email`): the rows whose column equals that fact of the viewer. `email` is
    the confirmed sign-in email and compares in lower case. For a
    rule by viewer role, use a named row rule.
  The database applies the rule to every read and write, whatever conditions
  the call sends, and refuses a write that would put a row outside the rule.
  A call as the Gem itself, such as a job, has no person. Only `all_rows`, or a
  named row rule whose `appliesTo` has `gem`, opens a table to it. Uru adds an index on each column that a rule compares, so a read under
  a rule does not scan the whole table. The rule column must be a text or uuid column, and it cannot be retired
  while a rule uses it.
- The check before Publish reads these rules. An `all_rows` rule on a Gem
  that people outside the workspace can open (an open link, another
  workspace or the organization, or a named person who is not a member) is
  GS-C7, a critical finding: code that calls as the Gem can show every row to
  them. Use `own_rows` or `field_matches`, or share the Gem only with members
  of the workspace. A Gem that declares `workspaceTables` with no rule that
  names it is GS-W8, a warning, unless your Publish itself sets the first rule. The `set_row_rule` change checks the same
  thing when it adds an `all_rows` rule to a Gem that is already Published to
  people outside the workspace: the `workspace_tables` change answer carries
  the GS-C7 words in `warning`, and the change goes ahead. GS-C7 only warns;
  it does not stop Publish.
- A viewer role has no grant for table calls. The row rules decide what each
  role reads and changes.
- Named row rules: Uru enforces roles and rows;
  Gem code can only narrow them. A Gem holds up to 20 named rules on one
  table, and a viewer gets the rows of any rule that fits (the rules combine
  with OR). `set_named_row_rule` takes `table`, `artifactId` and `rule`:
  ```json
  {
    "name": "Board reads open deals",
    "appliesTo": ["app_user"],
    "roles": ["board"],
    "actions": ["read"],
    "match": { "all": [{ "column": "status", "equals": { "value": "open" } }] }
  }
  ```
  - `appliesTo`: `member` (a workspace member), `gem` (the Gem's jobs),
    `app_user` (a person signed in to the Gem), `share_recipient` (a person a
    Share names), `link_visitor` (anyone with a Link; no id or email).
  - `roles`: Gem role keys. Left out, any viewer of those kinds. `app_admin`
    names the App admins of the Gem, who hold no other role: when every rule
    names roles, add `app_admin` to one, or they see no rows.
  - `actions`: `read`, `insert`, `update`, `delete`. Each is its own database
    policy, so a read-only rule never lets a write through. That holds for
    links too: an update that sends only relation fields changes the links
    of a row only where an `update` rule of the Gem opens that row.
  - `match`: `"all_rows"`, `{ "all": [...] }` or `{ "any": [...] }` of
    conditions: `{ column, equals: { viewer: "user_id" | "email" | "gem_role" } }`,
    `{ column, equals: { value } }` or `{ column, in: { values } }`. A value
    must fit the column type (text, uuid, number, true/false, date). On
    `created_by`, `user_id` means the person who added the row, for `member`,
    `app_user` and `share_recipient`. One person who comes in as two of these
    kinds has the rows of each kind apart. For such people compare an email
    column with `{ viewer: "email" }`.
  - A people list: use it when many people
    each see the rows of one or more clients, teams or projects. Keep one row
    for each person and client in a table of the Gem, and let the rule read it:
    ```json
    {
      "name": "Clients see their rows",
      "appliesTo": ["app_user"],
      "actions": ["read"],
      "match": { "all": [{ "column": "client", "in": {
        "table": "client_people",
        "column": "client",
        "viewer": { "column": "email", "is": "email" }
      } }] }
    }
    ```
    To give a person a client's rows, or take them away, add or delete a row of
    the list: no rule change and no Publish. An optional `where` beside
    `viewer`, a list such as
    `[{ "column": "season", "equals": { "value": "2027" } }]`, uses only
    some rows of the list. `viewer.is` is `email` or `user_id`. `client` is a `text`
    or `uuid` column in both tables, never a link field, and holds a key that
    never changes. An empty value opens nothing. The list stays closed to the
    viewer. Its rows need their own rule, and a rule that lets people add,
    change or delete them must name `roles` that a person does not get by
    joining, such as a manager role. Jobs (`gem`) and
    `link_visitor` cannot use a people list. Give the team its own rule, such
    as `"all_rows"` for `member`, so nobody on the team is locked out.
    See [what this list may hold](#a-people-list-says-which-rows-never-which-role).
  `remove_named_row_rule` takes `table`, `artifactId` and `name`. A rule for `gem` or an outside viewer kind is checked like an
  `all_rows` rule (GS-C7): `"all_rows"` warns and is refused while the GS-C7
  switch is on; a match that opens rows by fixed values only (for example
  `status` in `["open"]`), whoever the viewer is, only warns. A rule set
  with `set_row_rule` keeps its meaning: it reaches members and jobs only and
  never opens a row to an outside viewer. `op: list` gives each named rule in
  plain words (`namedRules[].words`).
- Add a row, or change it when it exists, with `op: 'upsert'`. Never read
  first and then insert or update: two calls at once then save it twice.

  ```ts
  const { rows } = await uru.tables.write({
    table: 'customers',
    op: 'upsert',
    onConflict: ['email'],
    rows: [{ email, name }],
    returning: ['id', 'name'],
  });
  ```

  - `onConflict` names the columns that decide "the same row" (`id` when left
    out). They need a unique index over exactly these columns, else the call
    fails with `workspace_table_bad_conflict`: add one with the table change
    `create_index` and `unique: true`. On an email field, letter case does not count.
  - A row that exists gets only the columns you send. `ignoreDuplicates: true`
    leaves it as it is, and `count` and `rows` leave it out.
  - Send every required field, also when the row exists. A row with no value in
    a conflict column other than `id` is always new. Without `onConflict`,
    each row needs its `id`.
  - The same row twice in one call fails with `workspace_table_duplicate` and
    saves nothing.
  - A Gem needs a row rule with `insert`, `update` and `read`, and `write` in
    `uru.json`. With `ignoreDuplicates`, `insert` and `read` are enough. A row
    that exists but is hidden from the viewer refuses the call, or is left out
    with `ignoreDuplicates`.
- `returning: true`, or a list of columns, on an insert, upsert, update or
  delete gives the saved rows in `rows`, with formulas and lookups, in the
  order you sent new rows. A delete gives the rows as they were. It needs the
  `read` action. An insert can also take an `id` you made (`crypto.randomUUID()`).
- These are the names and the behaviour of Supabase (`upsert`, `onConflict`,
  `ignoreDuplicates`) and PostgreSQL (`RETURNING`), with three
  differences: `returning` stands in place of `.select()`; a row that leaves out
  a conflict column is refused, not added; and with other `onConflict` columns
  an `id` you send counts only for a new row. A batch takes
  `upsert` as a step too. It has no `returning` (each step answers `id` and
  `version`), and as an insert step it takes no relation field.
- Limits: a read returns at most 1000 rows (100 by default); an insert or an
  upsert takes at most 100 rows; an update or delete needs at least one condition and
  changes at most 1000 rows. When more rows match, it saves nothing and fails
  with `workspace_table_too_many_rows` (422): narrow the condition or change
  the rows in parts. A workspace takes at most 100 table calls a second across
  Uru, and each Uru server runs 4 of them at once. A call above that waits up
  to 3 seconds for its turn, so one page may send many reads together.
  Past the wait it fails with `workspace_tables_rate_limited` (429, with a
  retry time) or `workspace_tables_busy` (429). When Uru cannot check the call count, the
  call fails with `workspace_tables_limit_unavailable` (503): try again. All
  published limits (tables, fields, rows, calls per second, time limits) are
  numbers at `GET /api/platform/workspace-tables/limits`.
- Conditions: every entry of `where` must hold. An entry is a condition,
  `{ column, op, value }`, or a group: `{ or: [...] }`, `{ and: [...] }` or
  `{ not: ... }`, one inside the other (at most 100 in one `where`, 8 deep).
  Filter in the read, never in Gem code after it.

  ```ts
  where: [
    { or: [{ column: 'status', op: 'in', value: ['open', 'late'] }, { column: 'total', op: 'gt', value: 500 }] },
    { not: { column: 'title', op: 'contains', value: 'test' } },
    { column: 'customer', op: 'contains', value: customerId },
  ],
  ```

  - `eq`, `neq`, `lt`, `lte`, `gt`, `gte`; `in` and `not_in` with a list of 1
    to 100 values; `is_null` and `not_null` with no value.
  - `contains` on a text finds what a person typed, in any letter case; `%` and
    `_` are plain text. `like` and `ilike` take a pattern with `%` and `_`
    (`ilike` ignores letter case). In a read, an empty `contains` text matches
    every row that has a value; a change or a delete refuses it.
  - On a choice list (`multiSelect`), a lookup of texts or a relation field, `contains` wants every
    value you name and `overlaps` wants one or more of a list. A relation
    field takes row ids: the third entry above gives the orders of one
    customer. Only linked rows that the viewer may read count.
  - Empty values follow PostgreSQL: `neq`, `not_in` and `not` leave out a row
    with no value. To keep it, write
    `{ or: [{ column: 'status', op: 'neq', value: 'done' }, { column: 'status', op: 'is_null' }] }`.
  - A change, a delete and a batch step can't filter by a relation field
    (`workspace_table_link_filter`): read the ids first, then name them with
    `in` on `id`.
  - The names are those of PostgreSQL and PostgREST, with three differences:
    `contains` also searches a text, `like` takes `%` and not `*`, and `not_in`
    refuses a null, because in SQL it would find no row at all. A row rule
    writes its groups as `all` and `any`, and a data trigger says `nin`.
- Pages: a read answers `{ rows, next }`. Send `next` as `after`, with the
  same `table`, `where`, `search` and `orderBy`, to read the rows after the
  page; `next` is null on the last page. Rows come in the `orderBy` order and
  then by `id`, so no row is skipped or read twice, past 1000 rows too. A `next` from
  another read fails with `workspace_table_bad_cursor` (422). Row rules apply
  on every page.
- Search: `search: { text, columns }` on a read or an aggregate looks in the
  whole table, not only in the rows a page has loaded. Every word of `text`
  (at most 200 characters) must be in the named columns, in any order and any
  letter case.

  ```ts
  const search = { text: 'north late', columns: ['title', 'client', 'amount'] };
  const { rows } = await uru.tables.read({ table: 'orders', search, limit: 25, offset: 50 });
  const { groups } = await uru.tables.aggregate({ table: 'orders', search, aggregates: { found: { op: 'count' } } });
  ```

  Row rules apply first, so a search never finds or counts a row the viewer
  may not read. Name only columns that the app shows this viewer: a match
  tells them that the value is there. Text, choice and number columns only;
  another column fails with `workspace_table_bad_search` (422). `offset` (at
  most 100000) skips rows for a list with page numbers.
  In a Gem from the template whose `~/template/uru/data` has `tableList`, use
  that with the `DataTable`: it does the search, the filters and the pages.
- Search by meaning: add `by: 'meaning'` to the `search` of a read. It gives the
  rows closest in meaning, the closest first, also when they share no word with
  `text`: "wants money back" finds "asked for a refund".

  ```ts
  const { rows, scores } = await uru.tables.read({
    table: 'notes',
    search: { text: 'wants money back', columns: ['title', 'body'], by: 'meaning' },
    limit: 10,
  });
  ```

  List `text-embedding-3-small` in `bindings.ai_models`, or the read fails with
  `gem_ai_model_not_declared` (422). It works for a page and for server code. Row rules apply first, as for each search. It is a
  table read, so a viewer role needs no `"ai": true` for it.
  `scores` holds one number for each row: 1 is the same meaning, 0 is none. There
  is always a closest row, so do not show rows with a low score as a match; try
  your own data to choose the limit. It takes no `orderBy`, `offset` or `after`,
  and only reads take it, not totals. It returns 20 rows, or up to 100 with
  `limit`, reads at most 20 columns and the first 2,000 characters of each row,
  and compares at most 5,000 rows after `where`. More rows fail with
  `workspace_table_search_too_many_rows` (422): narrow with `where`. There is no
  index to make. Uru reads the meaning of each text once and keeps it 7 days, so
  the first search of many rows takes longer; if it ends for time, send it again.
  Search when the person submits, not on each letter. In one day a viewer can
  have 15,000 new texts read, all visitors without a sign-in together 30,000, and
  the other viewers of the Gem together 60,000; past that the read fails with
  `gem_ai_search_limit` (429). Too many searches at once fail with
  `gem_ai_search_busy` (503): try again after some seconds. It takes no daily AI
  reply; it counts on the Gem's monthly AI budget (about $0.02 for 750,000
  words). Use the search by words for names, numbers and codes.
  The type of `by` and `scores` come in `@uru-intelligence/app` from 3.5.0.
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
  `groupBy` the answer is one group. `orderBy` names a group or a
  total. At most 1000 groups (100 by default); `truncated` is true when more
  matched. A sum of a text column fails with `workspace_table_bad_type` (422),
  and a formula that cannot compute for a counted row fails the call with
  `workspace_table_formula_failed` (422), so a total is never wrong.
- Reports by time (from 3.5.0): a `groupBy` entry can be a period of a date or a time, and
  `having` keeps only the groups whose totals fit:

  ```ts
  const { groups, truncated } = await uru.tables.aggregate({
    table: 'orders',
    groupBy: [{ column: 'paid_at', granularity: 'month', timeZone: 'America/New_York' }],
    aggregates: { orders: { op: 'count' }, revenue: { op: 'sum', column: 'amount' } },
    having: [{ column: 'revenue', op: 'gte', value: 1000 }],
  });
  // groups: [{ paid_at: '2026-11-01', orders: 14, revenue: 1200 }, ...]
  ```

  - `granularity` is `hour`, `day`, `week`, `month`, `quarter` or `year`. The
    answer is the first day of the period, or the time when the hour starts.
    A week starts on Monday, as in PostgreSQL.
  - Give `timeZone` for a date and time field, as a tz database name with a
    slash; without it the days are UTC days, and an evening sale falls on the
    next day. `CET`, `EST` and an offset such as `+05:00` are refused. A date
    has no time zone.
  - `as` names the period in the answer, to group one column two ways.
  - A period with no rows is not in the answer: for a chart, fill it with 0.
  - `having` takes the entries of `where`, but each names a total or a group,
    and `like`, `ilike`, `contains` and `overlaps` are refused. Put every
    condition on the rows in `where`: it is faster and gives other totals.
  - `sum` and `avg` are computed exactly and answered as a JavaScript number,
    which holds 15 digits.
  - The names are those of PostgreSQL (`having`), Cube (`granularity`) and
    JavaScript (`timeZone`). PostgREST and Supabase have neither without SQL.
- Several tables in one question: `uru.tables.sql` in server code runs one
  read-only `SELECT` of PostgreSQL (from 3.5.0, where `workspace_table_sql` is
  on; else `workspace_table_sql_off`):

  ```ts
  const { rows, truncated } = await uru.tables.sql({
    query: `SELECT c.name, sum(o.amount) AS revenue
              FROM orders o JOIN customers c ON c.id = ANY (o.customer)
             WHERE o.paid_at >= $1
             GROUP BY c.name ORDER BY revenue DESC`,
    params: ['2026-01-01'],
    limit: 100,
  });
  ```

  - First choice: `with` for linked rows, `aggregate` for totals of one table.
    Use SQL for a join with totals, a window function or a `WITH`.
  - Name the tables as `uru.json` does. A relation field is a `uuid[]` of the
    linked rows, so join it with `= ANY (...)`.
  - Every value goes in `params` as `$1`, `$2`; a list goes with
    `= ANY ($1)`. Never build the text from what a person typed.
  - The row rules decide the rows, as in a read. A SQL call of a Gem reads at
    most 50,000 rows of one table that the viewer may read (500,000 where
    SQL has its own memory; `workspace_table_sql_too_many_rows` above that),
    10 tables, and 1000 rows
    in the answer. `truncated` is true when there are more. An answer has at
    most 4 MB, a statement with its values at most 500,000 characters, and
    one statement at most 5 seconds, or 8 where SQL has its own memory
    (`workspace_table_timeout`). A workspace runs two SQL calls at once (one
    where SQL has its own memory), and visitors from outside one; others wait
    up to 3 seconds, then get `workspace_tables_busy`.
  - It takes no change, no `FOR UPDATE`, no schema name and only plain
    functions: totals, windows, text, dates, numbers and JSON. `format`,
    `repeat`, `lpad` and `generate_series` are left out because they can fill
    the memory of the database: use `||` or `concat`. For the same reason
    the totals that collect rows into one value (`array_agg`, `string_agg`,
    `json_agg`, `jsonb_agg`, `json_object_agg`, `jsonb_object_agg`) and
    `ARRAY (SELECT ...)` are left out: select the rows, or count and total
    them. `replace`, `regexp_replace`, `overlay`, `array_to_string`,
    `VARIADIC` and `WITH RECURSIVE` are left out too, because they can make
    one value very large. One statement has at most 10 SELECTs (with its
    `WITH` parts and subqueries) and at most 10 `||` operators: use `concat`
    for more. A text in quotes, a value of `params` and an entry of a list in
    `params` has at most 2000 characters. These limits make most large values
    impossible, but not all: one value can still grow to the limit of
    PostgreSQL (1 GB, 256 MB in JSON) when the statement nests casts to text
    or repeats a value in many columns, and the call then fails. Anything else gets
    `workspace_table_sql_not_allowed` (`workspace_table_sql_bad_params` for
    `params`); an error of PostgreSQL gets `workspace_table_sql_failed` with
    its sentence.
  - Uru is moving SQL to a place with its own memory limit, one workspace
    after the other. There `array_agg`, `string_agg`, `json_agg`,
    `ARRAY (SELECT ...)`, `generate_series`, `replace`, `format`, `repeat`,
    `WITH RECURSIVE` and any number of `||` work, and a statement that needs
    more memory than one call has gets `workspace_table_sql_failed`. Try the
    statement: `workspace_table_sql_not_allowed` tells that the workspace has
    not moved yet.
  - A big number and a `sum` come as a JavaScript number, a time as text. Give
    two columns with one name different names with `AS`.
  - A Gem's page has no `sql`: call a route of the server code. The fake Gem of
    the tests does not run SQL.
- Linked rows: `with` reads a relation field as the linked rows in place of
  their ids, and `with` inside it follows their own links:

  ```ts
  const { rows } = await uru.tables.read({
    table: 'customers',
    columns: ['name'],
    with: {
      orders: {
        columns: ['title', 'total'],
        where: [{ column: 'status', op: 'eq', value: 'open' }],
        orderBy: [{ column: 'created_at', direction: 'desc' }],
        limit: 5,
        with: { product: { columns: ['name'] } },
      },
    },
  });
  ```

  Each linked row has its `id` and the named columns (every field when
  `columns` is left out). `where`, `orderBy` and `limit` are for the linked
  rows of each row; a customer with no open order stays, with an empty list.
  To leave such rows out, filter the read itself. The names are those of
  Drizzle's `with`. A link is followed only from the table that has the relation
  field: for the other way, read that table with `contains` on the field.
  Row rules apply to every linked row, so the Gem needs a rule on each table;
  a link to a table with no rule reads as empty. At most 3 relation fields of
  one table, 4 levels deep and 10 in all (`workspace_table_bad_with`), 1000
  linked rows for each field, and 50,000 linked rows in one answer
  (`workspace_table_too_many_linked_rows`: read a smaller page). A key that is
  not a relation field fails with `workspace_table_not_relation`.
- To save rows of one or more tables together, call `uru.tables.batch({
  batchKey, steps })` (needs `"write"`). A step inserts rows, upserts rows
  (`onConflict`, `ignoreDuplicates`; it answers the saved rows), or changes or
  deletes one row by `id` with the `row_version` you read (`expected`). All
  steps save, or none: when a row changed after you read it, the call fails
  with `workspace_table_row_changed` (409) and names the step, the row and its
  version now. Read again and send a new `batchKey`. A retry with the same
  `batchKey` and steps within 24 hours returns the first result
  (`replayed: true`) and saves nothing again; the same key with other steps
  fails with `workspace_table_batch_key_reused`. So each batch needs a key of
  its own, also when one button saves twice, such as a file and then a request:
  make two keys. At most 100 steps and 1000 rows. A table made before row versions refuses a change or delete in a batch
  (`workspace_table_not_versioned`). A rule with only `insert` is enough to
  add rows, in a write and in a batch: the batch answers the id of each new row,
  with `version: null` when the viewer may not read it. A change or a
  delete also needs `read`. A link needs `read` and `update` on the row, and
  `read` on the linked row. The text of a 403 names the action, the table and
  the kind of caller that no rule covers. A job runs as `gem`: when it fails
  with 403, read its error log and give `gem` its own rule.
- Read, then write, with no other call in between . A `read` step reads the stored fields
  of at most 100 rows under the row rules, and `lock: 'update'` keeps them
  locked until the batch ends. Later steps use what it read through
  `tableStep(i).cell(column, row)` and `tableStep(i).count()`, and
  `tableMath.add`, `subtract` and `multiply` (by a constant). An `assert` step
  stops the whole batch when its check does not hold. Take stock, then write
  the order:

  ```ts
  import { tableAssertName, tableMath, tableStep } from '@uru-intelligence/app';

  const item = tableStep(0);
  try {
    await uru.tables.batch({
      batchKey: `order-${orderId}`,
      steps: [
        { op: 'read', table: 'products', where: [{ column: 'sku', op: 'eq', value: sku }], limit: 1, lock: 'update' },
        { op: 'assert', name: 'product_found', left: item.count(), compare: 'eq', right: 1 },
        { op: 'assert', name: 'in_stock', left: item.cell('stock'), compare: 'gte', right: qty },
        { op: 'update', table: 'products', id: item.cell('id'), expected: item.cell('row_version'),
          set: { stock: tableMath.subtract(item.cell('stock'), qty) } },
        { op: 'insert', table: 'orders', rows: [{ id: orderId, sku, qty }] },
      ],
    });
  } catch (error) {
    if (tableAssertName(error) === 'in_stock') return Response.json({ error: 'Sold out' }, { status: 409 });
    throw error;
  }
  ```

  Two orders for the last item: one saves, the other waits for the lock,
  reads the new stock and fails with `workspace_table_assert_failed`
  (`details.name` is `in_stock`). A lock waits `lockWaitMs` (2000 by default,
  at most 4000, 0 does not wait), then fails with
  `workspace_table_lock_timeout` (409: try again). A lock needs a row rule
  that lets the Gem change the rows. A read step answers `{ op: 'read',
  count, rows }`; a retry with the same `batchKey` returns the first answer
  and reads nothing again. A batch that only reads and asserts keeps no
  answer, so a retry reads again. One batch has at most 10 read steps, and
  they answer at most 64 KB together (`workspace_table_too_many_read_rows`):
  name only the `columns` you need. No step starts more than 10 s after the
  first: the batch then fails with `workspace_table_timeout` (504) and saves
  nothing. Arithmetic gives a decimal as text (`"4"`). A value a read step
  did not return fails with `workspace_table_batch_ref_missing`.
- Rows can hold the Uru user ids of their writers (`created_by`). Keep them
  out of what visitors see. Uru sets `created_by`, `created_at` and
  `row_version` on each write, and an update cannot change `id`; a write that
  names them fails with `workspace_table_system_column`.
- Errors (`code`): `workspace_tables_not_declared`, `workspace_tables_read_only`
  (a write from a `"read"` Version), `workspace_table_not_found`,
  `workspace_table_refused` (a row rule refused), `workspace_table_duplicate`,
  `workspace_table_bad_conflict` (no unique index over the `onConflict` columns),
  `workspace_tables_busy` (429), `workspace_tables_rate_limited` (429: more
  than 100 table calls in one second for the workspace; wait
  `details.retryAfterSeconds`, or send the changes as one batch),
  `workspace_tables_not_placed` (the workspace
  has no tables yet), and the field rule codes `workspace_table_check_rule_failed`,
  `workspace_table_delete_restricted`, `workspace_table_cascade_refused` and
  `workspace_table_cascade_too_wide` (see [Change a table](#change-a-table)). Outside a Gem: `workspace_table_is_dataset` (403: the
  table holds a moved Dataset; read and change it with the Dataset tools),
  `workspace_member_required` (403: guests and External people do not call
  the tables), `workspace_viewer_read_only` (403: a workspace Viewer only
  reads), `workspace_tables_export_dataset_refused` (403: the tables hold a
  Dataset that you cannot open) and `workspace_draft_copy_needs_admin` (403:
  only a workspace owner or admin copies live rows into a preview).
- Make or change a table with the Agent tool `workspace_tables`, never from
  Gem code. The declaration belongs to the Version: add it, save, and publish
  a new Version.

### A people list says which rows, never which role

A people list is a table that a row rule reads, such as `client_people` with
an email and a client. It answers one question: which clients, teams or
departments does this person work with?

- It may hold the person's email and the client, team or department. A
  profile, such as a phone number or a job title, is also fine.
- It never holds a role, an admin mark, or an active mark that decides who
  may come in. Uru takes these only from its own people list. See [one list of roles](viewer.md#one-list-of-roles).
- The rule that reads it can be in `uru.json`: the list is a table of the same
  `tables` block with `rules` of its own. When the table is live, a workspace
  owner or admin changes the rule with `set_named_row_rule`.
- Where one email belongs to one client, declare a `unique` index on the email.
  Without it, two rows give one person the rows of both clients.
- Only staff may change it. Someone who can add a row for themselves can give
  themselves a client's rows. Uru checks this at each write: while
  a role is one that people get by joining, its writes to the list are refused
  (`workspace_table_refused`). A person who joined with the role keeps it when
  the join role changes back, so first look at who holds it.
- A person who is removed on the Gem's Users tab can't come in, whatever this
  table says. Their row here may stay.

## Change a table

Only a workspace owner or admin changes a table, with the Agent tool
`workspace_tables` (`op: check_change`, then `op: apply_change`) or
`POST /api/platform/workspace-tables/changes`. Each change names the table
`version` it read (`expected_version`). A dry run makes the change in the
database and rolls it back, so it fails the same way the real change would.
When another change came first, the answer is `workspace_tables_version_moved`:
list the tables again (`workspace_tables_query` `op: list`).

The owner of a table changes it, and a
workspace role is not needed. New tables and row rules stay with a workspace
owner or admin. A change that can break a live Gem stops with
`workspace_table_change_breaks_gems`: a deleted or renamed column, another
type, a choice taken away, a `restrict` or `cascade` on-delete choice, or a new
rule that the Gem's writes can fail. The
check names the Gems in `breaks_gems` (`certain: false` means that Uru cannot
tell which columns the Gem uses). Tell the owner of the table which Gems use
it, and publish Versions that no longer need the old column first. An agent
cannot make the change anyway; only the owner can, on the page of the table.

There, each table that a Publish makes also gets a Library Dataset that the
Gem's owner owns. The rows stay in the table and the Gem's code does not
change. Share the Dataset in the Library to let a person open the table outside
the Gem: a Viewer reads rows, an Editor also writes rows and changes columns.
The Gem's own row rules stay as they are. Do not bind this Dataset to a Gem:
declare the table in `tables`. Outside the Gem, `dataset_query` reads its rows
and `dataset_rows` changes them. Where `how_to_use` in the `dataset_get` answer
says so, `dataset_manage` changes its columns too. A Dataset tool that
answers `dataset_is_table` cannot: use the `workspace_tables` tools.

- `create_dataset_table` makes a table with typed fields. `add_field` adds a
  field, `set_field_options` sets the options of a select or status field,
  and `rename_field_option` renames one option: every row that holds it
  changes with it.
- `change_field_type` moves a field between `text`, `number`, `select`,
  `status`, `date`, `datetime`, `url`, `email` and `phone`, and converts each
  value in place. A blank text becomes no value when the new type is `number`,
  `date` or `datetime` and the field is not required. When one row holds a
  value the new type cannot take, nothing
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
- Three schema steps
  run through the same path, each with a dry run and a record:
  - `rename_column` (table, column, to) changes the column name of a
    stored or relation field. Values, formulas, lookups, rollups, row
    rules, checks, check rules, indexes and row history follow; for a
    relation field its link table, keys and on-delete triggers follow too.
    A formula, lookup, rollup, created time or created by field keeps its
    column (`workspace_table_field_cannot_rename`).
  - `rename_table` (table, to) changes a table's name, with its fields,
    links, row rules and history. The link tables of its relation fields
    and the relations of other tables that link to it follow.
  - After a rename, a call that names the old table or field fails with
    `workspace_table_renamed` (404 for a table, 422 for a field); its
    message and `details` (`kind`, `table`, `old`, `now`) name the new
    name, and nothing is read or saved. Gem code must use the new name.
  - `backfill_field` (table, column, expression, rows) fills empty values
    of a text, number, select, status, date, datetime, url, email or phone
    field from a formula over the row, in id order. The change fills at
    most `rows` (1,000 at most) itself. When rows are left, it starts a
    backfill job that fills the rest in pages of 500 rows as the person who
    applied it, and the answer names the job (`backfillJob`). The formula
    reads only the row's own stored fields and formulas, never a relation,
    lookup or rollup. A value that is set never changes, and a row stays
    empty when the formula gives nothing or a value the field does not
    take. The formula's type must match the field's
    (`workspace_table_formula_type`). A table that holds a Dataset copy
    takes none of these three steps.
  - One backfill job of a workspace runs at a time. A later job waits and
    shows `running` with no rows done yet.
  - Read the backfill jobs with `workspace_tables_query` op `backfills`,
    `GET /api/platform/workspace-tables/backfills` or `uru tables
    backfills`: the newest 20, each with `state` (`running`, `stopped`,
    `done` or `failed`), `rowsTotal`, `rowsDone` and `rowsFilled`. A job
    whose process stopped, or that found the workspace busy for about 30
    seconds, shows `stopped`: apply the same backfill again,
    and the job continues after its last saved page. A backfill of the same
    field with another formula waits until the running job ends
    (`workspace_table_backfill_running`).
- `set_row_rule` and `remove_row_rule` set or take away the row rule of one
  Gem on one table.
- Field rules. The database
  keeps each rule on every write, also from Agents and the table screen:
  - `set_field_on_delete` (table, column, `onDelete`) chooses what deleting a
    linked row does to a relation field. It acts when a row of the linked
    table is deleted; deleting a row that holds the field only removes its own
    links. `unlink` (the default) removes the links. `restrict` refuses the
    delete while any row links to it (`workspace_table_delete_restricted`,
    409, `details.relation` names `table.column`). `cascade` deletes the rows
    that link to it in the same call, under the caller's row rules: when the
    caller cannot see or delete one of them, nothing is deleted
    (`workspace_table_cascade_refused`, 403), and a delete that would remove
    more than 1000 linked rows is refused (`workspace_table_cascade_too_wide`,
    422). Each row deleted this way is in its own row history, so `restore`
    brings it back. These three refusals also act on rows that the caller's
    row rules hide, so a refusal tells the caller that rows they cannot see
    link to the row. Use `restrict` and `cascade` only where that fact may be known to
    everyone who can delete the row.
  - `set_field_checks` (table, column, `checks`) sets the full list of check
    rules of a stored field (at most 10; `[]` removes them all). A rule is
    `{ "op": "eq" | "neq" | "lt" | "lte" | "gt" | "gte", "value": ... }`,
    `{ "op": "between", "min": ..., "max": ... }`, `{ "op": "one_of",
    "values": [...] }` (at most 100), `{ "op": "length", "min"?: n, "max"?:
    n }` or `{ "op": "not_empty" }`. Numbers take compares, `between`,
    `one_of` and `not_empty`; dates take compares, `between` and `not_empty`;
    text, select, status, url, email and phone take `eq`, `neq`, `one_of`,
    `length` and `not_empty`; a checkbox takes `eq`; multiSelect, person and
    file take `not_empty`. An empty value passes every rule but `not_empty`.
    While rows break a new rule the change is refused
    (`workspace_table_checks_broken`, 409, with `details.rows` and the first
    ids): fix the rows, then apply it. A write that breaks a rule fails with
    `workspace_table_check_rule_failed` (422), and `details` names the
    `field`, the `rule` and the `table`.
  - `set_field_default` (table, column, `default`) gives a stored field the
    value a new row gets when the write leaves it out: `{ "value": ... }` (a
    constant of the field's type; a select or status default is one of its
    options), `{ "now": true }` (a date or datetime field), `{ "viewer":
    "user_id" }` (a text or person field) or `{ "viewer": "email" }` (a text
    or email field). `null` removes it. A viewer default is the person the
    call runs as, and is empty for a call as the Gem.
  - `add_field` takes `onDelete`, `checks` and `default` too. A field with
    rules cannot change its type (`workspace_table_call_field_has_rules`):
    remove the rules first. `retire_field` removes the field's rules.
  - The table list shows the rules of a field in `rules`. From a terminal:
    `uru tables set-on-delete <table> <column> --to cascade`, `uru tables
    set-checks <table> <column> --checks '[{"op":"gt","value":0}]'` and `uru
    tables set-default <table> <column> --viewer user_id`, with `--check` for
    a dry run.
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
  insert. For the whole table, an Agent lists the saves with `dataset_history`,
  reads one with `change_id` and undoes it with `dataset_rows` `op: undo`.
  The Uru API has the same (`GET /api/platform/datasets/{id}/changes`).
- For a Gem with private data, the owner can also record who saw which rows
  of a table or Dataset: `workspace_tables` `op: access_record`, read with
  `workspace_tables_query` `op: access`. It is off until the owner turns it
  on. The Gem needs no code for it and cannot write to it. A read by server
  code shows the Gem and the signed-in person whose request it answers. A
  job shows the Gem alone. Read only the rows that a page shows: each row
  that the code reads counts as seen.
- To put every table a Gem uses back to one time, an owner or editor of the
  Gem runs the table restore: [publishing](publishing.md#put-a-gems-tables-back-to-one-time).
  It shows the rows that change and the other Gems first, and gives an
  `undo_point` that takes it back.
- A workspace owner or admin exports every table into one JSON lines file
  that Uru keeps 7 days: `workspace_tables` `op: start_export`, then
  `workspace_tables_query` `op: exports` for progress and `workspace_tables`
  `op: export_link` for a 10-minute download link (asks first). CLI: `uru
  tables export --out <file>`. A Gem cannot export through a Uru tool role.

## Live updates

A Gem page can follow one workspace table and show its changes without a
reload. Uru sends a notice that says the table changed; it never carries a
value. The page then reads the rows again through the normal read, so row
rules decide what it sees.

- It works on a published Version. A preview reads draft tables, which send no
  notices, so it fails with `workspace_table_live_preview`.
- The stream opens only when the same call could read the table: the Version
  declares `workspaceTables`, and a row rule of the Gem opens rows to the
  viewer, or to `gem` for a call that acts as the Gem. When the viewer loses access, the page gets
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
  (`workspace_table_no_row_rule`, 403, otherwise).
- Every row rule works, and each viewer hears only of their own rows. Uru checks
  each change as the viewer, under the viewer's own row rules: a notice goes
  out only when a changed row is visible to the viewer now, or was visible
  just before the change (so a row that leaves the viewer's view tells them
  too). The notice names the table and those row ids (`rows` of a `change`
  event, and the argument of `onChange`), never values. Uru checks the
  changes of about 2 seconds together, so a busy table sends at most one
  notice per viewer in that time. When a table changes too fast to check row
  by row, a viewer whose rule shows all rows gets a notice with no `rows`
  (`rows: null`: read the whole table again). Any other viewer gets no
  notice for that burst; every stream sends `refresh_all` at its 5-minute
  end, and the page then reads the rows again. Notices, keepalives and
  the stream's end come only on a fixed schedule from the stream's open, so
  the rhythm of the frames does not follow changes to rows the viewer cannot
  see. A stream always starts at the live end and sends no `id:`; after a
  reconnect the page reads the rows again.
- A stream ends after 5 minutes and the browser reconnects by itself. A
  member holds at most 40 live streams. Streams that run as the Gem share 200
  for the Gem, and the streams of all viewers from outside the workspace share
  another 200. A refused stream (busy, moving, too many streams) ends with
  `unavailable` and does not try again: show a retry that calls `reload`.

## Tables from the Gem's page

A browser-only Gem (a Gem with no server code) reads and writes workspace
tables with `window.uru.tables` (`uru.tables` in `@uru-intelligence/app`).
The calls and answers are the same as in server code: `read`, `aggregate`,
`write`, `batch` and `history`. No SQL text is sent.

```js
const { rows } = await window.uru.tables.read({
  table: 'orders',
  columns: ['title', 'status'],
  orderBy: [{ column: 'title', direction: 'asc' }],
});
```

- Uru applies the row rules. The page never says who the viewer is: Uru reads
  the viewer from the signed-in session (a member, a Share recipient, an app
  user, or a visitor on a link) and the viewer's Gem role. The table's row
  rules for this Gem then decide which rows that viewer reads and changes.
  Never filter rows for privacy in page code.
- A table with no rule that opens it to the viewer's kind gives no rows or
  403 `workspace_table_refused`, and a write gives that 403.
- In the Library, a page call of a Gem with no sign-in of its own runs as
  `member` for a member of the workspace who has the Gem open, as in Gem server
  code. A person of another workspace is a `share_recipient`. Where the Gem declares roles, the person holds the role of their
  row in the people list, else the default role, also the owner. A call that an
  Agent makes runs as `link_visitor`. That row in the list counts for table calls
  only: `/viewer`, queries and actions of the page use the default role there. In a Gem with its own sign-in, the call runs as `app_user` when the
  person signed in to the Gem, else as `link_visitor`: name `app_user` in the
  rules. A page check of a Gem with no server code runs as `app_user`, so a rule
  for `member` alone shows it no rows. Never open a table to `link_visitor` to
  make a preview work: that opens it to everyone with the link.
- `uru.json` must declare `workspaceTables` (`"write"` for `write` and
  `batch`). Preview test data and table aliases work as in server code.
- A `batch` from the page cannot start a job: it is refused with
  `workspace_table_bad_steps`.
- `history` from the page is for members of the Gem's workspace with full
  access to the Gem only: an entry holds old values and who made the change. Any other viewer gets 403
  `role_refused`. Read it in Gem server code and send only what the viewer may
  see.
- A write that repeats a value of a unique column gets 409
  `workspace_table_duplicate`, also when the viewer cannot see the other row.
  Do not make a column unique when its values are private.
- Limits: 120 calls a minute for one viewer, and for one Gem 1200 a minute for
  the members of its workspace and 1200 for all other viewers. All outside
  viewers of a workspace make at most 75 calls a second (429
  `workspace_tables_rate_limited`), and a body of at most 256 KiB.

Follow one table from the page with `window.uru.tables.live`. Each notice
names only the changed rows this viewer sees now or saw just before the
change; it never carries a value. Read the rows again after a notice.

```js
let stream = null;
let stopped = false;
let wait = 1000;
const again = (ms) => {
  if (!stopped) setTimeout(follow, ms + Math.random() * 1000);
};
const follow = () => {
  if (stopped) return;
  stream = window.uru.tables.live({ table: 'orders' }, {
    onEvent: (event) => {
      if (event.type === 'ready') wait = 1000;
      if (['ready', 'change', 'refresh_all'].includes(event.type)) reload();
    },
  });
  stream.then(
    () => again(1000),
    (error) => {
      if (error.code === 'access_revoked') return;
      wait = Math.min(wait * 2, 60000);
      again(wait);
    }
  );
};
follow();
// To stop: stopped = true; stream.cancel();
```

- The call ends when Uru closes the stream after about 5 minutes. Wait a
  moment, open it again and read the rows again, as above. When the viewer
  lost access, the call fails with the code `access_revoked`: do not open it
  again.
- When too many rows change at once for a check, or a check fails, a viewer who sees only some
  rows gets no notice of them. The stream sends `refresh_all` before it ends,
  so the page reads the rows again then.
- Limits: 30 opens a minute for one viewer and 40 open streams for one viewer.
  Visitors with no sign-in share the 40 streams of their network address, and
  the viewers from outside the workspace share 200 streams for one Gem. Past a
  limit the call fails with 429: wait longer before each new try, as above.
- The table needs a row rule for this Gem. A preview gets 409 `workspace_table_live_preview`.

## Row rules on the Gem page

A workspace owner or admin sees a Row rules section in the Gem page's Data
panel or Data tab. The panel lists each workspace table, and the tab the ones
the Gem uses, with this Gem's rule in plain words:
"Every viewer sees every row", "Each viewer sees rows that name their Uru
account", or "Each viewer sees rows that hold their sign-in email". Change
rule runs a dry run first, then saves the rule on the table version it read.

View as in that section shows the rows the Gem shows to one viewer: a member
of the workspace, a visitor email, or nobody signed in (what the Gem's jobs
read). It also lists the named rules in plain words, and View
as takes an outside kind (`app_user`, `share_recipient` or `link_visitor`)
with a Gem role and, except for a Link visitor, an email. It is read only, shows 20 rows by default and at most 50, and is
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
- The block never retires, renames, retypes or drops anything. A field that
  the block leaves out stays as it is, so an older Version keeps working.
  Rename or retire with `tableSteps` (next section). Change a type on the
  table screen or with the `workspace_tables` change tool.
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
- Where Datasets only is on for the workspace, a publish also compares the
  block with the one of the Gem's last Release, so it can tell a change of the
  code from a change of a person. What a person changed stays: a choice they
  removed or renamed, a check rule or default value they changed, a field they
  let be empty. The answer lists each one in `table_rule_notes`. A new default
  value in the code replaces the old one, unless a person changed it too. Any
  editor who can publish the Gem can add to the tables that a Release of the
  Gem made, to tables they own and new tables. For a table that someone else
  owns, the owner or a workspace owner or admin publishes.
- There, `gems.version_publish` can also answer `published: false` with
  `data_plan`: what the publish adds (`adds`), what it leaves (`stays`,
  `kept`), what does not fit (`stops`) and what it must ask (`questions`).
  Nothing changed yet. It asks when a new column can be the new name of a column
  that the block no longer lists, when a person deleted a column or renamed a
  choice that the Version uses, when the code and a person both changed a
  default value, and when rows that exist need a value in a new required field.
  It also asks who sees which rows of each table that the Gem uses and has no
  rule for (`rule:<table>`: `declared:<code>` for the `rules` of uru.json, `own`, `email:<column>`, `all` or `nobody`). `suggested`
  names the answer that the screen selects first; `own` is the rows that the
  person added, and then the Gem's jobs see and change no rows of the table.
  When the Gem has a report, an import, a schedule or a table trigger on the
  table, tell the person about `jobs:own` or `jobs:email:<column>`: people see
  the same rows, and the Gem's own jobs see and change every row. Server code
  that sends no viewer with the call does too, so never send those rows to a page.
  `own` and `email:<column>` count for workspace members and for each person who
  signs in to the Gem itself, also from outside the workspace; with an email
  answer such a person only reads. `all` counts for workspace members, the Gem's
  jobs and the App admins of the Gem. After `nobody`, Uru does not ask again.
  `op=release_create` does not wait: it returns the same questions in
  `data_plan`, and the Gem shows no rows of the table until a person answers
  them in a publish of that Version.
  Put each question to the person who publishes; do not choose for them. Then
  publish the same `version_id` again with `data_answers`, for example
  `{"rename:clients.client_email": "email", "fill:clients.region": "North"}`.
  Write a `datetime` value with its zone, such as `2026-12-24T10:30:00Z`. When
  the answer is `published: true` and `live: false` with questions, the earlier
  Release failed: answer them the same way and publish again.
  Uru makes all the table changes together, or none, and then the Version goes
  live. With `required: true` on a field that is optional now, the publish makes
  it required when every row has a value and no other live Gem uses the table. A
  new required field in a table that another live Gem uses needs a default value.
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
  In an `email` field, and in the column that a people list reads as the
  email, `Ann@x.com` and `ann@x.com` are the same value, as they are for the
  sign-in. When rows hold both, the publish or the rule change stops with
  `workspace_table_email_twins` and names the rows. Uru never merges them: ask
  the person which row is right.
- A field declares its
  rules with `onDelete`, `checks` and `default` (see
  [Change a table](#change-a-table)):

  ```json
  "orders": {
    "fields": {
      "customer": { "type": "relation", "target": "customers", "onDelete": "restrict" },
      "amount": { "type": "number", "checks": [{ "op": "gt", "value": 0 }], "default": { "value": 1 } },
      "owner": { "type": "text", "default": { "viewer": "user_id" } }
    }
  }
  ```

  A publish adds only what is missing: the rules of a new field, a check rule
  the field does not have yet, a default on a field with none, and an
  on-delete choice on a relation field that still unlinks. It never removes a
  rule. A different default or on-delete choice stops the publish
  (`declared_tables_refused`): change it with the `workspace_tables` change
  tool.
- Keys are lower-case names of letters, digits and `_`. At most 20 tables,
  and each table has at most the field limit of a workspace table.
- `rules` says who may see and change which rows. Each rule has the
  form of a named row rule (see [Workspace tables](#workspace-tables)):

  ```json
  "projects": {
    "fields": { "name": { "type": "title" }, "client_email": { "type": "email" } },
    "rules": [
      { "name": "Team", "appliesTo": ["member", "app_user"], "roles": ["team"], "actions": ["read", "insert", "update", "delete"], "match": "all_rows" },
      { "name": "Clients", "appliesTo": ["member", "app_user"], "roles": ["client"], "actions": ["read"], "match": { "all": [{ "column": "client_email", "equals": { "viewer": "email" } }] } }
    ]
  }
  ```

  Declare them for each new table. The test tables of a preview follow them,
  and at the first Publish they are the suggested answer (`declared:<code>`) to
  the question who sees which rows. The person who publishes decides: tell them
  the rules in plain words. A Publish asks only where Datasets only is on for
  the workspace. Elsewhere, a workspace owner or admin sets the rules after it. With no `rules`, a new table shows each member
  the rows with their email when it has one email field, else the rows that
  they added, and people from outside the workspace get
  `workspace_table_refused`. A person signed in to the Gem is `app_user`. A
  person invited by name, also a teammate, who opens the published Gem from
  that invitation is `share_recipient`. A
  member who opens it in Uru is `member`, except on the page of a Gem with its
  own sign-in (see
  [Tables from the Gem's page](#tables-from-the-gems-page)). Save
  refuses a rule that names a field or a role that the Version does not
  declare. Write each rule that the app needs, and never make a rule weaker, merge roles or
  leave a rule out to make the question at Publish shorter. `rules` does
  nothing for a table that is or was live, that a `rename_table` step renames, or whose
  rule a copied Gem takes from its source. Change those rules with
  `set_named_row_rule`. A rule with a new name does not replace the old one:
  remove the old name with `remove_named_row_rule`. The Gem page shows and
  removes every rule, but writes only rules for one kind of viewer and at
  most one role.
- A rule in `rules` may read a [people list](#workspace-tables). Declare the
  list in the same `tables` block, with `rules` of its own. A rule that lets
  people change the list must name `roles`, and never the default role. Give the
  list a unique index on its email and client together, or on the email alone
  when one person has one client:

  ```json
  "client_people": {
    "fields": { "name": { "type": "title" }, "email": { "type": "email" }, "client": { "type": "text" } },
    "indexes": [{ "fields": ["email", "client"], "unique": true }],
    "rules": [{ "name": "Admins", "appliesTo": ["app_user"], "roles": ["admin"], "actions": ["read", "insert", "update", "delete"], "match": "all_rows" }]
  },
  "projects": {
    "fields": { "name": { "type": "title" }, "client": { "type": "text" } },
    "rules": [{ "name": "Clients", "appliesTo": ["app_user"], "actions": ["read"], "match": { "all": [{ "column": "client", "in": {
      "table": "client_people", "column": "client", "viewer": { "column": "email", "is": "email" }
    } }] } }]
  }
  ```

  The first Publish asks one question for the list and all the tables that read
  it (`rule:<list>`, answer `people:<code>` or `nobody`). A later Version does
  not change rules that are set.
- Declaring a table opens no live rows to the Gem. Its first row rule is set at
  Publish or by a workspace owner or admin (see
  [Workspace tables](#workspace-tables)).
- A declared table can start a Gem job when a row changes: write
  `"table": "<key>"` in a data trigger (`jobs.<name>.data`). A job has no
  viewer, so the table needs a rule that lets the Gem read every row: the
  `all_rows` rule, or a named rule for `gem` that can stand beside the rules
  for people. See [Data triggers](triggers.md#data-triggers).


## Rename, remove and fill with tableSteps

The `tables` block only adds. When a new Version renames a field or a
table, removes a field, or fills a new field from old ones, list the change
in `tableSteps` next to `tables`. `tables` names the end state (the new
names), and each step names a table that `tables` declares:

```json
"tableSteps": [
  { "op": "rename_field", "table": "orders", "field": "notes", "to": "details" },
  { "op": "rename_table", "table": "order", "to": "orders" },
  { "op": "remove_field", "table": "orders", "field": "fax" },
  { "op": "backfill", "table": "orders", "field": "label", "formula": "concat(prop(\"title\"), \" - \", prop(\"status\"))" }
]
```

- At publish, the rename and remove steps run in list order, then the
  `tables` block adds what is missing, then the backfill steps run.
- Each step first looks at the workspace tables. A rename runs only while
  the old name is there and the new one is not; it is skipped when the new
  name is already there. When both names are there, the publish stops with
  `declared_tables_refused`. A remove retires a live field and is skipped
  for a retired one: its values stay. A backfill fills only empty values
  that the formula gives a value for: the first 1,000 rows in the publish,
  and the rest in a backfill job that the publish starts. It never changes a
  value that is set. Its formula reads only the row's own
  stored fields and formulas, not a relation, lookup or rollup, and a row
  stays empty when the value does not fit the field (an unknown option, a
  bad email or url). A backfill runs at each publish that
  carries it, so remove it from `uru.json` once it did its job.
- A rename moves every value, link, formula, row rule and history entry with
  it. Gem code that names the old field or table must use the new name in
  the same Version; a call with the old name fails with
  `workspace_table_renamed`, which names the new name.
- A Pour or a copy keeps the table names of its Mold, so it refuses a
  `rename_table` step. Relation fields and tables with links rename too:
  their links follow.
- Each step runs as a dry run first, then through the reviewed change path,
  and goes to the table change log. Only a workspace owner or admin can
  publish a Version whose steps change anything; where Datasets only is on,
  any editor who can publish the Gem can too.
- A step changes only a table that a Release of this Gem made. The table
  change log records the Gem of each table that a Release makes, and a
  rename keeps it. A step on another table stops the publish with
  `declared_tables_step_table_not_own`. A step on a table that another Gem's
  Published Version or newest ready Release declares stops it with
  `declared_tables_step_table_shared`. A rename or a removed field also stops
  when such a Version links a relation field to the table, or when another
  Gem has a row rule on it. Change a table that a person, an
  Agent, a workflow or another Gem made, or one made before December 2026,
  on the table screen.
- A preview does not run the steps: its test tables show a renamed field
  or table as a new empty one until the Version is published.
- A Roll back to a Version from before a rename stops: that Version names
  the old field or table, which the workspace no longer has, and the check
  lists each moved name. Rename it back first (a `tableSteps` step in a new
  Version, or the table screen), or publish a Version that uses the new
  name. The same check stops a Release whose `tables` names an old name
  (`declared_tables_renamed_since`), so an old name never comes back as a
  new empty field. For a table name, the check stops only the Gem that made
  the moved table or that had a completed Release naming the old name, so
  another Gem may make a new table with the freed name. That Gem's new table
  never takes the old name back for the first Gem: its Roll back still stops.
  A moved field name stops every Gem. To make a new field with an old name on
  purpose, add it on the table screen first.
- Each step checks again, right before it runs, that a Release of this Gem
  made its table, so a rename at the same moment cannot point a step at
  another table.

## Test data in a preview

A preview of a Gem never reads or writes the live tables. Each Gem has one
set of test tables for all its previews. The first table call of a preview
makes them from the live tables and the preview's uru.json `tables` block,
with the live row rules and no rows. A newer preview adds its new tables to
them. A table that is not live yet follows the `rules` of its block (see
[Declare tables in uru.json](#declare-tables-in-urujson)). `workspace_tables_query`
`op: preview_status` lists the rules that are active, in plain words. A Release of the Gem drops them, and so do 14 days without a preview
call. Test rows are never copied back to live.

A preview never reads or writes a live bound Dataset either. When Uru makes
a preview, it makes the preview's own copy of each Dataset the Gem binds
(and each result Dataset of a job), with no step for you or the person:

- The copy has the same fields (a relation field is left out) and up to
  1,000 of the newest live rows, at most 50 MB, that the person who makes
  the preview can read. A person who cannot read the live Dataset gets an
  empty copy.
- The Gem code does not change: it names the live Dataset id or name, and
  the preview reads and writes the copy. A job on a preview writes its
  result rows to the copy. Row rules of the live Dataset apply to the copy.
- All previews of a Gem share one copy of each Dataset, so test rows stay
  from one preview to the next. A preview by a person who cannot read the
  live Dataset replaces a copy that another person made with a new empty
  copy. A Release drops the copies, and so do 14 days without a preview
  read or write. A Release always uses the live Dataset.
- The copy does not show in the Library, search or pickers.

A preview sends no emails and no notices, and only reads with connected
accounts ([binding status](accounts.md#binding-status)). Two things still
happen for real. A call that server code makes with its own secret: give such
a secret a test value. A workflow that the Gem's owner starts from a preview:
it runs the saved workflow with its own accounts.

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

- A Dataset that a Gem binds takes the same named row rules as a workspace
  table: `name`, `appliesTo`, `roles`, `actions` and `match`, combined with OR
  (see [Workspace tables](#workspace-tables)). A condition names a field of
  the Dataset by its id, name or SQL name: a text, title, email, phone, url,
  select, status or Created by field, and for a fixed value also a
  checkbox, number (whole numbers) or date field. The viewer's email matches in
  any case; every other value matches exactly.
- Created by with `{ "viewer": "user_id" }` opens the rows that a person made.
  Uru sets it to the verified person who adds the row, and nobody can send or
  change it. A row that a job or a person with no Uru account adds names the
  Binder, so for a person who signed in to the app keep their email in a field
  and compare that. Last edited by cannot
  be used: the next change would take the row away from its person.
- A people list opens the rows of a person's clients, teams or projects, as on
  a workspace table. Keep one row for each person and client in a second
  Dataset that the Gem binds, and name that Dataset by its id:

```json
{ "name": "Clients see their rows", "appliesTo": ["app_user", "share_recipient"], "actions": ["read"],
  "match": { "all": [{ "column": "Client", "in": {
    "table": "<id of the list Dataset>", "column": "Client",
    "viewer": { "column": "Email", "is": "email" },
    "where": [{ "column": "Active", "equals": { "value": true } }] } }] } }
```

- The list Dataset needs a row rule of its own first, and only the Gem's jobs
  or a Gem role that a person must be given may change it. Else a person could
  add themselves, so Uru refuses the save, and a list that is open later opens
  nothing. People who can edit the list Dataset in the Library, and other Gems
  that bind it, can change it too. A change of the list counts from the next call. A list
  can name one person in at most 2,000 rows. A preview reads the live list. A new row must send the
  field that the list decides.
- With no rule, a Dataset is open to every caller of the Gem. With one rule
  or more it is closed except for what the rules open. So set the rules for
  every group at the same time, and add one for the Gem's own jobs:

```json
{ "name": "Own rows", "appliesTo": ["member", "app_user"], "actions": ["read", "insert", "update"],
  "match": { "all": [{ "column": "Owner", "equals": { "viewer": "user_id" } }] } }
{ "name": "Admins", "appliesTo": ["member", "app_user"], "roles": ["admin"],
  "actions": ["read", "insert", "update", "delete"], "match": "all_rows" }
{ "name": "Jobs", "appliesTo": ["gem"], "actions": ["read", "insert", "update"], "match": "all_rows" }
```

- `gem` is a job of the Gem: a schedule, a data trigger, a job that code
  starts. A data trigger on the Dataset starts only when a `gem` rule reads
  every row, and a job that saves its result there needs read, insert and
  update on every row. An owner who opens the Gem is a `member`, not `gem`.
- The server applies the rules on every Gem read and write of that binding:
  in Uru, on links, in a hosted Gem, in jobs and from Agents. Never filter
  rows for privacy in Gem code: the browser, headers and Gem code cannot
  change who the viewer is. An update or a delete also needs `read` on the
  row. A new row that leaves out a field compared to the viewer gets the
  viewer's value. A field compared to a fixed value must be sent.
- Refusals: `row_rule_viewer_required` (a job, or a caller nobody knows, for
  whom no rule opens a row), `row_rule_attribute_missing` (the rule needs a
  fact that the viewer does not have; an owner or editor holds no Gem role),
  and `row_rule_row_refused` (no rule opens this row or this action). A
  person who signed in to the app has no Uru user id: compare their `email`
  or role.
- Dataset SQL writes are refused with `row_rule_sql_refused`, unless the rules
  open every row to the caller for all four actions. Use `upsertRows` and
  `deleteRows`.
- `gem_row_rules` `op="save"` with `artifact_id`, `dataset_id` and `rule` adds
  a rule or replaces the one with the same name (CLI: `uru gems row-rules set
  <dataset-id> --rule '<json>'`). `op="remove"` with `name` takes one away:
  with the last one gone, the Dataset is open again. `op="list"` shows the
  rules. `op="view_as"` with `as_user_id`, `as_role` or `as_kind` (`gem` or
  `link_visitor`) shows the rows that this caller sees, read only, and is
  logged. Save, remove and view as need an editor of the Gem.
- A rule from before named rules shows as `Row rule` and keeps its meaning:
  it opens a person's own rows for all four actions, and nothing to jobs. Add
  a second rule for the jobs; you need not change the first.
