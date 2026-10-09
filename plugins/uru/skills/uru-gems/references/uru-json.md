# `uru.json`

`uru.json` is the one source-authored serving, build, and capability-intent
contract for a Gem. It lives at the Gem root and is read before any source
entrypoint. The backend validates this file, checks owner dataset access,
resolves declared logical tool roles and operations for capability compilation, and proves the
produced build. Other refs, grants, and approvals remain setup, release, and
runtime gates. The file is intent, not authority: deployment ids, grants,
provider credentials, and the compiled runtime contract are backend state.

## Location and shape

Create exactly one file at:

```txt
library/<folder>/<gem-name>.gem/uru.json
```

The root object uses the `uru.gem.v2` discriminator. Only `schema` and
`schemaVersion` are schema-required at ingest, but every buildable root must
explicitly provide `framework`, `entry`, and `servingMode`. There are no aliases
or fallback spellings. The accepted root keys are exactly
`schema`, `schemaVersion`, `name`, `description`, `framework`, `entry`,
`dependencies`, `servingMode`, `viewer`, `runtimeIntent`, `bindings`, `capabilities`,
`dataset_mutation_allowed`, and `storage`:

```json
{
  "schema": "uru.gem.v2",
  "schemaVersion": 2,
  "name": "Revenue Dashboard",
  "description": "Cached connector-backed revenue dashboard.",
  "framework": "react",
  "entry": "main.tsx",
  "servingMode": "static_prerender",
  "runtimeIntent": {},
  "bindings": {
    "datasets": ["6ba7b810-9dad-41d1-80b4-00c04fd430c8"],
    "tools": {
      "google": {
        "integration": "composio_googlesuper",
        "operations": ["googlesuper_get_profile"]
      }
    },
    "ai_models": [],
    "personas": [],
    "secrets": [],
    "external_connections": []
  },
  "capabilities": {
    "queries": [],
    "actions": {},
    "jobs": {}
  },
  "dataset_mutation_allowed": false
}
```

Only `schema` and `schemaVersion` are required by the closed source schema.
The remaining accepted root fields are operational/display inputs:

- `schema` is always `"uru.gem.v2"`; `schemaVersion` is `2`.
- `name` (string, max 256) and `description` (string, max 10,000) are display
  metadata.
- `framework` is one of the closed build lanes `single_file_html`,
  `static_site`, `react`, `tanstack_start`, `vite_react`, `svg`, `mermaid`,
  `document`, `markdown`, `code`, `text`, or `server_function`.
  `servingMode` is one of `static_prerender` or `top_level_app`.
  The retired `embedded_iframe` value is refused in source `uru.json`.
  `entry` is a bounded non-empty root-relative
  string (max 1,024) and must exist in the source tree. These three fields are
  required for a buildable root.
