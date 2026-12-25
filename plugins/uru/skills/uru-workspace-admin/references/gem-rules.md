# Gem approval and link rules

## Contents

- [Approval rules](#approval-rules)
- [What a builder sees](#what-a-builder-sees)
- [Link rules](#link-rules)
- [Pause every anyone link](#pause-every-anyone-link)

A workspace Owner or Admin sets the Gem rules of the workspace on the screen:
Settings > Workspace > Gems. Only Owners and Admins
see them there; an Auditor reads them in the workspace settings on the Audit
page. No MCP operation or
CLI command changes them. If the person asks you to change a rule, tell them
where the setting is.

## Approval rules

The first three rules are off by default. The outside host rule is on by
default. When a rule is on, the change waits until an Owner or Admin
approves it for that Gem:

| Rule | What waits |
| --- | --- |
| Approve before a Gem opens to anyone with the link | A link that anyone can open |
| Approve before a Gem adds people outside the workspace | Each outside address on a Share. Members never wait |
| Approve before a Gem uses a new account | A connected account that the Gem does not use yet |
| Approve before a Gem calls a new outside host (`approve_hosts`) | A preview or Release whose server code calls an outside host (uru.json `outboundHosts`) that no earlier Release of the Gem called. Each host is one request, so the admin sees the Gem's host list. A revoke takes effect at the Gem's next deploy |

The Owner or Admin decides each waiting request in the same screen section.
A decision writes an activity row.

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

## Pause every anyone link

An Owner or Admin can pause every anyone link of the workspace's Gems at
once, for example after a leak, and resume them later. The screen lists
earlier pauses and how many links each one restored. A pause and a resume
each write an activity row (`gem_anyone_links_paused`,
`gem_anyone_links_resumed`).
