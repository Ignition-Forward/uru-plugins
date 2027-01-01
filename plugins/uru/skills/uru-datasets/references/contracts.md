# Dataset contract guide

Use the current tool schema or exported types for exact request fields.

## Contents

- [Metadata and IDs](#metadata-and-ids)
- [Queries](#queries)
- [Row changes and lost replies](#row-changes-and-lost-replies)
- [History and restore](#history-and-restore)
- [Long jobs](#long-jobs)
- [Files](#files)
- [SQL](#sql)
- [Error recovery](#error-recovery)

## Metadata and IDs

`dataset_get` returns the Dataset ID, title, description, icon, current revision,
schema revision, property schema, and shared views. Use `dataset_manage` with
`op: update` to change its title, description, icon, or schema.

Dataset IDs identify the resource. A schema has one title property and up to
500 properties. Property IDs identify fields and stay stable when a field name
changes. When you send `properties` to update a schema, send the full wanted
list and keep each existing property ID. Tool rows from `dataset_query` keep
the stable record UUID in `row_id` and customer values in `fields`. All customer
names, including `id`, `row_id`, and `fields`, stay inside `fields`. Use
`row_id` for updates, deletes, and restores.

A property can change its type between `text`, `number`, `select`, `status`,
`date`, `datetime`, `url`, `email` and `phone`: send the same property ID with
the new `type`. Uru converts the value of each row in the same save, deleted
rows too: `"12.50"` becomes the number 12.5, a number becomes its text, and a
date becomes midnight UTC. A blank text becomes an empty
value in a number or date property. When one value
does not convert, for example `"twelve"` or `"1,200"` to a number, nothing
changes, and the answer names the property and the number of rows. Fix those
values, or add a new property. A `datetime` does not become a `date`, because
its time would be lost. `dataset_history` keeps the values from before. Above
about 30,000 rows the change can take too long; then nothing changes, and a new
property is the way.

Schema properties hold the user's business data. A row is one record. Its ID,
row version, and system timestamps describe the record; they are not business
fields. Keep record details separate from customer fields. Do not replace a
valid customer field because its name looks like metadata.

A Dataset has a data revision and a schema revision. A row or metadata change
can move the data revision. A schema change moves the schema revision. Read
`revision` and `schemaRevision` from `dataset_get` before an operation that
asks for them. `dataset_query` does not return these revisions.

## Queries

A query can select fields and set filters, search, sort, deleted-row behavior,
a bounded page, a total, and aggregates. Results include rows, page limits,
offsets, a next cursor when available, and any requested total or aggregates.
The results do not include Dataset revisions. Inspect the current tool schema
for the page field names. Request small pages for large Datasets. Treat cursors
as opaque.

For a Dataset filter with `op: "is_null"`, omit `value` or set it to
`true` to select empty cells. Set `value: false` to select filled cells.

Use exact schema names or stable property IDs for fields. Tool rows keep
record identity in `row_id` and customer values in `fields`. In Gem SDK rows,
use `row.id` for record identity in advanced filters and `row.fields` for
customer values.

## Row changes and lost replies

`dataset_rows` takes a `fields` object for each row in an `upsert`. Insert with
`{"fields":{"title":"Example"}}`. Omit `row_id` or set it to null to insert.
Set `row_id` beside `fields` to the saved record UUID to update that
row. Put all customer values in `fields`. `delete` and `restore` take `row_ids`;
delete is a soft delete. `undo` takes one `change_id` and no rows.

The tool accepts up to 1,000 rows per write. Keep the request body under
1 MB. It validates values before it starts a change. Date values use
`YYYY-MM-DD`. Datetime values use UTC with milliseconds. A successful tool
reply without a `status` means the database finished the change.

A reply with `status: "running"` means Uru accepted the write and still runs
it. This can happen during an Uru release. It is not an error. Do not send the write again. Read `dataset_job_get` with the reply's
`dataset_id` and `job_id` until the state is `succeeded`, `failed` or
`cancelled`. Say that the change is saved only after it is `succeeded`. If you
cannot read the job, say that the change is not confirmed. Gem code gets the
error `job_timeout` instead, with the same `job_id`.

Pass an optional `idempotency_key` (a retry key of 1 to 128 UTF-8 bytes) to
`dataset_rows`. If you lose the reply, repeat the same request with the same
key. Use a new key for a new change. Uru cannot recognize a repeat that has a
new key or no key: a repeated insert adds the rows twice. If you have no key,
check the target rows and `dataset_history` before you write again. Apply only
missing changes.

Tool upsert uses `row_id` for record identity and `fields` for customer values,
so a business property named `id` can keep its name in tool input.

In the Gem SDK, `uru.datasets.queryRows` returns row views with business values
in `fields` and record details such as `id`, `rowVersion`, `createdAt`, and
`updatedAt` beside them. Use `datasetRowForMutation(row)` to carry the row ID and
expected row version into an update. Use `upsertRowViews` to send the row ID,
expected row version, and changed `fields`. This keeps a business field named
`id` separate from the record ID. Pass an `idempotencyKey` with a write. If its
reply is lost, repeat the same request with the same key. Use a new key for a
new intent. Flat `upsertRows` input reserves `id` for the record ID. Use
`upsertRowViews` when a customer field is named `id` or `fields`. Send only
fields that the user asked to change. When the write depends on the full Dataset
state, also pass the
revision returned by `queryRows` as `expectedDatasetRevision`. If the expected
row or Dataset revision changed, read again and apply the user's intent to
current data.

## History and restore

`dataset_history` lists saved changes. It does not store full row copies in the
history list. A detail read rebuilds one saved state when requested. Check the
entry's `restorable` field before you restore it.

To see how one row changed, send its `row_id`. Each entry of the last 30 days
gives who made the change and only the fields it changed, with the values
`before` and `after` it. For a deleted row, only a person who can edit the
Dataset gets entries. To set a value back, write the old value as a normal
update. Pass `next_cursor` as `cursor` for older entries.

To see what one change did, send its `change_id`: the `revision` of an entry
in the list. For a table that a Gem made, the list gives a `change_id`. The
answer has the rows of that change, each changed field with its value `before`
and `after`, and the columns that it changed. For more rows, send
`next_cursor` as `cursor` with the same `change_id`.

`dataset_rows` `op: undo` with that `change_id` takes the change back in one
save, up to 1,000 rows. An added row is deleted, a deleted row comes back, and
a changed field gets its old value. What somebody changed later stays, and
`skipped_rows` names each of those rows with a `reason`: `changedLater`,
`deletedLater`, `restoredLater`, `columnDeleted` or `columnChanged`. Tell the
person about them. `count` is the number of rows that went back. The undo is a
change too: its own `change_id` in the answer undoes it. A change of columns
has no undo. To bring a deleted column back with its values, use
`dataset_manage` `op: update` and add the column with its old `propertyId` to
`properties`. For an ordinary Dataset, `properties` is the whole list, so send
the other columns too; for a table that a Gem made, send only this one.

A table that a Gem made keeps 30 days. There, one save is one change, and one
undo takes back at most 1,000 rows, 4 MiB of old values and 20,000 links. A
row that another row links to since the change stays.

The Uru API has the same calls (`GET /api/platform/datasets/{id}/changes`,
`GET .../changes/{changeId}` and `POST .../changes/{changeId}/undo`). It also
lists the deleted columns of a Dataset and brings one back with its values
(`.../deleted-properties/{propertyId}/restore`).

`dataset_restore` accepts an `idempotency_key` and either a `version_id` or the
current dataset revision, current schema revision, and target revision. It
returns a job ID. Use `dataset_job_get` to read that job. Restore adds a new
forward change; it does not move the Dataset revision backward, so a restore to
the revision before undoes it. A restore to a revision takes back a Dataset of
at most 5,000 rows; a job that stops says why in its error message. If its
reply is lost, repeat the same request with the same key.

A restore to a revision brings the rows back and leaves the columns as they
are now, also when they changed after it. A renamed column is the same column.
An old value is converted to the type that the column has now. A column that is
newer than the revision keeps the value that each row has now, and a deleted
column stays deleted. The job stops, and changes nothing, when a row would come
back with a value that does not convert (`value_not_converted`) or without a
value that is required now (`value_missing`). Its message names the column: give
it the earlier type or make it optional, then restore again.

## Long jobs

Use `jobId` as `job_id` with `dataset_job_get` or `dataset_job_cancel`.
`commandId` is the command record ID. It is not the job ID. Job states include
`queued`, `claimed`, `running`, `cancelRequested`, `finalizing`, `succeeded`,
`failed`, and `cancelled`. A cancel request may stay in `cancelRequested` until
Uru confirms the stop.

A client timeout does not prove that a job stopped; keep its `jobId` and inspect
its status before you start more work.

## Files

The Dataset Library screen imports `.csv`, `.tsv`, `.xlsx`, `.json`, and
`.jsonl` files. One file can be up to 500 MB and contain up to 10,000 data rows.
The XLSX importer reads the first sheet. CSV, TSV, and XLSX use a header row.
JSON accepts an array of objects or a marked Uru export object. JSONL uses
one JSON object per non-empty line. Each JSONL line must be valid JSON.

Review the preview and map each included source column. Importing into an
existing Dataset inserts rows into existing columns; unmatched file columns are
excluded. Imports do not use file values as Dataset row IDs. The marked JSON
export keeps the record ID in `row_id` and customer values in `fields`. Import
unwraps rows only when the file has the `uru.dataset-export.v1` format marker.
An unmarked JSON file keeps its keys as customer fields. Use `dataset_rows` when
you must update existing rows by their Dataset IDs.

The Library importer creates a new Dataset first, then saves rows in separate
batches of up to 250 rows and 750,000 JSON bytes. A single row over that byte
limit fails. If a later batch fails, the Dataset and earlier rows stay saved.
The open screen keeps its saved batch position for a retry. After a page reload,
that progress is gone. A new import can create another Dataset or add duplicate
rows. Read current rows before you repeat an import. If the screen says an
import is still processing, refresh the Dataset and check its rows before you
start another import.

The Library exports current rows as CSV or JSON. It streams the file. If the
Dataset changes during export, the transfer stops and the file can be
truncated. Start a new export. CSV names the record ID column `row_id`. JSON
uses `{ "format": "uru.dataset-export.v1", "columns": [...], "rows": [...] }`;
each row has `{row_id, fields}`. The column list keeps an empty Dataset
importable. Customer fields named `id`, `row_id`, or `fields` stay inside
`fields`. CSV writes empty text as `""` and leaves a cell empty for no
value. It writes a JSON property's value as JSON text.

### File import and export through tools

`dataset_import` (CLI `uru datasets import <dataset-id> --file <path>`) adds
the rows of one file to an existing Dataset. `format` is `csv` or `json`.

- Columns: each CSV header or JSON key names a property by its export name,
  its name or its stable property ID. A column that names no property refuses
  the file. The record ID column `row_id` is skipped, so an import always adds
  new rows; use `dataset_rows` to change rows by ID. Properties the Dataset
  fills itself (created and edited time and person, unique ID) are skipped.
  The result lists `columns` and `skippedColumns`.
- CSV cells: the first line is the header. An empty cell with no quotes is no
  value. `""` is empty text. A number cell becomes a number, `true` or
  `false` (any case) becomes a checkbox value, and multi-select and JSON
  cells hold JSON text.
- JSON: an array of objects, or a `uru.dataset-export.v1` file from
  `dataset_export`. Values keep their JSON types.
- Limits: at most 1,000 rows, 10,000 values, and 1,048,576 bytes of file
  text and of row data in one import. Split a larger file and import each
  part. A file with no data rows is refused.
- All or nothing: the rows save with one row write, as one revision, with
  the rights and value checks of `dataset_rows`. A bad file names the column,
  or the row (`rows[N]`, counted from 0 after the header), the property and
  the type it needs. Nothing is saved, and the Dataset stays as it was.
- Without `idempotency_key`, the same file into the same Dataset saves its
  rows once, so a retry after a lost reply or a timeout is safe. Pass a new
  key to import the same file again on purpose. Pass
  `expected_dataset_revision` to import only if the Dataset did not change.
- A Dataset that changes during an export gives a retryable
  `dataset_conflict`. Export again.

`dataset_export` (CLI `uru datasets export <dataset-id> [--format csv|json]
[--out <path>]`) returns the same file as the Library download in `content`,
with `fileName`, `contentType`, `revision` and `byteCount`. An answer over
1,048,576 bytes is refused: download it from the Library, or read rows in
pages with `dataset_query`. A Dataset that a share recipient may not
download is refused.

An export imported into a Dataset with the same schema keeps every value and
type. The record IDs and the properties the Dataset fills itself are new. A
CSV export puts `'` before text that a spreadsheet would run as a formula (it
starts with `=`, `+`, `-` or `@`), and the CSV import takes that `'` off again.

Both tools need the release switch `dataset_file_tools`, which is off in Production today.
While it is off, they refuse with `dataset_file_tools_off`.

## SQL

`dataset_sql` accepts one read-only SELECT or WITH statement.
`dataset_sql_write` accepts one INSERT, UPDATE, or DELETE statement over the
restricted `dataset_rows` relation. Name each Dataset and use an account with
manage access.

A statement has at most 100,000 characters. It reads and writes `dataset_rows`
only, with plain SQL functions. It fails with `sql_name_not_allowed` when it
uses a PostgreSQL system table, a name that starts with `pg_`, a function with
a schema in front of its name, a type or function that names database objects
(`regclass`, `format_type`), or a function that changes a setting or runs SQL
from text (`set_config`, `query_to_xml`), also when a text value holds one of
those two names. It fails with `sql_not_whole` when a quote, a comment or a
parenthesis has no partner.

`dataset_rows` holds the deleted rows too, with `deleted` true. Add
`WHERE NOT deleted` to read live rows only, also in a count or a total. A person who cannot edit a Dataset, and Gem code,
may get its live rows only.

For `dataset_sql`, a result capped by `max_rows` sets `hasMore`. Pass its
`nextCursor` back as `cursor`, with the same `sql`, `dataset_ids` and
`max_rows`, to read the next page.

For `dataset_sql_write`, `RETURNING` rows are capped by `max_rows`.
`affectedRows` reports the total rows changed. `hasMore` means the response
omitted some `RETURNING` rows. The write has no `cursor` and cannot page.
Do not repeat the write to fetch omitted rows. Set `max_rows` before the write
when the expected `RETURNING` rows are more than the default. Then read other
changed rows separately with `dataset_sql` or `dataset_query`, using stable IDs
or a safe filter from the original intent.

A SQL write does what the statement says:

- One statement changes at most 1,000 rows (`max_affected` is at most 1,000).
  One Dataset takes at most 10,000 changed values and 1 MiB of changes from one
  statement. A larger change fails before anything saves. Split it with a
  `WHERE` condition.
- The statement's changes to one Dataset save as one Dataset revision, or none
  of them save. A write by someone else after the statement read the rows
  refuses the statement; read the rows again and send a new statement.
- A statement over 2 or more Datasets saves one Dataset at a time, in
  Dataset ID order. It is not atomic across Datasets. If a later Dataset
  refuses its change, the earlier Datasets stay changed.
- `INSERT` makes new rows. The Dataset gives each new row its ID. An ID that
  the statement sets (any UUID version) is replaced, and `RETURNING` shows the
  new ID, also inside JSON values. An `UPDATE` cannot change a row's ID.
- Row data cannot hold the ID that the same `INSERT` gives a new row: the
  saved value would name no row, so the statement fails before anything saves.
  Insert the rows first, then set the value with an `UPDATE`.
- `data - 'Field'` removes that field from the row. Only fields whose value
  changed are written.
- A change to the data of a deleted row keeps the row deleted. Set
  `deleted = false` to restore it. A `DELETE` of a deleted row changes
  nothing.
- Pass `idempotency_key` (at most 91 characters). Each Dataset saves its change
  under the key and its Dataset ID. A resend of the same statement with the same
  key returns the first result, with `replayed: true`, and does not run the
  statement again. When the first result had too many `RETURNING` rows to keep,
  the resend has `returning_rows_kept: false` and the saved row IDs in
  `committed`. The same key with another statement fails. A refusal also stays
  saved under the key, so give a new attempt a new key.
- A resend while the first send still runs waits for it and returns its
  result.
- In a statement over 2 or more Datasets, `partial_write` means that some
  Datasets saved the change and the others did not. The error names both.
  It happens when a later Dataset refuses its change after an earlier
  Dataset saved, and when a resend finds that the first send stopped between
  Datasets. A resend with the same key also fails with `partial_write`. Do
  not send that statement again, not even with a new key: that writes the
  saved Datasets again. Check the Datasets that did not save, then write only
  what they still need, with a new key.
- When access to the Dataset changed after the first send, a resend cannot
  read the saved write and fails. That write may already be applied: check
  the Dataset before you send the statement again with a new key.
- `committed` lists each Dataset's saved change: its revision, and the inserted,
  updated, deleted, and restored row IDs.

## Error recovery

Explain a failure in plain language. Say what may have been saved and what the
user can check next. Keep an `error_id` for support. Do not show internal code
names, credentials, raw provider replies, or private row data.

- For an invalid value, the error names the row, the property, and the type of
  value that the property needs. `fieldErrors` lists each bad value. Fix those
  values, then send the write again.
- For a conflict, read current rows with `dataset_query` and revisions with
  `dataset_get`, then apply the user's intent again.
- For a stale cursor, start a new first page.
- For a size limit, reduce the page or write batch.
- For a rate limit, follow the retry time when one is returned.
- For an unavailable service, keep the error ID and retry only when safe.
- For a lost write reply, read rows and history before you repeat the write.
