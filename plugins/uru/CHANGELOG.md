# Changelog

All Uru plugin releases use Semantic Versioning.

## 0.6.21 - 2026-12-31

- Explain how a Gem signs people in with a password, lets its own sign-in decide who uses the app, and accepts new accounts.
- Explain how to connect a Gem to its own Postgres or MySQL database, and how to bring an existing Next.js app into a Gem.
- Add the table calls upsert, linked rows, reports by period, SQL with joins, and `or`, `and`, `not` and contains filters. Add search by meaning.
- Explain the named row rules of a Dataset, the history of one row, and the record of who saw which rows.
- Explain jobs that start on many saved rows, pictures, recordings and speech in a Gem's AI, and the whole cost of a Gem.
- Explain the trash for the files of a Gem's app, the export of a whole app, bare custom domains, and problems sent to Slack or a webhook.
- Explain how to work in a folder that another workspace shares, and that its Editors edit the Gems inside.
- Name the screens of the new Gem page where a guide sends a person to one.
- Correct the hand-over: a Gem keeps its secrets when it changes owner.

## 0.6.20 - 2026-12-28

- List the base `take_payments`, a client portal with invoices that clients pay by card on the Stripe page, only where `gem_template_payments` is on. Never ask for the Stripe key in the chat.
- Explain how to set up a Gem's email sender for the person with `email_senders`: `add`, `check`, `gem_set` and `gem_show`.
- Explain the `uru_sign_in_paused=1` mark on a Gem's own sign-in page: say that the owner paused this person's access.
- Name the skill draft tool `skills_draft`, as the chat lists it.
- Correct which parts are on in Production: the Gem template, table search, live tables, jobs at a person's first sign-in, the person's name and the Uru bar on the Gem's own address.
- Correct the table call limit: 100 calls a second for a workspace, and a call above it waits up to 3 seconds for its turn.

## 0.6.19 - 2026-12-28

- Explain how to answer a question that a person asked on a shared Gem, with `library_collab op="gem_question_answer"` or `uru shares questions answer`.
- Remove Library comments and the Commenter role: a share gives Viewer or Editor.
- Explain that the missing row rule warning (GS-W8) does not come when the Publish itself sets the first rule or copies the rules of a source Gem.
- Say to write each row rule that the app needs, and never make a rule weaker to shorten the question at Publish. Remove the limit of 2000 characters of rules.
- List the operations that take a newer Gem template version into a Gem, `gems.template_update_status` and `gems.template_update`. They are off until Uru turns them on.

## 0.6.18 - 2026-12-27

- Explain that a Gem never keeps its own list of roles or admins: Uru's people list is the only one, and people are managed on the Gem's Users tab. Choose the row rule for the person instead of asking for its type, and test the first day of a Gem with empty tables.
- Explain that a Gem never checks its own PIN or password: use the Gem's passcode or an Uru sign-in, which limit wrong tries.
- Explain how a Gem limits the wrong tries of a code inside it, such as a staff PIN, with `uru.tries.check` (SDK 3.4.0).
- Correct the sharing guides: a share gives no Gem role, so a person's role is set on the Users tab. Remove the retired API keys, and say which features are off in Production.
- Explain that `share_create` opens a Gem to anyone, or adds workspaces and the Organization, through the Gem's one share list.
- Explain the search over a whole table and reading the rows after a page, past 1000 rows too.
- Explain that an add-only row rule works for a batch, and that a refusal names the missing rule.
- Explain that every way of making a Version live asks who sees the rows of each table with no rule, and that an answer also covers people who sign in to the Gem itself.
- Explain that a unique index on an email ignores capital letters, so one email belongs to one client.
- Name three faults of a judged client portal, and warn when nobody can sign in to a Gem with server code.
- Say that a removed viewer role is set again on the Users tab, because a share gives no role.
- Explain that a push with no changed file sends nothing.
- List a feature page only while its switch is on, say published Version, and correct the command line and workspace Gem rule texts.
- Explain how a Gem gives an Excel file whose totals stay linked by formulas, with code that makes the formula and the number from one line, and how to check the file.

## 0.6.17 - 2026-12-26

