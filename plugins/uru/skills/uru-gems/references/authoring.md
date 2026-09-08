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
    "secrets": [],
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

## Libraries in an HTML Gem

**A `<script src="https://…">` in a Gem never loads.** The runtime content
security policy allows scripts from this Gem's own origin only, so every CDN
tag is refused by the browser and the page renders with the library undefined.
The same applies to `<link href>` and to a CSS `@import`.

Name the library in `uru.json` `dependencies` instead. The platform serves its
own copy from this Gem's origin and injects the script for you; use the
library's browser global and write no script tag at all.

```json
{ "framework": "single_file_html", "dependencies": ["chart.js"] }
```

The accepted names are `chart.js`, `d3`, `lodash`, `lucide-react`, `mammoth`,
`mathjs`, `papaparse`, `plotly.js`, `tensorflow`, `three.js`, `tone`, and
`xlsx`. Anything else is refused when the file is
written. `dependencies` is accepted only on `single_file_html` and
`static_site`; every other framework reads its libraries from the imports its
sources write.

A build can succeed and still record warnings — a blocked resource, a resolved
CDN script, a syntax error in one inline `<script>`. Read the warnings after
every build. A Gem that renders is not proof that everything in it ran.

Read [Libraries in an HTML Gem](uru-json.md#libraries-in-an-html-gem)
for the full rules.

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
  persona, secret, connection, capability, and storage declaration when the
  file is written. Choose a framework that runs code before you declare one.

The build compiler maps source intent to Uru runtime resources. Do not write
infrastructure-specific deployment files unless the selected framework
requires a normal build file.

Keep browser code free of credentials. Put privileged work behind server
functions, actions, jobs, or approved bindings.

