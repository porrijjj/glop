# Adding to the page

This guide covers adding icons, views, standalone views, sections, and tabs to the Glopper dashboard from an extension. Read `glopper guide essentials/extending` first.

## Icons

Define custom icons as line drawings using SVG path `d` values in `extension.json`:

```json
"icons": {
  "pennant": { "24": "M5.250 20.250V3.750L18.750 8.250 5.250 12.750", "13": "M3.500 11.500v-10l7 3-7 3" }
}
```

- Draw on a `24` (24×24) canvas for most places and `13` (13×13) for pills; include at least one size (Glopper scales the other if omitted, though without `13` pills look slightly softer).
- Glopper sets color, size, and stroke width. Keep points within `0` to `24` (or `0` to `13`).
- Reference the icon as `flags/pennant` in views, file types, properties, pages, or tabs, and `<Icon name="flags/pennant" />` in page code.
- An extension can only use its own icons, Glopper's, and those of [extensions it needs](building-on.md).

## Views

A view shows a tab's records (like list or board). This example draws them as pennants. Add to `extension.json`:

```json
"views": [{
  "id": "pennants", "name": "Pennants", "icon": "flags/pennant", "after": "grid",
  "lines": "groups", "opens": "over",
  "page": "page/pennants.js", "style": "page/pennants.css"
}]
```

Save `flags/page/pennants.js`:

```js
import { createElement as draw } from 'react';
import { CardsHeading, Lines, RecordLink, Room, recordOf } from 'glopper/page';

const WIDE = 220; // about as wide as each one gets
const heights = { heading: 60, row: 72 };

/** The records of a tab as small flags on a line. */
export default function Pennants({ list, place, width }) {
  const across = Math.max(1, Math.floor(width / WIDE));
  const heading = (group, at, shown) => draw(CardsHeading, { shown, group, at, place });
  const row = ({ lines, shown }) => {
    const records = lines.map(recordOf).filter(Boolean); // those further down are still on their way
    const pennants = records.map((record) => draw('li', { key: record.id }, draw(RecordLink, { shown, row: record })));
    return draw('ul', { className: 'pennants', style: { '--across': across } }, ...pennants);
  };
  return draw(Room, { kind: 'cards' }, draw(Lines, { list, across, heights, heading, row }));
}
```

Save `flags/page/pennants.css` (scoped to this view):

```css
.pennants {
  display: grid;
  grid-template-columns: repeat(var(--across), 1fr);
  gap: var(--spacing-3);
  margin-top: var(--spacing-4);
  border-top: 2px solid var(--color-line-strong); /* the line they hang on */
}
.pennants li {
  position: relative;
  isolation: isolate; /* what lies behind its name stays in front of everything around */
  min-height: 56px;
  padding: var(--spacing-2) var(--spacing-5) var(--spacing-2) var(--spacing-3);
}
.pennants li::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  background: var(--color-blue-wash);
  clip-path: polygon(0 0, 100% 0, calc(100% - 16px) 50%, 100% 100%, 0 100%);
}
```

Add `"flags/pennants"` to a tab's `views` in `glopper/pages.json` (e.g. `"views": ["list", "grid", "flags/pennants"]`); the first is the default.

- `after` or `before` places the view next to another; without either, it comes last.
- `lines`: `groups` (stacked top to bottom), `columns` (side by side), or `days` (for an Activity tab).
- `opens`: `beside` the view or `over` it.
- Set `"nests": true` if your view nests child records under their parent, and `"widest": true` if it shows a column per property.
- Props: `list` (pass to `Lines` so only nearby records load), `place`, `name`, `width`, `open` (record open beside the view), and `options` (passed through from the tab, e.g. `"options": { "size": "large" }`).
- Errors are isolated to this view; other views on the tab keep working.

### Standalone views

For a view that shows something other than records (such as a harbor map), set `"lines": "none"` and omit `opens`, `nests`, and `widest`. Give it its own tab in `glopper/pages.json` without `data`:

```json
{ "id": "harbor", "name": "Harbor", "views": ["flags/harbor"] }
```

Props are `name`, `width`, and `options`. Wrap it in `Room` from `glopper/page` so it scrolls.

### All Glopper widgets

`glopper/pieces` exports every dashboard widget (cards, pills, menus), though unlike `glopper/page`, they can change or be removed in any Glopper release. Add the built-in Look dev page to `glopper/pages.json` to inspect them:

