# Signed-in option of the TanStack Start starter

This is a code example. For a new team app, start from the
[Gem template](../../../SKILL.md#start-a-full-app-from-the-template) instead.

The example is a Gem for a team of named people who need different access:
everyone reads the team records, Leads change them, and Admins change the
settings and give roles. It is an option of the one starter, not a second
starter.

The app has its own sign-in (`auth` in `uru.json`): an email code or Continue
with Uru. Uru does each step and keeps the people list. These people can sign
in: the people the owner invites, the people a live Share of the Gem names, and
the Gem's owner and editors. The owner can also let in an email domain. Each of
them starts as a Member and reads the team records, so do not name a person in
a Share only to show them a page. A visitor with only the address or a passcode
sees the sign-in page and nothing else.

## What it adds

| Part | Where |
| --- | --- |
| Three viewer roles: `member` (the default, reads the Dataset), `lead` (writes the Dataset), `admin` (manages people, writes the Dataset and the settings) | `uru.json` `roles` |
| One role-filtered Dataset: a role that does not list it gets no rows | `uru.json` `bindings.datasets` and each role's `datasets` |
| The viewer and their role, read on the server from the request's viewer proof | `src/team.functions.ts` `viewerUru()` |
| The sign-in page, the one public path. Every other page load without a session goes to it | `uru.json` `auth`, `src/routes/sign-in.tsx` |
| The files of the sign-in page, in a folder of their own, so the app's sign-in page is the first thing a signed-out person sees. Without `signInFiles` they meet Uru's email page first | `uru.json` `auth.signInFiles`, `signInFiles` in `vite.config.ts` |
| Sign out, and leave the app | `UserButton` in `src/routes/index.tsx` |
| What a page shows when it cannot load, such as after a sign-in ends | `src/page-error.tsx` |
| A skeleton of each page, sent before its data is there | `HomeLoading`, `SettingsLoading` and `PeopleLoading` in `src/routes/`, parts in the starter's `src/skeleton.tsx` |
| A settings page whose data call answers 403 to every role but Admin (and App admins on the people list); the page then says why | `src/routes/settings.tsx`, `loadSettings` and `saveSettings` |
| People and roles: give Member or Lead, with a pointer to the Users tab in Uru for Admins and invitations | `src/routes/people.tsx` |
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
   `vite.config.ts`, `src/routes/index.tsx` and `src/gem.test.ts`, and add the
   rest.
2. Make the team Dataset, or pick an existing one. Put its id in place of
   `REPLACE_WITH_TEAM_DATASET_ID` in `uru.json` (three places) and in
   `src/team.server.ts`. Save refuses the placeholder.
3. Rename the app (`name` in `uru.json`, `APP_TITLE` in
   `src/routes/__root.tsx`) and change the role labels if the team uses other
   words. Keep the role keys, or change them in `src/team.server.ts` too.
4. Run `bun install`, then `bun run check`: the build, the type check, the
   lint and `src/team.test.ts`. Uru runs it in each build too. Change the test
   when you change a role.
5. Save a Version and Publish it. Then open the Gem in the Uru Library, sign in
   to it once, and use its Users tab: invite the team, and give the Admin role
   to the people who run the app. You start as a Member too. Set who can open
   the address on the Sharing tab. The sign-in still decides who gets in. To
   work on your own computer after that, run `uru dev`: it opens the app with a
   real viewer. `bun run dev` alone shows "Uru could not prove who is viewing",
   because only Uru says who the viewer is.
6. Keep team data out of prerendered pages, such as the starter's `/report`,
   and out of files in `public/`: Uru can serve built files without the
   sign-in. Keep it out of the sign-in page, `src/routes/__root.tsx` and the
   styles too. The build puts the scripts of the sign-in page, all styles and
   all fonts in `/assets/sign-in/`, and anyone can read that folder. It also
   holds the address, the `loader`, the `head` and the loading view
   (`pendingComponent`) of every page, because the router needs them at the
   start. The component of another page stays outside it. Put each picture of
   the sign-in page or the header, such as a logo, in `src/sign-in/`: a picture
   from another folder does not load before the sign-in. If you move the
   sign-in page, change `SIGN_IN_ROUTE` in `vite.config.ts` and `auth` in
   `uru.json`.
7. To show each person only their own rows, add a named row rule to the
   Dataset binding (`gem_row_rules` `op="save"` with `rule`) that compares an
   owner field to the viewer, and one for `gem` when a job uses the rows. The roles still decide who may write.

The option pins `@uru-intelligence/app` 3.2.0: the server viewer proof and
`people` need 2.5.0 or later.
