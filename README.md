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
- Its one **type** sets its stages, in working order, and which validations and tools go with it. Its **tags** narrow that further: a validation or tool that names tags is only for assets with at least one of them. Every stage of the type counts until it is done, even when the asset file has no step for it yet, unless the type lists that stage under `optional`. An optional stage never holds an asset back while it has no step, and counts like any other once it does, even with only a live file.
- The whole asset, or one of its **parts**, at one stage is a **step**. A part is a section made and reviewed separately, and it can hold parts of its own. The whole asset is not a part, and most assets have none. A stage planned for a part is also planned for the whole asset.
- A stage holds one main file or several. Files that belong with them, such as the working file a model was exported from, are **attachments**.
- A step lists its files and one **report**: the results of its validations and a review. A result can name the one file it is about. When it does, a required validation needs a result for every file unless one result covers the whole step.
- An evidence file in a result can name its **reference** under `against`: a file handed in at this step or a step it is built on, or another evidence file of the same result. The core does not line pictures up; to compare lined-up pictures, hand in the lined-up copy as evidence.
- A report belongs to one **revision**, a fingerprint of the files, the attachments, where they came from and everything they were built on. Change any of them and the approval stops counting. A file that is only missing from this computer keeps its approval, because it may not have been downloaded yet, and the dashboard says it is missing.
- **Status** is always worked out from the above. There is no field to write it in. A review is about the whole step, so its files share its status, but one that a result failed needs changes by itself while the others stay in review. A stage and the whole asset have the status of the step that comes first in this order: needs changes, changed, in review, in progress, to do, waiting, done. The stage named beside an asset is the first one with its status, or the last one when all are done.
- While a maker is still working, list the files they keep saving under `live`. They show as they change, are never reviewed, and put a To do step into In progress without changing any other status.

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
- Anything listed under `files` can be a path, a path with a readable name (`{"path": "...", "name": "..."}`), or a **link** to another website (`{"link": "https://...", "name": "..."}`, with `name` optional). Images, videos and sounds open in the viewer; a YouTube video or a web page opens in a new browser tab, even if its address ends like a file, and shows the icon of its website, which comes straight from there. A step's own files cannot be links, because a website can change after a review.
- A Markdown **document** can show pictures, sounds, videos and models between its words, written as `![What it shows](picture.png)`. The path starts from the document's own folder, and the file must be listed beside the document, as one of the step's files or attachments, or under the same `files`. Nothing else is shown, and nothing is loaded from the internet.
- Files written that way always show in the text, one below the other. For a **shelf** of thumbnails, write a fenced block with the word `files` after the opening fence and one link on each line:

~~~
```files
[Good](outline-good.png)
[Bad](outline-bad.png)
```
~~~

### Where a file came from

A file can say why it is there, what is in it and what made it. All of it is optional, on a step's files, attachments, live files and evidence, and on anything under `files`. The dashboard shows it under **File info** when the file is open.

~~~json
{
  "path": "mix/bell.wav", "sha256": "...",
  "note": "The version for the game, without the echo.",
  "sources": [
    {"path": "layers/strike.wav"},
    {"name": "Small bell, one strike", "author": "Mara Quill", "link": "https://example.com/bell", "changed": true,
     "license": {"name": "CC BY 4.0", "link": "https://creativecommons.org/licenses/by/4.0/", "credit": "Small bell, one strike, by Mara Quill (CC BY 4.0)"}}],
  "tools": [{"name": "Layer mixer", "version": "2.1"}],
  "properties": {"origin": "recorded"}
}
~~~

- `sources` is what is in the file from somewhere else, or `"none"` when nothing is. `tools` is what made it. Leave out what you don't know, and it shows as not recorded.
- A source or tool has a `name`, and can have an `author`, `version`, `link`, `via` (the page it was really downloaded from), `changed`, `note` and `license`. A license can hold its `link`, the path of a saved `copy`, and a `credit`, which is only for a line the license requires.
- With a `path` in place of a `link`, it is another file listed in the same asset, task or area, and everything recorded about that file comes along. Never copy it by hand.
- `properties` holds values for the `file_properties` an area defines, in the same shape as the `properties` of a board.
- A step can have a `note` too, for what a reviewer has to know.
- `sources`, `tools`, `properties` and a step's `note` are part of the revision, so changing them after a review reopens it. A file's own `note` and `name` are not.
- The core records licenses and never judges them.

When recording an AI model under `tools`, list its code and each set of weights separately, with the prompt, seed and settings in its `note`. A license covers only what its own authors own, and a download often bundles weights from more than one place. Look at every set of weights in the download and record each one with its own author and license.

### Commands

~~~sh
pip install -r requirements.txt
python status.py AREA.json ASSET.json --files FOLDER
python fork.py AREA.json ASSET.json STAGE NEW_FOLDER    # try something different from one stage onward
~~~

Git can change line endings when it checks files out, and then an approved file counts as changed. In a project that uses Git, name the folders your assets are in, in `.gitattributes`, before you save the first one:

~~~
art/** -text
~~~

A **fork** keeps the type, the tags and every step that is done before that stage, with its files fixed, and starts the rest empty. Later changes to the original never reach it.

## Comments

People leave comments on an asset's files in the dashboard, pointing at a spot: a place on a model, an area of a picture, a moment or stretch of a sound or video. The dashboard cannot save files, so it copies them as text for an agent.

~~~sh
python comments.py ASSET.json                                  # open comments, and where each one points
python comments.py ASSET.json add < copied.txt
python comments.py ASSET.json resolve ID "What changed" --by NAME
~~~

The copied text names its asset, and `add` refuses comments meant for another one. They live in `comments.json` beside the asset, each with the `status` its step had when it was written. A comment never changes a status. Only a review does.

## Boards and tasks

A **board** is a folder with a `board.json`, and each other JSON file in it is one **task** or one **epic**, a larger unit of work that groups tasks. Its `kind` says which. Make as many boards as a project needs, each with its own columns and properties. A property with `choices` shows them as pills, and its `icon` is what they and its filter have in common. See [board.schema.json](schema/board.schema.json) and [task.schema.json](schema/task.schema.json). Finishing a task never approves an asset.

Every task says who asked for it in `requested_by`: a person, an area or an agent, using the name the project uses. It can also name its `branch`, and once open, its `pull_request`.

List the people and agents who work on a project in `PROJECT/team.json`, in the order you want to see them. See [team.schema.json](schema/team.schema.json).

~~~json
{"format": 2, "team": [
  {"id": "owner", "name": "Owner", "is": "person", "about": "Decides what gets made."},
  {"id": "level-builder", "name": "Level builder", "is": "agent", "about": "Places finished assets in the levels.", "manager": "owner"}]}
~~~

The dashboard shows each with a picture: two letters of the name on a color, in a circle for a person and a rounded square for an agent. It picks the color, or you name one in `color`.

A task's `assignee` is the `id` of one of them and says who is working on it now. Leave it out while nobody is.

### What sits under what

[kinds.json](kinds.json) lists every kind of record, and which one can be the **parent** of which:

| Parent | Holds | Written in |
|---|---|---|
| Epic | Tasks | `epic` of the task, as `BOARD/EPIC`. The epic can be on another board |
| Epic | Assets | `assets` of the epic, as `AREA.ASSET` |
| User | Their direct reports | `manager` of the user |
| User | Epics and tasks | `assignee` of the epic or task |
| Asset | Stages | Its type and steps |

Something can sit under several parents, such as an asset two epics list. Anything not in this table is shown as a problem on the record whose file says it. So is one that does not exist, or one that leads back to itself. A task names the assets it is about in `mentions`, and they do not sit under it.

A task, and each comment on it, can list `files` in the same way: paths starting from the folder the task is in, or links to other websites.

People and agents write on a task in comments: what they did, what they found, what they need. Comments and moves together are its activity.

~~~sh
python task_comments.py TASK.json                                      # every comment, oldest first
python task_comments.py TASK.json add "What you did" --by NAME --file pictures/result.png
python task_comments.py TASK.json paste < copied.txt                   # comments copied from the dashboard
~~~

Each comment is a file of its own, `comments/TASK/ID.json` in the board's folder, so several can write at once, also in different copies of the project: nobody overwrites anyone, and Git has nothing to merge. It keeps the `status` the task had when it was written. Never edit one that is there. Write another.

## Dashboard

~~~sh
python dashboard.py PROJECT            # publish once, then open PROJECT/Dashboard.html
python dashboard.py PROJECT --watch    # keep it up to date while work goes on
~~~

- It opens from disk with no server, refreshes itself and keeps your place.
- It finds every `asset.json` and `board.json` in the project, however deep, hidden folders included. `dist` and other Git checkouts are skipped, whether they are clones, worktrees or submodules. A notice names those that hold assets or boards.
- Every file says which `format` it is in. One in another format than this core reads is not shown, and a message says what to update.
- What moved and when is logged beside each asset and board in `activity.jsonl`. Nobody writes it by hand.
- `dashboard/` in a project is made by this command. Never edit it. Git ignores it, and deleting it loses nothing.
- 3D files wait in line to load: the one you opened comes first, then those on screen, then the nearest. Pictures and videos load when they come near the screen. The dashboard makes the thumbnail of a picture when it copies the file. The browser draws the thumbnail of a 3D model the first time one is needed, and keeps it by the file's checksum. What an open page has shown it keeps too, up to 64 MB, so it is back at once.
- Nothing kept piles up. Each run removes every copy and thumbnail in `dashboard/media` that nothing on the dashboard uses, except those made in the last ten minutes. The browser keeps up to 200 MB of thumbnails for all projects together: those unused for 30 days go, and when it is full, those unused for the longest go first.

### Several skills, one dashboard

There is nothing to set up. Each skill only knows itself, and `PROJECT/dashboard/` is where they meet.

- Running any skill also updates every other one on that dashboard, each with its own copy of the core.
- An installed skill joins by itself once the project has an asset of its kind, if it sits in the same skills folder.
- The newest copy of the page runs the dashboard. An uninstalled skill disappears from it.
- To add a folder yourself, list it under `use` in `PROJECT/dashboard.json`, or pass `--use FOLDER` once if it is outside the project.

### Arrange it

With no setup, the Overview page comes first, with every asset and task of the project together. Then each skill brings a page and each board gets a tab. To arrange your own, write `PROJECT/dashboard.json`. See [layout.schema.json](schema/layout.schema.json).

~~~json
{"format": 1, "name": "My game", "pages": [
  {"id": "today", "name": "Today", "tabs": [
    {"id": "to-review", "name": "To review", "data": "sounds.assets", "filter": {"status": "in review"}, "sort": "-at"},
    {"id": "due", "name": "Due", "views": ["table"], "data": "tasks", "filter": {"board/status": ["props/making", "release/doing"]}, "sort": "due"},
    {"id": "news", "name": "News", "data": "activity", "choose": ["area", "board", "kind"]}]},
  "overview", "sounds", "tasks"]}
~~~

A page given by name, like `"tasks"` above, is one that a skill or the core supplies.

A tab shows the records of one collection, in one view at a time, with a switch to the others. It offers every view that fits: list, grid and table for any records, board too when there is something to group them by, and only the timeline for activity. Assets start in the list, a board in the board, and everything else in the grid. To offer fewer or start with another, name them in `views`, and the tab starts with the first.

| View | Shows | Good for |
|---|---|---|
| `list` | Records down the left side, the open one beside them | Working through them one by one |
| `grid` | Cards | Finding something by look |
| `table` | Rows with columns, sorted by a click on a column heading | Comparing many |
| `board` | Cards in columns, one for each group | Seeing where work stands |
| `timeline` | What happened, day by day, newest first | Activity, and nothing else |

`group` names the property a tab starts grouped by, which can be any with a fixed list of choices. The viewer can choose another, or none, and every view of the tab follows: the list, grid and table with a heading for each value, the board with columns. `groups` names what the viewer can group by, and without it everything that fits is offered. An empty list keeps the tab grouped the way it says. A tab that shows one board, named in its `filter` as `"board": "ID"`, starts grouped by status.

`nest` says what comes under that in the list and the table, from the top: any more properties, then `records`, for everything `kinds.json` puts under a record, such as the tasks of an epic. So `"group": "priority", "nest": ["assignee", "records"]` shows each priority, in it who has the work, and under each record what sits under it. The viewer changes only the first. A value that is a record, such as a user or an epic, is the row of that record. The number beside a value says how many records have it. The grid and the board show only the first property.

Only the list shows the open record beside it. In the grid, table and board a click opens it in a popup, and the view stays as you left it behind it.

`filter` names any property, and `choose` the ones people can filter by. `picked` ticks some of these when a tab opens for the first time, by the id of a choice or of one of its groups. Several ticks in one filter mean any of them, and different filters narrow each other. A property can have `groups`, which its filter offers as shortcuts: each ticks several of its choices at once. Every asset and task has a `status`. That of a task is the id of its column. Tasks also have `board/status`, because two boards can use one column id for different things, and `assignee`, `requested-by`, `branch` and `pull-request`. `sort` names the property a tab starts sorted by, with `-` in front for the other way round. What `picked`, `group` and `sort` say is also what Reset goes back to. `at` is when a record last changed, and `created` when it first showed up.

| Data | What it holds |
|---|---|
| `AREA.assets`, `AREA.validations`, `AREA.tools` | What one skill publishes |
| `tasks` | Every task |
| `work` | Every asset and task together. An asset has its `area` and a task its `board`, each by its id. Areas and boards can use different ids for the same thing, so every other choice goes by its name in small letters, as in `"status": "in review"` |
| `activity`, `AREA.activity`, `tasks.activity` | Everything that happened, or that of one area or of the tasks. In the first, an event has its `area` or its `board` |

### Extend it

A skill, or any folder a project lists under `use`, can add to the dashboard. Start with data, and use code only for what data cannot say.

| File in the extension | Adds |
|---|---|
| `dashboard/layout.json` | Pages, and an `id` when there is no `area.json` |
| `dashboard/data.py` | Collections: `def collections(project, shelf)` returns `{name: collection}`. `shelf.show(folder, file)` gives the row for a file or a link to another website, written as anywhere under `files`, with a path starting from `folder`. Use it for every one you show, since a row made any other way is left out. So is a file that is neither in the project nor in an extension's own folder. A table shows the properties in the order you list them. `shows` names those its cards and tables show, and without it they show all of them. A card is the same in a grid, on a board, in Details and when you point at a name. Give the records' own text a name in `about`, such as `"Definition"`, and a table has a column for it too |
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

Put content first and small facts last, as the built-in views do: title, words, picture or player, then the status, pills and dates at the bottom. Anything of its own that Details shows goes in a section, `glop.section(title, beside, ...inside)`. A pill is `glop.pill(text, group)`, and its group gives it the color and the icon it has everywhere.

An extension's names start with its id, so a tab asks for the view above with `"views": ["sounds.mixer"]`. It cannot replace anything of the core's or another extension's, and its widgets fill slots only on its own records. If one breaks, only its own place says so.

## License

[MIT](LICENSE)