- Explain how to check a page of a saved Version with `page_check`, where it is on: problems in plain words, the text a person sees, and a picture at computer and phone size.
- Explain how to read which Gem features are on in a workspace with `gem_query op="features"`, where that read is on, in place of dated notes.
- Make the main Gem guide short, and build at once when a person says to just build it: no plan question, and still a question before Publish.
- Explain a job that starts when a person signs in to a Gem for the first time.
- Explain row rules in `uru.json`, a people list that decides which client sees which rows, and why a page call in the Library never runs as a member.
- Explain files that belong to a table row, files from a visitor of an open link, and the microphone and camera.
- Explain what a copied Gem does with the tables of its source, and how to copy a Workflow, a Dataset, an Agent or a whole Gem.
- Explain how the Dataset tools change the columns of a Gem's table, show the history of a row and bring rows back.
- Explain Gem job and Tool steps in a Workflow, and an Agent step that runs once for each item in a list.
- Explain the name of a signed-in person, and that an Agent holds the app role of its person.
- Show the sign-in page of the signed-in starter first, and update the starter's packages.
- Remove the notes about switches that are now on for everyone.
- Explain that a Gem has one share list and one address, and how to add, change and remove people there. Links stay only for the few older Gems that still have them.
- Start each new full app or client portal from the Gem template, where it is on.
- Start new Gems on Gem SDK 3.2.0, and explain how to test workspace tables without a server.
- Remove the workflow steps Parallel, Merge, Loop and Condition, and name what to use instead.

## 0.6.16 - 2026-12-26

- Explain the retry key of `dataset_rows`, and how Uru moves a Dataset to a typed table with the same calls.
- Correct what a Gem preview reads and writes: test tables and its own copy of up to 1,000 rows of each Dataset. Emails and connected-app calls still go out.
- Correct how to go back to an older Version (publish it by its `version_id`) and how to look at a saved Version before you publish it.
- Explain the private copy that each chat gets when two chats edit one Gem, and the Draft of a Mold update.
- Explain a Gem's own sign-in page as the first page, with `auth.signInFiles`.
- Explain the Link controls that work before the first Viewer, and the Uru bar on a Gem's own address.

## 0.6.15 - 2026-12-25

- Give each screen of a Gem that waits for data a skeleton, with the parts in the data app, the "Full app" starter and its signed-in option.
- Start Gem server code on the fast Worker path: leave `runtimeIntent` empty, name outside hosts in `outboundHosts`, and read secrets with `createUruServerContext`.
- Use the new words of the Integrations page: Shared, Hosted by Uru and custom connectors.
- Explain how to let a Gem role make AI calls, and the question at Publish about who sees the rows of a table.
- Explain the Library Dataset of a Gem table, the Dataset tools that read and change its rows, and the check that names live Gems before a table change.
- Explain who can read the deleted rows of a Dataset.
- Explain workflow steps before a Parallel and after its Merge, and correct the path to a named answer of a step.
- Explain the activity log of a workspace and an Organization, and name the current Settings pages.
- Correct the Activity filters of Home, and explain that API keys are retired for Gem builds in CI.

## 0.6.14 - 2026-12-24

- Explain Gem jobs that an outside service starts at their own address, jobs that a program starts, and how a Gem job keeps its starter and trigger when it waits.
- Explain webhook addresses, why a webhook cannot start yet, and data trigger starts that the hourly run limit refuses.
- Explain Gem health when the newest Version did not build, the in-page sign-in bridge, and what a visitor who has not signed in can read.
- Explain how to rename Library labels in place, how to find the Library list action inside execute, and how Dataset SQL reads moved Datasets.
- Explain when a workflow pauses after 3 failed runs in a row on a tool that its step cannot use.
- Start new team apps from the "Full app" starter with sign-in on.

## 0.6.13 - 2026-12-23

- Explain the Library shortcut and upload status, and what Gem link search and preview messages mean.
- Explain the missing account and Dataset role warnings that show before a Gem release.

## 0.6.12 - 2026-12-22

- Start new Gems on Gem SDK 3.1.0, and explain Gem parts in the SDK guide.
- Explain Gem tables: one-step restore, rename steps that keep tables other Gems use, and batch limits.
- Explain how hidden rows stay hidden from Gem pages, and how Gem roles and Links decide who can read.
- Explain publishing, preview copies of Datasets, and how to check a Gem after a lost reply.
- Explain queued Workflow runs and step accounts that are not available.
- Explain what was shared with you in the Library.

## 0.6.11 - 2026-12-19

- Remove the admin Block steps. Admin Items, `admin_items`, `uru workspace items`, `uru skills inventory` and the `--block` flags are gone.

## 0.6.10 - 2026-12-16

- Explain how to follow a saved Gem Version while it builds. Explain how to finish Publish without sending files twice.

## 0.6.9 - 2026-12-16

- Fix the first save of a signed-in Full app Gem. The starter now uses the current format for secrets.

## 0.6.8 - 2026-12-16

- Explain how Gem roles limit the tools that a viewer can use.
- Explain how to check a Gem save or publish after a lost reply.
- Show how to sign in again on a private link and check which Version a viewer can open.

## 0.6.7 - 2026-12-16

- Explain how Uru checks each viewer's role and how a Gem can limit access further.
- Show how to replace the old list of secrets with an object keyed by name.

## 0.6.6 - 2026-12-14

- Link to each Gem starter’s SDK version and install the current CLI in the setup guide.

