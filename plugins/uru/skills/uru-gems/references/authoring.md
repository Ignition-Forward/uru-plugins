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
- **`createUruServerContext(env)` does not work inside this server bundle's own
  request handler.** A `server: "required"` Gem runs on the serverful (Fly)
  provider, and that provider deliberately never gives the request handler a
  runtime token — calling `createUruServerContext` there throws every time. A
  [program job handler](#program-job-handlers) runs on its own dedicated
  Machine with its own token and does not have this limit. If the request
  handler needs Datasets, actions, or server secrets, put that work in a
  program job. Start the job through the Gem's authenticated browser runtime,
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
  persona, secret, connection, capability, and storage declaration when the
  file is written. Choose a framework that runs code before you declare one.

The build compiler maps source intent to Uru runtime resources. Do not write
infrastructure-specific deployment files unless the selected framework
requires a normal build file.

Keep browser code free of credentials. Put privileged work behind server
functions, actions, jobs, or approved bindings.

## Program job handlers

Use a program job when the Gem must run its own bounded server code. Declare the
handler in `uru.json`:

```json
{
  "capabilities": {
    "jobs": {
      "refresh": {
        "handler": {
          "module": "src/jobs.ts",
          "export": "refresh"
        },
        "input": { "mode": "continue" }
      }
    }
  }
}
```

The handler module is part of the Gem source. It must use a root-relative path.
Uru packages it into the selected published release and runs each attempt in an
isolated machine. The handler does not receive provider credentials.

Use `createUruServerContext(env)` from `@uru-intelligence/app` to access declared
Datasets, actions, jobs, and server secrets:

```ts
import {
  createUruServerContext,
  type UruJobCheckpoint,
  type UruProviderRuntimeEnvironment,
} from "@uru-intelligence/app";

export async function refresh(
  env: UruProviderRuntimeEnvironment,
  input: { mode: "continue" | "refresh" },
  checkpoint: UruJobCheckpoint | null,
  signal: AbortSignal,
) {
  const uru = createUruServerContext(env);
  const rows = await loadNextBatch(uru, input, checkpoint, signal);
  if (signal.aborted) return { processed: 0 };
  await saveBatch(uru, rows);
  await uru.jobs.progress({ completed: rows.length, message: "Batch saved" });
  await uru.jobs.checkpoint({ next: rows.at(-1)?.id ?? null });
  return { processed: rows.length };
}
```

`loadNextBatch` and `saveBatch` are application code. Check the abort signal
before each external write. Save a checkpoint after the matching write. Keep
checkpoint data small, private, and safe to replay. Do not put secrets or raw
source rows in progress messages or checkpoints. See [the `uru.json` program
job reference](uru-json.md#program-jobs) for the full handler contract.
