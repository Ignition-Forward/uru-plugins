# `uru.json`

`uru.json` is the one source-authored serving, build, and capability-intent
contract for a Gem. It lives at the Gem root and is read before any source
entrypoint. The backend validates this file, checks owner dataset access,
resolves declared logical tool roles and operations for capability compilation, and proves the
produced build. Other refs, grants, and approvals remain setup, release, and
runtime gates. The file is intent, not authority: deployment ids, grants,
provider credentials, and the compiled runtime contract are backend state.

This page is the field reference: each field, its type, its limits, and an
example. The behavior of a feature is in its own topic file:
[jobs, schedules, and triggers](jobs.md), [AI](ai.md),
[viewer roles and sign-in](viewer.md), [workspace tables](tables.md),
[notices and runs](operate.md), [tool roles](accounts.md#tool-discovery-to-gem-calls),
and [libraries in an HTML Gem](authoring.md#libraries-in-an-html-gem).

## Contents

- [Location and shape](#location-and-shape)
- [Limit action input](#limit-action-input)
- [Viewer presentation](#viewer-presentation)
- [Serving modes](#serving-modes)
- [Framework and serving mode must agree](#framework-and-serving-mode-must-agree)
- [Frameworks that carry no runtime](#frameworks-that-carry-no-runtime)
- [Limits](#limits)
- [Hard-cut rules](#hard-cut-rules)
- [Build proof](#build-proof)
- [Files that are not configuration](#files-that-are-not-configuration)
- [Backend-owned fields](#backend-owned-fields)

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
`appLibraryVersion`, `dependencies`, `servingMode`, `viewer`, `runtimeIntent`,
`bindings`, `capabilities`, `dataset_mutation_allowed`, `storage`,
`openLinkUploads`, `fileOutputs`, `roles`, `notices`, `visitorNotices`, `emails`, `desktop`,
`devices`, `workspaceTables`, `tables`, `tableSteps`, `auth`, `limits`, and
`outboundHosts`:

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
    "secrets": {},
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
  `static_site`, `react`, `tanstack_start`, `vite_react`, `nextjs`, `svg`, `mermaid`,
  `document`, `markdown`, `code`, `text`, or `server_function`.
  `servingMode` is one of `static_prerender` or `top_level_app`.
  The retired `embedded_iframe` value is refused in source `uru.json`.
  `entry` is a bounded non-empty root-relative
  string (max 1,024) and must exist in the source tree. These three fields are
  required for a buildable root.
- `dependencies` is the list of platform libraries an HTML Gem needs. See
  [Libraries in an HTML Gem](authoring.md#libraries-in-an-html-gem). Accepted only on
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

  There is one scheduler, the Temporal schedule lane that workflows also use. A Release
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
    the serverful provider. Its server code can reach the platform hosts
    and, where Uru has this turned on, the https hosts in `outboundHosts`.
    **Where it is not on, the deploy of a serverful Gem that declares
    `outboundHosts` is refused** (`fly_declared_egress_proxy_pending`). A listed
    `example.com` stays closed for such a Gem. Where it is refused,
    call the outside service through a connector, or keep the Gem on the
    Worker path.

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
- `outboundHosts` lists the outside hosts that the Gem's **server code** calls
  with plain `fetch`, at most 50. Each entry is a lower-case public DNS name
  (`api.supplier.example`) or one wildcard over a domain
  (`*.supplier.example`, which matches `a.supplier.example` but not
  `supplier.example`). Write no scheme, port, path or IP address, and no bare
  `*`, and no wildcard over a public suffix such as `*.co.uk` or
  `*.workers.dev`. Rules:

  - **Use a bound tool when a connector exists for the service.** Declare it
    in `bindings.tools` instead: the person then gets viewer accounts and
    approvals, and the provider key never reaches Gem code. `outboundHosts`
    is for an API with no connector (a supplier, a booking system, a public
    feed).
  - **Server code only.** The egress gateway (Worker path) and the egress
    proxy (serverful path) let a call through only to a declared host, over
    https, to a public address; a redirect to another host is checked again.
    Browser code never goes through them, so do not call these hosts from
    the browser and do not put their keys in browser code.
  - **About 6,000 calls a minute for one Gem** (Worker path), for all its
    visitors together. A call to another Gem and a followed redirect count too.
    Above that, `fetch` answers 429 `egress_rate_limited` with
    `retry-after: 60`. Spread a large import over several minutes, and make few
    calls for each visit of an open page.
  - **Keys stay on the server.** Put an API key in `bindings.secrets` and
    read it with `secrets.get(name)` in server code. Send it only in a
    request header or body to the declared host. Never return it in a
    response, put it in a URL, or log it: a Gem scan flags a secret read in
    browser code as critical.
  - **Each call is logged** with the host, method, status and sizes. For a Gem
    with its own server, the log has the host and the connection result, not
    the method or status. The path, query, headers and bodies are never logged.
  - **A refused call says why.** When server code calls a host that is not on
    the list, the Gem's logs (`gems.logs`) name the host and this key. On the
    Worker path `fetch` answers 403 `egress_host_not_declared` with the same
    text. For a Gem with its own server and for jobs, `fetch` throws
    `fetch failed: Uru refused the call to <host> …`. Add the host, then
    publish a new Version.
  - **Not inside a table batch.** `tables.batch` takes a list of steps and
    runs them in one transaction on the platform; no Gem code runs inside it.
    Call the outside host before the batch or after it, never with a step
    that waits for it. A rollback does not undo an outside call.
  - **No approval is needed.** Whoever may publish the Gem may name a host,
    and it works at the next deploy. The exception is a host that a
    workspace Owner or Admin refused for this Gem before: the deploy then
    answers `gem_admin_approval_required` with
    `needs[].kind = "outbound_host"`. Take the host out, or ask with
    `gems.approval_ask` (`kind: "outbound_host"`, `subject`: the host) and
    deploy again after the approval. Do not work around the refusal.

- `bindings` is an object whose only accepted keys are `datasets`, `files`,
  `edit_files`, `tools`, `ai_models`, `personas`, `workflows`, `secrets`,
  `settings`, and `external_connections`. Each is optional. The lists are
  capped at 256 entries, `settings` at 500 and `workflows` at 20. Dataset and file refs are canonical
  lowercase UUIDs; other string refs are non-empty (max 512).
  `files` lists the Library files the Gem may read (`files.read(fileId)` in
  `@uru-intelligence/app`). `edit_files` lists the Library Excel files the Gem
  may change too (`files.editCells(fileId, { cells, readRanges })`); an id is
  in one list only, because `edit_files` lets the Gem read the file as well.
  An edit grant is separate from a read grant: the person who binds the file
  sets binding metadata `file_access: "edit"`, and must be able to change the
  file. A Release waits until the binding asks for edit access. Only a
  released Version changes files: a preview call to `files.editCells` is
  refused. The edit runs
  with the Gem owner's Library rights, recalculates the workbook and saves a
  new version of the same Library file. To change a file from what the Gem
  read, pass the read's `revisionId` as `baseRevisionId` to `editCells`: Uru
  refuses the edit with `file_changed` when someone saved a newer version
  since; read again and redo the edit. A file id names one version of a
  Library file; both lists follow the id to its Library file, so the Gem
  keeps using the id it was granted and always reads the current version.
  `bindings.secrets` is an object keyed by secret name, like
  `bindings.settings`: `{ "MAIL_API_TOKEN": { "description": "Sends the
  newsletter" } }`. Each value is a strict object with an optional
  `description` (up to 280 characters) and an optional `optional`; a name is
  an uppercase environment-style identifier (`[A-Z][A-Z0-9_]*`). A Release
  waits until each secret has a live value. Set `"optional": true` for a
  secret that the Gem can run without: then it does not wait. Ask
  `await uru.secrets.has("NAME")` before `get`, and show the person what is
  not set up yet and where to add it. A value saved later reaches the server
  of the Gem when you publish a new Version or redeploy the live one, and a
  live preview when it restarts. Older Gems
  may keep the old list form `[{ "name", "scope": "server" }]`: Uru reads it
  the same way. Write the object form in new Gems.
  Secret values are never authored. Uru puts each secret
  in the environment of the Gem's server runtime before it starts, so a name
  that Uru or the runtime startup reads is refused. One secret value is at
  most 5,120 bytes; put a larger value, such as a certificate chain, in a
  bound Library file. Refused names:
  - names that start with `URU_`, `FLY_`, `NODE_`, `BUN_`, `UV_`, `OPENSSL_`,
    `LD_`, `DYLD_`, `MALLOC_` or `LC_` (for example `LC_ALL`);
  - process and proxy names: `PATH`, `HOME`, `USER`, `LOGNAME`, `SHELL`,
    `HTTP_PROXY`, `HTTPS_PROXY`, `ALL_PROXY` and `NO_PROXY`;
  - C library names: `GCONV_PATH`, `GETCONF_DIR`, `GLIBC_TUNABLES`,
    `HOSTALIASES`, `LOCALDOMAIN`, `LOCPATH`, `NIS_PATH`, `NLSPATH`,
    `RESOLV_HOST_CONF`, `RES_OPTIONS`, `TMPDIR`, `TZDIR`, `LANG` and
    `LANGUAGE`;
  - Node.js, OpenSSL and ICU names: `TZ`, `FORCE_COLOR`, `NO_COLOR`,
    `SSL_CERT_DIR`, `SSL_CERT_FILE`, `SSLKEYLOGFILE`, `CTLOG_FILE`, `RANDFILE`,
    `QLOGDIR`, `OSSL_QFILTER`, `OPENSSL`, `TSGET`, `ICU_DATA` and
    `ICU_TIMEZONE_FILES_DIR`.

  The uru.json check names a refused secret with `must not be a name that Uru
  or the Gem runtime startup reads`. Give the secret a name of your own, for
  example `ACME_API_KEY`. A Gem whose uru.json, or a Version you restore,
  still declares a refused name fails its build, copy, restore and project
  move, and Uru refuses its next server start. Rename the secret in uru.json
  and in the code that reads it, and save its value again under the new name.
- `bindings.settings` declares plain settings: values that are not secret and
  that the owner changes without a new Version, such as a banner text, a
  support address or a limit. It is an object keyed by setting name (the same
  name rule as a secret), and each value is a strict object with only
  `description` (text, max 280), `default` (text, max 64 KB) and `pageCode`
  (boolean). Example:
  `"settings": {"BANNER_TEXT": {"description": "Top banner", "default": ""}}`.
  A name cannot be both a secret and a setting. The owner sets a live value
  and an optional test value in the Gem's Secrets and settings, an agent
  with `gem_control_plane` `setting_set` and `setting_remove` (read them with
  `gem_query` `settings_list`), and a terminal with `uru settings ls|set|rm`. A preview runs
  with the test value, else the live value, else the default; a release runs
  with the live value, else the default. A changed value reaches the running
  Gem without a new Version. Server code and jobs read every setting with
  `uru.settings.get(name)` or `uru.settings.all()`; page code in the browser
  reads only the settings marked `"pageCode": true`, because anyone who opens
  the page can see them. Uru reads values again after 30 seconds.
  A flag is a setting that Gem code reads as a typed value with
  `readUruFlag(uru.settings, { key, defaultValue, options })` from
  `@uru-intelligence/app/flags` (or `uruFlagAdapter` with the Vercel Flags
  SDK). A missing, bad or out-of-list value gives the default. Uru sends no
  viewer event for a flag. Try a flag with its test value in a preview first.
  Mark the setting `"flag": true` so Secrets and settings shows a switch:
  `{"NEW_CHECKOUT": {"flag": true, "default": "false"}}` (an on/off default is
  `"true"` or `"false"`). Add `"options"` (2 to 50 different values) for a
  menu: `{"LAYOUT": {"flag": true, "options": ["classic", "compact"],
  "default": "classic"}}` (the default is one of the options). `options`
  needs `"flag": true`. The check before Publish warns (GS-W10) when a live or
  test value is not one the flag takes.
  Never put a key, token or password in a setting:
  its history shows each old and new value. Use `bindings.secrets` for those.
  The check before Publish warns (GS-W9) when a setting value looks like a key.
- `bindings.personas` entries are Agent ids or workspace slugs. The BUILD
  resolves a slug to its id — scoped to the Gem's workspace, read as the Gem's
  owner — and compiles the id, because the running Gem sends ids and would
  reject a slug. The authored slug survives as an alias, so an Agent call
  (see "Agents in a Gem" in `ai.md`) can name the slug. A slug that names nothing, names
  two Agents, or is malformed FAILS the build with a diagnostic naming that
  entry; it is never dropped and never deferred to run time. Prefer the id when
  you have it: it is what the contract ends up holding, and it is what release
  binding is keyed on.
- `bindings.workflows` is a map from a slot name (a letter or `_`, then
  letters, digits, `_` and `-`, up to 64) to the workflow's Library path or
  id, at most 20 slots: `{ "intake": "library/Ops/Client intake" }`. Gem code
  names only the slot (`uru.workflows.start("intake", ...)`, see the SDK's
  server-functions doc). The build pins each slot to the workflow's id, as
  the Gem owner sees it, so each Version keeps the workflows it was built
  with: Publish and Roll back move them with the Gem, and a later move or
  rename in the Library changes no Version. A path that names no workflow the
  owner can see fails the build. Edits to a workflow's steps reach every
  Version at once, as Dataset rows do. The workflow needs a "From a Gem"
  trigger. It stays
  its own Library item and runs as its own run-as person, never as the
  visitor; a workflow someone else owns runs only after that person allows
  the Gem once. Sharing the Gem shares no workflow. A copy or a Pour of the
  Gem gets its own draft copy of each workflow, owned by the person who
  copies; the copy keeps the "From a Gem" trigger and drops every other
  trigger. The new Gem can start a draft copy at once. The copied
  `uru.json` keeps its paths, and the build uses the copies until a slot
  names something else. A copy of a copy gets copies of the workflows that
  its source uses. A copy to another workspace, or of a workflow the
  person cannot see, is refused. When the Gem declares `roles`, each role
  names the slots it may use in `workflows`.
- `bindings.tools` is a map from a canonical logical role (`[a-z][a-z0-9_]*`,
  max 64) to an exact `{integration, operations}` object. Get both values from
  the selected action's `gemDeclaration`, as described below. Provider wrapper names, sub-tool
  names, and connection ids are forbidden source fields.

  There is no coded connector or operation list. Discovery gives every active
  connection one stable integration key and gives each enabled native tool one
  stable operation key. A new connector works after discovery without a server
  code change. `operations` accepts 1 to 256 unique values and must be sorted
  lexicographically. For Uru's own tools (`integration: "platform"`) each
  value is `tool:op`, for example `dataset_rows:upsert`: the role runs only
  the ops it names. A plain tool name runs only the tool's read ops (see
  [Accounts](accounts.md#tool-discovery-to-gem-calls)).

  The source values are intent, not access. Before the build, bind the role to
  one exact workspace connection. The build then requires the exact enabled
  capability and the current user's connection authority. Runtime execution
  repeats the connection, capability, approval, and risk checks. A stale,
  disabled, revoked, missing, or ambiguous tool fails closed.

  Keep an existing generic tool target exactly as returned by Gem inspection.
  New tool roles use the complete `binding_choices` map and its current signed
  witness. A direct action call name is not a binding target. Do not construct
  a target from account labels, descriptions, schema versions, or fingerprints.

  A role may add `account`: `"binder"` (the default) or `"viewer"`. A
  `binder` role runs every call on the account its Binder put into the Gem.
  A `viewer` role runs each call on the signed-in viewer's own account only,
  never on another person's: bind no connection to it. The build resolves a
  viewer role to its integration and operation only, and labels it "Reads
  only" or "May change data". To connect, the Gem calls
  `POST /api/runtime/apps/{deploymentId}/connections/{role}/start` with
  `{ "returnUrl": ... }` on the Gem's own address, sends the top window to
  the `connectUrl` of the answer (Uru's connect page; the link works once,
  for 30 minutes, only for that viewer), and on return reads
  `uru_connect=<role>` and `uru_connect_result=connected|cancelled`.
  `GET .../connections` gives each viewer role's status, and
  `DELETE .../connections/{role}` removes the viewer's account. An app user
  of the Gem's own sign-in must continue with Uru first, else
  `uru_account_required`. Gem code never picks the account: the viewer picks
  one of their own Uru connections on the connect page, and that connect is
  the consent for the operations the live Version declares for the role. A Version that adds an
  operation gets `consent_required` for it until the viewer connects again.
  A signed-in viewer in the Gem page uses their own account. Gem server work
  and jobs, with no viewer present, may use a viewer role only for the one
  viewer whose consent reference the call sends in the
  `x-uru-viewer-consent` header of a provider action or job call. With the
  SDK: in the browser, `uru.connections.status(slot)` gives `consentRef`
  while the slot is `connected`; save it with that viewer's own row (never
  in an address, a query string or a log). In the job, read the row and pass
  it as `viewerConsent` to `uru.actions.run`, `uru.jobs.start` (or the
  core's `fn.action` and `jobs.start`); the SDK sends the header. A query or
  a browser call that passes it throws `viewer_consent_not_allowed`. The
  reference is not a token, and Uru checks it on each call. Never send a
  person id or a connection id. On a Share link, a visitor whom Uru verified
  (signed in through the Share's membership door, or a named recipient who
  opened their own row signed in to Uru) uses their own account, as in the
  Gem page. A bare recipient key, an email code, a link key, an anonymous
  visitor, an app user with no Uru account, a Gem tool offer
  and a call with no reference get `connection_required`. A viewer call
  that cannot use the viewer's account gets one of `connection_required`,
  `revoked`, `expired`, `scope_missing` or `consent_required` (the `code` of
  the error). In the Gem, the SDK (`@uru-intelligence/app` 2.5.0) throws
  `UruConnectionError` for these five, with the code in `reason`. Put Uru's
  Connect button where a normal app puts it, such as the Gem's own settings
  or onboarding screen, never as a banner: draw a `<button>` there and pass
  it to `await uru.connections.button('<role>', button, { appName: 'Gmail' })`
  (in React, from a `ref` callback). Its label follows the role's status: `Connect
  Gmail`, `Remove` when connected, `Connect again` after `revoked` or
  `expired`, `Allow new actions` after `scope_missing` or
  `consent_required`, and `Try again` after the viewer cancelled. A click
  opens Uru's connect page, where the viewer picks the account; the page
  comes back with `uru_connect` and `uru_connect_result` in the address,
  which `uru.connections.takeReturn()` reads and removes. Draw the Gem's own
  line next to the button from `uru.connections.status('<role>')` (`status`,
  `groups`, `missingOperations`). `uru.connections.connect(role)` and
  `uru.connections.remove(role)` do the same without the button. Never build
  a connect screen in Gem code. A visitor with no Uru account gets
  `uru_account_required`: offer Continue with Uru first. A change of
  `account` makes a new Version. A viewer role works for a Marketplace app,
  a connector hosted by Uru or a custom connector, with the same rule and
  errors. For the last two (MCP), `integration` is its integration key (`managed_mcp_<slug>` or
  `external_mcp_endpoint_<digest>`), and each operation is the exact MCP
  tool name. A company tool or Uru's own tools cannot be a viewer role.

  The Gem's owner, or a workspace Owner or Admin, can set the Gem's own
  Google app for its Google viewer roles: on the Gem's Connections tab
  ("Own app"), with `gem_own_app` (`op: "save"`, `artifact_id`, `client_id`,
  `client_secret`), or with
  `URU_OWN_APP_CLIENT_SECRET=... uru gems own-app set --gem <gem-id> --client-id <client-id>`.
  Google then shows the owner's app on its screen. The secret goes to Uru's
  vault: never put it in Gem code, `uru.json`, a Dataset or chat text, and
  no answer shows it again. Moving people from Uru's app to your own makes
  each person connect again. Gmail and Drive need Google's yearly security
  review. `show` reads the client ID; `remove` goes back to Uru's app.
- `capabilities` accepts `queries`, `queryContracts`, `actions`, `jobs`, and
  `server_functions`.
  `queryContracts` adds a description, `inputSchema`, and `outputSchema` for each
  named query. Its names must exist in `queries`. Actions and jobs accept the
  same three fields beside their existing target fields. The build keeps these
  schemas in the selected Version. Runtime calls validate input before execution
  and output before reporting success. See [Limit action input](#limit-action-input).
  Generated `uru.generated.d.ts` types use
  the same declarations. Do not write that file.
  `server_functions` is a list of at most 64 entries
  `{ name, mcp, readsOnly, input?, output? }`: `name` is a function name
  (a letter or `_`, then letters, digits or `_`), `mcp` and `readsOnly` are
  required booleans, and `input` and `output` are JSON Schemas of at most
  64 KB each (`input` must allow an object). The Gem's server bundle serves
  them with `serveFunctions`; `uru gems functions --write` writes the list
  from the `defineFns` map.
  `actions` are maps from a Gem-local name to an exact object carrying
  `toolRole` and `operation`. `jobs` accept either that tool-job object or a
  program-job object with a `handler`. A job may also carry `input` and
  `schedule`. The role named by `toolRole` must be declared by `bindings.tools`,
  and the `operation` must be one that role's own `operations` list grants.
  Both rules are enforced by name when the file is written. They are not
  dataset declarations or grants.
- `dataset_mutation_allowed` and `storage` are optional booleans. The first
  requests published dataset writes; the second requests Gem storage: one
  store per Gem with a personal scope for each viewer and one shared scope,
  in the Gem's one storage limit (see
  [Executor operations](executor.md#store-named-json-values)). Both still
  require owner binding, policy, and build/runtime proof.
- `notices` is an optional boolean. `true` lets this Version send notices with
  `uru.notify` from server code (`@uru-intelligence/app` 2.5.0 or later). A
  notice goes to the Gem's owner and editors as an Activity item, and by
  email to those who turned on Gem notice emails, never to viewers or
  visitors. A Version without `"notices": true` gets
  `gem_notices_not_declared`. See [Notices](operate.md#notices).
- `visitorNotices` is an optional boolean. `true` lets this Version send
  `uru.notify({ ..., to })` to the Gem's signed-in outside visitors on its
  people list, by email and by browser push. A Version without it gets
  `gem_visitor_notices_not_declared`. See
  [Notices to visitors](operate.md#notices-to-visitors).
- `emails` is optional: the emails that this Version can send with
  `uru.email.send`, each by its name. See
  [Email from the client's own domain](operate.md#email-from-the-clients-own-domain).
- `desktop` is optional: `{ "rights": [...] }` names the desktop rights this
  Version may use when a person opens the Gem as a Mac app in Uru Desktop.
  The names are `badge`, `notices`, `menu_bar`, `shortcuts` and `floating`,
  each once. Page code gets the calls with
  `const desktop = await uruDesktop()` from `@uru-intelligence/app/desktop`
  (`setBadge`, `notify`, `setMenuBar`, `setShortcuts`, `setFloating`). It
  works when the Gem is at the top of the window and when it runs in a frame
  of its Share page; it is `null` in a browser, so check it first. No right
  works until the person allows it
  for that app: the first call asks Allow or Don't Allow, once for each right
  while the page is open, and `badge` rides on the `notices` Allow. To ask
  from a button first, call `desktop.requestRight("notices")` (or
  `"menu_bar"`, `"shortcuts"`, `"floating"`). An Allow ends when a newer
  Version loads; a Don't Allow stays until the person changes it in Window >
  Gem App Permissions. `setShortcuts([{ id, key }])` takes
  up to five letters or digits; Uru Desktop adds Command, Option and Shift,
  and `onShortcut(id)` reports a press. A right that is not declared, or not
  allowed, answers `right_not_allowed`.
- `devices` is optional: a list of `"microphone"` and `"camera"`, each once.
  It names what this Version may ask a visitor for; any other value stops the
  build. Page code uses the browser's own
  `navigator.mediaDevices.getUserMedia(...)`, from a button, and handles a
  refusal. The browser asks each visitor and shows when a device is in use.
  It works only on the Gem's own address, not in the chat preview, the
  Library, a Share page or a Mac app window, so show a link or a file upload
  there. A Gem that runs only through the Uru page cannot use it. Name a
  device only when the Gem needs it. The check before Publish warns (GS-W18)
  when page code asks for a device that `devices` does not name. Uru is turning
  this on by workspace.
- `workspaceTables` is optional: `"read"` or `"write"`. It lets this Version
  read, or read and change, the workspace's tables from server code with
  `uru.tables` (`@uru-intelligence/app` 2.6.0 or later). See
  [Workspace tables](tables.md#workspace-tables).
- `tables` is optional and needs `workspaceTables`. It names the workspace
  tables this Version needs, as the end state: each table has `fields`, and
  each field has a `type` (one `title` field per table) and may have `name`,
  `required`, `options` and `target`. A table may also have `indexes`: a list
  of `{ "fields": [...], "unique": true }` for the fields its pages filter or
  sort by, and `rules`: who may see and change which rows. Uru adds what is missing when the
  Version is published, never when it is saved or previewed. See
  [Declare tables in uru.json](tables.md#declare-tables-in-urujson).
- `tableSteps` is optional and needs `tables`: a list of at most 50 steps
  that change the tables in a way the end state cannot say (rename a field
  or a table, remove a field, fill a field from a formula). Each step names
  a table that `tables` declares. See
  [Rename, remove and fill with tableSteps](tables.md#rename-remove-and-fill-with-tablesteps).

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

## Limit action input

In `capabilities.actions.<name>.inputSchema`, use `const` for one fixed
value and `enum` for a list of allowed values. List each mandatory field
in `required`. Set `additionalProperties` to `false` to refuse other fields.
The server checks the named action before it calls the tool. In the
[HTML example](authoring.md#call-an-action-from-an-html-gem), changing
`region` to `east` or `report` to another name fails this check.

This schema limits only that action. A viewer can change page code.
For a [viewer role](viewer.md#viewer-roles) that needs only this action,
allow its name in `actions` and leave out `tools`. A separate direct tool
call has its own permissions and does not use this action's schema.
Never bind a tool that accepts arbitrary SQL for a fixed report. Choose a
narrow read-only operation that enforces its limits at the data source.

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
  of text. Every Gem shown as an app (`mode` `app` or `immersive`, or an HTML or
  React Gem with no `mode`) can be installed as a web app without it; without
  it the app takes the Gem title and a first-letter icon. Uru serves 192 and
  512 pixel icons, a launch URL, app identity, scope, and standalone navigation.
  A named viewer gets one app for the Gem across Links; a link with no named
  viewer keeps one app per Link. Share keys never become install URLs. A later
  launch still checks passcode/sign-in, expiration, and revocation. Protected
  content is not cached for offline use. Ordinary browser viewing needs no
  installation.

For app layout, use `height: var(--uru-view-height, 100dvh)` and `width: 100%`.
The Uru bar on the Gem's own address takes its space from this height, so a
screen with `100vh` puts its bottom controls under the bar.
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
| `top_level_app` | A top-level application with runtime routes, server functions, or server-only bindings. |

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
| `nextjs` | `top_level_app` |
| `server_function` | `top_level_app` |

`react` compiles a client bundle at build time and never emits a server bundle
or a route manifest, so it cannot take `top_level_app` — that mode means
runtime routes or server-only bindings. For a
React page served at the top level use `static_prerender`; for a real top-level
application use `tanstack_start` or `server_function`.

`tanstack_start` additionally requires `@tanstack/react-start` in the root
`package.json` `dependencies` or `devDependencies`, and `nextjs` requires
`next`. `tanstack_start`, `nextjs` and `server_function` all require a root
`package.json` with a `scripts.build`. For `nextjs`, see
[Next.js apps](authoring.md#nextjs-apps).

## Frameworks that carry no runtime

Six frameworks compile to the author's file served verbatim inside a static
page with no script: `code`, `document`, `markdown`, `mermaid`, `svg`, and
`text`. There is no browser runtime and no server bundle, so nothing in a
published Gem of these frameworks can read a dataset, call a tool, use an
Agent or model, open a secret, reach an external connection, or touch Gem
storage.

Declaring one of those abilities anyway is **refused when the file is written**,
before any build. The refusal names the framework, every offending key, and the
frameworks that do run code. The refused keys are:

- `bindings.datasets`, `bindings.tools`, `bindings.ai_models`,
  `bindings.personas`, `bindings.secrets`, `bindings.external_connections`;
- `capabilities.queries`, `capabilities.actions`, `capabilities.jobs`;
- `dataset_mutation_allowed: true`, `storage: true` and `notices: true`.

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

## Limits

`limits` sets the Gem's own limits. Each key is optional; Uru fills in the
default and refuses a value over the platform cap.

| Key | Default | Cap | What it limits |
|---|---|---|---|
| `runsPerHour` | 120 | 1,000 | New Gem job runs an hour |
| `chainDepth` | 10 | 25 | Runs that data changes start in a chain |
| `toolCallsPerMinute` | 60 | 600 | Calls a minute to one Gem tool by one caller |
| `aiRepliesPerViewerPerDay` | 50 | 100,000 | AI replies a UTC day for each viewer (`null`: no limit) |
| `aiBudgetUsdPerMonth` | 20 for a new Gem | 1,000,000 | The Gem's AI cost in US dollars a UTC month (`null`: no budget) |
| `storageMb` | 1,024 | 10,240 | Gem files, uploads and storage values together, in MiB. The published Version's value counts. A write past it is refused at once. |
| `visitorReadsPerMinute` | none | 1,200 | Reads a minute by one visitor: queries, table reads and stored files |
| `visitorChangesPerMinute` | none | 300 | Changes a minute by one visitor: Dataset, table and stored file writes |
| `visitorActionsPerMinute` | none | 300 | Actions, job starts, server functions, endpoints, workflow starts and direct tool calls a minute by one visitor, together |

The three `visitor` limits count the calls that the page makes to Uru when a
person opens the Gem at its address or through a Link. Each signed-in or named
person has their own count. People with no proved identity on one network share
one count, so an office on an open Link needs a higher number. Uru's own limits
for each kind of call stay in force, so a visitor limit can only make them
stricter. A refused call answers 429 `rate_limited`, with the limit, its name
and the seconds to wait. Set `visitorActionsPerMinute` when an action costs
money. For a PIN or password it only slows a person who guesses, so also count
wrong tries in your code. Uploads, AI calls, live updates, and the status and
cancel calls of jobs and workflows are not counted here. A Gem's own server
routes are the Gem's code: count their calls there. Gem health shows a notice when visitors reach a limit
in 3 or more different minutes of a day ([operate](operate.md)).

A scheduled job over `runsPerHour` waits and starts when there is room. The
Gem's Activity shows it as waiting. One more run of the same schedule waits
behind it; others in that time do not run.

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
