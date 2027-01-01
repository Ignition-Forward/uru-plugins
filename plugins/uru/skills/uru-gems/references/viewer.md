# Who is viewing, and sign-in

Read this before a Gem needs sign-in, per-person data, roles, or a key for an
outside service. Three rules:

- Uru signs people in: the share list, or the Gem's own sign-in
  (`auth.providers`). Never build a sign-in in Gem code.
- Uru enforces each viewer's app role on every call and every path. Gem code can only
  narrow access, never widen it, so a Gem does not need to guard roles in
  its own code. Read the viewer with `viewer.get()` and use
  `viewer.gemRole?.key` only to choose what to draw or to narrow further.
- A key for an outside service goes in a Gem secret, never in source. Uru
  refuses a save that adds a key to source.

## Contents

- [Uru signs people in, not Gem code](#uru-signs-people-in-not-gem-code)
- [What Gem code knows about the viewer](#what-gem-code-knows-about-the-viewer)
- [Viewer roles](#viewer-roles)
- [One list of roles](#one-list-of-roles)
- [Sign-in](#sign-in)
- [Not in Uru yet](#not-in-uru-yet)
- [Start a team app or a client portal](#start-a-team-app-or-a-client-portal)
- [Recipe: a private internal app for named people](#recipe-a-private-internal-app-for-named-people)

## Uru signs people in, not Gem code

Uru decides who opens the Gem, in one of two ways:

- The [share list](shares-and-links.md#shares): the people, workspaces and
  Organization on it, and its General access. A person on the list proves their
  address with an email code. See
  [the recipe](#recipe-a-private-internal-app-for-named-people).
- The Gem's own sign-in (`auth.providers` in `uru.json`): Uru signs people in
  with an email code, Google or Continue with Uru, and keeps the
  Gem's people list. See [Sign-in](#sign-in).

Uru checks either one before it serves the Gem. Gem code never builds its own
sign-in: no password check, magic link, user table, session cookie, or
sign-in library of its own in a Gem. For passwords, name the provider `password`.

Uru enforces the viewer's app role on every path: the page, Links, the Gem
address, Gem server code, jobs, Agents and workflows. Gem code can only
narrow access, never widen it. Work that goes beyond the visitor's role runs
as the Gem itself, through `createUruGemContext(env)`.

## What Gem code knows about the viewer

Uru proves who is viewing and gives Gem code one typed value: the viewer.

| Field | Values |
| --- | --- |
| `kind` | `member` (a signed-in Uru person), `share_recipient` (a person on the share list), `app_user` (a person signed in with the Gem's own sign-in, see [Sign-in](#sign-in); with release switch `gem_signed_in_viewer` on, which is off in Production today, also a person the Share names, else that person stays `share_recipient`), `anonymous` (anyone with the address) |
| `id` | The person's user id in this Gem: the same for one person on this Gem, different on other Gems, never an Uru user id. Key the Gem's own rows about a person (a profile, their settings) on it, never their role: see [one list of roles](#one-list-of-roles). `null` for `anonymous`. |
| `person` | `{ email, name }` for `app_user`: the address the person signed in with (with Continue with Uru, their Uru account address). `name` is the name that Google or Uru gave at a sign-in (where the release switch `gem_person_name` is on, as in most workspaces), and `null` when none did, as after an emailed code: show the address then. The person chooses the name, so never check access with it, and never log it. `null` for every other kind, and for an older `app_user` whose address Uru does not hold. Never authorize in browser code on `person.email`: key data on `id` and check on the server. |
| `audience` | `workspace`, `organization`, `named` or `link`: how Uru let the person in |
| `details` | `{}` for now |

Uru access does not reach Gem code (URU-2581). Being an owner or editor in
Uru does not change what a Gem does: the same person gets the same Gem in the
Library, at its address and on every link. In the Library the person is
`anonymous` until they sign in on the Gem's own sign-in screen, then
`app_user` with their people list role. Before the sign-in, `gemRole` is the
default role, or a role with the key `anonymous` that grants nothing. So check
for the roles you allow, never for a role that is not another one (`!==`).
Only App admin on the Gem's people list holds full access. Give powers inside the Gem with
[viewer roles](#viewer-roles) and gate on `viewer.gemRole?.key`. Never gate
on `kind`: a Share page still gives `member` and `share_recipient`.

Read it with one call. The browser viewer and the server viewer work now:

- Browser code in an embedded Gem that runs from an app Release link:
  `await window.uru.viewer.get()`. The bridge adds `window.uru.viewer` only
  for such a Gem.
- The SDK `@uru-intelligence/app` in the browser: `client.viewer.get()` on
  `createUruAppRuntimeClient`, on a public page link and inside the
  signed-in Uru shell.
- Gem server code: `createUruServerContext(env, { request }).viewer` with the
  inbound `Request`. Uru puts a viewer proof on the request it sends to the
  Gem (header `x-uru-viewer-token`), and the SDK sends it on unchanged.
  Without a proof, `viewer` throws `viewer_not_proved`. On Workers the proof
  serves only its own request. On Fly it serves any call for 2 minutes, so a
  long stream or socket loses its viewer after that. Never keep one viewer's
  data in a module-level value that another request can read. In a Gem with
  roles or its own sign-in, a server call with no proof is refused
  (`viewer_not_proved`); call as the Gem with `createUruGemContext(env)` for
  work that serves no person, such as a background loop.
- A job has no viewer. `viewer.get()` in a job throws `viewer_unavailable_in_job`.

A visitor who gave an email or a passcode on a Gem that is open to anyone
reads as `anonymous`. Uru does not give that person to Gem code.

A refusal is a `UruViewerError` (in the browser bridge, an `Error` with
`code` and `status`):

| `code` | Status | Meaning |
| --- | --- | --- |
| `viewer_not_proved` | 401 | Uru could not prove the viewer. The Gem needs a person and none signed in. |
| `viewer_proof_invalid` | 401 | A proof came and was bad or old. Uru never gives the anonymous view for it. |
| `wrong_workspace` | 403 | Uru proved the person, but the share list does not admit them. |
| `role_refused` | 403 | The person's viewer role does not allow the call. |
| `recipient_revoked` | 410 | The owner removed the person from the share list. |

A query answer names no person: its `runtimeContext` has only `artifactId`.
Server role checks decide what a caller may read or write.

Uru, not the Gem, enforces the viewer's app role (see
[Viewer roles](#viewer-roles)): every query, action, job, workflow, Dataset,
storage and file call of the visitor is checked on the server, whatever the
browser or server code of the Gem does. A role check in Gem code can only
narrow access further; it is never the thing that keeps data safe, and the
Gem does not need one for that. Personal `uru.storage` values keep visitors
apart for convenience, not for security. Also:

- Control who may open the Gem with the share list: add the people, and keep
  General access `restricted`.
- Every person who can open the Gem can run the Gem's queries on its bound
  Datasets. Keep data that a viewer must not see out of those Datasets.
- When two groups need different data, use viewer roles and row rules, or give
  each group its own Gem and Datasets.

## Viewer roles

Use `roles` to give the people a Gem Share reaches different access inside
the Gem. A viewer role names the queries, actions, jobs, workflows, Datasets
and Gem storage one group of viewers may use. Do not mix it up with a tool role: a
tool role is a key of `bindings.tools` (the `toolRole` of an action or job),
and it names a connection, not people.

```json
{
  "capabilities": {
    "queries": ["list_orders", "list_customers"],
    "actions": { "refund_order": { "toolRole": "stripe", "operation": "refund" } }
  },
  "bindings": { "datasets": ["6ba7b810-9dad-41d1-80b4-00c04fd430c8"] },
  "roles": [
    {
      "key": "customer",
      "label": "Customer",
      "default": true,
      "queries": ["list_orders"],
      "datasets": { "6ba7b810-9dad-41d1-80b4-00c04fd430c8": "read" }
    },
    {
      "key": "support",
      "label": "Support agent",
      "assignable": true,
      "queries": "all",
      "actions": ["refund_order"],
      "datasets": { "6ba7b810-9dad-41d1-80b4-00c04fd430c8": "write" },
      "storage": "write"
    },
    { "key": "lead", "label": "Support lead", "managesPeople": true, "queries": "all", "actions": ["refund_order"] }
  ]
}
```

Each viewer role has these keys:

- `key`: a lowercase letter, then at most 31 lowercase letters, digits or
  underscores. Share rows store the key. Each key is used once. `owner`,
  `editor`, `commenter`, `viewer` and `anonymous` are reserved for Uru access
  levels.
- `label`: the name people see, 1 to 64 characters. It is display only.
- `default`: exactly one viewer role has `true`. People the Share gives no
  viewer role get it.
- `queries`, `actions`, `jobs`: a list of names this Gem declares in
  `capabilities`, or `"all"`. An omitted key is an empty list: closed.
  Name each action and job that has a `toolRole` in every viewer role that
  may use it. `"all"` in `actions` or `jobs` reaches every bound account,
  also one a later Version adds, and the check before Publish reports it as
  GS-W7 (a warning; it never stops Publish). When a job that a viewer starts
  starts another job, list both jobs in the role. If the role does not list
  the second job, that job starts, but Uru refuses each call it makes with
  `role_refused`.
- `workflows`: a list of slot names this Gem declares in
  `bindings.workflows`, or `"all"`. The role may start, read and stop runs
  of those workflows from the page. An omitted key is an empty list: closed.
  The workflow runs as its own run-as person whatever the role.
- `datasets`: Dataset id to `"read"` or `"write"`. Each id must be in
  `bindings.datasets`. A Dataset the role does not list is closed.
- `storage`: `"none"` (the default), `"read"` or `"write"`.
- `outsideDatabases`: outside database name to `"read"`. The role may read
  that outside database of the Gem from Gem code. Only `"read"`: the
  connector never writes. An outside database the role does not list is
  closed.
- `editFiles`: Library file ids the role may make the Gem change with
  `files.editCells`. Each id must be in `bindings.edit_files`. A file the
  role does not list is closed to changes; reading it follows `storage`.
  A job that a viewer started may change only the files in that viewer's
  role, checked again on each change: a signed-in Uru viewer by the role
  they hold now; a Link visitor, an app user, or a viewer whose request to
  the Gem's server code started the job, by the role their Link admission
  gives now, which must still be the role they held when the job started.
  A schedule the owner set up, an event, and a job the Gem
  started itself may change every file in `bindings.edit_files`. An action
  or job bound to an Uru Library tool that changes the Library
  (`library_fs`, `library_upload`, `library_collab`) follows the same rule
  for a caller without full access: only `library_fs` with
  `op: "edit_cells"` and an `item_id` that the role lists in `editFiles`;
  every other such call is refused.
- `functions`: a list of server function names this Gem declares in
  `capabilities.server_functions`, or `"all"`. An omitted key is `"all"`:
  the role may call every server function, as before this key. Uru checks
  it from the page, the Gem's address, Gem server code, a job and an Agent. An
  Agent's call (`mcp: true`) holds the role of the person it acts for, as in
  the Library frame: their people list row, else the default role. The Gem
  owner gets no pass there. This holds for an Agent's call on the page's own
  route too (from its sandbox with the thread's token, or a call it
  started): a function without `mcp: true` answers
  `server_function_not_for_agents`, also for the Agent that builds the Gem.
  To try such a function, call it from the Gem's page.
  A chat Agent, a workflow Agent step and an adopted Gem tool hold that same role
  for actions, queries and jobs too, also when the person owns the Gem. When
  such a call answers `role_refused`, ask the owner to give the person a role
  that allows it. Do not widen the default role to get past the refusal.
- `tools`: the bound tools the role may call from the page with
  `uru.tools.execute({ role, operation })`: `"all"` (every tool role of
  `bindings.tools`), or an object from a tool role of `bindings.tools` to
  `"all"` (every operation of it) or a list of its operations, for example
  `"tools": { "crm": ["contacts.list"] }`. An omitted key is closed. An action or job with a `toolRole` needs only its own `actions` or
  `jobs` grant, not `tools`. The check before Publish reports a tool role
  that no action or job uses and that a role does not name as GS-I10 (info),
  with the grant to add.
- `ai`: `true` lets the role make the AI calls of the Gem, from the page and
  from the Gem's server code during that person's request. An omitted key is
  closed. It covers each kind of AI call: answers, pictures, recordings, reading
  aloud and embeddings. Each person has their own daily AI replies, and the
  Gem's AI budget covers all roles together. Each call uses the workspace's AI
  credits, so give it only to the roles that need it. Two uses do not need it:
  a job runs as the Gem, so a role with that job in `jobs` can start its AI
  calls, and search by meaning is a table read, so the row rules decide. Uru reads it only while the `gem_role_ai_grants` switch
  is on for the Gem's workspace. It is off in Production today: there, only full access
  makes an AI call. Save refuses it when `bindings.ai_models` lists no model.
  To hide an AI control, ask `await viewer.can({ kind: 'ai' })`. It reads the
  role, not the switch. It comes in `@uru-intelligence/app` from 3.5.0; with an
  older one, compare `viewer.gemRole?.key` with the roles that have it.
- `assignable`: people who manage people may give this role to others.
- `managesPeople`: people with this role may set other people's viewer roles.
  A viewer role is never both `assignable` and `managesPeople`, and the
  default role never has `managesPeople`. Only named people hold such a
  role: a General access level or a domain entry cannot.

At most 32 viewer roles. Save refuses a duplicate or reserved key, zero or two
defaults, a name the Gem does not declare (also a server function in
`functions`), an unbound Dataset, an outside
database value other than `"read"` or a bad outside database name, an
`editFiles` id that `bindings.edit_files` does not list, a `tools` entry
whose tool role `bindings.tools` does not declare or whose operation that
tool role does not list, a role that is
both `assignable` and `managesPeople`, and a default role that has
`managesPeople`. Save refuses `"roles": []` too: to
give everyone one role, remove the `roles` key.

How Uru gives a viewer their role, on every call, from the people list:

1. The person's row on the Gem's people list, matched with an address Uru
   proved (the address a Share row names, the person's Uru login, or the
   Gem sign-in session). Set a role on the Users tab or with `gem_sign_in`.
   Then the Gem sign-in's join roles (a domain, or the access level), then
   the default role.
2. A Share gives no role. A Share write that sets a role key is refused with
   409 `link_roles_retired`.
3. Only App admin on the Gem's people list has full access. An Uru owner or
   editor of the Gem gets no more than any viewer, in the Library and on
   every link.
4. The Version the Link serves decides: a pinned Link checks its pinned
   Version's roles, and a following Link checks the Published Version. In the
   Uru app, the Version the app shows decides: the Published Version or the
   latest ready Release. When the Gem gives viewer roles, the app refuses a
   viewer who asks for another deployment with `role_refused`
   (`deployment_not_served`). A role key that the served Version
   does not list refuses with `role_refused` (`role_not_in_version`). Uru
   never falls back to the default role.
5. A Gem with no `roles` key has one implicit role that can use everything the
   Gem declares, which is the behavior before viewer roles.

Gem code reads the role with `viewer.get()`: `gemRole` is
`{ key, label, grants }`, or `null`. `null` means full access: the viewer is
an App admin, or the Version declares no roles. Gate on `viewer.gemRole?.key` (for
example `viewer.gemRole?.key === "support"`), never on `!viewer.gemRole`,
because a missing role is the widest access, not the narrowest. The viewer
token never carries a role.

Uru enforces the viewer role on the server, on every call, on every way in
(the Library, the Gem address and any older Link): Gem code can narrow it and
never widen it. Uru checks: queries, actions,
job starts, job status and cancel (checked against the query, action or job
that started the run), workflow starts, run reads and stops (checked against
the workflow slot, as `kind` `workflow`), Dataset reads and writes, Dataset SQL, Gem storage
and files (as storage), Library Excel file changes (the role must list the
file in `editFiles`), uploads, outside database reads (the role must list
the database in `outsideDatabases`), bound tool calls from the page and
their status and output reads (the role must name the tool role and the
operation in `tools`), server function calls (the role must list the function
in `functions`), and AI calls (the role must have `"ai": true`; while
`gem_role_ai_grants` is off, only full access may). Endpoints are not
role-checked; the data calls they make are. Hiding a screen in Gem code is
not the check: Uru refuses the data behind it anyway. A query on a declared
query needs the query grant, and also read on its Dataset when the query is
bound to one. A query `"all"` grant opens no Dataset. A refused call answers
403:

```json
{
  "code": "role_refused",
  "detail": "Your role \"customer\" does not allow the action \"refund_order\". The Gem's builder can add it to the role's \"actions\" in uru.json.",
  "details": { "reason": "role_not_allowed", "role": "customer", "kind": "action", "name": "refund_order" }
}
```

`reason` is `role_not_allowed` (the role does not grant the use) or
`role_not_in_version` (the served Version does not list the viewer's role
key). `details` names the use as the Gem asked for it: `kind` and `name` for
a query, action, job, workflow or server function (`server_function`), `datasetId` and `access` for a Dataset, `access` for
storage, and only `kind` `ai` for an AI call.

In the browser, ask before you draw a control:
`await viewer.can({ kind: 'action', name: 'refund_order' })` reads the
role's lists only; the server check decides. For a server function ask
`{ kind: 'server_function', name }` (from 3.5.0). When a call gets
`role_refused`, the SDK reads the viewer again and calls each
`viewer.onChange(listener)` listener when the role or its grants changed,
so the page can redraw for the new role.

Hosted server code: `createUruServerContext({ request })` sends the
request's viewer proof with every Uru call, and Uru checks that viewer's
role. A viewer proof serves the request it was stamped for, also after its
120 seconds pass. When the Gem declares roles, Uru refuses a call made
during a request without the viewer proof with 401 `viewer_not_proved`, and
`createUruServerContext({ request })` refuses before it sends one. For work
the Gem does as itself, such as a cache refresh, use
`createUruGemContext(env)`: its calls are not limited by
any viewer role. Jobs run as the Gem and are checked when they start. A
job started during a viewer's request is checked again on each call: it is
refused when that viewer no longer holds the role, is removed from the
Share, or the Link ends or is paused.

### One list of roles

Uru's people list is the only place that says who may do what. Never keep a
second one in the Gem: no table, stored setting or list in code with roles,
admins, allowed addresses, or an active mark that decides who may come in.
Other app builders keep roles in a table of the app, because there the app
checks them. Here Uru checks them and never takes a role from your table. So a copy fails
in both ways: a person made an admin only in the copy is refused, and a rule
such as "keep one admin" counts people who have no access.

| To do this | Do it here |
| --- | --- |
| Know what the viewer may do | `viewer.gemRole?.key`, or `viewer.can` in the browser |
| List the people and their roles in the app | `uru.people.list()`, for a role with `managesPeople` or an App admin |
| Give an `assignable` role in the app | `uru.people.setRole(id, key, { expectedRole })` |
| Make someone an App admin, or give a role with `managesPeople` | The Gem's Users tab in Uru, or `gem_sign_in` `op="person_role_set"`. For App admin, invite the person first, then set the role `app_admin` |
| Invite a person | The Users tab, or `gem_sign_in` `op="person_invite"` with the role. While General access is `restricted`, also add the address to the share list with `library_collab` `op="gem_list_add"`, or the person gets no code |
| Remove a person | The Users tab, or `gem_sign_in` `op="person_remove"` |
| Let people in to a Gem with no sign-in of its own (no `auth.providers`) | Only the share list: `gem_list_add` and `gem_list_remove` |
| Say which clients, teams or departments a person sees | A [people list](tables.md#a-people-list-says-which-rows-never-which-role) that a row rule reads |

`uru.people` gives no name and no address. To show them on a page, use the
template's part `people`: its table `app_people` holds only the address and
the id, and each role comes from Uru.

When the person asks for a settings page that manages users, build the part
that `uru.people` can do, and write on the page that inviting people, removing
them and making an admin happen on the Gem's Users tab in Uru. Say this in the
plan too. The Gem's owner can always change people there, so write no guard
for the last admin. Inside the app the owner has only the role that this list
gives them. The template's starts `team`, `portal` and `form` normally put their maker on
the list with the managing role. Check it with `op="people_list"`. When the
owner is missing, invite them with the role before the first use.

### Work as the Gem

`createUruGemContext(env)`, jobs and the workflows a visitor starts act beyond
the visitor's role. No one approves this first. Use it on purpose, for work
that serves no one person, and never hand a visitor data that their role does
not reach. A person connects an account once, and that is the approval for
that account. Leave `runsAsApp` out of `uru.json`: Uru ignores it.

## Sign-in

A Gem can sign outside visitors in itself. Name the providers in `uru.json`:

```json
{
  "schema": "uru.gem.v2",
  "schemaVersion": 2,
  "auth": { "providers": ["email_code"] }
}
```

- Use the providers `email_code`, `password`, `google` (Sign in with Google) and
  `uru_account` (Continue with Uru: any Uru
  account). `password` needs `email_code` in the same list, because the emailed
  code sets the first password and replaces a forgotten one. It needs an SDK
  version later than 3.4.0. The list needs at least one and no repeats. The owner can turn a listed provider off. `microsoft` is in the format too, but
  Uru has not released it: do not add it or promise it.
- In a React Gem with a `package.json`, use the ready parts of
  `@uru-intelligence/app/react` (SDK 2.5.0 or later): one
  `<UruProvider client={uru}>` at the root, `<SignedOut><SignIn /></SignedOut>`,
  `<SignedIn>` around the app, and `<UserButton showName />` in the header.
  `useViewer()` gives `{ viewer, isSignedIn, isPending, error, refetch }`.
  `<SignIn/>` draws the email code form, the password form and the Google and
  Continue with Uru buttons the session lists, shows why a provider sign-in failed and removes
  `uru_sign_in_error` from the address. `returnPath` must be a path on the
  Gem's address (`//host` and full URLs are refused). The parts are
  unstyled (`data-uru-*` attributes, `className`); the optional
  `@uru-intelligence/app/react/styles.css` uses CSS variables. Never pass the
  viewer or the role as props: the parts read them from Uru only.
  `<ConnectButton slot="gmail" appName="Gmail" />` wraps
  `uru.connections.button` for an account slot. The full guide is
  `packages/app/docs/auth/` in the SDK repository.
- Without React, draw the sign-in with the SDK (`@uru-intelligence/app`):
  `uru.auth.sendCode({ email })` answers `{ attempt }`; then
  `uru.auth.signIn({ email, attempt, code })`. With `newPassword` in that call
  the person also sets a password, and
  `uru.auth.signInWithPassword({ email, password })` signs in with it. Send a
  typed password only to `uru.auth`: never store or log it. Both calls refuse
  a stolen password with `password_weak`: show the message and offer the
  emailed code. Uru emails the person after each new password, so do not send
  that email yourself. For Google or Uru,
  call `uru.auth.signInWith('google')` or `uru.auth.signInWith('uru_account')` from a click: the top window leaves and comes back to the same page (or
  `{ returnPath }`) signed in. A failed return has `uru_sign_in_error=<reason>`
  in the page address; show a message and remove it. With
  `uru_sign_in_paused=1` beside `sign_in_refused`, say that the owner paused
  this person's access, and remove both.
  `uru.auth.session()` says whether the visitor is signed in and lists the
  providers on now; `uru.auth.signOut()` and `uru.auth.leave()` end it.
- In a frame of its Uru share page, the same calls work: the share page runs
  each step on the Gem's address and reloads once after a sign-in, sign-out
  or leave. The preview in the Uru Library works the same: a Gem with its own
  sign-in shows its sign-in there too, also to its owner, and Library access
  gives no app role. Test as the owner by adding your own address to the people
  list. Keep state the person needs after sign-in in storage or the URL,
  not only in page memory. `signInWith` comes back to the share page.
  Errors are `UruAuthError` with `reason` (`code_wrong`, `password_wrong`,
  `password_weak` with the text to show in `message`, `too_many` with
  `retryAfterSeconds`, `sign_in_refused`, `bot_check_failed`, `store_down`,
  `email_invalid`, `sign_in_off`, `provider_unavailable`, `flow_invalid`).
- A browser-only Gem with no `package.json` calls the same methods on
  `window.uru.auth` in a frame of its Uru share page (a Link page):
  `session`, `sendCode`, `signIn`, `signOut`, `leave`, `signInWith`,
  `sendAccessCode` and `askForAccess`, with the same answers and errors.
  Check `if (window.uru?.auth)` first: it is missing in the Library preview,
  at the Gem's own address, and until Uru releases it everywhere. With no Uru
  page above the frame, each step refuses with `flow_invalid`. In one Gem,
  use either `window.uru.auth` or the SDK client, not both.
- Google and Uru only prove who the visitor is. The same address through any
  provider is one person, and who can join still decides.
- Google sign-in uses Uru's Google app on every Gem in Production today. Where
  the switch `gem_google_sign_in_workspace_app` is on, a Gem served on one of
  its workspace's custom domains uses the workspace's own Google
  sign-in app when a workspace owner or admin has set one (Settings >
  Workspace > Gems, or `uru gems sign-in google-app set`, which reads the secret from
  standard input). The address chooses the app; the Gem does not. The app
  asks only for `openid`, `email` and `profile`. Never put a Google client
  secret in Gem code, `uru.json`, a Dataset or a tool input.
- While a Version names `auth.providers`, every Uru call of the Gem needs a
  session, except `uru.auth` and `uru.viewer`. Show the sign-in first.
- After sign-in, `uru.viewer.get()` answers kind `app_user` with a per-Gem
  user id in this Gem and `person: { email, name }`. Gem code never gets the
  session token.
- A Gem with server code on Workers (framework `tanstack_start`,
  `nextjs` or `server_function`, serving mode `top_level_app`) can sign visitors in too.
  Every request to it needs a session, except a GET or HEAD of a file Uru
  built and the paths in `auth.publicPaths`: an exact path such as `/sign-in` or a prefix
  such as `/api/public/*`, at most 20, letters, digits and `. _ ~ -` only.
  Without a session, a page load goes to `auth.signInPath` when the Gem names
  one (list it in `auth.publicPaths` too), and every other request gets 401
  `gem_sign_in_required`. Server code reads the person with `uru.viewer`.
  On an email-code Link that moved to the Gem's sign-in, the share page asks
  for the sign-in first. A visitor with neither that sign-in nor
  the Share's own email code gets 403 before these rules, and the share page
  asks again when it loads.
- To let your own sign-in page be the first thing a signed-out person meets,
  on every address and Link of the Gem, name the built files that page needs
  in `auth.signInFiles`, for example `["/assets/sign-in/*"]` (at most 20, the
  same form as `auth.publicPaths`). It needs `auth.signInPath`, a page of its
  own and not `/`, server code, and at least one of `providers` on. Uru
  then shows only that page before the sign-in: it serves that path and those
  files, and refuses every other file, path and call. After the sign-in the share list
  still decides who opens the Gem, with their role. Any other Gem keeps Uru's
  own email page, and so does a Gem shared with a whole workspace or
  Organization. `/assets/*` is refused: name a folder of the page's own. The signed-in option
  of the TanStack Start starter does it: copy `signInFiles` from its
  `vite.config.ts`. Anyone can read these files, so build the page's
  scripts into a folder of their own with no names, data or code of the rest
  of the Gem, and read no row while you draw the page. In the page, offer
  only the ways that `providers` names, and show the reason when a sign-in
  comes back with none (the SDK's sign-in form does).
- A Gem that is open to anyone and has "Ask for an email
  first" on asks for the email only once, at your own sign-in. That needs who
  can join set to anyone, and no `auth.publicPaths` besides the sign-in page.
  The email of each new person is then a verified lead of the owner. Any other
  Gem shows Uru's email card first.
- A Gem that runs on its own server (`runtimeIntent` `server`, `websockets`,
  `nativeDependencies` or `backgroundProcess`) can sign visitors in the same
  way. There only a GET or HEAD of a built file under `/assets/` is public.
- The owner chooses who can join on the Gem's details page in Uru (Sign-in
  card): invited only (the default), an email domain, the Organization or
  chosen workspaces. For "only members of this workspace", set `who_can_join`
  to `this_workspace` with `gem_sign_in` `settings_set`, and write no check in
  the Gem's code: Uru asks for the membership at each sign-in and each visit,
  so a person who leaves the workspace loses the app. Outside guests of the
  workspace do not count, and people whom the owner invited still get in. Uru has not released
  "anyone can join" yet. The app itself can say who may sign up: add `signUp` to
  `auth` in uru.json, one of `"invited"`, `"workspace"` (the Gem's own
  workspace), `"organization"`, `"anyone"` or `{ "domains": ["acme.com"] }`.
  It is only a wish. After the Publish, a person who can change the Gem's
  sharing must press Allow, or turn on Accept new accounts, on Users,
  Sign-in; tell them so. `gem_sign_in`
  `app_access` returns it as `signUpAsk`. A consumer mail domain such as `gmail.com` is refused: invite
  each person there by their full address. The owner can remove or block a person; that ends every
  session of the person at once.
- Where the app decides who gets in, General access is Restricted while the
  published Version has no `auth`, so the Gem never opens to everyone by
  accident. Tell the owner. A Version with `auth` opens it as before, or the
  owner chooses Anyone again on Sharing. While General access is Anyone, only
  the owner can let Sharing decide too (`app_decides_set` false).
- The declaration belongs to the Version. Add the key, save, and publish a
  new Version before the live Gem asks visitors to sign in.
- An agent reads and changes these settings for an owner or editor with the
  tool `gem_sign_in` (`op` `settings`, `settings_set`, `people_list`,
  `person_invite`, `person_remove`, `person_restore` and `person_role_set`).
  The people list, every change of a person, and a `settings_set` that changes
  who can join, the domains, the workspaces, the default role or the join
  roles need a person who can change the Gem's sharing: its owner, or an
  editor while Editors can share is on. Another editor gets 403
  `share_forbidden`: tell them to ask the owner.
  `settings_set` changes only the fields you send. Removing or blocking a person ends their sessions at once: ask first.
  `people_list` with `search`, `state`, `cursor` or `limit` pages through the
  people. `person_sessions` lists where a person is signed in, `person_sign_out`
  ends one session or all of them, and `people_import` adds up to 100 people
  with no email. Gem code cannot call this tool.
- A workspace Owner or Admin reads or
  removes the workspace's own Google app with `gem_sign_in` `op="google_app"` and
  `op="google_app_remove"`. Its client secret is never a tool input:
  set it in workspace settings, or with `uru gems sign-in google-app set
  --client-id <id> --client-secret-stdin`.
- A visitor whom the sign-in does not let in can ask the owner for access:
  `uru.auth.sendAccessCode({ email })` answers
  `{ attempt }`, then `uru.auth.askForAccess({ email, attempt, code, note })`
  sends the ask (the note is optional, at most 500 characters). Both answer
  the same for every address, so show "If you can ask, the owner will see
  it" and never say whether the address is known.
  The owner answers on Home and on the Gem's details page. Give access puts
  the address on the people list and Uru emails the person. Decline closes
  the ask, gives no access, and Uru emails the person that the owner
  declined; the same address cannot ask again for 7 days. An agent lists
  open asks with `sharing_query` `op="access_requests"` (`uru shares requests list`)
  and may decline one with `library_collab` `op="access_request_decline"`
  (`uru shares requests decline <request-id> --yes`). Only a person gives
  access.

## Not in Uru yet

These are planned for a later release. They do not exist today:

- owner-set viewer `details`;
- an audit record of role checks;
- a visitor of an open Gem as a viewer kind: give the Gem its own sign-in, or
  put the people on the share list, when it must know the person.

Do not build them yourself, and do not build around them. Tell the person what
Uru does today: the share list decides who opens the Gem, and the viewer role decides
what a page shows and which Datasets it reads.

To show each person only some rows of one Dataset, set
[row rules on the binding](tables.md#row-rules-on-dataset-bindings). They name
members, Share recipients who proved their address (use `email` for them),
people signed in with the Gem's own sign-in (use `email` or a role), Link
visitors and the Gem's own jobs. Whom no rule names sees no row. Never filter rows for privacy in Gem code.

## Start a team app or a client portal

For an app with named people and roles, make the Gem from the
[Gem template](../SKILL.md#start-a-full-app-from-the-template) with the start
`team`, or `portal` when clients sign in. It has the Gem's own sign-in and
its roles, and the portal has a page where an admin adds clients and their
people. Do not build these again.
Keep its `auth` settings: without them each visitor who passes the Share gets
the default role.

## Recipe: a private internal app for named people

Use this for a tool that only named people may open, which calls an outside
service with a key. The share list signs people in. The Gem has no sign-in of
its own.

1. Use a connection first. If Uru has a connection for the service, bind a
   tool role (see [accounts, tools, and secrets](accounts.md)) and declare
   no secret.
2. Otherwise declare the key as a Gem secret in `uru.json`, and the service's
   host in [`outboundHosts`](uru-json.md):

   ```json
   "runtimeIntent": {},
   "outboundHosts": ["api.acme.example"],
   "bindings": { "secrets": { "ACME_API_KEY": { "description": "Reads Acme orders" } } }
   ```

   Use the framework `tanstack_start` or `server_function` with `servingMode`
   `top_level_app`. Leave `runtimeIntent` empty: a Gem with
   `runtimeIntent.server = "required"` can call an outside host only where
   Uru has this turned on.

   Never put the key in source, a Dataset, `uru.storage`, a job input, a log,
   or a chat reply.
3. Never take the value yourself, and never ask for it in chat. Call
   `gem_control_plane` `op="request_secret_value"` with `secret_name`,
   `value_for` (`test` for a preview, `live` for the published Gem), a short
   `reason` and `where_to_find`. A secure box opens: the person types the value
   on Uru's screen and it goes to Uru's encrypted store. You never see it: stop
   and wait, and the person's next message says when it is saved. The person
   can also set it on the Gem's **Secrets and settings** tab, or with
   `uru secrets put ACME_API_KEY` (it asks for the value with typing hidden).
   Uru refuses
   `store_secret` with a value from an agent. If the person pastes a key in
   chat anyway, do not use it: ask them to make a new key and use the box.
   Set the live value before the first publish. `gem_query` `op="inspect"`
   names a declared secret that has no value.
4. Read the key only in server code, and send only the result to the page:
   - in a program job, `createUruServerContext(env).secrets.get("ACME_API_KEY")`;
   - in a server function or request handler,
     `createUruServerContext({ ...process.env }, { request }).secrets.get("ACME_API_KEY")`.
5. Bind only the Datasets that every named person may see. Keep
   `dataset_mutation_allowed` false unless the people must write.
6. Share it: `library_collab` `op="gem_list_add"` with the Gem's `path`,
   `role="viewer"` and one entry `{"email"}` for each person. General access
   stays `restricted`. Everyone opens the Gem's one address, after a code sent to
   an address on the list. CLI: `uru shares gem-list add <gem>`.
   When the app is for every member of the Gem's Organization, or of chosen
   workspaces, add `{"organization":true}` or `{"workspace_id"}` entries. Then
   the viewer is each member (`kind` `member`).
7. A custom domain is optional. The same share list decides there.
8. Check it. Open the Gem's address in a private browser window. The page asks
   for an email, and an address that is not on the list gets no way in.
9. Change access on the list: `gem_list_add`, `gem_list_remove` (their access
   ends at once), or `gem_list_change` with `expires_at` or `paused`. Read who
   opened it with `sharing_query` `op="share_opens"`.
