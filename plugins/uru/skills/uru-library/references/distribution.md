# Distribution

Distribution is the results of what a person shared by name: who opened it,
when, and for how long, by person, company, and Version, and the follow-ups
those opens suggest. The reads are `distribution_query` ops and the follow-up
writes are `distribution` ops. No op sends email or changes access.

## Contents

- [What counts](#what-counts)
- [Reads: `distribution_query`](#reads-distribution_query)
- [Follow-ups](#follow-ups)
- [Writes: `distribution`](#writes-distribution)
- [Callers](#callers)
- [Examples](#examples)

## What counts

- The people counted are the person's own named Viewers and Commenters, and
  the addresses in an email-code allowlist they typed that proved a code.
  Other opens of an anyone link count as unknown viewers. Editors appear with
  their row state only.
- Opens by the sender are not counted. Opens by their Team (the people of
  their own organization and workspaces) count, and each Team person carries
  `team: true`. `item_results` with `team: "hide"` takes the Team rows out of
  `people` only; the numbers still count them. Follow-ups leave Team out.
- Unknown viewers (General access and anyone link opens with no name) are in
  `allViews.unknown`: `opens`, `seconds`, `browsers` (an estimate) and
  `capped` (a share passed 10,000 opens, so each number is "at least").
  `allViews` adds them to the named opens. Only the share's creator sees
  them, and they are never named.
- A share to one of the sender's own addresses (the sign-in address, or an
  address they proved with contacts `other_address_prove`) is the sender's
  own: it is never a person, an open or a follow-up. An open with one of
  those addresses counts for no one.
- Opens count on every share, old and new, from the day opens tracking
  started.
- The days of a period and of "came back" are local days in `tz`, an IANA
  time zone such as `America/Chicago`. Send the person's zone; the default is
  UTC.

## Reads: `distribution_query`

| Op | Registry id | What it does | Required |
| --- | --- | --- | --- |
| `overview` | `distribution.overview` | Read the results of the shares you sent by name over a period: people reached and opened, time spent, which companies opened your files, top items and follow-ups. | none |
| `items` | `distribution.items_list` | List the items you sent by name and the people you sent them to: who opened each, who has not opened it yet, and for how long. | none |
| `item_results` | `distribution.item_results` | Read who opened one item you sent, such as a board pack, when and for how long, by person, company and Version. | `item_id` |
| `person_opens` | `distribution.person_opens` | Read when one person opened a share you sent them, and for how long. | `share_id`, `recipient_id` |
| `follow_ups` | `distribution.follow_ups_list` | List your follow-ups: people who came back, have not opened, or are about to lose access. | none |

- `overview` and `items` take `period` (`7d`, `30d`, the default; `90d`;
  `all`), `kind`, and `in_workspace_id`. `items` also takes `q`, `not_opened`,
  `expiring_soon`, `sort` (`last_open`, the default; `most_opened`;
  `newest`), `limit`, and `offset`.
- `item_results` answers `access`: `ok`, `trashed`, `read_only`, or `gone`.
  `gone` carries no numbers. An item the person sent nothing on is refused
  with 404 `distribution_item_not_found`. A Bundle answers each item's
  results; a folder answers the items inside that people opened.
- `follow_ups` takes `state` (`open`, the default; `snoozed`; `done`), `kind`,
  `in_workspace_id`, and `offset`. It answers one page of at most 50, due
  first, then the newest, with `total` (the length of that list) and every
  count: `counts.open`, `counts.snoozed`, `counts.done`, and `counts.due`,
  the open follow-ups that are due. The Follow-ups tab number is
  `counts.due`. To read the next page, send `offset` plus 50 until it
  reaches `total`.
- `item_results` answers one People line per person on the item.

## Follow-ups

| Kind | When it shows | Due |
| --- | --- | --- |
| `hot` | The person came back (3 or more opens, or opens on 2 or more days, in the last 7 days), or opened it for the first time in the last 3 days. | no |
| `company` | Two or more people of one of your companies opened the same item in the last 7 days. | no |
| `not_opened` | The person has not opened it 7 days after you shared it. | yes |
| `expiring` | Their access ends within 3 days. | yes |
| `new_version` | Their Gem link follows the latest Version and they have not seen the newest. | no |
| `ended` | Their access ended by expiry in the last 7 days. | no |

## Writes: `distribution`

| Op | Registry id | What it does | Required |
| --- | --- | --- | --- |
| `snooze` | `distribution.follow_up_snooze` | Snooze a follow-up for a day, three days or a week. | `follow_up_id`, `for` (`1d`, `3d`, `1w`) |
| `done` | `distribution.follow_up_done` | Mark a follow-up done. | `follow_up_id` |
| `restore` | `distribution.follow_up_restore` | Show a snoozed or done follow-up again. | `follow_up_id` |

The writes are idempotent and ask nobody first: they change only the person's
own follow-up list. A `hot` or `company` follow-up marked done can show again
the next week.

## Callers

A person reads every item they sent by name. A thread token reads only the
items in its workspace. A workspace API key or a Gem token is refused with 403
`personal_caller_required`.

## Examples

Who opened what the person shared this week:

```json
{ "op": "overview", "period": "7d", "tz": "Europe/London" }
```

Who opened one item, by person and company:

```json
{ "op": "item_results", "item_id": "<item id>", "tz": "Europe/London" }
```

Snooze a follow-up for three days:

```json
{ "op": "snooze", "follow_up_id": "<followUpId from follow_ups>", "for": "3d" }
```