## 0.6.5 - 2026-12-14

- Include the full instructions, references and templates for all ten Skills.
  Check the workspace list for permission. Use the installed instructions.
  Update the plugin to get new instructions.
- Show a problem report before sending it. Send it only after the user approves.

## 0.6.4 - 2026-12-10

- SETUP.md says that the Gem starters pin `@uru-intelligence/app@3.0.0`, the
  public npm `latest`.

## 0.6.3 - 2026-12-10

- Update the `uru-workspace-admin` Skill description, so it also names Admin
  Items and Block, who pays for chat, spending limits, teams and invitations.
- Update the `uru-library` Skill description, so it also names plugins.

## 0.6.2 - 2026-12-09

- Update the `uru-agents`, `uru-friction` and `uru-workspace-admin` Skill
  descriptions, so they name Agent tool rules, Needs and helper choice,
  workspace tool rules and account approvals, and report only a block that the
  agent cannot fix.

## 0.6.1 - 2026-12-08

- Quote the `uru-gems` Skill description, so its frontmatter parses and the
  Skill keeps its name and description. 0.6.0 failed plugin validation on it.

## 0.6.0 - Prepared 2026-10-12

- Each Skill is now a short pointer. It names the skill and tells the agent to
  read the full text with the Uru MCP `skills` tool, so the text is always the
  current text of the Uru release. The plugin no longer carries Skill
  references or Gem templates.
- Use raw Executor action values and structured thrown errors.
- Inspect up to twenty actions with `tools.search.describe({ paths })`.
- List permitted connections from the `namespaces` of `tools.search({})`, and
  follow `next`. `tools.executor.integrations.list` is removed.
- Follow complete search pages with ten default matches and short input types.
- Separate Gem operation publication from approval of an individual call.
- Explain Gem settings storage, Dataset use, and active job visibility.
- Prepare CLI 0.6.2 compatibility. Publish only after the matching server and
  SDK versions pass their release checks.

## 0.5.1 - 2026-10-09

- Use the fixed public Executor with `execute` and `skills`.
- Search and describe authorized actions inside `execute`, then call the exact returned path.
- Read permitted integration groups from the raw paged `tools.executor.integrations.list({})` result.
- Align the plugin CLI guidance with Uru CLI 0.6.1.
- Use explicit Gem declaration fields and exact account choices when building tool-backed Gems.
- Keep Gem SDK result handling separate from the public Executor interface.

## 0.5.0 - 2026-09-26

- Replace Gem Link guidance with the current Share operations, including editor
  Shares and resource consent.
- Select scheduled and event-started jobs by their exact logical Release.
- Distinguish Gem request, execution, Run, action, and provider IDs.
- Add safe checkpoint, retry, recovery-preview, and lost-reply steps.
- Keep Dataset business fields separate from row IDs, versions, and timestamps.
- Document revision-checked Dataset writes, restore and source-refresh jobs.
- Document Dataset file import and export limits and partial-import recovery.
- Use `@uru-intelligence/app@2.2.1` in the Gem starter.
- Require Uru CLI 0.5.9 or later for the CLI commands in this release.
- Explain that plugin MCP calls need no local CLI or repository checkout.

## 0.4.0 - 2026-09-10

- Use exact visible tool pairs and one connection for each Gem tool role.
- Keep account-specific calls in separate roles and fingerprints inside Uru.
- Preserve newer source edits during a coordinated Gem source change.
- Wait for a ready saved Version before publication and retry failed Versions.
- Clarify how server programs start work that needs Uru access.
- Refresh all customer Skill packages from their current source.
- Check the current MCP discovery protocol during release.

## 0.3.0 - Prepared 2026-09-08, included in 0.4.0

- Pin Gem program examples to `@uru-intelligence/app@2.1.0`.
- Document background programs, progress, saved resume positions, and cancellation.
- Document release selection, timed starts, reported-change starts, and recovery.
- Document scoped files, source sync, and runtime log controls.

## 0.2.1 - 2026-08-07

- Require MCP `2026-07-28`.
- Use Client ID Metadata Documents for OAuth.
- Remove dynamic client registration and MCP sessions.

## 0.2.0 - 2026-08-07

- Rename the plugin from `uru-workspace` to `uru`.
- Migrate existing Claude Code installs to the new name.

## 0.1.2 - 2026-08-06

- Create the isolated Codex home before release validation.

## 0.1.1 - 2026-08-06

- Fix the release workflow dependency installation.

## 0.1.0 - 2026-08-06

- Add Uru Gems, Datasets, Library, Context, Agents, Prompts, and Friction
  Skills.
- Add Claude Code, OpenAI, and portable Agent Plugins package adapters.
- Add remote Uru OAuth MCP configuration.
- Add deterministic plugin and catalog release files.
