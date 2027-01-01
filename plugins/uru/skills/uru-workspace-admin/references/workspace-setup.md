# Workspace setup and hand-over

## A separate Organization for a client

Check whether the client needs a separate Organization. Both `setup_link`
and `client_setup_link` create workspaces under the current Organization’s
rules when a person confirms the link.

To create a separate Organization, a person without a team Organization
can select **New workspace** in the workspace menu. If Uru offers
**Make a team**, follow the steps there. If the option is unavailable,
ask Uru staff for help. Do not invite the client into the current
Organization as a workaround.

## Hand-over and workspace setup

When a person leaves or changes role, a workspace Owner or Admin hands their
Library items, Gems and workflows to other members. Use `workspace_setup`
(`uru workspace <op> --data '{...}'`):

- `hand_over_plan` with `person_user_id` reads what the person owns, the
  accounts and resources they bound into Gems, and the members who can take
  items.
- `hand_over_link` with `person_user_id` and `assignments`
  (`[{ "item_id", "new_owner_user_id" }]`) answers a link to the hand-over
  screen, filled in. Give the link to the person. They check it and confirm.
- `setup_link` (a new workspace and its invitations) and `invite_link`
  (invitations into this workspace) answer a link to the guided setup in the
  same way. An invitation gives Admin, Member or Viewer, never Owner.
- `client_setup_link` with `name`, `invitations` and `gem_ids` (Gems of this
  workspace) prepares a whole client workspace in one link. The link opens
  the guided setup filled in: name, access, people, "First Gems to copy" and
  "Builder CLI sign-in". The person can add or remove Gems there; Uru checks
  each Gem as that person, and a Gem they may not copy cannot go on. One
  confirm creates the workspace, sends the invitations and copies each Gem
  with new empty Datasets. The person sees "ready", or the one step that
  stopped and which steps finished; Try again, or confirming the same link
  again, continues it and makes no second workspace. Give each builder
  `builder_sign_in` (`uru link --workspace <id>`), to run in the client's
  project folder.

These ops change nothing. Only a person at the keyboard creates a workspace,
sends an invitation or hands work over. A hand-over never moves an account:
the new owner of a Gem binds their own. The Gem keeps its secrets, so tell
them to replace each one that the person may still know. Whoever takes a
Dataset lends it to the Gems that used it. `hand_over_link` gives a
folder's taker what is in it with no taker of its own, and names every item
that moves. An item not named stays with the person. A client's staff need no seat: share a Gem with them.

## Workspace instructions

Workspace instructions are not a Library item. They are one text per
workspace, in Settings > Workspace > General. Workspace Owners
and Workspace Admins write them in Uru; every member can read them. Every chat
and workflow run of the workspace reads them under `## Workspace
instructions`.

To change them for an Owner or Admin on the CLI or in their own AI app, read
them first with `platform_settings_query` `op=instructions_get` (CLI:
`uru workspace instructions get`). Keep what is there, and send the whole new
text with its `version_id` to `op=instructions_set`. In an Uru chat, tell the
person where the setting is: a chat Agent cannot change them.
