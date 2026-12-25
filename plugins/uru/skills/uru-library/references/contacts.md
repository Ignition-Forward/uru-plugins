# Contacts

Contacts are a person's own address book. They are private to that person and
are the same list in every workspace. The reads are `contacts_query` ops and
the writes are `contacts` ops. One op sends email: `other_address_send_code`
sends a code to the address it proves.

## Contents

- [Where contacts come from](#where-contacts-come-from)
- [Reads: `contacts_query`](#reads-contacts_query)
- [Writes: `contacts`](#writes-contacts)
- [Rules](#rules)
- [My other addresses](#my-other-addresses)
- [Examples](#examples)

## Where contacts come from

Uru adds a contact on its own when the person shares by name. Each contact
records how its address first reached the list (`source`):

| `source` | When |
| --- | --- |
| `named_share` | The person named someone on a share, of any kind and any role. A share made with a workspace API key adds the contact to the key's maker. |
| `library_invite` | An older Library visitor invite the person sent. |
| `verified_code` | Someone proved an email code on the person's anyone link, with an address the person typed in the link's allowlist. |
| `manual` | The person added it with `create` or `import`. |
| `agent_import` | An Agent added it from a thread. |

Uru never adds the person's own addresses (the sign-in address and the
proven other addresses), people who came in through an anyone link or a
workspace or organization level, or a pack's or Agent's derived rows.

People of the person's own organization and workspaces are **Team**. `list`
hides Team by default (`team: "hide"`); send `team: "only"` or `"include"` to
see them.

## Reads: `contacts_query`

| Op | Registry id | What it does | Required |
| --- | --- | --- | --- |
| `list` | `contacts.list` | List your private contacts, the same list in every workspace, with filters and counts. | none |
| `get` | `contacts.get` | Read one of your contacts: their addresses, company, the shares you sent them and their opens. | `contact_id` |
| `search` | `contacts.search` | Find a contact's email address by their name, address or company. | `q` |
| `activity` | `contacts.activity` | List the shares you sent one contact and when they opened them. | `contact_id` |
| `shares` | `contacts.shares` | List the shares one contact holds from you, with their opens. | `contact_id` |
| `duplicates` | `contacts.duplicates` | List pairs of your contacts that look like one person. | none |
| `companies_list` | `contacts.companies_list` | List your companies. | none |
| `company_get` | `contacts.company_get` | Read one of your companies: its domains, people and opens. | `company_id` |
| `company_people` | `contacts.company_people` | List the contacts of one company. | `company_id` |
| `company_matrix` | `contacts.company_matrix` | Show which people of one company opened which items you sent them. | `company_id` |
| `company_activity` | `contacts.company_activity` | List the shares you sent the people of one company and when they opened them. | `company_id` |
| `company_suggestions` | `contacts.company_suggestions` | List companies suggested from the work domains of your contacts. | none |
| `other_addresses` | `contacts.other_addresses` | List your sign-in address and the other addresses you proved are yours. | none |

`list` filters: `q` (2 to 200 characters), `company_id`, `no_company`,
`source`, `captured_in_workspace_id`, `opened` (`last_7_days`,
`last_30_days`, `not_opened`, `never_shared`), `team` (`hide`, `only`,
`include`), `archived` (`hide`, `only`), and `sort` (`last_opened`, the
default; `last_shared`; `name`; `newest`). It pages with `limit` (at most 100)
and `cursor`, and answers `total`, `counts` and, when more rows follow,
`nextCursor`. A cursor works only with the filters that made it.

`search` with `item_id` says on each row whether that person can already open
the item. A `get` of a merged contact answers `mergedInto` with the contact
that kept it.

## Writes: `contacts`

| Op | Registry id | What it does | Required |
| --- | --- | --- | --- |
| `create` | `contacts.create` | Add a contact by email address. | `email` |
| `import` | `contacts.import` | Add up to 200 contacts in one call. | `contacts` |
| `update` | `contacts.update` | Change a contact's name or company. | `contact_id`, `name` or `company_id` |
| `archive` | `contacts.archive` | Archive a contact. | `contact_id` |
| `restore` | `contacts.restore` | Restore an archived contact. | `contact_id` |
| `delete` | `contacts.delete` | Delete a contact. Uru will not add that address again unless you add it yourself. | `contact_id` |
| `email_add` | `contacts.email_add` | Add one more email address to a contact. | `contact_id`, `email` |
| `email_remove` | `contacts.email_remove` | Remove an email address from a contact and stop Uru adding it again. | `contact_id`, `email` |
| `email_make_primary` | `contacts.email_make_primary` | Make one of a contact's addresses the primary one. | `contact_id`, `email` |
| `split` | `contacts.split` | Move one address of a contact into a new contact of its own. | `contact_id`, `email`, `idempotency_key` |
| `merge` | `contacts.merge` | Merge two contacts into one. | `keep_contact_id`, `merge_contact_id`, `name_from`, `primary_email`, `idempotency_key` |
| `duplicate_dismiss` | `contacts.duplicate_dismiss` | Mark two contacts as different people. | `contact_a_id`, `contact_b_id` |
| `export_dataset` | `contacts.export_dataset` | Copy your contacts into a Dataset in this workspace, where everyone who can open the Dataset sees them. | `name`, `filters` or `contact_ids`, `idempotency_key` |
| `company_create` | `contacts.company_create` | Create a company with its domains and contacts. | `name`, `idempotency_key` |
| `company_update` | `contacts.company_update` | Rename a company. | `company_id`, `name` |
| `company_delete` | `contacts.company_delete` | Delete a company. Its contacts stay; their company is cleared. | `company_id` |
| `company_domain_add` | `contacts.company_domain_add` | Add a web domain to a company; your contacts on that domain join it. | `company_id`, `domain` |
| `company_domain_remove` | `contacts.company_domain_remove` | Remove a web domain from a company. | `company_id`, `domain` |
| `company_suggestion_confirm` | `contacts.company_suggestion_confirm` | Confirm a suggested company; your contacts on its domain join it. | `domain` |
| `company_suggestion_dismiss` | `contacts.company_suggestion_dismiss` | Dismiss a suggested company. | `domain` |
| `other_address_send_code` | `contacts.other_address_send_code` | Send a code to another address of yours, to prove it is yours. | `email` |
| `other_address_prove` | `contacts.other_address_prove` | Answer the code. A right code adds the address to your other addresses. | `code_id`, `code` |
| `other_address_remove` | `contacts.other_address_remove` | Remove one of your other addresses. | `address_id` |

In an Uru thread these ops ask the person first, with this text:

| Op | The question |
| --- | --- |
| `delete` | Deletes a contact. Uru will not add that address again unless you add it yourself. |
| `email_remove` | Removes an address and stops Uru adding it again. |
| `merge` | Merges two contacts into one. |
| `export_dataset` | Copies your private contacts into a Dataset other people in this workspace can open. |
| `company_delete` | Deletes a company. Its contacts stay; their company is cleared. |

## Rules

- One address belongs to one contact. Adding an address another contact holds
  is refused with 409 `contact_email_owned`; `create` of a known address
  answers 409 `contact_exists`. Both name the contact.
- A deleted contact, or a removed address, is not added again by a share. A
  person's own `create` adds it back. An Agent's `create` of that address is
  refused with 409 `contact_suppressed`.
- An archived contact stays out of search and the share dialog. A new share
  does not restore it.
- `email_remove` and `split` refuse the last address of a contact
  (`contact_last_address`).
- A merge or a split never changes who can open anything.
- `create` with `from_share: { "recipient_id" }` adds the person you named on
  one of your shares, with that row as where they came from.
- Companies come from web domains. Free mail domains are refused
  (`company_domain_free_mail`), and a domain another of your companies holds
  is refused (`company_domain_taken`). A company you set on a contact by hand
  stays when domains change.
- `export_dataset` copies at most 5,000 contacts into a new Dataset in the
  call's workspace. Send `filters` (the `list` filters) or `contact_ids`, not
  both. Everyone who can open that Dataset sees the copy.
- A person holds at most 20,000 contacts. An Agent adds at most 1,000 contacts
  for one person in a day (`contacts_import_daily_limit`).
- A thread token reads and changes the person's whole list.
  `captured_in_workspace_id` may name only its workspace. A workspace API key
  or a Gem token is refused with 403 `personal_caller_required`.

## My other addresses

A person can prove that other email addresses are theirs (Settings > You >
Profile, these ops, or `uru contacts my-addresses`). A share they send to one
of their own addresses counts as their own, as a share to the sign-in
address does:

- It is never one of their people in Distribution, a follow-up, a "Shared by
  me" line, a contact in the list or the share dialog's search, or a person a
  Bundle reaches.
- An open with one of those addresses is the person's own and counts for no
  one.
- A new share that names one of them is refused with 422
  `share_person_is_you`.
- `create`, `email_add`, `merge` and `import` refuse one of them with 422
  `contact_is_you` (`import` lists it under `refused`). A contact that held
  the address before the person proved it is kept but not listed.

To add one, call `other_address_send_code` with the address. Ask the person
for the six-digit code from that inbox, then call `other_address_prove` with
the `codeId` it answered (as `code_id`) and the code. Never guess a code. A
code works for 10 minutes and takes 10 answers; a person may ask for 5 codes
in one hour (`other_address_codes_rate_limited`).

One address belongs to one person. The sign-in address is refused with 422
`other_address_is_login`. An address of another Uru account, or one another
person proved, is refused with 409 `other_address_taken` when the code is
answered, so only a person who reads that inbox learns it. The answer never
says whose. When another account later signs in with a proven address, that
account wins: the address leaves the list and stops counting as the person's
own. A person may prove at most 20 other addresses.

## Examples

Find an address by name:

```json
{ "op": "search", "q": "maria" }
```

List contacts who have not opened what the person sent:

```json
{ "op": "list", "opened": "not_opened" }
```

Add a contact, then confirm the company Uru suggests for the domain:

```json
{ "op": "create", "email": "dana@alder.example", "name": "Dana Reyes" }
```

```json
{ "op": "company_suggestion_confirm", "domain": "alder.example" }
```

Copy one company's contacts into a Dataset of this workspace:

```json
{
  "op": "export_dataset",
  "name": "Alder contacts",
  "filters": { "company_id": "<company id>" },
  "idempotency_key": "alder-contacts-export"
}
```
