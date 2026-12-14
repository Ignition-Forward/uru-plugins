# Links and backlinks

## Links and backlinks

Uru stores relationships between Library items as directed links with an
origin. Common origins include:

- manual links;
- Agent attachments;
- derived backlinks;
- derived Gem SDK bindings;

An id-pinned reference has this form:

```md
[Display name](/__wiki_link__/<item_id>)
```

It survives renames. Raw `[[Name]]` text resolves when Uru saves the source.
Uru derives backlinks from saved text. Change the source to change a backlink.

Do not treat every link the same:

- An Agent link to a skill loads that skill wherever the Agent runs, while
  the skill's "Linked Agents" setting is on. Agent links to files, Datasets
  and Gems add the item to the Agent's Linked items; the Agent opens it with
  a tool.
- Backlinks show reference relationships.
- Gem SDK links come from a Gem build.

Read the links of any item with `links.list` (`item`, and `direction` out
or in for backlinks). Change an Agent's links with `links.add`,
`links.update` and `links.remove`; read `uru-agents` for them.

An Agent link goes along when you share the Agent. A Private link stays with
you: `links.add` with `private: true`, or on the CLI
`uru links add "/Agents/Proposal Desk" "/Skills/fee-quote" --private`.

A Bundle's items are not links. Change them with `bundles`.

Do not delete a derived link directly.
