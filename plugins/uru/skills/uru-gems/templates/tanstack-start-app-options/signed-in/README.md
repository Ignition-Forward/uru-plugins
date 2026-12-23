# Signed-in option of the TanStack Start starter

Use this option when a Gem is for a team of named people who need different
access: everyone reads the team records, Leads change them, and Admins change
the settings and give roles. It is an option of the one starter, not a second
starter. Uru signs people in through the Share. The option has no sign-in code.

## What it adds

| Part | Where |
| --- | --- |
| Three viewer roles: `member` (the default, reads the Dataset), `lead` (writes the Dataset), `admin` (manages people, writes the Dataset and the settings) | `uru.json` `roles` |
| One role-filtered Dataset: a role that does not list it gets no rows | `uru.json` `bindings.datasets` and each role's `datasets` |
| The viewer and their role, read on the server from the request's viewer proof | `src/team.functions.ts` `viewerUru()` |
| A settings page that answers 403 to every role but Admin (and App admins on the people list) | `src/routes/settings.tsx`, `loadSettings` and `saveSettings` |
| People and roles: give Member or Lead, with a pointer to the Share in Uru for Admins and invitations | `src/routes/people.tsx` |
| An audit write: each settings or role change writes who, which role, when and what to the shared Gem storage | `writeAudit` in `src/team.server.ts` |
| A test of the role rules against a fake Uru: an Admin's settings change and its audit line, a Member's refused write, a Lead's Dataset write | `src/team.test.ts` |

Uru enforces each viewer's role on every Dataset, storage and people call,
whatever the Gem's code does, so a page a role should not see refuses its data
even when someone changes browser or server code. The checks in this option
only narrow access further (only Admin changes the settings); the Gem does not
need them to keep its data safe. Gem code can narrow a role, never widen it.

## Apply it

1. Copy `templates/tanstack-start-app/`, then copy this folder over it. The
   files here replace the starter's `uru.json`, `package.json`,
   `src/routes/index.tsx` and `src/gem.test.ts`, and add the rest.
2. Make the team Dataset, or pick an existing one. Put its id in place of
   `REPLACE_WITH_TEAM_DATASET_ID` in `uru.json` (three places) and in
   `src/team.server.ts`. Save refuses the placeholder.
3. Rename the app (`name` in `uru.json`, `APP_TITLE` in
   `src/routes/__root.tsx`) and change the role labels if the team uses other
   words. Keep the role keys, or change them in `src/team.server.ts` too.
4. Run `bun run check`: the type check, the lint and `src/team.test.ts`.
   Uru runs it in each build too. Change the test when you change a role.
5. Save a Version, Publish it, then Share the Gem with the team's named people.
   In the Share, give the Admin role to the people who run the app. Only a
   named person can hold Admin.
6. To show each person only their own rows, add a row rule to the Dataset
   binding (`gem_row_rules` `op="save"`, `kind="own_rows"`) with an owner
   field. The roles still decide who may write.

The option pins `@uru-intelligence/app` 3.1.0: the server viewer proof and
`people` need 2.5.0 or later.
