# Collections

A Collection is a live pack: a visible Library item that holds items from any
folders of its workspace, in one order, shared as one. The reads are
`collections_query` ops and the writes are `collections` ops. Name a
Collection by `collection_id` (its Library item id) or `collection_path`, and
each item by `{ "item_id" }` or `{ "path" }`. A shortcut names its target.

## What a Collection holds

- Files, Datasets, Prompts, Context, Agents, Gems, and automations from the
  Collection's own workspace. A folder or another Collection is never a
  member.
- At most 500 members, and at most 50 in one add.
- Each member stays in its own folder. Removing a member or deleting the
  Collection never moves or deletes the item.
- A member stays only while the person who added it can still share it.

## Who does what

| Person | Can |
| --- | --- |
| Owner | Everything: add, remove, reorder, rename, describe, share, move, and delete. |
| Editor (an `editor` share of the Collection) | Add, remove, and reorder members they can share, rename, and describe. Share it while "Editors can share" is on. An Editor from outside the workspace counts. |
| Viewer | Open the members they can see. |

Only the owner deletes a Collection; anyone else is refused with 403
`collection_forbidden`. An Editor share of a Collection gives its people view
access to the members. To edit a member, a person needs a share of that
member.

## Sharing a Collection

- Share it with `library_collab op="share_create"` and the Collection as the
  item. `kind` is `viewer` or `editor`, and anyone with the link is allowed
  (view only).
- Everyone the Collection is shared with can open its members at once,
  including members added later. `items_add` sends no email.
- A Gem member opens as a view-only Gem link. It uses the sharer's
  connections, Datasets and secrets only after a pack consent: read
  `sharing_query op="pack_gems"`, then pass `pack_consents` on `share_create`
  or call `share_set_consents`. A Gem with no ready Version reads
  `openMode: "not_ready"` until its first Version is ready.
- The opens of a Collection are in `distribution_query op="item_results"`,
  member by member.

## Reads: `collections_query`

| Op | Registry id | What it does | Required |
| --- | --- | --- | --- |
| `list` | `collections.list` | List the collections in this workspace that you can change. | none |
| `get` | `collections.get` | Read one collection and the items in it that you can open, in order. | `collection_id` or `collection_path` |

`list` takes `q`, `folder_path`, `contains_item_id`, `cursor`, and `limit` (at
most 100). With `contains_item_id`, each row says whether it holds the item,
and the answer says whether you can share the item into one.

`get` lists each member with its `openMode`: `item` (its own page),
`pack_gem` (a Gem reached only through the pack), or `not_ready`.

## Writes: `collections`

| Op | Registry id | What it does | Required |
| --- | --- | --- | --- |
| `create` | `collections.create` | Create a collection: a pack of files and other Library items from different folders, to share as one. | `name`, `idempotency_key` |
| `update` | `collections.update` | Rename a collection or change its description. | Collection, `name` or `description` |
| `delete` | `collections.delete` | Delete a collection. The items stay in their folders. | Collection |
| `items_add` | `collections.items_add` | Add items you can share to a collection. Everyone with access to the collection can open them at once. | Collection, `items` |
| `items_remove` | `collections.items_remove` | Remove items from a collection. The items stay in their folders. | Collection, `items` |
| `items_reorder` | `collections.items_reorder` | Put the items of a collection in a new order. | Collection, `order` |

- `create` takes `description`, `folder_path` (a folder of this workspace you
  can edit; the Library root when left out), and `items` in order.
- `items_add` answers `added`, `already`, `refused`, and `reachedPeople`
  (how many people can now open the added items). Each refused item has a
  `reason`: `not_shareable` (you can open it but not share it), `folder`,
  `collection`, `trashed`, `other_workspace`, or `not_found`.
- `items_remove` answers `removed` and `notMembers`.
- `items_reorder` takes `order`: the `item_id` of every member you can see,
  once each, first to last. Any other list is refused with 409
  `collection_order_mismatch`.
- Move a Collection with `library_fs op="mv"`.

In an Uru thread these ops ask the person first, with this text:

| Op | The question |
| --- | --- |
| `items_add` | Gives everyone the collection is shared with access to these items. |
| `items_remove` | Removes items people may still be opening. The items stay in their folders. |
| `delete` | Deletes a collection other people may still be opening. The items stay in their folders. |

## Callers

A person and a thread token read and change Collections in the call's
workspace. A workspace API key reads only. A Gem token is refused with 403
`personal_caller_required`.

## Removed ops

The old Collection ops are refused by name with `collection_op_removed`, and
the refusal names what to use:

| Removed | Use |
| --- | --- |
| `members_add`, `members_remove` | `items_add`, `items_remove` |
| `members_set` | `items_add` and `items_remove`, then `items_reorder` |
| `private_add`, `private_remove` | nothing: a Collection holds one list for everyone who can open it |
| `publish`, `link_create` | `library_collab share_create` |
| `link_update` | `library_collab share_update` |
| `unpublish`, `link_revoke` | `library_collab share_revoke` |
| `publication_get` | `sharing_query item_shares` |
| `analytics` | `distribution_query item_results` |

## Examples

Create a Collection with two items:

```json
{
  "op": "create",
  "name": "Q3 Board Review",
  "items": [
    { "path": "library/Board/Q3 deck.pdf" },
    { "path": "library/Board/Minutes.md" }
  ],
  "idempotency_key": "q3-board-review"
}
```

Add an item:

```json
{
  "op": "items_add",
  "collection_path": "library/Q3 Board Review",
  "items": [{ "path": "library/Finance/Q3 forecast" }]
}
```

Share it with a client as a Viewer:

```json
{
  "op": "share_create",
  "path": "library/Q3 Board Review",
  "people": [{ "email": "dana@alder.example", "display_name": "Dana Reyes" }],
  "message": "Everything for Thursday's board meeting.",
  "idempotency_key": "q3-board-review-dana"
}
```
