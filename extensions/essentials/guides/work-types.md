# Adding types of work

This guide covers defining asset types, stages, tags, custom work types, subtypes, project folders, and types that group other work. Read `glopper guide essentials/extending` first.

## Asset types, stages, and tags

An asset moves through the stages of its asset type in order. A stage `holds` either `one` main file or `several`. Choice [properties](properties.md) and tags describe how assets of the same type differ: use a choice property for a fixed set of choices (such as size), and tags for standalone labels.

Asset and **Tags** come from the Assets extension, so list it in `needs` and use its full IDs. Add these lists to `extension.json` in any order:

```json
"properties": [{
  "id": "size", "name": "Size", "about": "How large it is in the game.",
  "kind": "choice", "types": { "assets/asset": "saved" }, "filter": { "assets/asset-type": "flags/banner" },
  "choices": [{ "id": "small", "name": "Small", "about": "On a boat." }, { "id": "large", "name": "Large", "about": "On a tower." }]
}],
"choices": [{
  "property": "assets/tags", "filter": { "assets/asset-type": "flags/banner" },
  "choices": [{ "id": "torn", "name": "Torn", "about": "Has been through a storm." }]
}]
```

- `choices` adds tags to **Tags**, and works the same for any property that accepts more choices (see [Building on other extensions](building-on.md)). Outside `choices`, prefix each tag with your extension ID, such as `flags/torn`.
- `filter` limits a property or choice to specific asset types; without it, any asset can use it, including from other extensions.
- `"approval": null` on a stage skips review: no validations or reviews, and anyone moves its steps between To do, In progress, and Done with `glopper move NAME STATUS --stage STAGE` (useful for stages like gathering references).
- `"requires": ["flags/size"]` on a stage blocks In review and Done until the asset has a choice for that property.
- `"parts_wait_for": "whole"` on a stage holds parts back until the whole record is Done with the previous stage (otherwise a part continues once its own previous stage is Done). Done parts stay Done if the whole record changes later. Set `needs` to at least `0.1.0-beta.6` so older Glopper versions ask people to update instead of refusing the field.
- `"file_types": ["markdown", "text"]` on a stage restricts main files during `glopper attach` (not Git or hand edits) to Glopper's `image`, `video`, `sound`, `model`, `markdown`, `text`, `code`, `json`, and `table`; your own [file types](file-types.md) (`flags/flag`); or those from [an extension yours needs](building-on.md). Supporting files can be any type; web links require `"links": true` (and `"holds": "several"`). Set `needs` to at least `0.1.0-beta.7` so older Glopper versions ask people to update.
- `requires` and `filter` can only reference saved choice properties of your extension and [extensions it needs](building-on.md). An inapplicable choice marks an asset Invalid until fixed. `"optional": ["sketch"]` on an asset type includes that stage only when planned.
- Keep each `id` once a record uses it; `name` can change anytime.
- Existing Done steps stay Done across updates:
  - A new required property or stage applies once the work changes (new files, an earlier stage changing, or a changed tag or choice).
  - A stage moved before a Done step affects it on its next Done (making the Done step show as Changed); moved after, it no longer affects it.
  - Adding `"parts_wait_for": "whole"` makes open parts wait right away; Done parts stay Done.
  - New or changed `file_types` apply only to newly attached files; existing files stay.
  - Changed `approval` rules apply from then on.

## Custom work types

Not all work with stages is an asset. A story goes through stages too, without a folder in the game. A type without `of` stands beside Epic, Task, and Asset, which come from extensions too: it has its own name and icon, and people can add it, filter by it, and relate other records to it like a task.

```json
"types": [{
  "id": "legend", "name": "Legend", "many": "Legends", "icon": "text",
  "about": "The story behind a flag.", "stages": ["text"],
  "approval": { "by": ["person"], "open_results": "allowed" }
}],
"stages": [
  { "id": "text", "name": "Text", "goal": "Write what happened.", "done": "It reads well aloud.", "holds": "one" }
]
```

```
glopper add legend "The torn banner"
```

