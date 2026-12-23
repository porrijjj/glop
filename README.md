# glop-core

The shared rules and the dashboard for making game assets. Each kind of work, called an **area**, is its own skill built on this one. The core never knows which areas exist.

Draft. Skills include their own copy, so there is nothing to install from here.

## Three layers

| Layer | What it is | What it never does |
|---|---|---|
| **Model** | The Python files and `schema/`. Reads assets, boards and comments, and works out every status | Know how anything looks |
| **View** | `dashboard/`. Draws whatever records it is given | Read project files or work out a status |
| **Layout** | A JSON file saying which views go where | Hold data or rules |

[glossary.json](glossary.json) gives every term one meaning.

## Assets

- An **area** declares its stages, validations, tools and who may approve. See [area.schema.json](schema/area.schema.json).
- A tool or validation in `area.json` can list `files`, such as pictures, clips, sounds or models, that show what it does or what a good and a bad result look like. Paths start from the folder `area.json` is in, and the first one that can be shown becomes the cover on its card.
- Anything listed under `files` can be a path, a path with a readable name (`{"path": "...", "name": "..."}`), or a **link** to another website (`{"link": "https://...", "name": "..."}`, with `name` optional). Images, videos and sounds open in the viewer; a YouTube video or a web page opens in a new browser tab, even if its address ends like a file. A step's own files cannot be links, because a website can change after a review.
- An **asset** is a folder with an `asset.json`. It has parts, and one part at one stage is a **step**. See [asset.schema.json](schema/asset.schema.json).
- A step lists its files and one **report**: the results of its validations and a review. A result can name the one file it is about. When it does, a required validation needs a result for every file unless one result covers the whole step.
- An evidence file in a result can name its **reference** under `against`: a file handed in at this step or a step it is built on, or another evidence file of the same result. The core does not line pictures up; to compare lined-up pictures, hand in the lined-up copy as evidence.
- A report belongs to one **revision**, a fingerprint of the files and everything they were built on. Change any of them and the approval stops counting. A file that is only missing from this computer keeps its approval, because it may not have been downloaded yet, and the dashboard says it is missing.
- **Status** is always worked out from the above. There is no field to write it in.
- While a maker is still working, list the files they keep saving under `live`. They show as they change and are never reviewed.

~~~sh
pip install -r requirements.txt
python status.py AREA.json ASSET.json --files FOLDER
python fork.py AREA.json ASSET.json STAGE NEW_FOLDER    # try something different from one stage onward
~~~

Git can change line endings when it checks files out, and then an approved file counts as changed. In a project that uses Git, name the folders your assets are in, in `.gitattributes`, before you save the first one:

