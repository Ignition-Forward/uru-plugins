# Dataset contract guide

Use the current tool schema or exported types for exact request fields.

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

Use exact schema names or stable property IDs for fields. Tool rows keep
record identity in `row_id` and customer values in `fields`. In Gem SDK rows,
use `row.id` for record identity in advanced filters and `row.fields` for
customer values.

## Row changes and lost replies

`dataset_rows` accepts `{row_id, fields}` objects for `upsert`. Set
`row_id: null` to insert a row. Set it to a saved record UUID to update that
row. Put all customer values in `fields`. `delete` and `restore` take `row_ids`;
delete is a soft delete.

The tool accepts up to 1,000 rows per write. Keep the request body under
1 MB. It validates values before it starts a change. Date values use
`YYYY-MM-DD`. Datetime values use UTC with milliseconds. A successful tool
reply means the database finished the change.

The current `dataset_rows` tool does not accept a caller idempotency key. If a
write reply is lost, read the target rows and `dataset_history` first. Apply
only rows that are still missing. Do not replay a write that may have inserted
rows until you check for duplicates. Tool upsert uses `row_id` for record
identity and `fields` for customer values, so a business property named `id` can
keep its name in tool input.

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

`dataset_restore` accepts an `idempotency_key` and either a `version_id` or the
current dataset revision, current schema revision, and target revision. It
returns a job ID. Use `dataset_job_get` to read that job. Restore adds a new
forward change; it does not move the Dataset revision backward. If its reply is
lost, repeat the same request with the same key.

## Long jobs and source refresh

`dataset_external_source_sync` needs a `dataset_id`, `idempotency_key`,
`expected_dataset_revision`, and `expected_schema_revision`. Read both revisions
with `dataset_get` first. The accepted response includes `commandId`, `jobId`,
state, and a `replayed` flag.

Use `jobId` as `job_id` with `dataset_job_get` or `dataset_job_cancel`.
`commandId` is the command record ID. It is not the job ID. Job states include
`queued`, `claimed`, `running`, `cancelRequested`, `finalizing`, `succeeded`,
`failed`, and `cancelled`. A cancel request may stay in `cancelRequested` until
Uru confirms the stop.

The refresh saves provider pages to a private snapshot, then publishes the full
snapshot at completion. A failed or cancelled refresh leaves the last completed
Dataset rows in place. It does not show partial provider pages.

If the sync reply is lost, repeat the exact request with the same idempotency
key and revisions. This returns the same command and job. To start a new refresh
after a terminal failure, fix the source or connection, read current revisions,
and use a new key. The current API has no separate job retry operation. A
client timeout does not prove that a job stopped; keep its `jobId` and inspect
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
`fields`. The current MCP and CLI tool list has no file
import or export operation. Use bounded `dataset_rows` calls to write parsed
file data through tools.

## SQL

`dataset_sql` accepts one read-only SELECT or WITH statement.
`dataset_sql_write` accepts one INSERT, UPDATE, or DELETE statement over the
restricted `dataset_rows` relation. Name each Dataset and use an account with
manage access.

For `dataset_sql`, a result capped by `max_rows` sets `has_more`. Pass its
`next_offset` back as `offset` to read the next page.

For `dataset_sql_write`, `RETURNING` rows are capped by `max_rows`.
`affected_rows` reports the total rows changed. `has_more` means the response
omitted some `RETURNING` rows. The write has no `offset` and cannot page.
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

- For a conflict, read current rows with `dataset_query` and revisions with
  `dataset_get`, then apply the user's intent again.
- For a stale cursor, start a new first page.
- For a size limit, reduce the page or write batch.
- For a rate limit, follow the retry time when one is returned.
- For an unavailable service, keep the error ID and retry only when safe.
- For a lost write reply, read rows and history before you repeat the write.
