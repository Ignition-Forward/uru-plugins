# Source authoring

## Contents

- [Source contract](#source-contract)
- [Reading one saved state](#reading-one-saved-state)
- [Libraries in an HTML Gem](#libraries-in-an-html-gem)
- [Call an action from an HTML Gem](#call-an-action-from-an-html-gem)
- [Size rules](#size-rules)
- [Pictures, fonts, and other files a Gem serves](#pictures-fonts-and-other-files-a-gem-serves)
- [Full-stack applications](#full-stack-applications)
- [Tests and lint](#tests-and-lint)
- [SDK and named storage](#sdk-and-named-storage)
- [Reading back a file the user uploaded](#reading-back-a-file-the-user-uploaded)
- [Workspace brand](#workspace-brand)
- [Outside Postgres database](#outside-postgres-database)

## Source contract

Every Gem has one root `uru.json`.

```json
{
  "schema": "uru.gem.v2",
  "schemaVersion": 2,
  "name": "Account Review",
  "description": "Review account health and next steps.",
  "framework": "tanstack_start",
  "entry": "src/start.ts",
  "servingMode": "top_level_app",
  "runtimeIntent": {
    "server": "required"
  },
  "bindings": {
    "datasets": [],
    "tools": {},
    "ai_models": [],
    "personas": [],
    "secrets": {},
    "external_connections": []
  },
  "capabilities": {
    "queries": [],
    "actions": {},
    "jobs": {}
  },
  "dataset_mutation_allowed": false,
  "storage": false
}
```

The source declares intent. Uru compiles runtime authority and selects
infrastructure. Do not author deployment ids, provider choices, compiled
capabilities, grants, runtime manifests, or credentials.

Read [the `uru.json` reference](uru-json.md) when you need exact
framework, serving, binding, or capability fields.

The authoring value `ssr` is rejected. Uru does not expose request-time SSR as
a Gem serving mode. Use `top_level_app` and ship the server bundle in the same
Version when the Gem needs request handling.

## Reading one saved state

`fs_tree` and `fs_read` name the saved state they show in
`currentSourceRevisionId`. To read many files, or many pages of one file, as
one set, pass that id as `source_revision_id` on each `fs_read` (and on
`fs_tree` to list an older state). Every file then comes from that one state,
even if someone saves during your reads. A state the Gem does not have gives
`source_state_unavailable` and reads nothing: list again with no
`source_revision_id`, then read from the state that list names. From the CLI,
`uru pull` does this for you, and `uru gems fs ls|read --source <id>` reads
one state.
Only an owner or editor of the Gem can read an older state, like Version
history. Others can name only the current state.

## Libraries in an HTML Gem

**A `<script src="https://…">` in a Gem never loads.** The Gem runtime document
is served under a content security policy whose `script-src` lists this Gem's
own origin, inline scripts, `blob:` and `data:` — and nothing else. Every
third-party host is refused by the browser. There is no exception, no
allowlist to join, and no error the page itself can catch: the page simply
renders with the library undefined. The same rule applies to `<link href>` and
to a CSS `@import`.

Name the library in `dependencies` instead. The platform serves its own copy
from this Gem's origin, at `/vendor/<name>/<version>/<file>`, and the runtime
injects the script tag for you:

```json
{
    "schema": "uru.gem.v2",
    "schemaVersion": 2,
    "framework": "single_file_html",
    "entry": "main.html",
    "servingMode": "static_prerender",
    "dependencies": ["chart.js", "d3"]
}
```

Then use the library's browser global — `Chart`, `d3`, and so on. Write no
script tag for it at all.

The vocabulary is closed to the libraries the platform actually vendors a
browser build for: `chart.js`, `d3`, `lodash`, `lucide-react`, `mammoth`,
`mathjs`, `papaparse`, `plotly.js`, `tensorflow`, `three.js`, `tone`, and
`xlsx`. Any other name is **refused when the file is
written**, and the refusal lists the accepted set. A name that would load
nothing is never quietly accepted.

`dependencies` is read only by `single_file_html` and `static_site`. Every
other framework resolves its libraries from the imports its sources write, and
a declared list there would REPLACE that result rather than add to it, quietly
unloading a library the code still imports — so those frameworks refuse the key.

### What the build does with a CDN script you left in

If the document still carries a `<script src>` pointing at a third-party copy
of a library the platform vendors, the build resolves it: the library is added
to the dependency list, the tag is rewritten in place to the same-origin
`/vendor/…` tag that loads, and a build warning names the library and that URL.
Fix the source — a resolved tag is a warning, not a feature.

If nothing vendored matches, the build cannot help. It leaves the tag alone and
warns, naming the URL. Inline the code, add it as a file in the Gem, or pick a
library from the list above.

The build only ever resolves a tag that names the WHOLE library. A plugin
published under it (`three/examples/jsm/controls/OrbitControls.js`) and your own
script that merely lives under a library-shaped path
(`analytics.example.com/d3/collect.js`) are left exactly as written — the
vendored bundle is not a replacement for either. Markup inside an HTML comment
is not markup, and is never read or rewritten.

`recharts` and `shadcn-ui` are vendored, but only for React Gems: both builds
read `React` off `window`, and an HTML Gem has no React runtime. They are not
accepted names here.

### Warnings on a Gem that built successfully

A build can succeed and still have found a real problem. A blocked resource, a
resolved CDN script, and a syntax error inside one inline `<script>` are all
recorded as build warnings while `build_status` stays `ready` — taking the whole
Gem dark over one bad script would be worse than rendering the rest of the
document. The Gem preview shows them above the running Gem — a published
public page never does, because a visitor cannot act on them. Read the warnings
after every build; a Gem that renders is not proof that everything in it ran.

## Call an action from an HTML Gem

A `single_file_html` Gem can call `window.uru.fn.action` on a Uru page
that provides it. No package import is needed. Opening `main.html` on disk
does not connect it to Uru.

This example reads a stock count on page load. It assumes a **sample**
read-only connector that returns `{ "count": 12 }`. For a real Gem,
[discover and bind the tool](accounts.md#tool-discovery-to-gem-calls).
Use its integration, operation, required inputs and result shape.
For a Uru workspace table, use [workspace tables](tables.md) instead.

`uru.json`

```json
{
  "schema": "uru.gem.v2",
  "schemaVersion": 2,
  "framework": "single_file_html",
  "entry": "main.html",
  "servingMode": "static_prerender",
  "runtimeIntent": {},
  "bindings": {
    "datasets": [],
    "ai_models": [],
    "personas": [],
    "secrets": {},
    "external_connections": [],
    "tools": {
      "stock": { "integration": "example_inventory", "operations": ["read_count"] }
    }
  },
  "capabilities": {
    "queries": [],
    "jobs": {},
    "actions": {
      "readStock": {
        "toolRole": "stock",
        "operation": "read_count",
        "inputSchema": {
          "type": "object",
          "properties": {
            "report": { "const": "stock" },
            "region": { "enum": ["north", "south"] }
          },
          "required": ["report", "region"],
          "additionalProperties": false
        }
      }
    }
  },
  "dataset_mutation_allowed": false
}
```

`main.html`

```html
<!doctype html>
<html lang="en">
<title>North stock</title>
<p id="stock" role="status">Loading stock…</p>
<script>
  async function loadStock() {
    const status = document.getElementById("stock");
    if (typeof window.uru?.fn?.action !== "function") {
      status.textContent = "Stock needs a Uru page with action support.";
      return;
    }
    try {
      const reply = await window.uru.fn.action("readStock", {
        report: "stock",
        region: "north"
      });
      if (!reply.ok || reply.pending ||
          !["succeeded", "cached", "refreshed"].includes(reply.state)) {
        status.textContent = "Stock unavailable. Request state: " + reply.state;
      } else if (!Number.isInteger(reply.result?.count)) {
        status.textContent = "The report returned no stock count.";
      } else {
        status.textContent = "North stock: " + reply.result.count;
      }
    } catch {
      status.textContent = "Could not load stock. Check access and try again.";
    }
  }
  loadStock();
</script>
</html>
```

Use a read-only operation for automatic loads. Uru can reuse a recent
answer. Check the [limits of action input](uru-json.md#limit-action-input)
before choosing a tool.

## Size rules

Source has two ceilings. One file may be 5,000,000 bytes. A whole Gem may be
25,000,000 bytes across 400 files.

Where a picture goes depends on the framework:

- For `single_file_html`, `static_site`, `react`, `vite_react`,
  `tanstack_start`, or `server_function`, put the picture as a real file under
  `public/`. Never paste picture bytes into code.
- For those frameworks, a picture already in the Library or this chat: never
  send it as base64. Call `op="fs_import"` with `library_paths` or
  `thread_file_ids` and `target_dir="public"`. The server copies it with the user's access and the
  normal checks, refuses an existing path unless `replace=true`, and returns
  warnings: tell the user each one.
- For larger files use `uru push` in a shell. With only `execute`, send one
  part per program. A program holds 65,536 characters.
  1. Start `fs_upload` with `upload_phase: "begin"`, `part_bytes: 36864`, the
     Gem path, a new UUID as `upload_id`, the current `base_source_revision_id`
     and `files: [{path, sha256, bytes}]`. Use each complete file's hash and size.
  2. Use `upload_phase: "part"`, the same Gem path and `upload_id`, the file's
     `sha256`, byte `offset` and `content_base64`. Start at zero. Send 36,864
     bytes (49,152 Base64 characters) per part, then the remaining bytes.
     Set `part_bytes` only at the start.
  3. If a reply is lost, repeat the same part at the same offset. To resume,
     repeat the original begin call. Use the returned offset for each hash
     if available. Otherwise repeat the same parts from zero.
  4. Within 15 minutes, call `fs_sync` with the original Gem path, `upload_id`,
     `base_source_revision_id` and `files`. Include any `uru.json` edit inline.

Count the cost before you write:

- Base64 makes a file 1.33x bigger. A 3,000,000-byte photo costs 4,000,000
  characters of source.
- Keep any one picture under 500,000 bytes. A phone parses a bundle 2 to 5
  times slower than a laptop, and the bundler warns at 512,000 bytes.
- Never put video or audio in Gem source. Put the file in the Library, or take
  it at run time with an upload.

## Pictures, fonts, and other files a Gem serves

Put a picture, a font, a PDF, or any other file the page loads under `public/`
in the Gem source. A `react`, `vite_react`, or `tanstack_start` Gem serves each
of them at the same path without the `public/` part, so `public/logo.png` is
`/logo.png` and `public/fonts/a.woff2` is `/fonts/a.woff2`. Write the leading
slash in the source: a relative `./logo.png` breaks under a share link.

```tsx
<img src="/logo.png" alt="Logo" width={96} />
```

For an HTML Gem with separate JavaScript or CSS files, choose
`"framework": "static_site"` in `uru.json`. Keep the HTML `entry` and the
other settings. Put the local files beside the entry page. For example,
load `app.js` with `<script src="/app.js" defer></script>`. Send the HTML,
scripts, styles and `uru.json` together in one `fs_batch_write`. Use
`base_source_revision_id` from your last read or write.

A `single_file_html` or `static_site` Gem serves a picture beside the page
at its own path. For example, load `logo.png` with `/logo.png`.

A file outside the served directory is source, not a served file, so the page
cannot load it. The build takes the content type from the file name, so keep
the real extension.

## Full-stack applications

Choose the smallest runtime that meets the need:

- Use a single-file or static framework for simple views.
- Use React or Vite React for client applications.
- Use TanStack Start for a full hosted application.
- Use `server_function` for an API or worker-style server entry.
- Do not set `servingMode` to `ssr`. That authoring value is rejected. Use
  `top_level_app` for runtime routes or server work.
- Declare `runtimeIntent.server = "required"` only when the application needs a
  server, and ship the server bundle in the same Version. `websockets` and
  `nativeDependencies` parse, but no runtime serves either: the build refuses
  the Gem with a blocking `runtime_capability_unsupported` diagnostic that
  names the key, so it never becomes ready and never reaches any provider —
  leave them out.
- **`createUruServerContext(env)` does not work inside this server bundle's own
  request handler.** A `server: "required"` Gem runs on the serverful (Fly)
  provider, and that provider deliberately never gives the request handler a
  runtime token — calling `createUruServerContext` there throws every time. A
  [program job handler](jobs.md#program-job-handlers) runs on its own dedicated
  Machine with its own token and does not have this limit. The request
  handler reads the Gem's declared secrets from `process.env`. If it needs
  Datasets, actions, or jobs, put that work in a program job. Start the job through the Gem's authenticated browser runtime,
  Gem tools, or a declared schedule. The request handler cannot create its own
  runtime token or use `createUruServerContext` to start the job.
- Set `runtimeIntent.backgroundProcess = true` only for a continuous worker.
  The same server bundle receives one private `POST /_uru/background` request
  with `x-uru-run-source: continuous_worker`. Keep that request pending while
  the worker is healthy. Stop work when `request.signal` is aborted. Returning
  or throwing causes the isolated Fly process to restart. This keeps one Fly
  Machine running, so do not use it for work that a schedule can run.
- `persistentFilesystem` remains unsupported. Use a Dataset or Gem storage for
  durable data.
- Six frameworks carry no runtime at all — `code`, `document`, `markdown`,
  `mermaid`, `svg`, and `text`. They refuse every dataset, tool, model,
  Agent, secret, connection, capability, and storage declaration when the
  file is written. Choose a framework that runs code before you declare one.

The build compiler maps source intent to Uru runtime resources. Do not write
infrastructure-specific deployment files unless the selected framework
requires a normal build file.

Keep browser code free of credentials. Put privileged work behind server
functions, actions, jobs, or approved bindings.

## Tests and lint

The TanStack starter has one check command: `bun run check`. It runs the
type check (`tsc --noEmit`), the lint (`oxlint --deny-warnings src`, rules in
`oxlint.json`) and the tests (`bun test`). The starter's `build` script is
`vite build && bun run check`, so Uru runs the check in every Gem build. A
type error, a lint finding or a failed test fails the build, and the build
log names it. Read it with `uru gems validate --wait` or the build log of
the Version.

- Run `bun run check` before you save a Version. Fix each finding; do not
  turn a rule off to pass.
- Put a test next to the code it checks, as `src/<name>.test.ts`. Test
  server code, role checks and data rules, not page layout.
- Test server code against `createFakeGem` from
  `@uru-intelligence/app/testing` (SDK 3.0.0 or later). It reads the Gem's
  `uru.json`, serves the viewer, people, storage and the bound Datasets in
  memory, and refuses each call that the signed-in role may not make with
  `role_refused`, as Uru does. `gem.signIn({ role: 'lead' })` changes the
  role; a role that `uru.json` does not declare throws. The
  [signed-in option](../templates/tanstack-start-app-options/signed-in/src/team.test.ts)
  has an example, and the base starter's `src/gem.test.ts` is the
  smallest one.
- Keep server logic in files that take the context as a parameter (as
  `team.server.ts` does), and build the context from the request in the
  route file. Then a test can pass `gem.serverContext()`.

## SDK and named storage

The hosted starter pins `@uru-intelligence/app` 3.1.0. Version 2.3.0 adds
`app.storage` and `createUruServerContext(env).storage`. Version 2.4.0 adds
the shared scope and 1000-byte keys. Version 3.0.0 adds
`@uru-intelligence/app/testing`. Version 3.0.1 makes `uru(...)` from
`@uru-intelligence/app/ai` answer on a Gem page. Version 3.1.0 adds page
parts: `UruPart`, the parts that `UruProvider` reports, and
`startUruParts(deploymentId)` from `@uru-intelligence/app/parts`. Read
[Executor operations](executor.md#store-named-json-values) for the storage
calls, the personal and shared scopes, the storage limit of the Gem, and
uncertain-write handling.

An existing Gem keeps its pinned version until you change it. Read the pin
before you change an older Gem, and when one of its calls fails with no
answer from Uru: an SDK before 2.2.5 does not send every lost or temporary
call again. Follow
[when a call from a Gem fails](operate.md#when-a-call-from-a-gem-fails-check-its-sdk-version-first).

### SDK 3 core: server functions and the test fake

SDK 3 (`@uru-intelligence/app/core`) is on npm from 3.0.0:

- Put each server function in one `defineFns({ ... })` map. Give each
  function both labels; neither has a default. `mcp: true` lets an Agent
  call it with `gems.call_function`. The Agent's call runs as the person
  it acts for, with their own access to the Gem and their app role, and
  the function gets them as a member caller, as from the Gem's page. A
  function that is not `readsOnly` needs an `idempotency_key` from an
  Agent. `readsOnly: true` makes Uru refuse each write during a
  call of it with 403 `read_only_function`, and nothing changes.
- List the functions in `uru.json` `capabilities.server_functions`:
  `{ name, mcp, readsOnly, input?, output? }`, where `input` and `output` are
  JSON Schemas. `uru gems functions --write --module <file>` writes the list
  from the `fns` map. The build records it in the Version's build manifest
  (`{ name, mcp, reads_only, input_schema, output_schema }`), and Uru reads
  the labels and schemas from there, never from a value that Gem code sends.
  A change needs a new Version.
- The build needs a server bundle that serves the functions with
  `serveFunctions`. A list without one fails the build
  (`server_functions_require_server_bundle`). Both Workers and Fly serve them.
- Test Gem code against `createFakeUruRuntime()`. It answers in Uru's shapes
  and refuses writes during a "Reads only" call, like Uru.

## Reading back a file the user uploaded

`uploads.upload(file)` returns an `uploadId` with its verdict. Keep that id.
It is the only way back to the file. Write it into a Dataset row or into
`uru.storage`, beside whatever the Gem shows the user. Uru keeps no list of a
Gem's uploads, so a Gem that loses an id loses the file.

Call `uploads.read(uploadId)` to get the file as a `Blob`. Uru serves the bytes
itself and checks the caller on every request:

- Use `URL.createObjectURL(blob)` for a preview or a download link.
- Do not keep the upload link from `uploads.request(...)`. It sends bytes one
  time, and it expires.
- A read fails for another Gem's upload, for an upload Uru did not verify, and
  for a file that is gone. Show a plain message and offer the upload again.

## Workspace brand

Each workspace can have a brand: a name, four colors, a heading font, corners,
a voice note and a logo. Read it with `brand_query op=get` (CLI:
`uru workspace brand_get`). Every new Gem uses it. In Gem code, read the CSS
variables `--uru-brand-primary`, `--uru-brand-on-primary`,
`--uru-brand-accent`, `--uru-brand-background`, `--uru-brand-text`,
`--uru-brand-dark-background`, `--uru-brand-dark-text`,
`--uru-brand-font-heading`, `--uru-brand-radius` and `--uru-brand-logo`, or
the frozen object `window.__uru_brand` (`name`, `colors`, `headingFontStack`,
`radius`, `logoUrl`, `voice`); with the SDK, `readBrand()` from
`@uru-intelligence/app` returns that object typed, or `null`. Always give a fallback, such as
`var(--uru-brand-primary, #3f3a8c)`: a page built before the workspace saved
a brand has none. Write Gem text in the brand's `voice`.

Uru puts the brand in the page when it builds a Version. A brand change never
changes a live Gem: it reaches the Gem at its next Version and Publish.

Before you Publish, run the design check: `brand_query op=gem_check
gem_id=<gem>` (CLI: `uru workspace brand_gem_check --data
'{"gem_id":"<gem>"}'`). Each warning names its rule
(`gem.off_palette_color`, `gem.low_contrast_text`, `gem.brand_not_used`,
`gem.logo_missing`) and a fix request. A warning never blocks a save. Make
the fix as an Edit, save it as a new Version, tell the person, and Publish
only when they ask.

## Outside Postgres database

Never put an outside database password in a Gem secret, and never connect to a
database from Gem code. Where the release switch `gem_outside_postgres` is on,
the person connects one read-only outside Postgres database (versions 14 to 18)
to the Gem. Uru keeps the password in its secret store and reads through the
backend.

```bash
URU_OUTSIDE_DB_PASSWORD=... uru gems outside-db connect --gem <gem-id> \
  --name <name> --host <host> --database <db> --user <read-only role> \
  --object <schema>.<view> [--object <schema>.<table>] [--tls require]
uru gems outside-db list --gem <gem-id>
uru gems outside-db read <database-id> --gem <gem-id> --object <schema>.<view> \
  [--column a --column b] [--where '[{"column":"a","op":"eq","value":1}]'] \
  [--order-by '[{"column":"a","direction":"desc"}]'] [--limit 100]
uru gems outside-db objects <database-id> --gem <gem-id> --object <schema>.<view>
uru gems outside-db remove <database-id> --gem <gem-id>
```

- The login role must only read. Connect checks its privileges and refuses a
  role that can write (`role_can_write`), a listed object it cannot read
  (`objects_missing`), a private or internal host (`host_not_allowed`) and an
  unsupported version (`version_not_supported`).
- A read names one listed object, columns, filters and order; it sends no SQL.
  An unlisted object is refused (`object_not_allowed`), and a write is refused
  by the read-only session (`write_refused`).
- A read returns at most 1000 rows and 4 MiB, and stops after 10 seconds.
  `truncated` is true when the answer was cut.
- Only the Gem's Binder changes the object list. When the Binder leaves the
  workspace, reads stop with `binder_left`.

### Read it from Gem code

Gem code names the outside database by its name in the Gem. Server code calls
`uru.outsideDatabases.read(name, call)` from `@uru-intelligence/app`:

```ts
const { rows, truncated } = await uru.outsideDatabases.read('sales', {
  object: { schema: 'public', name: 'orders' },
  columns: ['id', 'total'],
  where: [{ column: 'status', op: 'eq', value: 'open' }],
  orderBy: [{ column: 'id', direction: 'asc' }],
  limit: 100,
});
```

The call goes to
`POST /api/runtime/provider/apps/<deployment-id>/outside-databases/<name>/read`;
the in-app lane has the same route without `/provider`. The body is the same
structured read as `uru gems outside-db read`. The backend runs it as the
Binder.

- In a Gem that declares `roles`, a viewer reads only when their role lists
  the database: `"outsideDatabases": { "<name>": "read" }` (see
  `uru-json.md`). Any other role holder is refused (`role_refused`). Owners,
  editors and jobs read without a role.
- The read has no offset, total count or text search: page with a `gt`
  condition on the id column and an `orderBy` on it.

### Move a Gem off an old database path

Where the switch `gem_outside_db_move` is on, an editor moves a Gem off a Gem
Supabase connection, a Dataset outside source or a database login in a Gem
secret: `POST /api/platform/gems/<gem-id>/outside-databases/move`.

- `{"mode":"plan"}` changes nothing. It returns, for each old path, the
  connector record, the allow list, what apply needs, the source changes and
  the blockers. Show the plan to the person first.
- `{"mode":"apply","source":{"kind":...,"ref":...},"user":...,"password":...}`
  creates the connector record from the plan. It refuses a plan with a
  blocker: `write_path` means the old path writes, and the connector only
  reads, so stop and tell the person. It never changes the old path.
- `{"mode":"undo","moveId":...}` takes out what apply created.
- Do not remove the old path or its secret. The owner sets its end date.

From the CLI, `uru gems outside-db move plan --gem <gem-id>` and
`uru gems outside-db move undo <move-id> --gem <gem-id>` run plan and undo.
Apply reads the password from `URU_OUTSIDE_DB_PASSWORD`, never from a flag:
`URU_OUTSIDE_DB_PASSWORD=... uru gems outside-db move apply --gem <gem-id>
--source-kind <kind> --source-ref <ref> --user <read-only role>`. An agent has
plan and undo as `workspace.gem_outside_db_move_plan` and
`workspace.gem_outside_db_move_undo` (tool `gem_outside_databases`), only from
the person's own sign-in. Apply is never a tool call, because it takes the
password.