- `dependencies` is the list of platform libraries an HTML Gem needs. See
  [Libraries in an HTML Gem](#libraries-in-an-html-gem). Accepted only on
  `single_file_html` and `static_site`; every other framework refuses the key,
  because every other framework reads its libraries from the imports its
  sources write.
- `runtimeIntent` is an object with only these optional keys: `server` (the
  literal `required`); `websockets`, `nativeDependencies`, and
  `backgroundProcess` (booleans). Omit a key when the Gem does not need it. It
  never carries credentials, deployment ids, or grants.

  Set `backgroundProcess: true` for a continuous worker. The isolated Fly
  runtime calls the bundle's named `fetch` export once with a private
  `POST /_uru/background` request. The request carries
  `x-uru-run-source: continuous_worker`. Keep its promise pending while the
  worker is healthy and stop when `request.signal` is aborted. If the handler
  returns or throws before shutdown, the process fails and Fly restarts it.

  A continuous worker keeps one Fly Machine running. Use a scheduled job for
  work that runs at set times. `persistentFilesystem: true` remains refused.
  For durable data use a Dataset or Gem storage.

  There is one scheduler, the automations Temporal schedule lane. A Release
  turns a declared schedule into a durable paused row. Use the schedule
  controls to arm, pause, resume, or run an active schedule once.

  **These are not independent feature toggles. Each one is a routing
  decision, and setting any of them changes what the build must produce.**

  `server`, `websockets`, `nativeDependencies`, and `backgroundProcess` are
  serverful compatibility reasons. Setting any one means:

  - The build **must** emit a server bundle with an attested server runtime. If
    it does not, the build is blocked, not downgraded.
  - The Gem can no longer be `embedded_iframe`. An embedded Gem carrying any
    serverful requirement is a blocking error, not a warning.
  - A Gem that builds ready leaves the fast static/Worker path and is routed to
    the serverful provider, whose egress is a fixed platform allowlist. The
    serverful runner cannot honour per-Gem hosts at all, so if the Gem also
    declares outbound hosts not on that list, **the deploy is refused** and
    names them.
    It is not silently narrowed. Either drop those hosts, or keep the Gem on
    the Worker path — which does honour exactly what the Gem declared.

  **Only `server: "required"` and `backgroundProcess: true` are served today.**
  The platform keeps one runtime-capability support table. `websockets` and
  `nativeDependencies` are not implemented in it. A Gem declaring either one
  is refused at build with a blocking
  `runtime_capability_unsupported` diagnostic that names the declared key and
  says what to do instead. It never builds ready, never routes, and never
  reaches any provider — the refusal is not provider-scoped. Do not declare
  them yet.

  Do not set these keys speculatively. A Gem that works today will stop
  deploying the moment one is added without a server bundle to match. Add the
  requirement and the server output in the same Version, or leave the key out.
- `bindings` is an object whose only accepted keys are `datasets`, `tools`,
  `ai_models`, `personas`, `secrets`, and `external_connections`. Each is
  optional and capped at 256 entries. Dataset refs are canonical lowercase
  UUIDs; other string refs are non-empty (max 512). Secret
  entries are exact strict objects with only `{name, scope}`, where `scope` is
  the literal `"server"`; `name` is an uppercase environment-style identifier
  (`[A-Z][A-Z0-9_]*`) and must not use the platform-reserved `URU_` prefix.
  Secret values are never authored.
- `bindings.personas` entries are Agent ids or workspace slugs. The BUILD
  resolves a slug to its id — scoped to the Gem's workspace, read as the Gem's
  owner — and compiles the id, because the running Gem sends ids and would
  reject a slug. The authored slug survives as an alias, so
  `persona.invoke("<slug>")` keeps working. A slug that names nothing, names
  two Agents, or is malformed FAILS the build with a diagnostic naming that
  entry; it is never dropped and never deferred to run time. Prefer the id when
  you have it: it is what the contract ends up holding, and it is what release
  binding is keyed on.
- `bindings.tools` is a map from a canonical logical role (`[a-z][a-z0-9_]*`,
  max 64) to an exact `{integration, operations}` object. Get both values from
  the selected action's `gemDeclaration`, as described below. Provider wrapper names, sub-tool
  names, and connection ids are forbidden source fields.

  There is no coded connector or operation list. Discovery gives every active
  connection one stable integration key and gives each enabled native tool one
  stable operation key. A new connector works after discovery without a server
  code change. `operations` accepts 1 to 256 unique values and must be sorted
  lexicographically.

  The source values are intent, not access. Before the build, bind the role to
  one exact workspace connection. The build then requires the exact enabled
  capability and the current user's connection authority. Runtime execution
  repeats the connection, capability, approval, and risk checks. A stale,
  disabled, revoked, missing, or ambiguous tool fails closed.

  Keep an existing generic tool target exactly as returned by Gem inspection.
  New tool roles use the complete `binding_choices` map and its current signed
  witness. A direct action call name is not a binding target. Do not construct
  a target from account labels, descriptions, schema versions, or fingerprints.
- `capabilities` is an object whose only accepted keys are `queries`, `actions`,
  and `jobs`. (`server_functions` was removed on 2026-08-08; an empty array is
  still tolerated so older sources rebuild, but declaring a function is
  refused. Server-side code ships through a server bundle exporting `fetch`.)
  `actions` are maps from a Gem-local name to an exact object carrying
  `toolRole` and `operation`. `jobs` accept either that tool-job object or a
  program-job object with a `handler`. A job may also carry `input` and
  `schedule`. The role named by `toolRole` must be declared by `bindings.tools`,
  and the `operation` must be one that role's own `operations` list grants.
  Both rules are enforced by name when the file is written. They are not
  dataset declarations or grants.
- `dataset_mutation_allowed` and `storage` are optional booleans. The first
  requests published dataset writes; the second requests a Gem storage
  namespace. Both still require owner binding, policy, and build/runtime proof.

Keep all six binding arrays and all three capability keys in authored examples
when possible, even though the schema permits omission, so review is
deterministic and there is one vocabulary.

The key spelling is intentional: source uses `framework`, `entry`,
`servingMode`, `runtimeIntent`,
`ai_models`, `dataset_mutation_allowed`, and `storage`
exactly as shown. Build diagnostics may expose normalized storage names, but
those names are not an authoring alias. Reject `serving_mode`, `runtime_intent`,
`datasetMutationAllowed`, camelCase binding/capability keys, and any other
unknown root or nested key.

## Tool discovery to Gem calls

The assistant uses Executor to find tools. The Gem uses its own declared
capabilities. Do not copy `tools.<path>(...)`, an `act_*` name, or Executor's
`{ok, data/error}` wrapper into Gem source.

1. Search for the required action. Select its workspace, owner, and account.
   Ranking does not select an account. Inspect the selected action with
   `tools.describe.tool({path})` and read its input and output schemas.
2. Read `details.gemDeclaration`. It supplies the exact `integration`,
   `operation`, and `binding`. If it is absent, do not invent a Gem binding.
3. Declare a local role and a local action in the existing `uru.json`.
   Use a chosen role name for a connection, or the returned `binding.role`
   for a native platform action. Merge these entries with existing source:

```ts
const declaration = details.gemDeclaration;
const role = declaration.binding.kind === "platform"
  ? declaration.binding.role
  : "mail";
gemSource.bindings.tools[role] = {
  integration: declaration.integration,
  operations: [declaration.operation],
};
gemSource.capabilities.actions.readMail = {
  toolRole: role,
  operation: declaration.operation,
};
```

For several operations on one role, retain all operations and sort the array.
Use a local action name that describes the selected operation. `readMail` is
only an example. Keep separate roles for separate accounts.

4. For a connection role, inspect the Gem with
   `include_binding_choices=true`. Read `tool_role_binding_choices`, whose
   fields are `expected_binding_set_version`, `expected_binding_set_hash`,
   `binding_choices`, and `available_connections`. Each available connection
   has a `connection_ref` and `label`. Select the account the user requested;
   ask if the choices remain unclear. Never select by row order.
5. Send `upsert_binding` the two expected values and the full `binding_choices`
   map, preserving existing roles and adding the chosen role's `connection_ref`.
   Do not send physical connection IDs. Native platform roles need no account
   choice; the build resolves them in the Gem's workspace.
6. Build and inspect the resolved capability. Call that Gem-local action with
   the Gem SDK client, after configuring the client for the current deployment:

```ts
const response = await client.action("readMail", {
  ...input,
  ...declaration.input,
});
const value = response.result;
```

The last snippet describes the generated source: save any returned fixed
`declaration.input` fields as literal input in that source. Do not search again
at runtime or store the discovery response. For example, a native Library
listing uses the shared Library operation with fixed `op: "ls"`. Include that
field on every call and do not let user input replace it. The selected schema
still controls the remaining input. Connector operations normally need no
fixed input fields.

The SDK result is separate from Executor's result. Preserve the Gem SDK's
error handling and use its declared response contract. Keep an existing Gem's
saved role and exact account unless the user requests a change.

## Viewer presentation

Use `viewer` for a Gem's screen behavior. It grants no data or tool access.

```json
{
  "schema": "uru.gem.v2",
  "schemaVersion": 2,
  "framework": "single_file_html",
  "entry": "index.html",
  "servingMode": "static_prerender",
  "viewer": {
    "mode": "app",
    "safeArea": "viewer",
    "appearance": { "light": "#f8f8f8", "dark": "#191919" }
  }
}
```

- `mode`: `document` lets pages grow and scroll naturally; `app` gives the Gem
  the available screen with deliberate inner scrolling; `immersive` keeps a
  screen-sized canvas. Browser Gems default to `app`. Native document renderers
  retain document scrolling.
- `safeArea`: `viewer` is the default. Uru applies device spacing once, outside
  the Gem. `content` is the explicit edge-to-edge mode: backgrounds fill the
  screen, and the Gem protects its own controls with `--uru-safe-area-top`,
  `--uru-safe-area-right`, `--uru-safe-area-bottom`, and `--uru-safe-area-left`.
  These values are zero when Uru already applied the spacing. Do not add device
  padding in both places.
- `appearance`: optional opaque six-digit `light` and `dark` colors. Choose the
  Gem's actual canvas colors. Keep the document and app background consistent.
  The checked runtime can report subsequent canvas changes, including theme
  switches. It cannot send CSS rules or resource addresses to the outer page.
- `homeScreen`: optional `{name, icon}`. `name` has at most 80 characters.
  `icon` is a valid square PNG data image, 192 to 1024 pixels, at most 512 KiB
  of text. Uru supplies a stable Link launch URL, app identity, scope, and
  standalone navigation. Recipient bearer keys cannot become install URLs.
  The selected Link keeps its version and access policy. A later launch still
  checks passcode/sign-in, expiration, and revocation. Protected content is not
  cached for offline use. Ordinary browser viewing needs no installation.

For app layout, use `height: var(--uru-view-height, 100dvh)` and `width: 100%`.
Give scrolling panels `min-height: 0; overflow: auto`. For documents, let the
body grow rather than setting a fixed height. Uru measures the top-level
visible screen and sends checked geometry, effective spacing, and display
mode. Pinch zoom keeps the layout size. `uruviewportchange` fires after a
geometry update; `data-uru-display-mode` records the current display mode.

Static HTML and React packages receive the presentation bridge during build.
Save and build a new Version with viewer settings to acquire it. A server-rendered Gem must keep
its template's `VIEWER_SCRIPT` in rendered HTML. The shared implementation is
`packages/types/src/artifacts/gemViewerRuntime.ts`; regenerate the maintained
server template with `bun scripts/generate-gem-viewer-template.ts`, then sync
plugin copies with `node scripts/uru-plugin.mjs sync`. Keep exact parent
origin/source and the current `uru_runtime_session` checks in that script.

## Serving modes

| `servingMode` | Use for |
| --- | --- |
| `static_prerender` | A top-level Gem whose public output is fully produced at build time. |
| `top_level_app` | A top-level application with runtime routes, server functions, webhooks, or server-only bindings. |

Do not infer serving intent from package files. Set it explicitly in the root
file. `static_prerender` and `top_level_app` are the current author modes. The
authoring value `ssr` is rejected. Uru does not expose request-time SSR as a
separate Gem serving mode. Use `top_level_app` and ship the server bundle in
the same Version when request handling needs a server. A hosted project still
has only the root `uru.json`; nested files are application source and cannot
override it.

## Framework and serving mode must agree

A framework selects a compiler, and a compiler can only produce some outputs.
The build refuses a pair the compiler cannot honour, and the refusal names both
the modes the framework does support and the frameworks that do support the
mode you asked for.

| `framework` | Accepted `servingMode` |
| --- | --- |
| `single_file_html`, `static_site`, `react`, `vite_react` | `static_prerender` |
| `svg`, `mermaid`, `document`, `markdown`, `code`, `text` | `static_prerender` |
| `tanstack_start` | `top_level_app` |
| `server_function` | `top_level_app` |

`react` compiles a client bundle at build time and never emits a server bundle
or a route manifest, so it cannot take `top_level_app` — that mode means
runtime routes, webhooks, or server-only bindings. For a
React page served at the top level use `static_prerender`; for a real top-level
application use `tanstack_start` or `server_function`.

`tanstack_start` additionally requires `@tanstack/react-start` in the root
`package.json` `dependencies` or `devDependencies`. `tanstack_start` and
`server_function` both require a root `package.json` with a `scripts.build`.

## Frameworks that carry no runtime

Six frameworks compile to the author's file served verbatim inside a static
page with no script: `code`, `document`, `markdown`, `mermaid`, `svg`, and
`text`. There is no browser runtime and no server bundle, so nothing in a
published Gem of these frameworks can read a dataset, call a tool, use a
persona or model, open a secret, reach an external connection, or touch Gem
storage.

Declaring one of those abilities anyway is **refused when the file is written**,
before any build. The refusal names the framework, every offending key, and the
frameworks that do run code. The refused keys are:

- `bindings.datasets`, `bindings.tools`, `bindings.ai_models`,
  `bindings.personas`, `bindings.secrets`, `bindings.external_connections`;
- `capabilities.queries`, `capabilities.actions`, `capabilities.jobs`;
- `dataset_mutation_allowed: true` and `storage: true`.

An empty container declares nothing and stays accepted, so `"bindings": {...}`
and `"capabilities": {...}` with every list and map empty are correct on a
markdown or code Gem — that is exactly what a new Gem is created with.

`server_function` is **not** in this set even though it renders as code. It
compiles through the hosted project lane and ships a real server bundle, so it
binds runtime capabilities like any other running Gem.

If a Gem of one of these six frameworks needs data or a tool, change the
framework to one that runs code. Do not keep the declaration and hope the
runtime honours it; before this refusal existed the platform accepted the key
and then silently dropped it, and the compiled contract reported an empty
dataset list for a dataset the author had plainly written down.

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

## Continuous workers

Use a continuous worker only when code must stay active between operations.
Use `server_function`, `top_level_app`, and `backgroundProcess: true` together:

```json
{
  "schema": "uru.gem.v2",
  "schemaVersion": 2,
  "framework": "server_function",
  "entry": "src/server.ts",
  "servingMode": "top_level_app",
  "runtimeIntent": { "backgroundProcess": true }
}
```

The server bundle must export a named `fetch` function. The runtime calls it
once with the private worker request. Public traffic cannot call this path.

```ts
export async function fetch(request: Request): Promise<Response> {
  const path = new URL(request.url).pathname;
  if (path === "/_uru/background") {
    while (!request.signal.aborted) {
      await syncOnce();
      await pauseUntilNextSync(request.signal);
    }
    return new Response(null, { status: 204 });
  }
  return new Response("Server is ready");
}
```

The worker starts once for each Machine start. Fly keeps one Machine active.
Fly restarts the process if the worker returns or throws before shutdown. Code
must make repeated writes safe. The abort signal is the only shutdown notice.

`createUruServerContext(env)` from `@uru-intelligence/app` does not work
inside this `fetch` handler, for either request it receives. This runtime is
the serverful (Fly) provider, and that provider deliberately never gives the
request handler a runtime token — the call throws every time, not only under
some conditions. A [program job](#program-jobs) is unaffected: it runs on its
own dedicated Machine, which is provisioned with its own token regardless of
this Gem's hosting class. Reach for platform capabilities from a program job,
not from this `fetch` export.

## Program jobs

A program job runs a named function from the Gem source. It uses the same job
record, schedule controls, access checks, and run history as a tool job. Put the
declaration under `capabilities.jobs.<name>`:

```json
{
  "capabilities": {
    "jobs": {
      "sync_orders": {
        "handler": {
          "module": "src/jobs.ts",
          "export": "syncOrders"
        },
        "input": {
          "source": "orders",
          "batchSize": 100
        }
      }
    }
  }
}
```

`handler.module` is a root-relative POSIX path. It cannot be absolute or move
above the Gem root. `handler.export` is one JavaScript export name. Do not add
`toolRole` or `operation` to the same object. Do not point a job at a URL or a
file outside the Gem.

The build packages the handler into a private job bundle. A run selects one
published deployment and release before it starts. A later Release affects
future runs only. Uru checks the bundle digest before it imports the handler.

The handler receives `(env, input, checkpoint, signal)`:

```ts
import {
  createUruServerContext,
  type UruJobCheckpoint,
  type UruProviderRuntimeEnvironment,
} from "@uru-intelligence/app";

type SyncInput = { source: string; batchSize: number };

export async function syncOrders(
  env: UruProviderRuntimeEnvironment,
  input: SyncInput,
  checkpoint: UruJobCheckpoint | null,
  signal: AbortSignal,
): Promise<{ processed: number }> {
  const uru = createUruServerContext(env);
  let processed = 0;
  for await (const page of readOrderPages(input, checkpoint, signal)) {
    if (signal.aborted) return { processed };
    await writeOrderPage(uru, page);
    processed += page.length;
    await uru.jobs.progress({ completed: processed, message: "Orders saved" });
    await uru.jobs.checkpoint({ processed });
  }
  return { processed };
}
```

The example's `readOrderPages` and `writeOrderPage` are application code. They
must honor the signal and use only declared Uru resources. `input` and
`checkpoint` are JSON objects. A checkpoint is saved resume data, not a result
or a secret. Keep it small and safe to replay. Progress reports completed work;
it does not mark the run successful. Returning marks success, throwing marks
failure, and an aborted signal marks cancellation.

`jobs.progress` accepts a non-negative integer `completed`, an optional integer
`total` that is at least `completed`, and an optional string `message`.
`jobs.checkpoint` accepts one JSON object. Uru stores bounded summaries only.
Do not put credentials, raw connector responses, or private row values in
progress messages or checkpoints.

## Scheduled jobs

A Gem declares its own recurring work in its own file (ruling D45, 2026-08-13).
Do not build a separate automation that points back at the Gem.

A scheduled job is not a continuous worker. Use a schedule for bounded work at
a set time. Use `runtimeIntent.backgroundProcess` only when the program must
stay active between runs.

`schedule` sits on `capabilities.jobs.<name>` and **nowhere else** — not on
`capabilities.actions`, not on `capabilities.queries`, and not at the root. A
job is the only capability that already writes a durable run row and already
dispatches through Temporal, so a scheduled job can report what it did. Writing
`schedule` on an action is refused by that object's `.strict()` as an
unrecognized key.

**A declared schedule becomes a real row, and that row starts paused.** A
Release derives a durable schedule row beside the capability rows it names and
the scheduler keeps one matching Temporal schedule. The schedule controls arm,
pause, resume, or run an active schedule once.

Five things about that row are worth knowing before you rely on it:

- **Only a Release derives it.** A preview deployment writes nothing at all. A
  schedule is a property of what the Gem published, so iterating on Current
  never reaches in and changes when the published Gem fires.
- **The first Release creates it paused.** Use `schedule_arm` or
  `schedule_resume` to make it active. Use `schedule_pause` to stop future
  clock fires. Use `schedule_run_now` for one immediate run; it requires an
  active schedule and an idempotency key.
- **`schedules_list` reports the row and its state.** `schedule_arm`,
  `schedule_pause`, and `schedule_resume` change that state only for the
  declared job. A schedule change does not change the Gem Version.
- **Republishing never changes whether it is armed.** The paused/active state is
  the author's, and neither the insert nor the update names that column, so a
  redeploy, a retry, or a rollback cannot re-arm a schedule you paused or pause
  one you armed.
- **Deleting the `schedule` key deletes the row** in the same Release, rather
  than leaving it behind for a reaper. Removing the declaration is how you
  remove the schedule; commenting it out is not a way to keep it around.

A schedule's identity is the workspace, the Gem, and the job's capability name,
so renaming a job is a new schedule, not a renamed one.

```json
"capabilities": {
  "queries": [],
  "actions": {},
  "jobs": {
    "nightly_refresh": {
      "toolRole": "google",
      "operation": "googlesuper_get_profile",
      "schedule": {
        "cron": "0 9 * * 1-5",
        "timeZone": "America/New_York"
      }
    }
  }
}
```

A schedule is a single object, never a list. It carries exactly two keys,
`cron` and `timeZone`, both required. Any other key inside it is refused and the
refusal names the key. At most **10** jobs in one Gem may carry a schedule;
paused schedules count too, because a schedule that is switched off is still one
somebody has to keep track of.

### The cron grammar is hand-rolled, and small

There is no cron library behind this. The backend hand-rolls a next-occurrence
calculator over a deliberately small grammar, and the authoring surface refuses
everything outside it **when the file is written** — not at build, and not at
fire time. Write only this:

- exactly five space-separated fields, in the order
  `minute hour day-of-month month day-of-week`;
- each field is a comma list of entries;
- each entry is `*`, a number, a range `a-b`, or any of those followed by a step
  `/n`;
- field ranges are minute `0-59`, hour `0-23`, day-of-month `1-31`, month
  `1-12`, day-of-week `0-6` where `0` is Sunday;
- two fires must be at least **5 minutes** apart;
- the whole expression is at most 256 characters.

Accepted, as examples: `0 9 * * 1-5`, `0 9 * * *`, `*/15 * * * *`,
`0,30 * * * *`, `0 */6 * * *`, `30 8 1 * *`, `0 0 1 1 *`, `0 9 * * 0`,
`15 6-18/2 * * 1-5`, `0 12 1,15 * *`.

Not supported, in any spelling: macros (`@daily`, `@hourly`, `@every 5m`), a
sixth seconds field, names (`MON`, `JAN`), and the Quartz operators `?`, `#`,
`L` and `W`.

**Day-of-week `7` may not appear inside a range.** A bare `7` is fine and means
Sunday. Inside a range it is a trap: the calculator normalizes `7` to `0` on
both endpoints, so `0 9 * * 1-7` becomes the reversed range `1-0` and never
fires at all, and `0 9 * * 0-7` becomes `0-0` and fires on Sunday only. Write
`*` for every day, or `0-6`, or list the days.

### `timeZone` is always explicit

A schedule names its `timeZone` as an IANA zone. It is never inferred from the
workspace, the browser, or the server, because a schedule with no zone fires at
the wrong hour and nothing reports it.

Write the region form, such as `America/New_York`, or the literal `UTC`. Zone
abbreviations (`EST`, `GMT`), fixed offsets (`+05:30`), and `Etc/*` zones are
refused: they carry no daylight-saving rule, and `Etc/GMT+5` is in fact UTC−5.
The spelling must be canonical, so `america/new_york` is refused **with** the
correct spelling rather than silently rewritten.

### Every refusal has a name

Each rejection carries a greppable `gem_schedule.<code>` token and says what to
write instead, so a refusal reads as an authoring mistake rather than a platform
bug.

| Refusal code | What you wrote |
| --- | --- |
| `gem_schedule.schedule_must_not_be_a_list` | An array of schedules. A job has exactly one; declare a second job for a second cadence. |
| `gem_schedule.schedule_must_be_an_object` | `null`, a bare cron string, a number, a boolean — or an unknown key inside the schedule, which the message names. |
| `gem_schedule.cron_required` | No `cron`, an empty `cron`, or a non-string. |
| `gem_schedule.cron_too_long` | A cron expression over 256 characters. |
| `gem_schedule.cron_macro` | `@daily`, `@hourly`, `@every 5m`, or any other `@` macro. |
| `gem_schedule.cron_field_count` | Not exactly five fields; six usually means a leading seconds field. |
| `gem_schedule.cron_named_value` | Letters in a field: `MON`, `JAN`, or a value like `5abc`. |
| `gem_schedule.cron_nonstandard_operator` | The Quartz operators `?`, `#`, `L`, or `W`. |
| `gem_schedule.cron_token_malformed` | An entry that is not a cron value at all, or an empty entry in a comma list. |
| `gem_schedule.cron_step_invalid` | A step of zero or less, such as `*/0`. |
| `gem_schedule.cron_range_reversed` | A range with the larger number first, such as `5-1`. |
| `gem_schedule.cron_value_out_of_range` | A number outside its field's range, such as minute `99` or weekday `9`. |
| `gem_schedule.cron_day_of_week_seven_in_range` | `7` inside a day-of-week range, such as `1-7` or `0-7`. |
| `gem_schedule.cron_interval_below_floor` | Fires can land under 5 minutes apart, such as `* * * * *` or `0,3 * * * *`. |
| `gem_schedule.cron_never_occurs` | A date that does not exist, such as `0 9 30 2 *` (February 30). |
| `gem_schedule.time_zone_required` | No `timeZone`, an empty one, a non-string — or the mis-cased key `timezone`. |
| `gem_schedule.time_zone_fixed_offset` | A fixed offset such as `+05:30`, or an `Etc/*` zone. |
| `gem_schedule.time_zone_abbreviation` | An abbreviation such as `EST` or `GMT`. |
| `gem_schedule.time_zone_not_canonical` | The right zone spelled wrong, such as `america/new_york`, or with stray whitespace. |
| `gem_schedule.time_zone_unknown` | A zone the IANA database does not carry, such as `America/Nowhere`. |
| `gem_schedule.too_many_scheduled_jobs` | More than 10 jobs in this Gem carry a schedule. |

## Runtime runs, controls, and analytics

Every query, action, job, endpoint, server function, tool, AI, and persona
effect first creates a run ledger row. If the row cannot be recorded, the
effect does not start. A row stores identity and bounded summaries only. It
never stores arguments, result content, secrets, or private data. The states
are `queued`, `running`, `succeeded`, `failed`, and `canceled`. Run sources are
`interactive`, `public`, `schedule`, `run_now`, `job`, and `agent`.

Use `runs_list` and `run_get` to inspect runs. Use `run_cancel` when a supported
active run must stop. `gem.analytics` returns access-checked aggregates such as
run totals, status counts, duration, quota, cache, source, and provider counts.
Analytics does not expose run content.

`capabilities_list` shows each declared query, action, and job with its live
state. `capability_set_enabled` switches one declared capability on or off.
An off capability remains listed and bound, but runtime dispatch refuses it.

`runtime_stop`, `runtime_start`, and `runtime_restart` control the machine for
a serverful Gem. Stop wakes the machine on the next visitor request. Restart
drops in-flight requests. To keep a Gem offline, revoke its Shares.

## Dataset V2

Dataset V2 is the only current Dataset contract. It has one store, reader,
writer, and public contract. Conversion keeps rows, properties, saved Versions,
row history, relations, permissions, and external bindings in that contract.
It does not add dual writes or an old-row fallback. New source, CLI, MCP, and
API callers use the current Dataset names.

A temporary compatibility gateway may serve one exact sealed Release during
the migration. It is not an authoring path. Remove it after the active Release
inventory is clear and its use metric is zero for seven consecutive days.

## Domains

For supported runtime classes, hostname rules, and Share access behavior,
read [custom domains](publishing.md#runtime-readiness) before attaching a domain.

## Hard-cut rules

The v2 authoring path has one root `uru.json`. Do not add Draft, Patch, Version
window, wrapper, sub-tool, connection id, provider route, or fixed connector
catalog fields. Do not use old Dataset APIs, dual writes, or fallback reads.
The authoring value `ssr` is rejected. Use `top_level_app` with a server bundle
when the Gem needs request handling.

## Build proof

The declaration requests intent; it does not prove a build. The build pipeline
records a ready build only after checking that:

- the declared entrypoint exists and packaged bytes are non-empty;
- package objects and the recorded manifest agree;
- every recorded reference is retrievable;
- worker/static compatibility matches the actual output;
- every declared dataset is accessible to the Gem owner;
- every declared logical tool role and operation can be resolved for capability compilation.

If a server bundle, server function, or route is produced, the build must prove
the matching top-level serving mode. Invalid JSON, unknown authority fields,
inaccessible datasets, unresolved tool roles/operations, empty output, or mismatched
evidence fails the build. Remaining resource bindings may still block setup,
release, or runtime execution.

## Files that are not configuration

Entrypoints contain code/content only. Do not put Gem intent in exports,
HTML tags, comment directives, or format-specific metadata blocks. A nested
`src/uru.json` is ordinary source and is not read as configuration. If intent changes, edit the
root `uru.json`, then build/validate the source version again.

## Backend-owned fields

Never author these in `uru.json`:

- `renderer`, `runtime_kind`, `execution_class`, or deployment/provider ids;
- capability ids, compiled grants, or tool allowlists;
- runtime manifests, release snapshots, or runtime contracts;
- provider choices, publish switches, or other deployment-selection fields;
- Cloudflare account, namespace, script, or deployment identifiers;
- secret values or provider credentials.

The backend selects the provider and derives those values from validated intent,
owner bindings, build evidence, release policy, and runtime security controls.
