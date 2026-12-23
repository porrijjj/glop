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

- An **area** declares its asset types, stages, tags, validations, tools and who may approve. See [area.schema.json](schema/area.schema.json).
- An **asset** is one thing, in a folder with an `asset.json`. Five footsteps are five assets that share a tag. See [asset.schema.json](schema/asset.schema.json).
- Its one **type** decides which stages it can plan, in which order, and which validations and tools go with it. Its **tags** narrow that further: a validation or tool that names tags is only for assets with at least one of them. An asset plans only the stages it needs.
- The whole asset, or one of its **parts**, at one stage is a **step**. A part is a section made and reviewed separately, and it can hold parts of its own. The whole asset is not a part, and most assets have none. A stage planned for a part is also planned for the whole asset.
- A stage holds one main file or several. Files that belong with them, such as the working file a model was exported from, are **attachments**.
- A step lists its files and one **report**: the results of its validations and a review. A result can name the one file it is about. When it does, a required validation needs a result for every file unless one result covers the whole step.
- An evidence file in a result can name its **reference** under `against`: a file handed in at this step or a step it is built on, or another evidence file of the same result. The core does not line pictures up; to compare lined-up pictures, hand in the lined-up copy as evidence.
- A report belongs to one **revision**, a fingerprint of the files, the attachments and everything they were built on. Change any of them and the approval stops counting. A file that is only missing from this computer keeps its approval, because it may not have been downloaded yet, and the dashboard says it is missing.
- **Status** is always worked out from the above. There is no field to write it in. A review is about the whole step, so its files share its status, but one that a result failed needs changes by itself while the others stay in review.
- While a maker is still working, list the files they keep saving under `live`. They show as they change and are never reviewed.

### What waits for what

Nobody has to write this down:

- A step waits for the stage before it in the same section. A part with no stage before it waits for the stage before it of whatever it is inside.
- Within one stage, the whole asset waits for its parts, and a part waits for the parts inside it.

`after` adds anything beyond that.

### When an approval counts

A validation says which types, stages and tags it is for, and whether it runs `on` the `whole` asset, each `part`, or both. Where it applies and is required, a step needs its result to be approved.

A review lists the validations whose results the reviewer saw, under `validations`. An approval counts only when that list covers every required validation that applies now. So as long as the asset's stages and tags still fit its type, a change to its type, its tags or the area's validations never breaks it: the step goes back to In review, keeps its files, results and review, and `status.py` says what is missing. A result that no longer applies stays in the file and does not count.

### Files

- A tool or validation in `area.json` can list `files`, such as pictures, clips, sounds or models, that show what it does or what a good and a bad result look like. Paths start from the folder `area.json` is in, and the first one that can be shown becomes the cover on its card.
- Anything listed under `files` can be a path, a path with a readable name (`{"path": "...", "name": "..."}`), or a **link** to another website (`{"link": "https://...", "name": "..."}`, with `name` optional). Images, videos and sounds open in the viewer; a YouTube video or a web page opens in a new browser tab, even if its address ends like a file. A step's own files cannot be links, because a website can change after a review.
- A Markdown **document** can show pictures, sounds, videos and models between its words, written as `![What it shows](picture.png)`. The path starts from the document's own folder, and the file must be listed beside the document, as one of the step's files or attachments, or under the same `files`. Nothing else is shown, and nothing is loaded from the internet.

### Commands

~~~sh
pip install -r requirements.txt
python status.py AREA.json ASSET.json --files FOLDER
python fork.py AREA.json ASSET.json STAGE NEW_FOLDER    # try something different from one stage onward
python convert.py PROJECT                               # bring older boards and assets up to the current formats
~~~

Git can change line endings when it checks files out, and then an approved file counts as changed. In a project that uses Git, name the folders your assets are in, in `.gitattributes`, before you save the first one:

~~~
art/** -text
~~~

A **fork** keeps the type, the tags and every approved step before that stage, with its files fixed, and starts the rest empty. Later changes to the original never reach it.

### After updating the core

`convert.py` brings boards and assets saved in an earlier format up to the current one. Until then, the dashboard skips those boards, and shows those assets with only a message that says so. Running it again changes nothing.

~~~sh
python convert.py PROJECT                            # uses the area of the skill this core is in
python convert.py PROJECT --area AREA.json           # or name the area. Repeat it for several
python convert.py PLACE/asset.json --type ID         # one asset, when its area has several types
python convert.py FOLDER --project PROJECT           # a followed folder, which it otherwise leaves alone
~~~

- `--type` goes for every asset converted in that run, so convert assets of different types separately.
- An asset, its comments and its activity log change together or not at all. An approval that counted still counts for the same files, and no other one starts to.
- An asset that does not fit is left as it was, with the reason: one with several top parts is several assets, and a stage that holds one cannot keep two files.
- An `area.json` is changed by hand.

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
