# Gem approval and link rules

## Contents

- [Approval rules](#approval-rules)
- [What a builder sees](#what-a-builder-sees)
- [Link rules](#link-rules)
- [Pause every anyone link](#pause-every-anyone-link)

A workspace Owner or Admin sets the Gem rules of the workspace in Settings >
Workspace > Gems, or asks you to do it. Read them with `gem_query`
`op="admin_rules_show"`: any member can, and `can_change` says whether the
person may change them. Change them with `gem_control_plane`
`op="admin_rules_save"` and only the rules to change (CLI: `uru gems
admin-rules show` and `save`). Only an Owner or Admin can save, and only when
the person asks. An Auditor reads the three approval rules in
the workspace settings on the Audit page, and no other Gem rule.

## Approval rules

The three rules are off by default. When a rule is on, the change waits until an Owner or Admin
approves it for that Gem:

| Rule | What waits |
| --- | --- |
| Approve before a Gem opens to anyone with the link | A link that anyone can open |
| Approve before a Gem adds people outside the workspace | Each outside address on a Share. Members never wait |
| Approve before a Gem uses a new account | A connected account that the Gem does not use yet |

A Gem needs no approval to call an outside host that it names (uru.json
`outboundHosts`), its own outside database, a log drain or a problem webhook.
Only a host that an Owner or Admin denied or took back for a Gem (kind
`outbound_host`) stays refused for that Gem. It takes effect at the Gem's
next deploy, or the next time someone sets or turns on that drain or webhook,
and it ends when an Owner or Admin approves a new request for the host.

The Owner or Admin decides each waiting request in the same screen section, or
with `gem_control_plane` `op="approval_decide"`. Decide a request only as the
person says. A decision writes an activity row.

## What a builder sees

A write that a rule holds is refused with 403 `gem_admin_approval_required`
and changes nothing. The answer lists what waits (`needs`: the kind, the
address or account, and the state of the newest request) and the names of
up to five Owners and Admins who may approve (`approvers`, never an
address). Tell the person what waits and who can approve. After the
approval, do the same write again.

## Link rules

- Anyone with the link: `Allowed`, `With a code`, or `Off` for every Gem in
  the workspace. A Share write that breaks the rule is refused with
  `gem_link_rule`.
- New Gem shares start as: `Anyone with the link`, `This workspace`, or
  `Only people added`. This is the general access a new Share gets when the
  writer names none.
- Gems as Mac apps (`mac_apps`): whether members may install a Gem as an app
  in Uru Desktop.

## Pause every anyone link

An Owner or Admin can pause every anyone link of the workspace's Gems at
once, for example after a leak, and resume them later, on the screen or with
`gem_control_plane` `op="anyone_links_pause"` and `op="anyone_links_resume"`
(CLI: `uru gems anyone-links pause` and `resume`). The screen lists
earlier pauses and how many links each one restored. A pause also sets the
anyone link rule to `Off` until the resume. A pause and a resume
each write an activity row (`gem_anyone_links_paused`,
`gem_anyone_links_resumed`).
