# Shared with you

## Shared with you

- `sharing_query op="received_list"` lists everything shared with you, one
  card per item, from every workspace you are in. `received_get` shows every
  way you can open one item.
- When the person gives you a share link (`https://.../s/<key>`), read it
  with `sharing_query op="link_open"` and `link`. A link that needs an email
  code or a passcode answers its gate and no content: tell the person to open
  it in a browser. A link shared with them answers the `itemId` to read.
- An open folder link lists its items; `item_id` opens one. An open skill
  link lists the skill's files; `file` reads one. See
  [sharing](sharing.md#reads-sharing_query).
- What the share page shows for each kind, and the card a link that does not
  open shows, are in [what a link opens](sharing.md#what-a-link-opens).
- A new share makes no shortcut: what was shared with you is a card in
  Shared with me and has no Library path until you add it. Use the card's
  `itemId` from `sharing_query op="received_list"`.
- `library_collab op="received_place"` with `workspace_ids` sets which of
  your workspace Libraries hold the item: one shortcut at the top level of
  each. The list is the full set, and a Library you leave out loses its
  shortcut. To add one, read `placement.workspaces` on the card and send
  those ids plus the new one. An empty list takes the item out of every
  Library; the card and your access stay. One workspace that cannot hold it
  refuses the whole call. Later shares of the item keep your shortcuts. The
  item itself never moves: its workspace, folder, connections, and edit
  rights stay where they are.
- `library_collab op="received_remove"` ends your access and takes the card
  off your list. Access a workspace gives you stays.
- `library_collab op="received_save"` with `gem` (the Gem's address or id)
  saves a Gem the person can only view: `to_workspace_ids` adds it to those
  Libraries (the Libraries it is in stay) and `pin: true` pins it on Home.
  CLI: `uru shares save <gem> [--to-workspace <id>]... [--pin]`. It covers a
  Gem shared with the person and a Gem they opened by its address while its
  owner keeps it open to anyone. The answer's `way` is `list` or `address`.
- A Gem saved from its address has a card with `opened_by_address: true`, no
  sender, and the role View only. It writes no share row and gives no edit
  right. It opens only while the owner keeps Anyone on. While Anyone is on,
  its Library shortcut shows in every Library read (list, folder, search,
  `uru library` and the `library_*` tools) with no owner name or email; the
  shortcut opens the Gem at its address, and the Gem's files, versions and
  share settings stay closed. While Anyone is off the card, its shortcuts and
  its pins are gone, and a new save is refused; they come back when Anyone is
  on again. `received_remove` deletes the save.
- `home_pins_manage op="pins_add"` with `kind="share"`, `target_id` set to
  the card's `itemId` and the `section_id` of a pin widget pins it on Home.
  The `uru-home` skill has the other Home tools.

A card with `needsYou: true` (state `verify_email`) waits for the person to
prove an address in the app. A tool cannot read a mailbox, so tell the person.
A card in state `other_login` is held by another login of the same person:
they open it from that login.
