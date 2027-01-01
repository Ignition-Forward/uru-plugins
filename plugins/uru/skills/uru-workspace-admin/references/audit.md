# Audit record, Auditors, and exports

## Contents

- [What the activity record holds](#what-the-activity-record-holds)
- [Who reads it](#who-reads-it)
- [Who saw which rows](#who-saw-which-rows)
- [Workspace Auditors](#workspace-auditors)
- [Export the activity record](#export-the-activity-record)
- [Gem parts list for a security review](#gem-parts-list-for-a-security-review)

## What the activity record holds

Uru writes one activity row for each change that matters: who did it, what
they did, when, and to which item. The rows are in the platform database, not
in log files. A database rule refuses every change and delete of a workspace
activity row. No row holds the content of a document, a chat or a file. Examples of actions: an
Auditor added or removed, a Gem copied or poured, a Gem's data restored, an
export of the activity record. Settings changes, approvals and sharing write
rows too.

## Who reads it

- Workspace Owners and Admins read the activity log of their own workspace in
  Settings > Workspace > Activity log. Other members do not.
- Organization Owners and Admins read one log of the Organization and every
  workspace in it, in Settings > Organization > Activity log.
- A workspace Auditor reads the same activity log on the Audit page, and the
  settings, of each workspace they audit.
- The log says each event in one sentence. A click shows the time and,
  when the event recorded them, what changed, the device and the network
  address. Many events have no device, such as a Gem publish, an action from
  the command line or an action by Uru support. Everyday events, such as
  sign-ins, show under Everything.
- The name of a Library item shows only to a person who may open it. A roll-up
  grant event names its Dataset to every reader of the log.
- `workspace_audit` and `uru audit` give the rows of the workspace without the
  details (`metadata`), the device and what the Organization did to it. The
  workspace settings that they read list the live roll-up grants.

## Who saw which rows

The activity record does not say who read the rows of a Dataset. A workspace
Owner or Admin, or the owner of the Dataset, turns that record on for one
Dataset or table with `workspace_tables` `op: access_record`, and reads it
with `workspace_tables_query` `op: access` (CLI `uru tables access`). See the
uru-datasets skill. The activity record has a row for each time someone turns
it on or off. An Owner or Admin who does not own the Dataset sees row ids, not
titles. Auditors do not read this list.

## Workspace Auditors

An Auditor reads the activity record and the settings of a workspace and
changes nothing in it except leaving the role. An Auditor is not a member: the Library, chats, Gems and
Datasets of that workspace stay closed to them, except what a normal Share
gives. Use `workspace_audit` (CLI `uru audit`) with `op` `workspaces`,
`settings`, `activity`, `auditors` or `export_activity`. It works only for a signed-in person,
never in a chat agent or a Gem. `add_auditor` and `remove_auditor` change
nothing: they answer `confirm_on_screen` with a link. Give the person that
link; a Workspace Owner or Admin opens it with that workspace selected and
confirms the change in Settings > Workspace > People, under Auditors.

## Export the activity record

The activity log has an Export CSV button. The file holds the sentences, the
changes, the device and the network address of the events that the filters show,
the newest 10,000 at most. The screen says when it is cut. The log opens on the
last 30 days without everyday events: change the time and pick Everything for
more.

For a file from a tool, an Auditor, an Owner or an Admin exports the activity
of one workspace as CSV or JSON with `workspace_audit` `op=export_activity` or
`uru audit export`. That file has these rules:

- One export holds the newest 10,000 rows of the range at most. When it is
  cut, the file says so (`truncated`, `limit`), and you must tell the person.
  Ask for a shorter range to get the rest.
- Each row names its Organization and workspace, the time, the actor (an
  email only for a person of the Organization), the action, and the item
  type and id. It holds no `metadata`.
- A CSV cell that a spreadsheet would read as a formula starts with `'`.
- Each export writes an `audit_log_exported` activity row.

## Gem parts list for a security review

A Gem Editor exports the software parts list (SBOM) of a Gem Version for a
client's security review: Download parts list on the Gem's Advanced tab
(on the new Gem page, Settings > For developers),
`gem_query` `op=parts_list`, or `uru gems parts`.

- The file is CycloneDX 1.6 JSON made from the Version's `bun.lock`: each
  package with its exact version, package URL and hash, and the dependency
  graph. A build-only package has scope `excluded`.
- With no `version_id` it reads the published Version, else the newest saved
  one.
- A Version with no `bun.lock` lists the ranges in `package.json`, marked
  unpinned, with a warning. Tell the person that the list is not exact.
- The file holds no secret: a private package address loses its user,
  password and query.
