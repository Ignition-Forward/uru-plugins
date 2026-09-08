---
name: uru-datasets
description: Create, inspect, query, change, restore, import, export, and use Uru Datasets from tools or Gems.
---

# Uru Datasets

Use the canonical Dataset tools and SDK. The server owns access checks,
stable identities, history, and committed writes.

## Agent tool workflow

1. Find the Dataset with `library_query`.
2. Read its schema with `dataset_get`.
3. Query rows with `dataset_query`.
4. Use server filters, search, sort, pages, totals, and aggregates.
5. Change rows with `dataset_rows`.
6. Read saved changes with `dataset_history`.
7. Restore a supported saved state with `dataset_restore`.
8. Use `dataset_jobs`, `dataset_job_get`, or `dataset_job_cancel` for long work.

Use `dataset_sql` for read-only SELECT or WITH statements. Use
`dataset_sql_write` for INSERT, UPDATE, or DELETE statements. A SQL write must
name each Dataset and requires manage access.

Create a Dataset with `dataset_manage` and `op: create`. Use file import when
the user gives you a CSV or JSON file. Do not load a large Dataset into client
memory to calculate totals or charts.

## Query rules

- A field can use its exact schema name or stable property ID.
- Returned rows use field names.
- Use `row.id` for row identity in advanced filters.
- Treat cursors as opaque.
- Use server totals and aggregates over the full filtered set.
- Use small pages for large Datasets.

## Row rules

- Use `op: upsert` with flat row objects.
- Omit `id` to insert a row.
- Include `id` to update a row.
- Use `op: delete` with `row_ids` for a soft delete.
- Use `op: restore` with `row_ids` to restore deleted rows.
- A successful write means the database finished the change.

## Gem SDK

Hosted Gems use the `uru.datasets` context from `@uru-intelligence/app`.

```ts
const page = await uru.datasets.queryRows("sales", {
  where: [{ field: "status", op: "eq", value: "open" }],
  sort: [{ field: "amount", direction: "desc" }],
  limit: 50,
});

await uru.datasets.insertRows("sales", [{ name: "New account" }]);
await uru.datasets.upsertRows("sales", [{ id: rowId, status: "won" }]);
await uru.datasets.deleteRows("sales", [rowId]);
await uru.datasets.restoreRows("sales", [rowId]);
```

The SDK also supports `sqlWrite(sql, options)` for existing Gems that need SQL
writes. Keep `dataset_mutation_allowed` false unless the Gem must write.

Do not ask the user for an Uru key. Do not put a token in Gem source. Declare
each Dataset binding in the Gem config.

## Stop rules

- Do not read or write retired Dataset row storage.
- Do not invent Dataset IDs, row IDs, field IDs, or cursors.
- Do not expose credentials in Dataset content or Gem source.
- Do not issue an unbounded read or write.
- Do not report a queued write as complete.

Read [the exact contracts](references/contracts.md) for request fields and
error recovery.