- `many` is the plural name (`Legends`), and `icon` is a Glopper icon or one of your own (see [Adding to the page](page.md)).
- It has stages, parts, validations, tools, reviews, and comments like an asset, and belongs to one epic. It has no asset type or tags.
- Files go in `made/` inside the record's folder (no `--folder` needed). To add subtypes or use project folders instead, see **Subtypes and project folders** below.
- Omit `stages`, `optional`, and `approval` for work without stages (such as a bug): it uses the project's statuses, has one assignee, and moves by hand. Validations and tools cannot list it in `types`. See `example/extensions/bugs`.
- Work keeps what it started with: adding stages applies only to new work, while removing stages marks existing work with steps Invalid until a version with those stages is installed.
- Other work can belong to a type without stages, as tasks belong to an epic (see **Grouping work** below).
- Show all work of your custom types in its own tab by setting `data` to your extension's ID in `glopper/pages.json`, such as `"data": "flags"`.
- Limit a property with `"types": { "flags/legend": "saved" }`, and a validation or tool with `"types": ["legend"]`.
- `"opens": "board"` opens each record on your tab `board` if it has that tab; for a tab from another extension, use its full ID, such as `tasks/work`. Set `needs` to at least `0.1.0-beta.10`.
- Never reuse a Glopper type name (such as `User`). If two extensions share a type name, Glopper shows the extension name beside each.

## Subtypes and project folders

Assets have asset types and project folders because the Assets extension defines them that way. Your own type can have subtypes with different stages and store each record's files in its own project folder:

```json
"types": [
  {
    "id": "ship", "name": "Ship", "many": "Ships", "icon": "flag", "about": "Something that sails under a flag.",
    "subtype": { "id": "ship-type", "name": "Ship type" }, "files": "project"
  },
  {
    "id": "sailboat", "of": "ship", "name": "Sailboat", "about": "Moves with the wind.", "stages": ["hull"],
    "approval": { "by": ["person", "agent"], "open_results": "block" }
  }
],
"stages": [
  { "id": "hull", "name": "Hull", "goal": "Build what floats.", "done": "It holds water out.", "holds": "several" }
]
```

```
glopper add ship "Old Mary" --ship-type sailboat --folder world/old-mary
```

- `subtype` adds a required property for picking a record's subtype. Each subtype defines its own `stages`, `optional`, and `approval`, so the type itself omits them.
- With `"files": "project"`, every record needs its own `--folder` in the project, not shared with any other record. Without it, files go in `made/` inside the record's folder. A type with `stages` of its own can use `"files": "project"` too.
- A subtype names its type in `of`. Another extension can add subtypes with the full ID, such as `"of": "flags/ship"`, when `flags` is in its `needs` (see [Building on other extensions](building-on.md)).
- To limit a property or choice to a subtype, use `"filter": { "flags/ship-type": "flags/sailboat" }`. To limit a validation or tool to it, use `"types": ["sailboat"]`.
- Set `needs` to at least `0.1.0-beta.10` so older Glopper versions tell people to update instead of refusing the fields.

## Grouping work

An epic groups other work. A type from your extension can do the same. Add `"nests": true` to a record property for that type, and work sits under the record named in it. Here a fleet holds any work:

```json
"types": [{
  "id": "fleet", "name": "Fleet", "many": "Fleets", "icon": "flag",
  "about": "All the work for one group of ships."
}],
"properties": [{
  "id": "fleet", "name": "Fleet", "kind": "record", "of": ["flags/fleet"], "nests": true,
  "types": { "work": "saved", "flags/fleet": "itself" }
}]
```

```
glopper add fleet "Northern fleet" --work "Torn banner" --work "Sew the flags"
glopper set "Paint the masts" --flags/fleet "Northern fleet"
```

- Lists show the work under its fleet and can be grouped by fleet. Each fleet gets **Progress** and **Open work**, as an epic does.
- `"flags/fleet": "itself"` makes each fleet the heading of its own group. Without it, a fleet could belong to another fleet.
- `of` names exactly one type, from your own extension and without stages. Only one property can group work under each type.
- To list a fleet's work in its own tab, add a tab (see [Adding to the page](page.md)) with `"data": "work", "by": ["flags/fleet"]`.

See `example/extensions/stories`, where an act holds everything made for one part of the plot.