~~~
art/** -text
~~~

A **fork** keeps every approved step before that stage, fixed, and starts the rest empty. Later changes to the original never reach it.

## Comments

People leave comments on an asset's files in the dashboard, pointing at a spot: a place on a model, an area of a picture, a moment or stretch of a sound or video. The dashboard cannot save files, so it copies them as text for an agent.

~~~sh
python comments.py ASSET.json                                  # open comments, and where each one points
python comments.py ASSET.json add < copied.txt
python comments.py ASSET.json resolve ID "What changed" --by NAME
~~~

The copied text names its asset, and `add` refuses comments meant for another one. They live in `comments.json` beside the asset. A comment never changes a status. Only a review does.

## Boards and tasks

A **board** is a folder with a `board.json`, and each other JSON file in it is one **task**. Make as many boards as a project needs, each with its own columns and properties. See [board.schema.json](schema/board.schema.json) and [task.schema.json](schema/task.schema.json). Finishing a task never approves an asset.

A task, and each note in its activity, can list `files` in the same way: paths starting from the folder the task is in, or links to other websites.

After updating the core, `python convert.py PROJECT` brings boards saved in an earlier format up to the current one. It leaves followed folders alone, so run it on any followed folder that has older boards too. Until then, the dashboard skips those boards and says so. Running it again changes nothing.

## Dashboard

~~~sh
python dashboard.py PROJECT            # publish once, then open PROJECT/Dashboard.html
python dashboard.py PROJECT --watch    # keep it up to date while work goes on
python dashboard.py PROJECT --follow FOLDER --name "Hair tests"
~~~

- It opens from disk with no server, refreshes itself and keeps your place.
- It finds every `asset.json` and `board.json` in the project, however deep, hidden folders included. `dist` and other Git checkouts are skipped, whether they are clones, worktrees or submodules. A notice names those that hold assets or boards, and `--follow` shows one anyway.
- `--follow` adds a folder from anywhere on the computer. Assets and boards in it show as usual, and loose pictures, sounds, videos and models show under Folders. The list stays in `PROJECT/.glop`, which Git ignores.
- What moved and when is logged beside each asset and board in `activity.jsonl`. Nobody writes it by hand.
- `dashboard/` in a project is made by this command. Never edit it. Git ignores it.

### Several skills, one dashboard

There is nothing to set up. Each skill only knows itself, and `PROJECT/dashboard/` is where they meet.

- Running any skill also updates every other one on that dashboard, each with its own copy of the core.
- An installed skill joins by itself once the project has an asset of its kind, if it sits in the same skills folder.
- The newest copy of the page runs the dashboard. An uninstalled skill disappears from it.
- To add a folder yourself, list it under `use` in `PROJECT/dashboard.json`, or pass `--use FOLDER` once if it is outside the project.

### Arrange it

With no setup, each skill brings a page and each board gets a tab. To arrange your own, write `PROJECT/dashboard.json`. See [layout.schema.json](schema/layout.schema.json).

~~~json
{"format": 1, "name": "My game", "pages": [
  {"id": "planning", "name": "Planning", "tabs": [
    {"id": "boards", "name": "Boards", "columns": 2, "panels": [
      {"id": "props", "view": "board", "data": "tasks", "filter": {"board": "props"}},
      {"id": "sound", "view": "board", "data": "tasks", "filter": {"board": "sound"}}]},
    {"id": "completed", "name": "Completed", "panels": [{"id": "completed", "view": "cards", "data": "tasks", "filter": {"board/column": ["props/done", "sound/done"]}}]},
    {"id": "activity", "name": "Activity", "panels": [{"id": "activity", "view": "log", "data": "activity", "choose": ["source", "kind"]}]}]},
  "tasks"]}
~~~

A page given by name, like `"tasks"` above, is one that a skill or the core supplies. A `filter` names any property of a record. Tasks also have `board/column`, because two boards can use one column id for different things.

| Data | What it holds |
|---|---|
| `AREA.assets`, `AREA.validations`, `AREA.tools` | What one skill publishes |
| `tasks`, `files` | Every task, and loose files in followed folders |
| `activity`, `AREA.activity`, `tasks.activity` | Everything that happened, or one source of it |

| View | Shows records as |
|---|---|
| `cards` | A grid of cards |
| `board` | Columns made from any property with choices |
| `list` | Rows |
| `browse` | A side panel with a list, beside the asset you are working on |
| `log` | What happened, day by day, newest first |

### Extend it

A skill, or any folder a project lists under `use`, can add to the dashboard. Start with data, and use code only for what data cannot say.

| File in the extension | Adds |
|---|---|
| `dashboard/layout.json` | Pages, and an `id` when there is no `area.json` |
| `dashboard/data.py` | Collections: `def collections(project, shelf)` returns `{name: collection}`. `shelf.media(path)` prepares a file to be shown |
| `dashboard/views.js` | Views and widgets |
| `dashboard/views.css` | Styles for those only |

~~~js
glop.extend((add, { el }) => {
  add.widget('layers', ({ step }) => el('p', {}, step.data.layers.join(', ')))
  add.fill('step', 'layers')                       // slots: card, detail, step, validation
  add.view('mixer', ({ rows, options }) => el('div', {}, rows.map(r => el('p', {}, r.name))), { kind: 'work' })
})
~~~

Every view says which kind it is. `work` is for views you scan or work in, and uses the whole window. `read` is for views you read from top to bottom, and sits in one centered column. A view that says nothing uses the whole window. Add `fills: true` for one that is as tall as the window and scrolls inside.

Put content first and small facts last, as the built-in views do: title, words, picture or player, then the status, pills and dates at the bottom.

An extension's names start with its id, as in `sounds.mixer`. It cannot replace anything of the core's or another extension's, and its widgets fill slots only on its own records. If one breaks, only its own place says so.

## License

[MIT](LICENSE)
