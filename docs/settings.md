# Pages and settings

You can edit these files in `glopper/` directly. Run `glopper project` afterward to list any problems. Keep the `format` number at the top of each file unchanged.

| File | What it configures |
|---|---|
| `project.json` | The project's name. |
| `pages.json` | Pages, their tabs, and which page opens first. |
| `statuses.json` | Statuses for epics, tasks, and other work without stages. |
| `properties.json` | Custom properties, saved or calculated, and custom tags. |
| `validations.json` | Validations this project adds to those of its extensions. |
| `tools.json` | Tools this project adds to those of its extensions. |
| `guides.json` | Project guides for agents. |

## Pages and tabs

Each page contains one or more tabs, and each tab displays records in one or more views. This example defines a task board filtered to high-priority tasks (using a custom `priority` property like the one under **Properties** below):

```json
{
  "format": 1,
  "default_page": "tasks/must",
  "pages": [{
    "id": "tasks", "name": "Tasks", "icon": "task",
    "tabs": [{
      "id": "must", "name": "Must have", "icon": "board",
      "data": "tasks", "views": ["board", "list", "grid", "table"],
      "filter": { "priority": "must" }, "group": "status", "columns": "all"
    }]
  }]
}
```

- `default_page` sets where the project opens: a page ID, or a page and tab (`page/tab`). If omitted, Glopper opens the first tab of the first page.
- `filter` defines which records belong on the tab and cannot be removed in the dashboard.
- `picked` sets the filters the tab starts with, which can be changed in the dashboard. It uses the same syntax as `filter`, such as `{ "status": "in-review" }`.
- Use `me` in `filter` or `picked` for the current user. For example, `"filter": { "assignee": "me" }` shows each user their own work. It works for any user property.
- `not` inside `filter` or `picked` excludes matching records. For example, `"filter": { "not": { "status": "done" } }` shows everything except `done`. It takes the same properties and values as `filter`. In `picked`, a property can appear either inside `not` or outside it, not both, since the dashboard filters each property one way at a time.
- On a tab with activity, `reactions` takes a user, an emoji, or both: `"filter": { "kind": "comment", "not": { "by": "me", "reactions": "me ✅" } }` shows the comments and replies from others that the current user has not marked ✅.
- Extensions can add custom [views](../extensions/essentials/guides/extending.md#views) and [icons](../extensions/essentials/guides/extending.md#icons).

## Statuses

Every status belongs to one of four categories: `to-do`, `in-progress`, `done`, or `canceled`.

```json
{
  "format": 1,
  "statuses": [
    { "id": "to-do", "name": "To do", "category": "to-do" },
    { "id": "in-progress", "name": "In progress", "category": "in-progress" },
    { "id": "in-review", "name": "In review", "category": "in-progress", "hollow": true },
    { "id": "done", "name": "Done", "category": "done" },
    { "id": "canceled", "name": "Canceled", "category": "canceled" }
  ]
}
```

Setting `hollow` draws the status dot as a ring to distinguish it from another status in the same category.

## Properties

```json
{
  "format": 2,
  "properties": [{
    "id": "priority", "name": "Priority", "kind": "choice", "icon": "flag",
    "types": { "epic": "saved", "task": "saved" },
    "choices": [{ "id": "must", "name": "Must have" }, { "id": "nice", "name": "Nice to have" }]
  }]
}
```

See [Properties](../extensions/essentials/guides/extending.md#properties) for all supported `kind` values, and [Calculated properties](../extensions/essentials/guides/extending.md#calculated-properties) for values Glopper computes automatically, such as counts.

## Tags

Tags are choices in the **Tags** property, which every asset has. Extensions add their own; add project tags to `properties.json`, beside `properties`:

```json
"choices": [{
  "property": "tags",
  "choices": [{ "id": "trailer", "name": "Trailer", "about": "Used in the trailer, so finish it first." }]
}]
```

- `about` explains when to pick a choice. Any choice of any property can include one.
- Add `"filter": { "asset-type": "flags/banner" }` to an individual tag or to the whole list to limit it to specific asset types.

## Validations

Extensions bring their own validations. If your project needs more, list them in `glopper/validations.json`. Create that file if the project has none:

```json
{
  "format": 1,
  "validations": [{
    "id": "harbor-colors", "name": "Harbor colors",
    "proves": "It uses only the colors in the harbor palette.",
    "types": ["flags/banner"], "stages": ["flags/cloth"], "on": ["whole"],
    "method": "manual", "required": true, "evidence": false,
    "files": ["validations/palette.png"]
  }]
}
```

- `types` and `stages` always name the extension too, such as `flags/banner`. Without `types`, the validation applies to every type with one of those stages. A stage that needs no review cannot have validations.
- `filter` can match any saved choice, including your project's own properties, such as `"filter": { "flags/size": "large" }`.
- `files` lists images or documents that explain the validation. Put them in `glopper/validations/`.
- See [Asset types, stages, tags and validations](../extensions/essentials/guides/extending.md#asset-types-stages-tags-and-validations) for all other fields.
- A project can only add validations. It cannot change or turn off those of an extension. Setting `"looks_at": "step"` on a project validation never narrows which earlier stages make a Done step show as Changed.
- Steps that are already Done stay Done. A new validation applies to them once the work itself changes.
- While one of these validations has an error, or Glopper cannot read `validations.json`, no step in this project can be set to Done. An error in a tool also counts as an error in every validation that uses it. Run `glopper project` to see what to fix.

## Tools

Your project can also have tools of its own, for validations or general use. List them in `glopper/tools.json` and put their files in `glopper/tools/`:

```json
{
  "format": 1,
  "tools": [{
    "id": "palette", "name": "Palette", "use": "Lists every color of a picture.",
    "args": "PICTURE", "stages": ["flags/cloth"],
    "run": ["uv", "run", "--project", "./tools", "--frozen", "--no-sync", "./tools/palette.py"]
  }],
  "prepare": [{ "run": ["uv", "sync", "--project", "./tools", "--locked"], "lock": "tools/uv.lock" }]
}
```

- `glopper tool palette flag.png` runs it. If an extension has a tool with the same ID, use `project.tools/palette`.
- This one is written in Python, so it also needs `uv` under `programs`. Copy that from [Tools](../extensions/essentials/guides/extending.md#tools), which shows how to set up a tool step by step. Everything there works the same way here, except that a path starting with `./` refers to a file in `glopper/`.
- `types` and `stages` name the extension too, as in a validation.
- Project validations can only name tools defined in this project. With `validate` on the tool, `glopper validate NAME` lets it decide an `automatic` validation.
- If a tool's file is missing, `glopper project` warns about it without stopping steps from being set to Done, since the file may only be missing on this computer. Project tools never run files through symbolic links.
- Only `glopper tool` and `glopper validate` ever run a project's tools. Each copy of the project prepares its tools the first time someone runs one, and again whenever the `lock` file changes. Read `tools.json` before running a tool in a project from someone else.

## Guides

A guide explains how to do one type of work well. Write it in Markdown in `glopper/guides/`, such as `glopper/guides/bread.md`, and list it in `glopper/guides.json`. Create that file if the project has none:

```json
{
  "format": 1,
  "guides": [{
    "id": "bread", "name": "Bake bread", "about": "When you bake or change a loaf.",
    "file": "guides/bread.md"
  }]
}
```

- `about` says when to read it, so an agent can choose between several.
- If another guide should be read first, say so at the top of yours—for example, "Read `glopper guide essentials/making` first." Then yours only needs to cover what is specific to bread.
- With `"for_everyone": true`, every agent gets the whole guide from `glopper guide` without being given it. Use it only for what every agent in the project has to know, such as house rules.
- Run `glopper guide bread` to read it. `glopper guide` lists it for every agent in the project.
- To give it to an agent on the team, run `glopper set NAME --guides bread`. That agent then gets its full text from `glopper guide`, after its own instructions.
- See [Guides](../extensions/essentials/guides/extending.md#guides) for how to write a good guide and how to share guides across projects in an extension.
