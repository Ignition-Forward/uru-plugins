# Dataset contract guide

Use the MCP tool schema or exported TypeScript types as the final authority.

## Query

A query can include a field selection, filters, search, sort, deleted-row
choice, a bounded page, a total, and server aggregates.

The result includes rows, the exact filtered total when requested, and server
aggregate data. Each row includes its stable row ID.

## Row changes

`upsert` accepts flat row objects. A row without `id` is new. A row with `id`
updates that row. `delete` and `restore` accept `row_ids`.

The service waits for the final database result. A successful response is not a
queue receipt.

## History

History stores row changes. It does not keep full current copies. A detail read
rebuilds one saved state when requested. Restore creates a new forward change.

## SQL

`dataset_sql` accepts one read-only SELECT or WITH statement.
`dataset_sql_write` accepts one INSERT, UPDATE, or DELETE statement. SQL can use
the restricted `dataset_rows` relation. The service changes canonical rows only
after access and schema checks pass.

## Error recovery

- For a conflict, read current rows and retry with new intent.
- For a stale cursor, start a new first page.
- For a size limit, reduce the page or write batch.
- For a rate limit, follow the retry time.
- For an unavailable service, keep the error ID and retry only when safe.
