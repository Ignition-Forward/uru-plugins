# Organization settings

## Organization instructions

Organization instructions are one text per Organization, in Settings >
Organization > General. Org Owners and Org Admins write them in Uru. Every
chat and workflow run in every workspace of that Organization reads them
under `## Organization instructions`, before the workspace instructions. Where
the two disagree, the workspace instructions win, and neither changes the
rules. Only a member of that Organization can read them with a tool. The
Organization is the Organization of the workspace, never of the person.

To read them, call `organization_instructions` (CLI:
`uru workspace organization_instructions`). An Org Owner or Org Admin changes
them with `organization` `op=instructions_set`: keep what is there, and send
the whole new text with its `version_id`. A chat agent cannot: give the person
the `editPath` screen link from the answer.

## People, workspaces, rules, plan and limits

`organization_query` reads and `organization` changes the Organization, for a
signed-in person in their own AI app or the CLI (`uru organization <op>`). An
agent in Uru chat gets `needs_person`, for reads too. Leave out
`organization_id` for the Organization of the workspace, or take it from
`op=list`.

- People: `op=members` finds a person. `op=members_role_set`,
  `op=members_remove` and `op=leave` answer a preview first. Before a removal,
  read `op=member_workspaces` and offer `hand_over_plan` in each workspace.
- Workspaces: `op=workspaces` finds them; `op=workspace_create`,
  `workspace_join`, `workspace_people_add`, `workspace_owner_set`,
  `workspace_archive` and `workspace_unarchive` change them.
- Requests: `op=requests_list` reads them. A person says yes or no in
  Settings > Organization > Workspaces.
- Rules: `op=policies_get`, and `op=policies_set` for who can make workspaces,
  how people join a new one, and people from outside.
- Money: `op=plan_get` answers the plan, seats, storage, spending and limits,
  `op=usage_by_person` what each person spent, and `op=limits_set` changes a
  monthly limit. Paying and the card stay on Settings > Organization > Plan
  and billing. `limits_set` works only when `plan_get` answers `limits`;
  otherwise use `platform_settings` `op=limits_set`.

A call with a preview changes nothing. Tell the person what it says, and send
its `confirmation_token` only after they agree.

## Roll-up reads across workspaces

An Org Owner or Org Admin can let the people in one workspace read one
Dataset of another workspace of the same Organization, for a report across
clients. They read it; they cannot change, manage or share it. Guests and
external members of the reading workspace get nothing. The grant ends at once
when either workspace leaves the Organization or the Dataset moves.

The screen is Settings > Organization > Workspaces > Shared for reading. The
person must also be a Workspace Owner or Admin of the workspace that has the
Dataset. In their own AI app or the CLI, `organization_query`
`op=dataset_reads_list` and `op=dataset_reads_options` read them, and
`organization` `op=dataset_read_add` and `op=dataset_read_end` change them
after a preview. From a chat, give the person the screen. In the reading
workspace, read the Dataset by its id with the Dataset tools, as for
a Dataset shared with you.

## End a client workspace

Use `workspace_end` when a client leaves. It works for a signed-in
Organization Owner or Admin from the CLI or an outside MCP client, not from a
chat agent or a Gem.

1. Export first. Use the workspace tables export, and keep the file where the
   person wants it. If the person needs no export, ask them to say so.
2. `op=request` (Organization Owner only): give `workspace_id`, the exact
   `confirm_name`, a `reason` and `export_kept`. Nothing changes yet.
3. `op=approve` changes nothing. It answers a screen link. Send it to a
   second Owner or Admin: the person who asked cannot say yes. A request with
   no yes for 7 days reads `lapsed`.
4. After the yes, nobody can open the workspace, its Gems go offline and its
   workflows stop. The 30-day wait starts (`endsAt`).
5. `op=cancel` (Owner or Admin) stops a request, or brings access back during
   the wait. Missed workflow runs do not run later. Shares with other
   workspaces stay ended.
6. After the wait the state is `ended` and the workspace stays archived.
   Nothing is deleted. Removing its data needs the owner's written ask.

Read `op=status` before you report. Tell the person the exact state and
`endsAt`.
