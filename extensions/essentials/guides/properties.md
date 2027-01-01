# Adding properties

This guide covers adding saved properties, custom property kinds, and calculated properties to an extension (`extension.json`) or a project (`glopper/properties.json`). For an extension, read `glopper guide essentials/extending` first.

## Properties and property kinds

This example adds flag colors to `extension.json` by adding the property to `properties` and its custom property kind to `property_kinds`:

```json
"properties": [{
  "id": "colors", "name": "Flag colors",
  "types": { "epic": "saved", "task": "saved", "asset": "saved" },
  "kind": "flags/stripes", "after": "priority"
}],
"property_kinds": [{
  "id": "stripes", "as": "text",
  "page": "page/stripes.js", "style": "page/stripes.css"
}]
```

A property's `kind` says what its values are:

| Kind | Value |
|---|---|
| `text`, `number` | Any text or number. |
| `share` | A number from 0 to 1, shown as a bar. |
| `date`, `date-time` | A date, such as `2026-03-12`, or a date and time. In a command, type `2026-03-12 20:00` in your local time. The file saves it in UTC, such as `2026-03-12T19:00:00.000Z`. |
| `choice` | One of the property's `choices`, each an `{ "id", "name" }` object with optional `about` and `filter`. The property's optional `icon` goes on all of its pills. Add `"plain": true` to show values as plain text instead of pills and omit them from cards. With `"choices": "added"`, [other extensions and projects](building-on.md) can add choices. |
| `link` | A web URL (`http://` or `https://`). |
| `user` | A user on the team. Add `"others": true` to also allow names outside the team. |
| `record` | An epic, task, asset, or other record. Requires `of` to name which types are allowed, such as `"of": ["asset"]`, or `"of": ["work"]` for any work. |

It can also be a property kind from an extension, which draws the value its own way. Save this one as `flags/page/stripes.js`:

```js
import { createElement as draw } from 'react';

/** The colors of a flag, from left to right. */
export default function Stripes({ value }) {
  const colors = value.split(' ');
  const width = 100 / colors.length;
  const stripes = colors.map((color, n) => `${color} ${n * width}% ${(n + 1) * width}%`);
  const background = `linear-gradient(to right, ${stripes})`;
  return draw('span', { className: 'stripes', role: 'img', 'aria-label': value, title: value, style: { background } });
}
```

And this as `flags/page/stripes.css`:

```css
.stripes {
  display: inline-block;
  width: 24px;
  height: 14px;
  border: 1px solid var(--color-line-strong);
  vertical-align: middle;
}
```

- Outside your extension, use the full ID: `glopper set TASK --flags/colors "crimson gold"`.
- `types` maps each type that can have the property to how its value is produced. Use `"saved"` when people and agents set it (allowed only on work and `user`). For calculated values, see **Calculated properties** below.
- `"work"` stands for every type of work, including those from any extension: `"types": { "work": "saved" }`. If you also name a specific type, such as `"task"`, its setting applies instead. `several` and `of` accept `"work"` too.
- `several` lists which of those `types` can hold more than one value, such as `"several": ["task"]`. Repeat the option to set multiple values: `--crew Iris --crew Theo`.
- Add `"required": true` to require a saved value on every new record. Existing records do not need one.
- Add `"activity": true` to log every change of a saved value in Activity (work only, not users).
- `as` sets how Glopper saves, sorts, and searches values of a property kind: as `text`, `number`, or `date`. Your code receives the property's `value` and `name`.
- `about` says what the property is for.
- `after` or `before` names the property yours stands next to. Without either, yours comes after the others.
- Add `"clear_on_fork": true` so `glopper fork` does not carry this value over. Use it for values specific to a single record, such as a due date.
- Add `"details_only": true` to show the property only in Details, never on cards or in tables.
- **A project defines its own properties the same way in `glopper/properties.json`:** `{ "format": 2, "properties": [...] }`, and can use a property kind from an extension such as `"kind": "flags/stripes"`. It can also add tags there with `choices`.
- If your code fails, the plain value is shown. Without your extension, its values stay saved, but nobody can see or change them; a project's own property using one of your kinds shows its values as plain text.

## Calculated properties

Glopper can calculate a property's values on any work, `user`, and `event`. This example adds a crew property to tasks and counts each user's open work across crews:

```json
{
  "id": "crew", "name": "Crew", "kind": "user",
  "types": { "task": "saved" }, "several": ["task"]
},
{
  "id": "open-crew-work", "name": "Open crew work", "kind": "number",
  "types": { "user": { "count": { "by": "flags/crew", "filter": { "status-category": "open" } } } }
}
```

| In `types` | Value | `kind` |
|---|---|---|
| `{ "count": { … } }` | How many matching records there are. | `number` |
| `{ "share": { …, "done": { "status-category": "done" } } }` | Fraction of matching records that also match `done`, from 0 to 1. | `share` |
| `{ "share": { …, "done": { "status-category": "done" }, "property": "progress" } }` | Average across matching records, from 0 to 1. A record matching `done` counts as 1; any other uses its `property` value, or 0 if it has none. | `share` |
| `{ "values": { …, "property": "assignee" } }` | Unique values of that property across those records. | Same as that property |
| `"itself"` | The record itself (for example, so an epic heads its own group). | `record` (or `user` for a user) |

Each of the first three requires one of these to pick which records to look at:

- `by`: records that point to this one in a property. For an epic, `"by": "epic"` finds every record in that epic.
- `through`: records that this one points to in a property. For a task, `"through": "epic"` finds its epic.
- `in`: what the record holds itself: `"steps"` on work with stages (with `workflow-progress`, `status-category`, and `assignee`), or `"comments"` (with `resolved`).

Then:

- `filter` keeps only matching records, using the same syntax as tab filters. For example, `"filter": { "assignee": "" }` matches records with no assignee.
- One property can be saved for one type and calculated for another.
- With `values`, add the type to `several` if it can return more than one value. A calculated `choice` property inherits its choices from the property it copies, so omit `choices`.
- With `share`, `property` must have kind `share`. It can name the property being defined so nested records count at any depth; if records form a loop, only `done` counts among them.
- An `event` can only copy values from the record it happened on: `{ "values": { "through": "record", "property": "flags/crew" } }`. This lets people filter Activity by that property.
- An extension can only reference its own properties, Glopper's, and those of [extensions it needs](building-on.md). A project's `properties.json` can use any property.
- Calculated values cannot be set by hand. A count of 0 is omitted.
- A status taken from other records appears in tables and Details, but not on cards. A card only shows the status of its own record.
- If a definition has an error, only that property and any properties that depend on it lose their values. Run `glopper extensions` to see errors in an extension, or `glopper project` for `properties.json`.
