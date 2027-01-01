# SDK core

## Contents

- [Install](#install)
- [Server context](#server-context)
- [Browser client](#browser-client)
- [Viewer and sign-in](#viewer-and-sign-in)
- [People and roles](#people-and-roles)
- [Connections](#connections)
- [AI](#ai)
- [Analytics and Speed Insights](#analytics-and-speed-insights)
- [Errors and retries](#errors-and-retries)
- [Server functions](#server-functions)

`@uru-intelligence/app` is the one package a Gem's code uses to reach Uru.
This page names the main calls. The package `README.md` in
`node_modules/@uru-intelligence/app/` is the full reference for the
installed version.

## Install

- `npm install @uru-intelligence/app` (or `bun add`). ESM only, no runtime
  dependencies, Node.js 22.12.0 or later, and Cloudflare Workers.
- Pin an exact version. The public surface includes
  `createUruServerContext`, `createUruAppRuntimeClient`,
  `createUruBackgroundJobCoordinator`, `createUruUploadsContext`,
  `createUruStorageContext`, `UruAppRuntimeError`, the exports of
  `@uru-intelligence/app/react`, `@uru-intelligence/app/ai`,
  `@uru-intelligence/app/analytics` (with `/react` and `/server`) and
  `@uru-intelligence/app/speed-insights` (with `/react`), and the exported
  types. Nothing else is API.

## Server context

In Gem server code (a server function, an endpoint, a top-level app, a
program job), build one context from the runtime environment:

```ts
import { createUruServerContext } from '@uru-intelligence/app';

const uru = createUruServerContext(process.env, { request });
const { rows } = await uru.tables.read({
    table: 'sales',
    where: [{ column: 'region', op: 'eq', value: 'emea' }],
    orderBy: [{ column: 'closed_at', direction: 'desc' }],
    limit: 25,
});
```

- It needs `URU_DEPLOYMENT_ID`, `URU_RUNTIME_API_BASE` and
  `URU_RUNTIME_TOKEN`. Uru injects all three. A missing one throws
  `UruAppRuntimeError` that names it.
- To read the viewer on the server, pass the inbound `Request` too. Uru puts
  the viewer proof on that request and the SDK sends it on. When that request
  has no viewer proof, every call refuses with `viewer_not_proved`. To call
  as the Gem itself, with no viewer, use `createUruGemContext(env)`.
- Workspace tables: read with `uru.tables.read`; write with
  `uru.tables.write` and `uru.tables.batch`. For live updates, return
  `(await uru.tables.live({ table, lastEventId }, { signal })).toResponse()`
  from a route, and read it in the page with `useLiveQuery` from
  `@uru-intelligence/app/react` (a published
  Version only). A notice never carries a value: the page reads again. Any
  row rule works, and a `change` names in `rows` only the changed rows the viewer sees. Declare `workspaceTables` in
  `uru.json`, and ask a workspace owner or admin for a row rule that names
  the Gem. New code uses these calls.
- Datasets (old path, still served): `uru.datasets.queryRows`, `insertRows`,
  `upsertRows`, `upsertRowViews`, `deleteRows`, `restoreRows` and
  `sqlWrite`. These calls keep working, also after the Dataset is on a table.
  Do not add new ones.
- Capabilities that `uru.json` declares: `uru.actions.run(name, input)`,
  `uru.jobs.start(name)`, `uru.app.jobStatus(executionId)`, and queries.
- Workflows are not on this context. `uru.workflows` (the slots of
  `uru.json` `bindings.workflows`) is on the SDK 3 core client. A server
  function gets it from `defineFns`. A program job builds it from the same
  three variables:

  ```ts
  import { createUru, httpTransport } from '@uru-intelligence/app/core';

  const uru = createUru(
      httpTransport({
          baseUrl: env.URU_RUNTIME_API_BASE,
          deploymentId: env.URU_DEPLOYMENT_ID,
          headers: { 'x-uru-app-runtime-token': env.URU_RUNTIME_TOKEN },
          providerRuntime: true,
      }),
      'job',
  );
  const run = await uru.workflows.start('intake', { row: { datasetId, rowId } });
  ```

  The workflow must be on. A start of a draft is refused with
  `gem_workflow_off`, and a Gem copy makes its workflow copies as drafts, so
  turn each copy on before the copied Gem starts it.
- Secrets that `uru.json` binds: `uru.secrets.has(name)` and
  `uru.secrets.get(name)`.
- A program job gets its saved input, the last checkpoint and an abort
  signal. Use `context.jobs.progress(...)` and `context.jobs.checkpoint(...)`
  with small values; keep secrets and source rows out of both.

## Browser client

For `single_file_html` without a package, check for
`window.uru?.fn?.action` on the Uru page. Call
`await window.uru.fn.action(name, input)` with the declared action name.
See “Call an action from an HTML Gem” in the `uru-gems` skill's
`references/authoring.md` for the source files and error handling.

For a Gem that imports the package, make one client outside any component:

```ts
import { createUruAppRuntimeClient } from '@uru-intelligence/app';

const uru = createUruAppRuntimeClient({ deploymentId, publicPageSlug });
```

Uru gives the deployment id to the Gem's server only, in
`URU_DEPLOYMENT_ID`; it is not in the browser. Read it on the server (for
example in a server function the root route's loader calls) and pass it to
the page. `publicPageSlug` is the name in the Gem's share page address
(`/p/<slug>`); leave it out when the Gem has no share page.

Every response carries a `state`: `queued`, `running`, `cached`, `stale`,
`refreshing`, `rate_limited`, `budget_blocked`, `service_unavailable`,
`canceled` and more. Show it to the person.

## Read fresh data after a tool write

A successful write does not clear earlier tool reads. A Gem can still show
the old data. In a browser Gem with tool access, call
`window.uru.tools.refresh` once after the write succeeds. Use the same
role, operation and parameters as the **read**. Use the role the Gem
declares for the tool.

This example reads order 42 after an update. The Gem declares the
`orders` role and the `get_order` operation.

```js
const reply = await window.uru.tools.refresh({
  role: 'orders',
  operation: 'get_order',
  parameters: { id: 42 },
});
```

If the refresh fails, Uru can return the earlier result. Tell the
viewer when the data is out of date.
Retry only the read. Do not repeat the write.

## Viewer and sign-in

- `uru.viewer.get()` returns `{ kind, id, person, audience, details, gemRole }`.
  `kind` is `member`, `share_recipient`, `app_user` (signed in with the Gem's
  own sign-in) or `anonymous`. `id` is the person's user id in this Gem,
  stable on this Gem and never an Uru user id; key the Gem's own tables on
  it. `person` is `{ email, name }` for `app_user` and `null` for every
  other kind, and for an older `app_user` whose address Uru does not hold.
  `name` is the name Google, Microsoft or Uru gave at a sign-in, `null` when
  none did (an emailed code gives none). The person chooses it: never check
  access with it, and never log it. With
  Continue with Uru, `email` is the Uru account address. Never authorize in
  browser code on `person.email`; check on the server. Uru access (owner, editor) does not reach Gem code
  (URU-2581): in the Library a person is `anonymous` until they sign in to
  the Gem, then `app_user`. Before a visitor signs in, `gemRole.key` can be
  `anonymous`, which grants nothing: check for the roles you allow.
- Gate on `viewer.gemRole?.key`, never on `kind`. `gemRole` null is full
  access: an App admin, or a Version with no roles.
- `uru.viewer.get()` throws `UruViewerError` with a `reason`:
  `role_refused`, `viewer_not_proved`,
  `viewer_proof_invalid`, `wrong_workspace`, `recipient_revoked`,
  `viewer_unavailable_in_job`. A job has no viewer.
- The SDK never caches the viewer. A removed person is refused on the next
  call. A role check in browser code only hides screens; Uru checks again on
  every data call.
- Sign-in: name the providers in `uru.json`
  (`"auth": { "providers": ["email_code", "google", "uru_account"] }`; add
  `password` beside `email_code` for a password form). In
  React, put `<UruProvider client={uru}>` at the root and use `useViewer`,
  `useSession`, `<SignedIn>`, `<SignedOut>`, `<SignIn/>` and `<UserButton/>`
  from `@uru-intelligence/app/react`. Uru does every sign-in step and keeps
  the session cookie; Gem code cannot read it.

## People and roles

A Gem that declares `roles` in `uru.json` can list its people and change
their Gem role:

- `uru.people.list({ cursor, limit })` returns `{ people, nextCursor }`.
  Each person is `{ id, aliases, role, roleSource }`, with no email or name.
- `uru.people.setRole(id, roleKey, { expectedRole })` gives a role that is
  `assignable` in the published Version. It never changes Owner or Editor.
  Only a person in their own session may call it.
- `uru.people.shareScreenUrl()` gives an App admin, and a person whose role
  manages people, the address of the Share screen in Uru, where Uru decides who
  may share. Gem code never adds or removes people.

## Connections

A tool role with `"account": "viewer"` in `uru.json` runs on each viewer's
own account. Gem code never gets a token or a connection id.

- `uru.connections.status()` lists each slot with `status`
  (`connected`, `connection_required`, `consent_required`, `revoked`,
  `expired`, `scope_missing`).
- `uru.connections.button(slot, element, { appName })` makes the Gem's own
  button the Connect button. In React use `<ConnectButton slot>`.
- A connected slot has `consentRef`. Gem server code passes it as
  `viewerConsent` on an action or job call to use that viewer's account
  with no viewer present.
- A call that needs the viewer's account and cannot use it throws
  `UruConnectionError`. Call `refresh()` on the button after it.

## AI

`@uru-intelligence/app/ai` (2.7.0 and later) is a provider for the AI SDK
(`ai` 7). Uru calls the model; the Gem holds no provider key, and each call
counts against the Gem's AI limits.

```ts
import { streamText } from 'ai';
import { uru } from '@uru-intelligence/app/ai';

const result = streamText({ model: uru('claude-sonnet-5-5:low'), prompt });
```

- In server code that answers a visitor:
  `createUruAi({ connection: uruAiServer(env, { request }) })`. A request
  with no viewer proof throws `UruAiError` `viewer_not_proved`.
- In a job, or work that serves no visitor:
  `createUruAi({ connection: uruAiServer(env) })` calls as the Gem.
- The model id is a Uru model id from the Gem's `bindings.ai_models` list,
  with the thinking level in the id.
- Tools, tool choice, structured output and images work. A refused call
  throws `UruAiError` with `status` and `code`; a spent limit answers 429.
- From 3.5.0: `generateImage({ model: uru.imageModel('gpt-image-2.5-flare'), prompt })`
  makes a picture, and `transcribe({ model: uru.transcriptionModel('gpt-transcribe'), audio })`
  or `uru.transcribeFile({ model, file: { uploadId } })` writes down a recording
  (server functions and jobs only). `generateSpeech({ model: uru.speechModel('gpt-audio-1.5'), text })`
  reads a text aloud as MP3. `embed` and `embedMany` work with
  `uru.embeddingModel('text-embedding-3-small')`.
- From 3.5.0: `...(await chatTools({ uru, env, fns, tools: { bookMeeting: 'Book a meeting.' } }))`
  in `streamText` lets a chat call the app's own server functions as the visitor.
  Each function that is not `readsOnly` waits for the visitor's signed Yes.

## Analytics and Speed Insights

`@uru-intelligence/app` 2.8.0 and later has Uru Analytics with Vercel's
component names and options. Uru adds nothing to the page; add it on purpose:

```tsx
import { Analytics } from '@uru-intelligence/app/analytics/react';
import { SpeedInsights } from '@uru-intelligence/app/speed-insights/react';

<Analytics />
<SpeedInsights />
```

- Without React: `inject()` from `/analytics`, `injectSpeedInsights()` from
  `/speed-insights`.
- Custom events: `track('Signup', { plan: 'pro' })` from `/analytics`, or from
  `/analytics/server` in server code. Flat data, at most 8 properties of 255
  characters; no personal data.
- Options: `mode`, `debug`, `beforeSend` (return `null` to drop), `endpoint`,
  and `sampleRate` for Speed Insights.
- Nothing is kept until an owner or editor turns Analytics on:
  `uru gems analytics on [gem] [--speed]`. Check with
  `uru gems analytics settings [gem]`; read numbers with
  `uru gems analytics [gem] --dataset visits|events|vitals`.
- Headless browsers count as bots, so a browser check does not add visits.

## Errors and retries

- Transport and platform failures throw `UruAppRuntimeError` with `status`
  and the parsed `body`. `UruConnectionError` is its subclass for viewer
  accounts.
- Each call gets an idempotency key, and its own HTTP retries keep that key.
  Give an explicit `idempotencyKey` when your code retries the same logical
  operation.
- When Uru gives no answer, the client sends again for about a minute. An
  action or a job start replays its first run instead of running twice. An
  endpoint, a server function and `sqlWrite` are not sent again.
- A `sqlWrite` over two or more Datasets that fails with `partial_write`
  saved some of them. Do not send it again with a new key.

## Server functions

SDK 3 (`@uru-intelligence/app/core`) is not published yet. Do not pin it
before it is on npm. When it is:

- Write the functions in one `defineFns({ ... })` map in server code. Each
  `defineFn` says `mcp` and `readsOnly` (no defaults) and may take an `input`
  and an `output` Standard Schema.
- Run `uru gems functions --write --module <file>` in the Gem folder. It loads
  the `fns` export (`--export` names another) and writes
  `capabilities.server_functions` in `uru.json`: `{ name, mcp, readsOnly,
  input?, output? }`, with the JSON Schema of each schema that has a
  Standard JSON Schema converter (Zod 4.2 or later, ArkType, Valibot through
  `@valibot/to-json-schema`). `uru gems functions` alone lists them.
- The build records the list in the Version and needs a server bundle that
  serves it with `serveFunctions(fns, request, env)`. A change of a name, a
  label or a schema needs a new Version.
- Uru checks the input before the call and the result after it. Uru checks
  who the caller is and gives the caller to the function; the function code
  decides what each caller may do.
