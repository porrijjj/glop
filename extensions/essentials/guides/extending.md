# Writing an extension

An extension is a folder with an `extension.json` file. It can add asset types and custom work types with their stages, tags, validations, and tools. It can also add icons, file types, views, sections, tabs, properties, and guides, with or without types. Here a made-up `flags` extension grows step by step.

## Minimal extension

Make a folder `flags` outside any project, and put this in `flags/extension.json`:

```json
{
  "format": 5, "id": "flags", "name": "Flags", "version": "0.1.0",
  "about": "Make, change or review flags. Use it for every banner in a game.",
  "needs": [{ "id": "glopper", "version": "0.0.0" }],
  "types": [{
    "id": "banner", "of": "asset", "name": "Banner", "about": "Hangs from a pole.", "stages": ["sketch", "cloth"],
    "approval": { "by": ["person", "agent"], "open_results": "block" }
  }],
  "stages": [
    { "id": "sketch", "name": "Sketch", "goal": "Settle the colors.", "done": "Every color is chosen.", "holds": "one" },
    { "id": "cloth", "name": "Cloth", "goal": "Make the final picture.", "done": "It can go into the game.", "holds": "one" }
  ]
}
```

- `about` tells agents when to use this extension. It is all they read before deciding.
- `needs` names the oldest Glopper version that can use it, including betas such as `0.1.0-beta.7`. Run `glopper --version` to see yours. A beta comes before its release, so requiring `0.1.0` does not work with betas of `0.1.0`. It can also list [other extensions](#using-other-extensions).
- `"of": "asset"` makes it an asset type. Leave it out to add a [custom work type](#custom-work-types).
- `approval` sets who can review steps for this type. An open result on a required validation always blocks Done; `open_results` (`block` or `allowed`) controls whether an open result on an optional validation does too.

## Try it

Make a folder `harbor` beside `flags`, not inside it, and run these commands there:

```
glopper init
glopper install ../flags
glopper add asset "Harbor banner" --asset-type banner --folder assets/harbor-banner
glopper show "Harbor banner"
```

Glopper links directly to `flags`, so saved edits take effect immediately. Outside your extension, the asset type is called `flags/banner`, so another extension can have a `banner` too. Run `glopper extensions` to list anything you have to fix, and `glopper open` to see the project in your browser.

## Asset types, stages, tags and validations

An asset moves through the stages of its asset type in order. A stage `holds` either `one` main file or `several`. Choice properties and tags describe how assets of the same type differ. Make a choice [property](#properties) for a question with a few answers (such as size), and use tags for standalone labels.

Add these lists to `extension.json` in any order:

```json
"properties": [{
  "id": "size", "name": "Size", "about": "How large it is in the game.",
  "kind": "choice", "types": { "asset": "saved" }, "filter": { "asset-type": "flags/banner" },
  "choices": [{ "id": "small", "name": "Small", "about": "On a boat." }, { "id": "large", "name": "Large", "about": "On a tower." }]
}],
"choices": [{
  "property": "tags", "filter": { "asset-type": "flags/banner" },
  "choices": [{ "id": "torn", "name": "Torn", "about": "Has been through a storm." }]
}],
"validations": [{
  "id": "far-away", "name": "Clear from far away",
  "proves": "Its colors can be told apart when it is 32 pixels wide.",
  "stages": ["cloth"], "on": ["whole", "part"], "method": "manual", "looks_at": "step", "required": true, "evidence": true
}]
```

- A validation says what has to be true, clearly enough that two people reach the same result. Set `evidence` to ask for a file that shows it.
- `method` sets how the validation is decided: `automatic` means the single tool in `tools` decides; `assisted` means the tools in `tools` measure and someone decides; `manual` means someone decides, and `tools` can optionally list tools that help.
- `looks_at` sets which files a result covers: `"step"` covers only the step's own files, while `"below"` (the default) also covers every earlier step it is built on. A result counts as long as those files stay the same, so use `"step"` when earlier steps do not matter to the validation. If every validation on a stage uses `"step"`, a Done step there shows as Changed only when its own files or those of the steps directly before it change. If a step directly before it has no files or needs no review, the steps before that one count too.
- Split a validation that is partly automatic into two, so a pass from a tool never covers something nobody inspected.
- `choices` adds tags to the **Tags** property. It can also add choices to [a property of another extension](#using-other-extensions). Outside `choices`, prefix each tag with your extension ID, such as `flags/torn`.
- `filter` limits a property or choice to specific asset types. Without it, any asset can use it, including assets from other extensions.
- By default, a validation or tool applies to every asset type with one of its `stages`. Add `"types": ["banner"]` to limit it to the ones you name. Both `stages` and `types` can also name ones from [an extension yours needs](#using-other-extensions).
- With `"filter": { "flags/size": "small" }` or `"filter": { "tags": "flags/torn" }`, a validation or tool applies only to assets with that choice. Multiple choices for one property match any of them, multiple properties match all of them, and `not` excludes matching assets. Use `files` to list images or documents that explain it.
- With `"approval": null` in a stage, no review is needed. Its steps have no validations or reviews, and anyone can move them to To do, In progress, or Done with `glopper move NAME STATUS --stage STAGE`. Use it for stages that only need to be completed, such as gathering references.
- With `"requires": ["flags/size"]` in a stage, nobody can set the stage to In review or Done until the asset has a choice for that property.
- With `"parts_wait_for": "whole"` on a stage, a part starts it only once the whole record is Done with the previous stage. Without it, a part continues once its own previous stage is Done. This only decides when a part can start or continue. A part that is already Done stays Done when the whole record changes later. Set `needs` to at least `0.1.0-beta.6` so older Glopper versions tell people to update instead of refusing the field.
- With `"file_types": ["markdown", "text"]` on a stage, only files of those types can be attached as main files. Use Glopper's `image`, `video`, `sound`, `model`, `markdown`, `text`, `code`, `json`, and `table`; your own [file types](#file-types) (such as `flags/flag`); or those of [an extension yours needs](#using-other-extensions). Supporting files can have any type. Web links are not affected: a stage takes them as main files only with `"links": true` (and `"holds": "several"`). Glopper enforces this only during `glopper attach`, not for files brought in through Git or edited by hand. Set `needs` to at least `0.1.0-beta.7` so older Glopper versions tell people to update instead of refusing the field.
- A project can also have validations of its own, without an extension. List them the same way in `glopper/validations.json`, with `"format": 1` at the top, and always name types and stages with their extension, such as `flags/cloth`. Put images or documents that explain them in `glopper/validations/`. Project tools work the same way, in `glopper/tools.json` with their files in `glopper/tools/`.
- `requires` and `filter` can only reference `tags` and saved choice properties of your extension and of [those it needs](#using-other-extensions). If an asset has a choice in one of these that doesn't apply to its asset type, it is marked Invalid until fixed. With `"optional": ["sketch"]` in an asset type, assets only include that stage when planned.
- Keep each `id` once a record uses it. You can change a `name` anytime.
- When an update adds a required validation, property, or stage, existing Done steps stay Done. The new rule applies once the work itself changes—through new files, a change in an earlier stage, or a changed tag or choice. To validate a Done step anyway, record a result for the new validation. It never changes the status, so if it fails, set the step to In progress with a note.
- When an update reorders stages, existing Done steps stay Done. A stage moved before a Done step only affects it once someone next sets that stage to Done; the Done step then shows as Changed. A stage moved after a Done step no longer affects it.
- When an update adds `"parts_wait_for": "whole"`, parts that are already Done stay Done, and open parts wait right away.
- When an update adds or changes `file_types`, files that are already attached stay, and Done steps stay Done. The new rule applies to files attached from then on.
- When an update changes `looks_at`, existing results and Done steps keep covering what they covered before. The new setting applies starting with the next result or Done.
- When an update changes `approval` on a type or stage, steps that are Done stay Done. The new rules apply from then on.

## Custom work types

Not all work with stages is an asset. A story goes through stages too, but it has no folder in the game. A type without `of` stands beside Epic, Task and Asset: it has its own name and icon, and people can add it, filter by it, and relate other records to it like a task.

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

- `many` is the plural name (such as `Legends`), and `icon` is a Glopper icon or one of [your own](#icons).
- It has stages, parts, validations, tools, reviews, and comments like an asset. It belongs to one epic, and has no asset type or tags.
- Its files are stored in `made/` inside the record's folder, so it needs no `--folder`. To add subtypes or keep files in a project folder instead, see [Subtypes and project folders](#subtypes-and-project-folders).
- Leave out `stages`, `optional`, and `approval` for work that needs no stages, such as a bug. It then works like a task: it uses the project's statuses, has one assignee, and people move it by hand. Validations and tools cannot list it in `types`. See `example/extensions/bugs`.
- Work keeps what it started with. If an update adds stages to a type, only new work goes through them. If an update removes stages from a type, existing work with steps is Invalid until a version with those stages is installed.
- Other work can belong to a type without stages, as tasks belong to an epic. See [Grouping work](#grouping-work).
- To show all work of your custom types in its own tab, set `data` to your extension's ID in `glopper/pages.json`, such as `"data": "flags"`.
- To limit a property to it, use `"types": { "flags/legend": "saved" }`. To limit a validation or tool to it, use `"types": ["legend"]`.
- A type cannot reuse a name already used by Glopper (such as `Task`). If two extensions add a type with the same name, Glopper shows the extension name beside each.

### Subtypes and project folders

Just like assets have asset types and project folders, a custom work type can have subtypes with different stages and store each record's files in its own project folder:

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
- A subtype names its type in `of`. Another extension can add subtypes with the full ID, such as `"of": "flags/ship"`, when `flags` is in its [`needs`](#using-other-extensions).
- To limit a property or choice to a subtype, use `"filter": { "flags/ship-type": "flags/sailboat" }`. To limit a validation or tool to it, use `"types": ["sailboat"]`.
- Set `needs` to at least `0.1.0-beta.10` so older Glopper versions tell people to update instead of refusing the fields.

## Guides

A guide covers one job or technique: what to focus on and what often goes wrong. Write `flags/guides/making.md` in Markdown, and add it to `extension.json`:

```json
"guides": [{
  "id": "making", "name": "Make flags", "about": "When you draw or change a flag.",
  "file": "guides/making.md"
}]
```

- Write several small guides rather than one large one—for example, separate guides for sketching flags, sewing cloth, and harbor colors. Do not list tools, since each tool already says what it does and when to use it.
- Give each agent user the guides its role needs, often several small ones.
- Split a guide if someone would need only part of it, or if two guides say the same thing. Move shared advice into a guide of its own and link to it from the others, since nobody can open or link to a single section of a guide.
- `about` says when to read it, so an agent can choose between several.
- If another guide should be read first, say so at the top of yours—for example, "Read `glopper guide essentials/making` first." Then yours only needs to cover what is specific to flags.
- To reference another guide in your extension, link to its file, such as `[Hang a banner](hanging.md)`. Alone on its own line, the link appears as a card on the dashboard. `glopper guide` lists every linked guide at the end with when to read it.
- With `"for_everyone": true`, every agent gets the whole guide from `glopper guide` without being given it. Use it only for what every agent in the project has to know, such as house rules. Set `needs` to at least `0.1.0-beta.10` so older Glopper versions tell people to update instead of refusing the field.
- Run `glopper guide flags/making` to read it. Run `glopper install ../flags` again so agents discover it automatically.
- To add a guide to an agent on the team, run `glopper set NAME --guides "Make flags"`. That agent then gets it from `glopper guide`, after its own instructions.
- In your extension's start guide, say which guide to read for which work.
- To tell a project which users your extension needs and which guide each gets, add a short `onboarding.md` beside `extension.json`. `glopper onboard` shows it in every project that uses the extension. Suggest users only where they are really needed.
- Skip a top heading in a guide, since its name already appears above it.
- A project can also have guides of its own, without an extension. List them the same way in `glopper/guides.json`, with `"format": 1` at the top and the Markdown files in `glopper/guides/`.
- To show all guides of a project in a tab, use `"data": "guides"` in `pages.json`.

## Tools

`glopper tool ID` runs a tool. A tool has to work on every computer, so the extension names everything it needs. This one is written in Python, and `uv` gets Python and its packages. Save it as `flags/tools/stripes.py`:

```python
import sys
from PIL import Image, ImageColor
*colors, file = sys.argv[1:]
flag = Image.new("RGB", (1, len(colors)))
flag.putdata([ImageColor.getrgb(color) for color in colors])
flag.resize((960, 640), Image.Resampling.NEAREST).save(file)
```

Install `uv` on your computer with `pip install uv`. Then run `uv init --bare --name flags-tools tools` and `uv add --project tools pillow` in `flags`. That writes `tools/uv.lock` with the exact version of each package.

Add this to `extension.json`:

```json
"tools": [{
  "id": "stripes", "name": "Stripes", "use": "Draws a flag with a stripe for each color, from top to bottom.",
  "stages": ["sketch", "cloth"], "args": "COLOR ... FILE.png",
  "run": ["uv", "run", "--project", "./tools", "--frozen", "--no-sync", "./tools/stripes.py"]
}],
"prepare": [{ "run": ["uv", "sync", "--project", "./tools", "--locked"], "lock": "tools/uv.lock" }],
"programs": { "uv": { "version": "0.14.0",
  "windows-x64": { "get": "https://files.pythonhosted.org/packages/bf/58/06a44d31faa6c149eb8ff52b5f8788a1a7ab49a99600d648c49c96d0f53d/uv-0.14.0-py3-none-win_amd64.whl", "sha256": "bf2aa77b0798ddc74520593c4a89f37deca603761eec08a792587a934f42ecb3", "file": "uv-0.14.0.data/scripts/uv.exe" },
  "mac-x64": { "get": "https://files.pythonhosted.org/packages/cc/44/25800c67dc2bfc113b878c51d46efb9de2db785315106197530caa393fdf/uv-0.14.0-py3-none-macosx_10_12_x86_64.whl", "sha256": "278b26679b8213678e50c675d44fe374086ae4451c10503021fba1745af1317f", "file": "uv-0.14.0.data/scripts/uv" },
  "mac-arm64": { "get": "https://files.pythonhosted.org/packages/4f/b6/53273f03693939d28b735d44d37dadd578187efefab8f91e1b3fdfb5dbfe/uv-0.14.0-py3-none-macosx_11_0_arm64.whl", "sha256": "facb765f1064d5831935155ff350e181a691aeb57671edac3df03e4fc19c43ee", "file": "uv-0.14.0.data/scripts/uv" },
  "linux-x64": { "get": "https://files.pythonhosted.org/packages/82/2e/71128f4d8235d7d82560f0c9ab305f26880a2122e4402f464dff7aae14f1/uv-0.14.0-py3-none-manylinux2014_x86_64.manylinux_2_17_x86_64.whl", "sha256": "db600d1278ae358b79cad74f956e1e147a9d234303dbf67c2749bb9f0446bb66", "file": "uv-0.14.0.data/scripts/uv" }
} }
```

- Now run `glopper tool stripes navy white flag.png` in `harbor` to draw a flag.
- A tool runs in the folder you are in. In `run`, a word starting with `./` is a file of the extension, and any other word stays as written.
- `prepare` runs once, and again whenever its `lock` changes.
- `programs` are ZIP files that Glopper downloads. Find the `uv` files and their SHA256 values at https://pypi.org/project/uv/#files, including `windows-arm64` and `linux-arm64`.

### Tools that decide a validation

With `validate`, the tool of an `automatic` validation decides it by itself: `glopper validate NAME` runs it and saves its answer, and nobody can record that validation by hand. A reviewer can override a fail or a missing result by giving a reason. Without `validate`, someone runs the tool and records what it found.

This one verifies that every picture is wide enough. Save it as `flags/tools/wide.py`:

```python
import json, sys
from PIL import Image
question = json.load(open(sys.argv[1], encoding="utf-8"))
results = []
for file in question["files"]:
    width, height = Image.open(file["path"]).size
    outcome = "pass" if width >= 960 else "fail"
    results.append({"file": file["name"], "outcome": outcome, "finding": f"{width} x {height} pixels."})
json.dump({"results": results}, open("answer.json", "w", encoding="utf-8"))
```

Add the tool and the validation it decides to the lists in `extension.json`:

```json
"tools": [{
  "id": "width", "name": "Width", "use": "Measures how wide a picture is.",
  "stages": ["cloth"], "args": "QUESTION.json",
  "run": ["uv", "run", "--project", "./tools", "--frozen", "--no-sync", "./tools/wide.py"],
  "validate": ["uv", "run", "--project", "./tools", "--frozen", "--no-sync", "./tools/wide.py"]
}],
"validations": [{
  "id": "wide", "name": "Wide enough", "proves": "Each picture is at least 960 pixels wide.",
  "stages": ["cloth"], "on": ["whole", "part"], "method": "automatic", "tools": ["width"], "looks_at": "step",
  "required": true, "evidence": false
}]
```

- `validate` uses the same format as `run`. Glopper appends the path to a JSON file containing `validation`, `stage`, `part`, `files`, and `supporting`. Each file has a `name` and either its full `path` or a `link`. Unless the validation has `"looks_at": "step"`, `below` lists the files of each earlier step.
- The tool runs in an empty folder and writes `answer.json` there. Each result has an `outcome` (`pass` or `fail`) and a `finding`. Name the `file` it covers, or omit `file` for a single result covering all files.
- `evidence` lists files the tool made in that folder, such as `["edges.png"]`. Glopper saves them with the result.
- Exit with code 0, even for a `fail`. On any other exit code, an invalid answer, or a 10-minute timeout, Glopper saves nothing and reports why.
- A tool that cannot always tell pass from fail belongs to an `assisted` validation.

## Icons

An extension can define its own icons as line drawings, written as the `d` value of an SVG path. Add this to `extension.json`:

```json
"icons": {
  "pennant": { "24": "M5.250 20.250V3.750L18.750 8.250 5.250 12.750", "13": "M3.500 11.500v-10l7 3-7 3" }
}
```

- Draw icons on a `24` (24×24) canvas for most places and `13` (13×13) for pills. Include at least one size.
- If a size is omitted, Glopper scales the other—an icon without `13` looks slightly softer in pills.
- Glopper sets color, size, and stroke width. Keep every point within `0` to `24` (or `0` to `13`).
- Reference the icon as `flags/pennant` anywhere an icon is accepted: views, file types, and properties in your extension, or pages, tabs, and properties in a project that uses it. In page code, write `<Icon name="flags/pennant" />`.
- An extension can only use its own icons, Glopper's, and those of [the extensions it needs](#using-other-extensions).

## File types

An extension can show file types that Glopper does not know yet. This example shows a `.flag.json` file, such as `{ "stripes": ["navy", "white"] }`, as a flag. Add this to `extension.json`:

```json
"file_types": [{
  "id": "flag", "name": "Flag", "icon": "flag", "endings": { ".flag.json": {} }, "cover": true,
  "backend": "flag.mjs", "page": "page/flag.js", "style": "page/flag.css"
}]
```

`backend` reads a file and says what the page needs to know. Save it as `flags/flag.mjs`:

```js
export default {
  measure(file) {
    const { stripes } = JSON.parse(file.read(0, file.size).toString());
    return { width: 960, height: 640, more: { stripes } };
  },
};
```

`page` draws it with React. Save it as `flags/page/flag.js`:

```js
import { createElement as draw } from 'react';

const Flag = ({ file }) => {
  const stripes = file.more?.stripes ?? []; // nothing is there until Glopper has read the file
  const high = 640 / stripes.length;
  const all = stripes.map((color, n) => draw('rect', { y: n * high, width: 960, height: high, fill: color }));
  return draw('svg', { className: 'flag', viewBox: '0 0 960 640', role: 'img', 'aria-label': file.name }, ...all);
};

export default {
  Small: Flag, // on a card
  Inline: Flag, // in a text
  // Open in the viewer, alone or beside another one
  useFull: ({ files, frame }) => ({
    view: frame(files.map((file) => ({ state: 'there', shows: draw(Flag, { file }) }))),
  }),
};
```

`style` sets how it looks and applies only to what this extension draws. Save it as `flags/page/flag.css`:

```css
.flag {
  display: block;
  width: 100%;
  height: 100%;
  max-height: var(--tallest); /* where it is open on a page */
}
```

- **Extension code runs with full access on this computer.** Only install extensions from sources you trust.
- **A `backend` that never finishes holds up Glopper** for every project, so read only as much of a file as you need.
- The longest file ending wins, so `.flag.json` matches before `.json`. An extension cannot be installed if another one already uses the same file ending.
- A file type works only in projects that use your extension. In other projects, Glopper shows those files as if your extension were not installed.
- Outside your extension, the file type is called `flags/flag`, so another extension can have a `flag` too.
- `measure` can return `width` and `height` together, `seconds`, `names` for companion files it needs, and `more` for any extra data your page reads. Return nothing if a file is still being written.
- If another file type's viewer can already open your files (such as `.vrm` files, which are glTF inside), replace `page` and `style` with `"viewer": "model"`. It also measures them unless you add a `backend`. `viewer` can name one of Glopper's file types, your own (such as `flags/flag`), or one from [an extension yours needs](#using-other-extensions). Set `needs` to at least `0.1.0-beta.10` so older Glopper versions tell people to update instead of refusing the field.
- Put `page` and `style` in the same subfolder of their own, since the browser can read everything inside it. A style cannot reference a separate image file, such as `url(dot.png)`, so embed images as `data:` addresses instead. Your page code can import `react` and `glopper/page` for Glopper widgets such as `Icon`, `Loading`, and `TimeBar`.
- An open dashboard updates on its own when you save any of those three files, without losing your place. If you edit another file they import, raise `version`.
- If something goes wrong, only files of that file type lose their preview. The top of the dashboard explains why, and `glopper extensions` does too (except for errors that happen while drawing in the browser). Errors from `measure` on a single file go to `.glopper/serve.log` in your home folder.

## Views

A view is a way to show the records of a tab, such as the list or the board. This example shows them as pennants. Add this to `extension.json`:

```json
"views": [{
  "id": "pennants", "name": "Pennants", "icon": "flags/pennant", "after": "grid",
  "lines": "groups", "opens": "over",
  "page": "page/pennants.js", "style": "page/pennants.css"
}]
```

`page` draws the view with React. Save it as `flags/page/pennants.js`:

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

`style` applies only to what this view draws. Save it as `flags/page/pennants.css`:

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

A tab shows the view only when the project names it. In `glopper/pages.json`, add `"flags/pennants"` to the `views` of a tab, as in `"views": ["list", "grid", "flags/pennants"]`. The first one is the view the tab starts with.

- `after` or `before` names the view that yours stands beside. Without it, yours comes last.
- `lines` sets how records are arranged: in `groups` stacked top to bottom, or in `columns` side by side. Use `days` for an activity view, such as on an Activity tab.
- `opens` says where a click opens a record: `beside` the view or `over` it.
- Add `"nests": true` if your view shows records under the ones they belong to, and `"widest": true` if it has a column for each property.
- Your view gets `list`, `place`, `name`, `width`, `open` and `options`. Give `list` to `Lines`, which loads only the records near the screen. `open` is the record that is open beside the view.
- To let a project set options for your view, read them from `options`. A tab sets them, as in `"options": { "size": "large" }`. Glopper passes `options` through as written.
- If something goes wrong, only this view fails. The other views of the tab still work.

### Standalone views

A view can also show something other than records, such as a map of the harbor. Set `lines` to `none` and leave out `opens`, `nests`, and `widest`.

It has a tab to itself. The project adds that tab in `glopper/pages.json`, without `data`:

```json
{ "id": "harbor", "name": "Harbor", "views": ["flags/harbor"] }
```

Your view gets only `name`, `width`, and `options`. Wrap it in a `Room` from `glopper/page` so it scrolls.

### All Glopper widgets

`glopper/pieces` has every widget on the dashboard, such as cards, pills, and menus. Unlike those in `glopper/page`, they can change or be removed in any new version of Glopper.

To see them all, add the Look dev page to `glopper/pages.json`. It comes with Glopper, so there is nothing to install:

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

Details is divided into titled sections, such as Description and Properties. This example shows a task's priority as signal flags. Add this to `extension.json`:

```json
"sections": [{
  "id": "signals", "name": "Signals", "after": "description",
  "types": ["task"], "properties": ["priority"],
  "page": "page/signals.js", "style": "page/signals.css"
}]
```

`page` draws the content under the section's title. Save it as `flags/page/signals.js`:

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

`style` applies only to what your extension draws. Save it as `flags/page/signals.css`:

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

- **A section with a `page` appears only on records that have one of its `properties`,** so Glopper doesn't load your code just to find nothing to show. Here the project needs a `priority` property with the choices `must` and `nice`.
- `types` limits it to some types of records: `epic`, `task`, `asset`, `user`, `validation` or `tool`. Leave it out for all of them.
- `after` or `before` names the section yours stands next to: `problems`, `description`, `open-work`, `blocked-by`, `blocks`, `guides`, `work`, `direct-reports`, `relates-to`, `mentions`, `mentioned-by`, `properties`, or `activity`, or one from an extension such as `flags/signals`. Without either, yours comes last.
- Your code receives `record`, `files`, and `shown`. `record` has `id`, `name`, and `properties`, and `shown` is passed to widgets from `glopper/page`, such as `RecordLink`.
- A section can also list records without any code. Leave out `page`, `style` and `properties`, and say what it lists as in a tab of `glopper/pages.json`. `by` names the properties that lead to the record: `"data": "work", "by": ["requested-by"], "types": ["user"]` lists everything that a user asked for.
- If a project does not have the section's `data` or `properties`, the section is left out without a warning. `glopper extensions` warns only about names that can't work here, not about properties a project might define itself.
- If something goes wrong, only this section fails.

## Tabs

Every record has a Details tab. An extension can add more tabs beside it for content that needs more room than a section. This example displays a task’s flag colors (from the [property](#properties) below) as one large flag. Add this to `extension.json`:

```json
"tabs": [{
  "id": "flag", "name": "Flag",
  "types": ["task"], "properties": ["flags/colors"],
  "page": "page/hoist.js", "style": "page/hoist.css"
}]
```

`page` draws the full space below the tab row and controls its own scrolling (wrap it in `Room` from `glopper/page` to scroll). Save it as `flags/page/hoist.js`:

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

Save this as `flags/page/hoist.css`:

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

- A tab accepts the same fields as a section, appears on the same matching records, and receives the same props (`record`, `files`, and `shown`).
- A tab can also list records without any code: `{ "id": "board", "name": "Board", "types": ["user"], "data": "work", "by": ["assignee"], "views": ["board", "table"] }` shows everything assigned to a user on a board.
- **Show a given feature as either a section or a tab, not both.** Reusing the same `id` in `sections` and `tabs` is an error.
- Added tabs appear after Details and before an asset’s stages. Use `after` or `before` to place yours next to another added tab, such as `flags/flag`, or next to one of Glopper’s own: `work` (an epic’s tasks and assets) or `instructions` (how an agent works).
- Staged assets still open at their furthest stage with work in Main (or Details if none yet), and every other record opens at Details.
- If something goes wrong, only this tab fails.

## Properties

An extension can add properties to records. This example adds flag colors. Add the property to your `properties` list, and the property kind to `extension.json`:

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
| `choice` | One of the property's `choices`, each an `{ "id", "name" }` object with optional `about` and `filter`. The property's optional `icon` goes on all of its pills. Add `"plain": true` to show values as plain text instead of pills and omit them from cards. With `"choices": "added"`, [other extensions and projects](#using-other-extensions) can add choices. |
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
- **A project defines its own properties the same way in `glopper/properties.json`:** `{ "format": 2, "properties": [...] }`, and can use a property kind from your extension such as `"kind": "flags/stripes"`. It can also add tags there with `choices`.
- If your code fails, the plain value is shown.
- Without your extension, its values stay saved, but nobody can see or change them. A project's own property with one of your kinds shows its values as plain text.

### Grouping work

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
- To list the work of a fleet in a tab of its own, add a [tab](#tabs) with `"data": "work", "by": ["flags/fleet"]`.

See `example/extensions/stories`, where an act holds everything made for one part of the plot.

### Calculated properties

Glopper can also calculate a property's values on any work, `user`, and `event`. This example adds a crew property to tasks and counts each user's open work across crews:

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
- `in`: what the record holds itself: `"steps"` on an asset (with `workflow-progress`, `status-category`, and `assignee`), or `"comments"` (with `resolved`).

Then:

- `filter` keeps only matching records, using the same syntax as tab filters. For example, `"filter": { "assignee": "" }` matches records with no assignee.
- One property can be saved for one type and calculated for another.
- With `values`, add the type to `several` if it can return more than one value. A calculated `choice` property inherits its choices from the property it copies, so omit `choices`.
- With `share`, `property` must have kind `share`. It can name the property being defined so nested records count at any depth; if records form a loop, only `done` counts among them.
- An `event` can only copy values from the record it happened on: `{ "values": { "through": "record", "property": "flags/crew" } }`. This lets people filter Activity by that property.
- An extension can only reference its own properties, Glopper's, and those of [the extensions it needs](#using-other-extensions). A project's `properties.json` can use any property.
- Calculated values cannot be set by hand. A count of 0 is omitted.
- A status taken from other records appears in tables and Details, but not on cards. A card only shows the status of its own record.
- If a definition has an error, only that property and any properties that depend on it lose their values. Run `glopper extensions` to see errors in an extension, or `glopper project` for `properties.json`.

## Using other extensions

An extension can build on others: add properties, validations, and tools to their types, calculate values from their properties, and add choices to a property that allows it. It can also use their icons and file types. List each one in `needs`, next to Glopper. Here a `stories` extension builds on `bugs`. It lets a bug name the story it happens in, and adds a choice to the bug's **Area**. In its `extension.json`:

```json
{
  "needs": [
    { "id": "glopper", "version": "0.1.0-beta.10" },
    { "id": "bugs", "version": "0.3.0" }
  ],
  "properties": [{
    "id": "story", "name": "Story", "kind": "record", "of": ["stories/story"],
    "types": { "bugs/bug": "saved" }
  }],
  "choices": [{ "property": "bugs/area", "choices": [{ "id": "scene", "name": "Story scene" }] }]
}
```

`bugs` allows more choices with `"choices": "added"` in its property, and lists its own the same way:

```json
{
  "properties": [{
    "id": "area", "name": "Area", "kind": "choice",
    "types": { "bugs/bug": "saved" }, "choices": "added"
  }],
  "choices": [{ "property": "bugs/area", "choices": [{ "id": "menu", "name": "Menu" }] }]
}
```

- `version` is the oldest version that works. Any newer one does too.
- You can only use what is in `needs`, always with its full ID, such as `bugs/area`. To use anything from an extension that `bugs` needs, list it in your `needs` too.
- A choice belongs to the extension that adds it, as in `glopper set BUG --bugs/area stories/scene`.
- A project can add choices to such a property too, with `choices` in `glopper/properties.json`.
- A validation or tool for another extension's type names that type and its stages, such as `"types": ["stories/story"], "stages": ["stories/storyboard"]`. It works like the ones the other extension brings and can only add to them, never change them.
- If your extension is removed from a project, its validations and tools go away. Done steps stay Done, and results stay saved. If the project still lists your extension but it cannot be used on a computer, nobody can set those steps to Done there until that is fixed, because Glopper cannot tell which validations are missing.
- `glopper install` also gets the extensions yours needs and adds them to the project. It looks in the project first, then in your libraries, so list yours and the extensions it needs in the same library. An extension that is too old is updated from its own repo. Anything Glopper cannot find has to be installed first, including one you are still working on in a folder.
- If an extension it needs is missing, too old, or has an error, nobody can use your extension until that is fixed. Its records stay as they are.
- An extension cannot be uninstalled or removed from a project while another extension needs it.
- Two extensions cannot need each other. Move what both use into a third one.
- Set Glopper's version in `needs` to at least `0.1.0-beta.10` so older versions tell people to update.

See `example/extensions/stories` and `example/extensions/bugs`.

## Restrictions

- **A program not listed in `programs`,** such as plain `python`. Other computers might not have it, or might have another version.
- **A path that leads out of the folder,** starts with `/`, or contains `\`.
- **Another extension with the same `id`,** unless somebody adds `--replace`.

While you work on an extension in a folder, Glopper still shows its assets, but nobody can change them until you fix what is wrong. If Glopper cannot read `extension.json` at all, those assets show as Invalid until then. Invalid ZIP or repo extensions cannot be installed.

## Sharing your extension

- **As a repo:** Put `flags` on GitHub. For each new version, raise `version` and push a tag such as `v0.1.0`. Others run `glopper install https://github.com/OWNER/flags` in their project and get the newest tag. The project remembers that address, so everyone else on the team only runs `glopper install`. When you push a newer tag, the app shows an available update, and **What's new** opens your repository's releases page. That page is empty until you publish a release on GitHub.
- **As a ZIP:** Run `git archive --output flags.zip v0.1.0` to make one. People can install it from disk, or from an address that ends with `.zip`. A project remembers only the web address. When you try the ZIP yourself, add `--replace` so it takes the place of your folder. Run `glopper install ../flags --replace` to switch back.
- **In a library:** A library is a public GitHub repository with a `library.json` file listing extensions that people can install from **Settings > Library**. Glopper includes one built-in library; to add another, choose **Add library** there, or run `glopper add-library https://github.com/OWNER/NAME`. Example `library.json`:

  ```json
  {
    "format": 1,
    "name": "Bakers",
    "extensions": [{
      "id": "flags", "name": "Flags", "by": "Bakers", "about": "Make and review flags.",
      "repo": "https://github.com/bakers/flags"
    }]
  }
  ```

  Libraries do not pin versions; Glopper always installs the latest version tag.
