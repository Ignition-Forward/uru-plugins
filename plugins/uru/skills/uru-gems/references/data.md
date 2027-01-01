# Data in a Gem

## Contents

- [Datasets](#datasets)
- [Storing data for viewers](#storing-data-for-viewers)
- [Accepting a file from the user](#accepting-a-file-from-the-user)
- [Dataset V2](#dataset-v2)

## Datasets

- New Gem code stores and reads rows with `uru.tables` (see
  [workspace tables](tables.md#workspace-tables)), not with `uru.datasets`.
  Read [where to keep new rows](#where-to-keep-new-rows) first.
  A browser-only Gem calls `window.uru.tables` from its page, and Uru applies
  the row rules (see [tables from the Gem's page](tables.md#tables-from-the-gems-page)).
  The `uru.datasets` calls keep working in existing Gems, also after their
  Dataset is on a table. Uru changes no code of a Gem.
- Read `uru-datasets` for Datasets.
- Declare each Dataset in `uru.json`.
- Keep Dataset writes disabled unless the Gem must write.

Dataset V2 is the current Dataset contract. Keep Dataset IDs stable and use
server-side pages, filters, totals, and aggregates.

To see every Dataset a Gem uses, call `gem_query op="datasets_list"` (CLI
`uru gems datasets <gem>`; on the Gem page, Data: a panel, or a tab for a
person who turned on New Gem page in Settings > You > Early features). Each
entry in `datasets` gives its `state`, its exact `rows`, its `last_change`, `row_rules` and
`other_gems`. The answer's `row_limit` is the row limit for each entry. `own_databases`
names each Postgres or MySQL database that the Gem's own code opens; Uru shows no
rows of those. Read it before you change a Dataset another Gem uses, and
before a data restore. A `no_access` Dataset is one the person cannot read:
ask its owner for access; do not bind another Dataset in its place.

### Save related rows together

Use one write for each Save action. If you send two requests, a rate limit
can stop the second after the first has saved. For a case and its values,
keep the values on the case row or send all the rows together.

- For one existing Dataset, send all rows in one call. For example, use
  `await window.uru.datasets.upsertRows(datasetId, rows, { idempotencyKey })`
  in the browser. Use the same key and unchanged rows for a retry.
- For related workspace tables, use [one table batch](tables.md#workspace-tables)
  with one `batchKey`. Do not split the save if the batch is unavailable.

Keep the inputs until the save succeeds. If Uru cannot confirm the save,
show that the save is unconfirmed and check the saved rows. Wait for
`retryAfterSeconds` if Uru gives a delay. Use a new key for a changed save.

### Where to keep new rows

Decide by who opens the Gem, before you write data code:

| Who reads or writes the rows | Where to keep them |
| --- | --- |
| Gem server code or a job, for workspace members with full access | `uru.tables` |
| A viewer with a Gem role, a person signed in to the Gem, a Share recipient or a Link visitor | `uru.tables`. People who are not members of the workspace need a named row rule |
| The page of a Gem with no server code | `window.uru.tables`, with a named row rule for viewers who are not members |

Test one read before you build the rest of the app: add a row that the rule
opens, and read it as such a viewer. No row, or a 403, means that no row rule
fits that viewer yet. To see which newer features are on in the workspace, call
`gem_query op="features"` (CLI `uru gems features`): each entry has `on`, what it
gives, and what to do while it is off.

For a bound Dataset, list it in each role that may read it when the Gem
declares roles. On the page of such a Gem, a person signed in with the Gem's
own sign-in reads its rows by their role and the row rule. In a Gem without
roles, they see only the rows that they added. To show them shared rows there,
read the Dataset in Gem server code.

### Existing Datasets in a browser-only React Gem

Use this example for a React Gem that already uses a Dataset. For new data,
use workspace tables.
A table and a Dataset use different calls.

Add the Dataset ID to `bindings.datasets` in `uru.json`. Pass the same ID to
`window.UruSDK.useDataset` at the top of the React component. The Gem page
supplies this function. It needs no server code or API key in the Gem.

This example lists one page and adds an item. Replace `datasetId` with the
bound ID. Use the property ID from your schema in place of `Name`.

```jsx
function Items({ datasetId }) {
  const page = window.UruSDK.useDataset(datasetId, { limit: 25, offset: 0 });
  const [name, setName] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [problem, setProblem] = React.useState("");

  async function add(event) {
    event.preventDefault();
    if (saving || !name.trim()) return;
    setSaving(true);
    setProblem("");
    try {
      await page.upsert([{ Name: name.trim() }]);
      setName("");
      page.refetch();
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Check the saved rows before you try again.");
    } finally {
      setSaving(false);
    }
  }

  if (page.error) return <p role="alert">{String(page.error)}</p>;
  const waiting = page.loading && page.rows.length === 0;
  return (
    <>
      {waiting && <ItemsLoading />}
      <ul>{page.rows.map(row => <li key={row.id}>{(row.fields ?? row).Name}</li>)}</ul>
      <form onSubmit={add}>
        <input aria-label="Name" value={name} onChange={event => setName(event.target.value)} disabled={saving} />
        <button disabled={saving || !name.trim()}>Add item</button>
      </form>
      {problem && <p role="alert">{problem}</p>}
    </>
  );
}
```

`ItemsLoading` is the skeleton of the list: copy it, `ItemsHead`, `Skeleton` and
`SKELETON_CSS` from the [data app example](../templates/data-app/main.tsx), and
read [loading screens](loading.md#react-gem-with-datasets).

For a read-only view, omit the form and keep writes off. To allow a save,
set `dataset_mutation_allowed` to `true` in `uru.json` and check that the
viewer has write access. A filter in the page cannot protect private rows.
Test in the Library and on a test link with the intended access. If a save
times out, check the saved rows before you repeat it.

See the [data app example](../templates/data-app/main.tsx) for the TypeScript types.

### Typed Dataset rows

Run `uru gems types` in the Gem folder. It reads the Dataset ids in
`uru.json` `bindings.datasets`, gets each schema from Uru, and writes
`src/uru-types.ts` (`--out` changes the file). The file has one row type and
one Standard Schema for each Dataset, and `datasets`, the schemas by Dataset
id. "Northwind Orders" gives `NorthwindOrdersRow` and `northwindOrdersRow`.

- The file imports nothing, so it works with SDK 2.4.0 and with any library
  that takes a Standard Schema (Zod, Valibot, ArkType).
- Check each row from a Dataset with the schema before you use it. A row that
  passes has the row type; a row that fails gives one issue per bad field.
- Run the command again after a Dataset schema changes. Do not edit the file.
- An unknown property type stops the command. It never writes a loose type.
- It also types each table in `uru.json` `tables` (`orders` gives
  `OrdersTableRow`, `ordersTableRow` and `tables.orders`). See
  [Workspace tables](tables.md#workspace-tables).

A declared query in `capabilities.queries` needs an `upsert_binding` with
`source_ref_type=query` (and the Dataset or other source ref) before
`release_create` will admit that capability. A Dataset bound only as a
resource role is not enough for a named query.

## Storing data for viewers

A Gem that declares `storage` keeps JSON values with `uru.storage.get`, `put`,
`delete`, and `list`. Each viewer has personal values by default. Pass
`{ shared: true }` for the one shared scope that every viewer reads and
writes. Before a viewer's first shared write, Uru asks: "Your data will be
visible to others using this Gem." A No saves nothing, so handle a refused
write. A value is at most 256 KiB, and a key 1 to 1000 UTF-8 bytes. Values,
uploads and output files share the Gem's one storage limit: 1 GB, or
`limits.storageMb` in [`uru.json`](uru-json.md). The store is the same for preview
and every release, and it stays the same when Uru moves the values into the
workspace's own database. Unpublishing deletes the stored values only: uploads
and output files stay, and they still count in the limit. Read
[Executor operations](executor.md#store-named-json-values) for the
full rules.

Personal values keep viewers apart for convenience, not for security. Read
[who is viewing](viewer.md) before you keep data per person.

## Accepting a file from the user

A Gem that declares `storage` can also accept a file. Use it when the Gem needs
the user's PDF, image, or recording. Do not send file bytes through a query, an
action, or `uru.storage`: those carry JSON only, and the runtime refuses a body
above 100 KB.

Call `createUruUploadsContext` from `@uru-intelligence/app` and use
`uploads.upload(file)`. It asks Uru for a grant, sends the bytes straight to
object storage, and returns the platform's own verdict: a `state` and an
`outcome`. Handle every `state`:

- `verified` (outcome `verified`) — the file is stored, and `sizeBytes` is the
  size Uru measured.
- `granted` with outcome `pending` — nothing has arrived yet. The grant is
  still open; call `uploads.complete(uploadId)` again.
- `rejected` (outcome `unverifiable`, `size_mismatch`, or `type_mismatch`) —
  the object did not match the grant. It has been deleted. `cleanupFailed` is
  true only when Uru could not remove it. Outcome `file_refused` means the
  type check or the safety scan refused the bytes; no byte of them is
  readable.
- `expired` (outcome `expired` or `absent`) — the window closed. Ask for a new
  grant.

A file over 10 MiB goes in 10 MiB parts, four at a time. A part that fails is
sent again up to three times, and a retry of the same file with the same
`idempotencyKey` reuses the open grant. Pass
`onProgress: ({ sentBytes, totalBytes }) => ...` to show progress.

The limits are 100 MiB for one file and ten open grants at a time. The bytes
count in the Gem's one storage limit: 1 GB, or `limits.storageMb`, shared by
uploads, output files and stored values in every environment. A grant works once.
A 503 `gem_file_check_unavailable` from `complete` means the check is busy or
does not answer: call `complete` again. Uru derives the object key and the
link lifetime; the Gem names only a filename, a media type, and a size.

Uploads and `uru.storage` share one switch. Turning `storage` off with
`capability_set_enabled` closes both. With `"notices": true`, `uru.notify` tells owners and editors ([notices](operate.md#notices)).

Each file belongs to the signed-in person who uploaded it. `uploads.list({ cursor })` and `uploads.delete(uploadId)` reach only that person's files (and the Library copy). A deleted file waits 30 days in the Gem's trash, where an editor can put it back ([operations](executor.md)). An email visitor has 100 MiB in one Gem; past it, a grant is refused with 413 `visitor_upload_quota_exceeded`, so offer the list.

A file can belong to a table row instead, such as a document for a client. With SDK 3.4.0 or later, send it with
`uploads.upload(file, { row: { table, id } })` and list with
`uploads.list({ row: { table, id }, cursor })`.
Whoever may read the row opens the file, and whoever may change the row adds or
deletes it. Uru asks the row rules on every call, so a copied id or a person
who lost the row gets 404. The person who sent the file has no extra right.
The files stay closed after the row is deleted, but their bytes still count
for the sender and for the Gem, so delete the files before the row. A table that
holds a moved Dataset takes no row files. The caller must be signed in to
the Gem. `gems.visitor_files` does not show these files.
Where the release switch `gem_row_files_outputs` is on, a Gem that declares
`fileOutputs` and no `storage` keeps row files too, and no other upload.

Gem server code and jobs read the files of a row too, with SDK 3.5.0 or later:

```ts
const { files, nextCursor } = await uru.tables.files({ table: 'documents', id });
const file = await uru.tables.readFile(files[0].uploadId);
const bytes = await file.arrayBuffer();
```

`readFile` gives a standard `Response`: read a large file piece by piece from
`file.body`, because a Worker has 128 MB of memory. Code that runs for a person
opens what that person may open. A job has no viewer, so it needs a row rule
that opens the row to the Gem: `appliesTo` with `gem` and `read`, or `all_rows`.
Such a file reads only: people add and delete it from the page. A file that a
person sent without a row answers 404 here.

A visitor of an open
link who did not sign in can send a file too. Declare
`"openLinkUploads": { "accept": [".pdf", "image/*"], "maxMb": 10, "maxFiles": 5 }`
beside `"storage": true`: `accept` has the syntax of the HTML `accept`
attribute, `maxMb` is 1 to 25, and `maxFiles` (1 to 20) counts for one visitor
in 24 hours. Such a visitor only sends: a read, list or delete is 403
`gem_open_upload_send_only`. Say so on the form before the visitor sends a
file ("You cannot open the file here after you send it"), and show its name and
size from the browser as the receipt. Save the `uploadId` in a table. The Gem's owner and
editors, signed in on a workspace Link, read it with `uploads.read(uploadId)`, and `gems.visitor_files` with no
`visitor_email` lists these files. They fill at most half of the Gem's storage.

To show or download a stored file later, read
[reading back a file the user uploaded](authoring.md#reading-back-a-file-the-user-uploaded).

## Dataset V2

Dataset V2 is the only current Dataset contract. Uru moves the rows of a
Dataset from its older store to a typed table of the workspace. The Dataset
keeps its id, properties, saved Versions, row history and permissions, and the
same calls read and write it, so Gem code does not change. New source, CLI, MCP,
and API callers use the current Dataset names.
