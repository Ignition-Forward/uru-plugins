# Who is viewing, and sign-in

Read this before a Gem needs sign-in, per-person data, roles, or a key for an
outside service. Three rules:

- The Share is the Gem's one sign-in: never build a second one.
- Read the viewer with `viewer.get()` and gate on `viewer.gemRole?.key`.
  A check in browser code only hides screens.
- A key for an outside service goes in a Gem secret, never in source. Uru
  refuses a save that adds a key to source.

## Contents

- [The Share is the Gem's one sign-in](#the-share-is-the-gems-one-sign-in)
- [What Gem code knows about the viewer](#what-gem-code-knows-about-the-viewer)
- [Viewer roles](#viewer-roles)
- [Sign-in](#sign-in)
- [Not in Uru yet](#not-in-uru-yet)
- [Start from the signed-in option](#start-from-the-signed-in-option)
- [Recipe: a private internal app for named people](#recipe-a-private-internal-app-for-named-people)

## The Share is the Gem's one sign-in

The Share decides who opens the Gem: the people it names, its gate (an email
code or a passcode), its `email_allowlist`, and its Organization or workspace
access. Uru checks them before it serves the Gem. Gem code never builds a
second sign-in: no login page, password, magic link, user table, session
cookie, or sign-in library in a Gem. A Gem that needs sign-in uses a Share
with named people and the `email_otp` gate, or Organization or workspace
access. See [the recipe](#recipe-a-private-internal-app-for-named-people).

## What Gem code knows about the viewer

Uru proves who is viewing and gives Gem code one typed value: the viewer.

| Field | Values |
| --- | --- |
| `kind` | `member` (a signed-in Uru person), `share_recipient` (a person the owner named on the Share), `app_user` (a person signed in with the Gem's own sign-in, see [Sign-in](#sign-in)), `anonymous` (anyone with the link) |
| `id` | The person's user id in this Gem: the same for one person on this Gem, different on other Gems, never an Uru user id. Key the Gem's own tables (members, roles, profiles) on it. `null` for `anonymous`. |
| `person` | `{ email, name }` for `app_user`: the address the person signed in with (with Continue with Uru, their Uru account address). `name` is `null` until a sign-in stores one; today it is always `null`. `null` for every other kind, and for an older `app_user` whose address Uru does not hold. Never authorize in browser code on `person.email`: key data on `id` and check on the server. |
| `audience` | `workspace`, `organization`, `named` or `link`: how Uru let the person in |
| `details` | `{}` for now |

Uru access does not reach Gem code (URU-2581). Being an owner or editor in
Uru does not change what a Gem does: the same person gets the same Gem in the
Library, at its address and on every link. In the Library the person is
`anonymous` (the default role) until they click Continue with Uru in the bar
over the Gem, then `app_user` with their people list role. Only App admin on
the Gem's people list holds full access. Give powers inside the Gem with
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

A visitor who proved an email code on a link that admits anyone reads as
`anonymous`. Uru checks the code but does not give the person to Gem code.

A refusal is a `UruViewerError` (in the browser bridge, an `Error` with
`code` and `status`):

| `code` | Status | Meaning |
| --- | --- | --- |
| `viewer_not_proved` | 401 | Uru could not prove the viewer. The Share needs a person and none signed in. |
| `viewer_proof_invalid` | 401 | A proof came and was bad or old. Uru never gives the anonymous view for it. |
| `wrong_workspace` | 403 | Uru proved the person, but the Gem's Share does not admit them. |
| `role_refused` | 403 | The person's viewer role does not allow the call. |
| `recipient_revoked` | 410 | The owner removed the person from the Share. |

A query answer names no person: its `runtimeContext` has only `artifactId`.
Server role checks decide what a caller may read or write.

A role check in browser code only hides screens, because the visitor can
change browser code. Check the role in server code, or keep data that a role
must not see out of the Gem's Datasets. Personal `uru.storage` values keep
visitors apart for convenience, not for security. Also:

- Control who may open the Gem with the Share: name the people, or set the
  `email_otp` gate with an `email_allowlist`.
- Every person who can open the Share can run the Gem's queries on its bound
  Datasets. Keep data that a viewer must not see out of those Datasets.
- When two groups need different data, give each group its own Gem or its own
  Share and Datasets.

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
  GS-W7 (a warning; it never stops Publish).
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
- `assignable`: people who manage people may give this role to others.
- `managesPeople`: people with this role may set other people's viewer roles.
  A viewer role is never both `assignable` and `managesPeople`, and the
  default role never has `managesPeople`. Only named people hold such a
  role: a General access level or a domain entry cannot.

At most 32 viewer roles. Save refuses a duplicate or reserved key, zero or two
defaults, a name the Gem does not declare, an unbound Dataset, an outside
database value other than `"read"` or a bad outside database name, an
`editFiles` id that `bindings.edit_files` does not list, a role that is
both `assignable` and `managesPeople`, and a default role that has
`managesPeople`. Save refuses `"roles": []` too: to
give everyone one role, remove the `roles` key.

How Uru gives a viewer their role, on every call, from the people list:

1. The person's own row on the Share, then a domain entry (`@company.com` on
   the link's allow list, matched with the address the person proved), then
   the General access level that admitted them (anyone, Organization,
   workspace), then the default role. A level with no role gives the default
   role; it never takes the role of another level. When the Share gives a
   role to a domain entry and Uru has no proved address for the viewer, Uru
   refuses with `role_refused` (`address_not_proved`).
2. Only App admin on the Gem's people list has full access. An Uru owner or
   editor of the Gem gets no more than any viewer, in the Library and on
   every link.
3. The Version the Link serves decides: a pinned Link checks its pinned
   Version's roles, and a following Link checks the Published Version. In the
   Uru app, the Version the app shows decides: the Published Version or the
   latest ready Release. When the Gem gives viewer roles, the app refuses a
   viewer who asks for another deployment with `role_refused`
   (`deployment_not_served`). A role key that the served Version
   does not list refuses with `role_refused` (`role_not_in_version`). Uru
   never falls back to the default role.
4. A Gem with no `roles` key has one implicit role that can use everything the
   Gem declares, which is the behavior before viewer roles.

A Share write names a viewer role by key (`gem_role_key`, `gem_roles`). Uru
refuses a key the Version the Share serves after the write does not list with
`role_not_published`, so Publish the Version with the role first. The role
keys save with the Share change or not at all. Only the Gem owner sets the
role of Anyone with the link. A General access level or a domain entry cannot
hold a role that has `managesPeople` (`role_manages_people_needs_person`). A
workspace key cannot set `gem_roles`, and cannot give a role that has
`managesPeople`.

Gem code reads the role with `viewer.get()`: `gemRole` is
`{ key, label, grants }`, or `null`. `null` means full access: the viewer is
an App admin, or the Version declares no roles. Gate on `viewer.gemRole?.key` (for
example `viewer.gemRole?.key === "support"`), never on `!viewer.gemRole`,
because a missing role is the widest access, not the narrowest. The viewer
token never carries a role.

Uru checks the viewer role on the server, on every call: queries, actions,
job starts, job status and cancel (checked against the query, action or job
that started the run), workflow starts, run reads and stops (checked against
the workflow slot, as `kind` `workflow`), Dataset reads and writes, Dataset SQL, Gem storage
and files (as storage), Library Excel file changes (the role must list the
file in `editFiles`), uploads, outside database reads (the role must list
the database in `outsideDatabases`), and the AI, persona and tool proxies (no
viewer role may use a proxy; only full access may). Endpoints are not
role-checked; the data calls they make are. Hiding a screen in Gem code is
not the check: Uru refuses the data behind it anyway. A query on a declared
query needs the query grant, and also read on its Dataset when the query is
bound to one. A query `"all"` grant opens no Dataset. A refused call answers
403:

```json
{
  "code": "role_refused",
  "detail": "Your viewer role on this Gem does not allow this.",
  "details": { "reason": "role_not_allowed", "role": "customer", "kind": "action", "name": "refund_order" }
}
```

`reason` is `role_not_allowed` (the role does not grant the use) or
`role_not_in_version` (the served Version does not list the viewer's role
key). `details` names the use as the Gem asked for it: `kind` and `name` for
a query, action, job or workflow, `datasetId` and `access` for a Dataset, `access` for
storage.

In the browser, ask before you draw a control:
`await viewer.can({ kind: 'action', name: 'refund_order' })` reads the
role's lists only; the server check decides. When a call gets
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

## Sign-in

A Gem can sign outside visitors in itself. Name the providers in `uru.json`:

```json
{
  "schema": "uru.gem.v2",
  "schemaVersion": 2,
  "auth": { "providers": ["email_code"] }
}
```

- The providers are `email_code`, `google` (Sign in with Google),
  `microsoft` (Continue with Microsoft: work, school and personal accounts,
  once Uru releases it) and `uru_account` (Continue with Uru: any Uru
  account). The list needs at least one and no repeats. The owner can turn a listed provider off.
- In a React Gem with a `package.json`, use the ready parts of
  `@uru-intelligence/app/react` (SDK 2.5.0 or later): one
  `<UruProvider client={uru}>` at the root, `<SignedOut><SignIn /></SignedOut>`,
  `<SignedIn>` around the app, and `<UserButton showName />` in the header.
  `useViewer()` gives `{ viewer, isSignedIn, isPending, error, refetch }`.
  `<SignIn/>` draws the email code form and the Google, Microsoft and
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
  `uru.auth.signIn({ email, attempt, code })`. For Google, Microsoft or Uru,
  call `uru.auth.signInWith('google')`, `uru.auth.signInWith('microsoft')` or
  `uru.auth.signInWith('uru_account')` from a click: the top window leaves and comes back to the same page (or
  `{ returnPath }`) signed in. A failed return has `uru_sign_in_error=<reason>`
  in the page address; show a message and remove it.
  `uru.auth.session()` says whether the visitor is signed in and lists the
  providers on now; `uru.auth.signOut()` and `uru.auth.leave()` end it.
- In a frame of its Uru share page, the same calls work: the share page runs
  each step on the Gem's address and reloads once after a sign-in, sign-out
  or leave. Keep state the person needs after sign-in in storage or the URL,
  not only in page memory. `signInWith` comes back to the share page.
  Errors are `UruAuthError` with `reason` (`code_wrong`, `too_many` with
  `retryAfterSeconds`, `sign_in_refused`, `bot_check_failed`, `store_down`,
  `email_invalid`, `sign_in_off`, `provider_unavailable`, `flow_invalid`).
- Google, Microsoft and Uru only prove who the visitor is. Microsoft signs a
  person in only with an address Microsoft vouches for. The same address through any
  provider is one person, and who can join still decides.
- Google sign-in uses Uru's Google app, except on a Gem served on one of
  its workspace's custom domains: there it uses the workspace's own Google
  sign-in app when a workspace owner or admin has set one (Settings >
  General, or `uru gems sign-in google-app set`, which reads the secret from
  standard input). The address chooses the app; the Gem does not. The app
  asks only for `openid`, `email` and `profile`. Never put a Google client
  secret in Gem code, `uru.json`, a Dataset or a tool input.
- While a Version names `auth.providers`, every Uru call of the Gem needs a
  session, except `uru.auth` and `uru.viewer`. Show the sign-in first.
- After sign-in, `uru.viewer.get()` answers kind `app_user` with a per-Gem
  user id in this Gem and `person: { email, name }`. Gem code never gets the
  session token.
- Uru shows a person with no Uru account a small "Made with Uru" badge in the
  bottom left corner of a Gem whose Version names `auth.providers`; other
  Gems get a slim closable bar at the top instead. Keep the bottom left
  corner free of controls. The Gem cannot hide either.
- A Gem with server code on Workers (framework `tanstack_start` or
  `server_function`, serving mode `top_level_app`) can sign visitors in too.
  Every request to it needs a session, except a GET or HEAD of a file Uru
  built and the paths in `auth.publicPaths`: an exact path such as `/sign-in` or a prefix
  such as `/api/public/*`, at most 20, letters, digits and `. _ ~ -` only.
  Without a session, a page load goes to `auth.signInPath` when the Gem names
  one (list it in `auth.publicPaths` too), and every other request gets 401
  `gem_sign_in_required`. Server code reads the person with `uru.viewer`.
- A Gem that runs on its own server (`runtimeIntent` `server`, `websockets`,
  `nativeDependencies` or `backgroundProcess`) can sign visitors in the same
  way. There only a GET or HEAD of a built file under `/assets/` is public.
- The owner chooses who can join on the Gem's details page in Uru (Sign-in
  card): invited only (the default), an email domain, or anyone once Uru
  releases it. The owner can remove or block a person; that ends every
  session of the person at once.
- The declaration belongs to the Version. Add the key, save, and publish a
  new Version before the live Gem asks visitors to sign in.
- An agent reads and changes these settings for an owner or editor with the
  tool `gem_sign_in` (`op` `settings`, `settings_set`, `people_list`,
  `person_invite`, `person_remove` and `person_restore`). `settings_set`
  changes only the fields you send. Removing or blocking a person ends their sessions at once: ask first.
  Gem code cannot call this tool.
- Google sign-in uses Uru's Google app, or the workspace's own Google app
  when the owner picks `workspace`. A workspace Owner or Admin reads or
  removes that app with `gem_sign_in` `op="google_app"` and
  `op="google_app_remove"`. Its client secret is never a tool input:
  set it in workspace settings, or with `uru gems sign-in google-app set
  --client-id <id> --client-secret-stdin`.
- When a Gem's own sign-in goes live, its email-code Links can move to it
  (once Uru releases this): the people each Link names join the Gem's people
  list, and the Link stops asking for its email code while the served
  Version declares sign-in and runs no server code. A passcode Link never
  moves. The owner gets an Activity notice per Share with an Undo.
- A signed-in visitor can see, export and ask to delete their own data in
  the Gem (once Uru releases this): `uru.auth.myData()`,
  `uru.auth.exportMyData()`, `uru.auth.askToDeleteMyData()` (answers a
  one-time `receipt`; show it) and `uru.auth.deleteRequestStatus(receipt)`.
  Errors add `data_rights_off`, `visitor_not_signed_in`, `request_open` and
  `request_unknown`. The owner gets an Activity notice and answers on the
  Gem's Data requests card, or an editor uses `gem_query`
  `op="visitor_data_requests"`, `gem_control_plane` `op="visitor_data_run"`
  with `request_id` (asks first; it cannot be undone) and
  `op="visitor_data_refuse"` (`uru gems visitor-data list|run|refuse`). Name
  in `keep_dataset_ids` a Dataset whose rows other people still need: its
  rows stay without the visitor's name.
- A visitor whom the sign-in does not let in can ask the owner for access
  (once Uru releases this): `uru.auth.sendAccessCode({ email })` answers
  `{ attempt }`, then `uru.auth.askForAccess({ email, attempt, code, note })`
  sends the ask (the note is optional, at most 500 characters). Both answer
  the same for every address, so show "If you can ask, the owner will see
  it" and never say whether the address is known. Errors add `asks_off`.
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

- Datasets that filter rows by role (workspace tables have row rules, see
  [tables](tables.md)), and owner-set viewer `details`;
- an audit record of role checks;
- an email-code visitor on an anyone link as a viewer kind: give the Gem
  its own sign-in when it must know the person.

Do not build them yourself, and do not build around them. Tell the person what
Uru does today: the Share decides who opens the Gem, the viewer role decides
what a page shows, and each group that needs different data gets its own Gem
or its own Share and Datasets.

## Start from the signed-in option

For a team app with named people and roles, start from the signed-in option
of the hosted starter instead of building sign-in, roles and admin pages:
copy `templates/tanstack-start-app/`, then copy
`templates/tanstack-start-app-options/signed-in/` over it. It has the viewer,
the roles `member`, `lead` and `admin`, one role-filtered Dataset, a settings
page that answers 403 to every role but Admin, a People and roles page, and
an audit write. Its `README.md` lists the steps. It is an option of the one
starter, not a second starter, and it has no sign-in code.

## Recipe: a private internal app for named people

Use this for a tool that only named people may open, which calls an outside
service with a key. The Share signs people in. The Gem has no sign-in of its
own.

1. Use a connection first. If Uru has a connection for the service, bind a
   tool role (see [accounts, tools, and secrets](accounts.md)) and declare
   no secret.
2. Otherwise declare the key as a Gem secret in `uru.json`:

   ```json
   "bindings": { "secrets": { "ACME_API_KEY": { "description": "Reads Acme orders" } } }
   ```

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
   - in the request handler of a `runtimeIntent.server = "required"` Gem,
     `process.env.ACME_API_KEY`. That handler cannot use
     `createUruServerContext`.
5. Bind only the Datasets that every named person may see. Keep
   `dataset_mutation_allowed` false unless the people must write.
6. Share once: `library_collab` `op="share_create"` with the Gem's `path`,
   each person in `people`, `gate={"type":"email_otp"}`, and no `audience`.
   Each person gets their own URL, and that URL opens only after a code sent
   to one of their own addresses. CLI: `uru shares create library/<name>.gem
   --email "Dana <dana@example.com>"` (an email code is the default gate).
   When the app is for every member of the Gem's Organization, or of chosen
   workspaces, use Organization or workspace access instead. Then the
   viewer is each member (`kind` `member`).
7. A custom domain is optional. When the Gem has one, each person's URL is
   on that domain, and the same gate applies there.
8. Check it. Open one person's URL in a private browser window. The page asks
   for an email code, and it refuses an address that is not that person's.
9. Change access with the Share: `share_add_people`, `share_remove_person`
   (that URL stops at once), `expires_at`, or `share_revoke`. Read who opened
   it with `sharing_query` `op="share_opens"`.
