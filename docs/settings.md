# Pages and settings

These files in `glopper/` are yours to edit. Run `glopper project` afterward to list any mistakes. Keep the `format` number at the top of each file.

| File | What it sets |
|---|---|
| `project.json` | The project's name. |
| `pages.json` | Pages, their tabs, and where the project opens. |
| `statuses.json` | The statuses of epics and tasks. |
| `properties.json` | Your own properties for epics, tasks and assets. |
| `tags/` | Your own tags, one file for each group. |

## Pages and tabs

A page has tabs, and each tab shows records in one or more views. This one is a board of tasks with a high priority:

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

- `default_page` is where the project opens: a page, or a page and a tab. Without it, that is the first tab of the first page.
- `filter` is what the tab is about. Nobody can remove it in the dashboard.
- Extensions can add [views](guides/extending.md#views).

## Statuses

Every status belongs to a category: `to-do`, `in-progress`, `done` or `canceled`.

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

`hollow` draws its dot as a ring, to tell it apart from another status of the same category.

## Properties

```json
{
  "format": 1,
  "properties": [{
    "id": "priority", "name": "Priority", "types": ["epic", "task"], "kind": "choice", "icon": "flag",
    "choices": [{ "id": "must", "name": "Must have" }, { "id": "nice", "name": "Nice to have" }]
  }]
}
```

[Properties](guides/extending.md#properties) lists every `kind`.

## Tags

[Working with Glopper](guides/start.md) has an example of a tag group.
