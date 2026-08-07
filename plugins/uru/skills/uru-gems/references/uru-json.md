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
`servingMode`, `runtimeIntent`, `bindings`, `capabilities`,
`dataset_mutation_allowed`, and `storage`:

```json
{
  "schema": "uru.gem.v2",
  "schemaVersion": 2,
  "name": "Revenue Dashboard",
  "description": "Cached connector-backed revenue dashboard.",
  "framework": "react",
  "entry": "main.tsx",
  "servingMode": "embedded_iframe",
  "runtimeIntent": {},
  "bindings": {
    "datasets": ["6ba7b810-9dad-41d1-80b4-00c04fd430c8"],
    "tools": {
      "accounting": {
        "integration": "quickbooks",
        "operations": ["reports.query"]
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
    "jobs": {},
    "server_functions": []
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
  `servingMode` is one of `embedded_iframe`, `static_prerender`,
  `top_level_app`, or `ssr`. `entry` is a bounded non-empty root-relative
  string (max 1,024) and must exist in the source tree. These three fields are
  required for a buildable root.
- `runtimeIntent` is an object with only these optional keys: `server` (the
  literal `required`); `websockets`, `nativeDependencies`,
  `backgroundProcess`, and `persistentFilesystem` (booleans). Omit `server`
  when no server is required. It never carries credentials, deployment ids, or
  grants.
- `bindings` is an object whose only accepted keys are `datasets`, `tools`,
  `ai_models`, `personas`, `secrets`, and `external_connections`. Each is
  optional and capped at 256 entries. Dataset refs are canonical lowercase
  UUIDs; other string refs are non-empty (max 512). `tools` is a map from a
  canonical logical role to an exact `{integration, operations}` object. The
  integration key and every dot-separated logical operation are immutable;
  provider wrapper names, sub-tool names, and connection ids are forbidden
  source fields. Secret
  entries are exact strict objects with only `{name, scope}`, where `scope` is
  the literal `"server"`; `name` is an uppercase environment-style identifier
  (`[A-Z][A-Z0-9_]*`) and must not use the platform-reserved `URU_` prefix.
  Secret values are never authored.
- `capabilities` is an object whose only accepted keys are `queries`, `actions`,
  `jobs`, and `server_functions`. `actions` and `jobs` are maps from a
  Gem-local name to `{toolRole, operation}`; each pair must be declared by
  `bindings.tools`. They are not dataset declarations or grants.
- `dataset_mutation_allowed` and `storage` are optional booleans. The first
  requests published dataset writes; the second requests a Gem storage
  namespace. Both still require owner binding, policy, and build/runtime proof.

Keep all six binding arrays and all four capability arrays in authored examples
when possible, even though the schema permits omission, so review is
deterministic and there is one vocabulary.

The key spelling is intentional: source uses `framework`, `entry`,
`servingMode`, `runtimeIntent`,
`ai_models`, `server_functions`, `dataset_mutation_allowed`, and `storage`
exactly as shown. Build diagnostics may expose normalized storage names, but
those names are not an authoring alias. Reject `serving_mode`, `runtime_intent`,
`datasetMutationAllowed`, camelCase binding/capability keys, and any other
unknown root or nested key.

## Serving modes

| `servingMode` | Use for |
| --- | --- |
| `embedded_iframe` | Simple HTML, React, document, SVG, Mermaid, and code Gems rendered in the sandbox. |
| `static_prerender` | A top-level Gem whose public output is fully produced at build time. |
| `top_level_app` | A top-level application with runtime routes, server functions, webhooks, or server-only bindings. |
| `ssr` | A top-level Gem that produces request-time server-rendered output. |

Do not infer serving intent from package files. Set it explicitly in the root
file. `static_prerender`, `top_level_app`, and `ssr` are the top-level author
modes. A hosted project still has only the root `uru.json`; nested files are
application source and cannot override it.

## Framework and serving mode must agree

A framework selects a compiler, and a compiler can only produce some outputs.
The build refuses a pair the compiler cannot honour, and the refusal names both
the modes the framework does support and the frameworks that do support the
mode you asked for.

| `framework` | Accepted `servingMode` |
| --- | --- |
| `single_file_html`, `static_site`, `react`, `vite_react` | `embedded_iframe`, `static_prerender` |
| `svg`, `mermaid`, `document`, `markdown`, `code`, `text` | `embedded_iframe`, `static_prerender` |
| `tanstack_start` | `top_level_app`, `ssr` |
| `server_function` | `top_level_app` |

`react` compiles a client bundle at build time and never emits a server bundle
or a route manifest, so it cannot take `top_level_app` — that mode means
runtime routes, server functions, webhooks, or server-only bindings. For a
React page served at the top level use `static_prerender`; for a real top-level
application use `tanstack_start` or `server_function`.

`tanstack_start` additionally requires `@tanstack/react-start` in the root
`package.json` `dependencies` or `devDependencies`. `tanstack_start` and
`server_function` both require a root `package.json` with a `scripts.build`.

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