```json
{
  "id": "look-dev", "name": "Look dev", "icon": "shown",
  "tabs": [
    { "id": "styles", "name": "Styles", "views": ["look-dev/styles"] },
    { "id": "basics", "name": "Basics", "views": ["look-dev/basics"] },
    { "id": "media", "name": "Media", "views": ["look-dev/media"] },
    { "id": "records", "name": "Records", "views": ["look-dev/records"] },
    { "id": "views", "name": "Views", "views": ["look-dev/views"] }
  ]
}
```

## Sections

Details is split into titled sections. This example shows a task's priority as signal flags. Add to `extension.json`:

```json
"sections": [{
  "id": "signals", "name": "Signals", "after": "description",
  "types": ["task"], "properties": ["priority"],
  "page": "page/signals.js", "style": "page/signals.css"
}]
```

Save `flags/page/signals.js`:

```js
import { createElement as draw } from 'react';

const COLORS = { must: ['crimson', 'gold'], nice: ['seagreen'] };

/** The priority of a record as signal flags. */
export default function Signals({ record }) {
  const colors = record.properties.priority.flatMap((one) => COLORS[one] ?? []);
  const flags = colors.map((color) => draw('span', { key: color, style: { background: color } }));
  return draw('div', { className: 'signals' }, ...flags);
}
```

Save `flags/page/signals.css`:

```css
.signals {
  display: flex;
  gap: var(--spacing-2);
}
.signals span {
  width: 60px;
  height: 40px;
  clip-path: polygon(0 0, 100% 50%, 0 100%);
}
```

- **A section with `page` appears only on records that have one of its `properties`,** so Glopper does not load your code unnecessarily (here the project needs a `priority` property with choices `must` and `nice`).
- `types` limits it to specific record types: `epic`, `task`, `asset`, `user`, `validation`, `tool`, `guide`, or custom types (`EXTENSION/ID`). Omit for all.
- `after` or `before` places it next to a built-in section (`problems`, `description`, `open-work`, `blocked-by`, `blocks`, `uses`, `used-by`, `guides`, `direct-reports`, `relates-to`, `mentions`, `mentioned-by`, `properties`, `activity`) or an extension section (`flags/signals`). Without either, it comes last.
- Props: `record` (`id`, `name`, `properties`), `files`, and `shown` (pass to widgets from `glopper/page` such as `RecordLink`).
- To list records without code, omit `page`, `style`, and `properties`, and use tab fields plus `by` or `from` (e.g. `"data": "work", "by": ["requested-by"], "types": ["user"]`).
- If a project lacks the section's `data` or `properties`, the section is omitted silently (`glopper extensions` warns only about invalid names). Errors are isolated to this section.

## Tabs

An extension can add tabs beside Details for content that needs more room. This example shows a task's flag colors (from [Adding properties](properties.md)) as one large flag. Add to `extension.json`:

```json
"tabs": [{
  "id": "flag", "name": "Flag",
  "types": ["task"], "properties": ["flags/colors"],
  "page": "page/hoist.js", "style": "page/hoist.css"
}]
```

Save `flags/page/hoist.js` (controls its own scrolling—wrap in `Room` from `glopper/page`):

```js
import { createElement as draw } from 'react';
import { Room } from 'glopper/page';

/** The colors of a record as one large flag. */
export default function Hoist({ record }) {
  const colors = String(record.properties['flags/colors']).split(' ');
  const stripes = colors.map((color) => draw('span', { key: color, style: { background: color } }));
  return draw(Room, null, draw('div', { className: 'hoist' }, ...stripes));
}
```

Save `flags/page/hoist.css`:

```css
.hoist {
  display: flex;
  aspect-ratio: 3 / 2;
  max-width: 720px;
  border: 1px solid var(--color-line-strong);
}
.hoist span {
  flex: 1;
}
```

- Tabs accept the same fields and props as sections, appear on the same matching records, and can list records without code: `{ "id": "board", "name": "Board", "types": ["user"], "data": "work", "by": ["assignee"], "views": ["board", "table"] }`.
- **Use either a section or a tab for a feature, not both.** Reusing an `id` in `sections` and `tabs` is an error.
- Added tabs appear after Details and before stages. Use `after` or `before` with another added tab (`flags/flag`) or a built-in tab: `work` (an epic's work) or `instructions` (an agent's instructions).
- Work with stages still opens at its furthest stage with work in Main (or Details if none yet); other records open at Details. Errors are isolated to this tab.
