# Dataset V2 contract guide

Use the MCP tool schema or exported TypeScript types as the final authority.
This guide records the stable rules an Agent must carry.

## Query

A V2 query identifies one Dataset and includes:

- a returned property-id selection or all properties;
- a supported typed filter or no filter;
- an ordered sort;
- deleted-row inclusion;
- a bounded page and opaque cursor;
- the supported count or aggregate mode.

The response includes Dataset revision, schema revision, rows, and page
information. Each row includes its stable row id and row version.

## Row commands

`rowsUpsert` entries contain:

- `rowId`;
- `expectedRowVersion`;
- `mode` as `patch` or `replace`;
- `fields` keyed by property id;
- `unsetPropertyIds`.

`rowsDelete` and `rowsRestore` entries contain:

- `rowId`;
- `expectedRowVersion`.

The current request limits are 1,000 rows, 10,000 cells, and 1 MiB. A current
tool schema can set a lower limit.

## Restore

A native restore request includes:

- a new idempotency key;
- the expected Dataset revision;
- the expected schema revision;
- a target revision older than the current Dataset revision.

Restore creates a new forward revision. It does not move the current pointer
backward.

## Jobs

Expected job states are:

- `queued`;
- `claimed`;
- `running`;
- `cancelRequested`;
- `finalizing`;
- `succeeded`;
- `failed`;
- `cancelled`.

Keep the job id. Poll at a bounded interval. Stop on a terminal state.

## Error recovery

- `schema_conflict`: read the schema and rebuild property-id inputs.
- `dataset_conflict`: read the current Dataset revision.
- `row_conflict`: read the affected current row.
- `idempotency_conflict`: use a new key only for new intent.
- `stale_cursor`: restart the query from a fresh first page.
- `result_limit` or `mutation_limit`: reduce the bounded request.
- `rate_limited`: respect retry guidance.
- `dependency_unavailable`: retain the durable handle and retry only when safe.
- `capability_unavailable`: do not use an old fallback.

Always preserve the returned error id in the user report.
