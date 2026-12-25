# glop

The shared rules and the dashboard for making game assets, called **the core** in these texts. Each kind of work, called an **area**, is its own skill built on this one. The core never knows which areas exist.

Draft. Skills include their own copy, so there is nothing to install from here.

## Three layers

| Layer | What it is | What it never does |
|---|---|---|
| **Model** | The Python files and `schema/`. Reads assets, tasks and comments, and works out every status and everything else nobody writes down | Know how anything looks |
| **View** | `dashboard/`. Draws whatever records it is given | Read project files or work out a status |
| **Layout** | A JSON file saying which views go where | Hold data or rules |

[glossary.json](glossary.json) gives every term one meaning.

## The glop command

`glop.py` does everything a project needs: it finds and changes tasks, epics and assets, answers comments, lists and runs the tools of the skills, hands in files, and records results and reviews. In these texts, `glop` stands for `python core/glop.py`, with the path to the skill's own copy of the core.

~~~sh
pip install -r core/requirements.txt
glop help                  # every command
glop help move             # one command, and what goes after it
glop help tool ID          # what one tool does
~~~

- It works on the project around the folder you are in. Name another one with `--project FOLDER`.
- In a Git worktree it reads and changes the project's main copy, and the main copy's own core does the work. So everyone sees one state, and a core that isn't merged never runs it. With `--project` it uses exactly the folder you name.
- Every command first brings the dashboard in line with the files, and once more after a change. So what it says is what the dashboard shows.
- A review holds only what its reviewer gives it, and `glop review` refuses an approval that wouldn't count. The status of an asset always follows from its files and reviews. The one thing to decide by hand is that nobody will make it.
- `glop hand-in`, `glop result` and `glop review` are about the whole asset, or about one part with `--part`. They work out every fingerprint. A result or review names the revision that was looked at, which `glop show` says, so it never lands on newer files. Evidence from outside the asset's folder is copied into its `evidence/` folder and never replaces a file there. Reviewers add what they looked at themselves, not only the maker's pictures.
- `--by NAME` says who did it. Everything `glop` writes keeps that name: comments, reviews, results, hand-ins, and every move and change of assignee. See [Who did it](#who-did-it).
- `glop find` looks through the project's own tasks, epics and assets. For a collection a skill adds, name it: `glop find --collection SKILL.NAME`. What it lists can be shown with `glop show`, never changed.
- Its names and sentences are all in `words.py`.

## Assets

- An **area** declares its asset types, stages, tags, tag groups, validations, tools and who may approve. See [area.schema.json](schema/area.schema.json).
- An **asset** is one thing, in a folder with an `asset.json`. Five footsteps are five assets that share a tag. See [asset.schema.json](schema/asset.schema.json).
- Its one **asset type** sets its stages, in working order, and which validations and tools go with it. Its **tags** narrow that further: a validation or tool that names tags is only for assets with at least one of them. Every stage of the asset type counts until it is done, even when the asset file has no step for it yet, unless the asset type lists that stage under `optional`. An optional stage never holds an asset back while it has no step, and counts like any other once it does, even with only a live file.
- A **tag group** is a set of tags that answer one question, such as an asset's size. An asset can have at most one of them, or several when the group has `"several": true`. Ungrouped tags go under **Tags**, which allows several. A stage can require a tag group; see [When a stage needs a choice](#when-a-stage-needs-a-choice). A project can [add tags of its own](#tags-of-a-project).
- The whole asset, or one of its **parts**, at one stage is a **step**. A part is a section made and reviewed separately, and it can hold parts of its own. The whole asset is not a part, and most assets have none. A stage planned for a part is also planned for the whole asset.
- A stage holds one main file or several; one with several can also allow links to other websites. Files that belong with them, such as the working file a model was exported from, are **attachments**.
- A step lists its files and one **report**: the results of its validations and a review. A result can name the one file it is about. When it does, a required validation needs a result for every file unless one result covers the whole step.
- An evidence file in a result can name its **reference** under `against`: a file handed in at this step or a step it is built on, or another evidence file of the same result. The core does not line pictures up; to compare lined-up pictures, hand in the lined-up copy as evidence.
- A report belongs to one **revision**, a fingerprint of the files, the attachments, where they came from and everything they were built on. Change any of them and it needs to be reviewed again. A link counts by its address and name; what is behind it can change without notice, so no review covers that. A file that is only missing from this computer keeps its approval, because it may not have been downloaded yet, and the dashboard says it is missing.
- **Workflow progress** is always worked out from the above, never written by hand. A review is about the whole step, so its files share its workflow progress. Only a file that a result failed needs changes by itself, while the others stay in review.
- A stage takes the workflow progress of the step that comes first in this order: needs changes, changed, in review, in progress, to do, waiting, done. The stage named beside an asset is the first one with the least progress, or the last one when all are done.
- An asset's **status** follows from that same step. When the step is Changed, the asset is In review; the others keep the same name. Waiting never reaches an asset, because a step only waits while another is still open.
- To cancel an asset, run `glop move ASSET canceled WHY --by NAME`. It adds `canceled` to its `asset.json` with `who`, `at` and `why`. The whole asset becomes Canceled with nothing left to do, while its steps keep their workflow progress. `glop reopen ASSET` removes `canceled` and the asset picks up where it left off, since no revision covers it. A single stage or part cannot be canceled. A task is canceled by its status, with a comment for the reason.
- While a maker is still working, list the files they keep saving under `live`. They show as they change, are never reviewed, and put a To do step into In progress without changing any other workflow progress.

### Earlier reviews

A review says when it was given, under `at`. The latest one of a step is in its report. Before new files or another review take its place, it moves to `reviews.json` beside the asset, unchanged, with the files it was about and those it compared with. No status depends on that file, so no review is ever lost and none of the earlier ones counts. See [reviews.schema.json](schema/reviews.schema.json).

Activity shows every review once, at its own time: who gave it, what they said, the evidence and the results they saw. A file that is no longer the one they saw is only named.

### What waits for what

Nobody has to write this down:

- A step waits for the stage before it in the same section. A part with no stage before it waits for the stage before it of whatever it is inside.
- Within one stage, the whole asset waits for its parts, and a part waits for the parts inside it.

`after` adds anything beyond that.

### When an approval counts

A validation says which asset types, stages and tags it is for, and whether it runs `on` the `whole` asset, each `part`, or both. Where it applies and is required, a step needs its result to be approved.

A review lists the validations whose results the reviewer saw, under `validations`. An approval counts only while it covers every required validation and the asset has a tag from every group the stage requires. As long as the asset's stages and tags fit its asset type with at most one tag per group, changing its asset type, tags or the area's validations never breaks it: the step goes back to In review, keeps its files, results and review, and `glop show` says what is missing. A result that no longer applies stays in the file and does not count.

### Tools

A tool in `area.json` names its `script`, a Python file inside the skill, and can show in `args` what to write after its ID. `glop tool ID ARGS` runs it with the same Python, from the folder you are in, and passes on what it prints and how it ends. `glop tool --for NAME` lists those that fit an asset now, and `glop validation --for NAME` what it needs and how each went. When two skills have a tool with the same ID, write `AREA.ID`.

### When a stage needs a choice

Some tags are a choice every asset has to make, because validations and tools depend on it. Put those in a tag group, and name the group in the `requires` of the stage that needs it:

~~~json
{"stages": [{"id": "draft", "name": "Draft", "goal": "Try the idea.", "done": "The idea works.", "holds": "one", "requires": ["size"]}],
 "tag_groups": [{"id": "size", "name": "Size", "about": "How much room it takes in the level.", "icon": "ruler"}],
 "tags": [
  {"id": "small", "name": "Small", "about": "Fits on a table.", "types": ["prop"], "group": "size"},
  {"id": "large", "name": "Large", "about": "Fills a room.", "types": ["prop"], "group": "size"},
  {"id": "seasonal", "name": "Seasonal", "about": "Only there for part of the year.", "types": ["prop"]}]}
~~~

An asset makes the choice by listing the tag in its `tags`, like any other. `glop set ASSET --size small` does that. The choice applies to the whole asset and its parts.

- As soon as the stage can start, it is In review until the choice is made, even with nothing handed in or with an earlier approval. `glop show` and the stage on the dashboard name the group, with each tag that fits the asset type and what it means. Work can go on, but the stage cannot be approved without the choice.
- The tags' `types` decide which asset types are asked. Assets without a matching tag or without that stage are not.
- Two tags from a group that allows one are a problem at any stage, even when no stage requires the group.
- On the dashboard each group is a property of its own, beside Tags, with its own filter. `icon` is optional.

### Tags of a project

A project can add tags for its own assets, such as where in the game one belongs. Write them in `PROJECT/tags.json`, the way an area does but without `types`, because every asset can have them. See [tags.schema.json](schema/tags.schema.json).

~~~json
{"format": 1,
 "tag_groups": [
  {"id": "chapter", "name": "Chapter", "about": "Where the player first sees it."},
  {"id": "mood", "name": "Mood", "about": "How it should feel.", "several": true}],
 "tags": [
  {"id": "opening", "name": "Opening", "about": "Before the first save point.", "group": "chapter"},
  {"id": "finale", "name": "Finale", "about": "After the last boss.", "group": "chapter"},
  {"id": "calm", "name": "Calm", "about": "Nothing here is in a hurry.", "group": "mood"},
  {"id": "placeholder", "name": "Placeholder", "about": "To be replaced before release."}]}
~~~

An asset lists them under `project_tags`, apart from the `tags` of its area. `glop add` and `glop set` take both the same way and write each where it belongs.

- They are only for organizing and finding assets: each group is a property, and ungrouped tags go under Tags. No stage, validation or tool can name one, and an asset's status never depends on one.
- When an area already has a tag or tag group with the same ID or name, the area's stays and the project's is left out for that area. The dashboard warns you to change its ID and name.
- An unknown tag, or two from a group that allows one, is a problem shown on the asset, which keeps its status.

### Files

- A tool or validation in `area.json` can list `files`, such as pictures, clips, sounds or models, that show what it does or what a good and a bad result look like. Paths start from the folder `area.json` is in, and the first one that can be shown becomes the cover on its card.
- Anything listed under `files` can be a path, a path with a readable name (`{"path": "...", "name": "..."}`), or a **link** to another website (`{"link": "https://...", "name": "..."}`, with `name` optional). Images, videos and sounds open in the viewer; a YouTube video or a web page opens in a new browser tab, even if its address ends like a file, and shows the icon of its website, which comes straight from there. A step can hand in a link only in a stage with `"links": true`, which also has to hold several files.
- A Markdown **document** can show pictures, sounds, videos and models between its words, written as `![What it shows](picture.png)`. The path starts from the document's own folder, and the file must be listed beside the document, as one of the step's files or attachments, or under the same `files`. Nothing else is shown, and nothing is loaded from the internet. A link such as `[the notes](notes.md)` opens a file listed the same way. When it isn't listed, only the words show.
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
- `properties` holds values for the `file_properties` an area defines, in the same shape as the `properties` in `tasks.json`.
- A step can have a `note` too, for what a reviewer has to know.
- `sources`, `tools`, `properties` and a step's `note` are part of the revision, so changing them after a review reopens it. A file's own `note` and `name` are not.
- The core records licenses and never judges them.

When recording an AI model under `tools`, list its code and each set of weights separately, with the prompt, seed and settings in its `note`. A license covers only what its own authors own, and a download often bundles weights from more than one place. Look at every set of weights in the download and record each one with its own author and license.

### Commands

~~~sh
glop add asset "Market lantern" --type TYPE --in FOLDER
glop show NAME                    # where it stands, what fits it now, and its open comments
python core/fork.py AREA.json ASSET.json STAGE NEW_FOLDER    # try something different from one stage onward
~~~

Git can change line endings when it checks files out, and then an approved file counts as changed. In a project that uses Git, name the folders your assets are in, in `.gitattributes`, before you save the first one:

~~~
art/** -text
~~~

A **fork** keeps the asset type, the tags and every step that is done before that stage, with its files fixed, and starts the rest empty. Later changes to the original never reach it.

## Comments

People and agents write comments on epics, tasks and assets: what they did, what they found, what they need. All of them work the same way. Others can reply to a comment, resolve it and reopen it, and it stands with its replies in the record's Activity.

One on an asset can also be about a file of it and point at a spot in that file: a place on a model, an area of a picture, a moment or stretch of a sound or video. It then shows beside that file too, and stays in Activity when the file is gone.

~~~sh
glop show NAME                                         # open comments, and where each one points
glop comment NAME "What you see" --by NAME             # --on FILE for a file of an asset, --file PICTURE to show something
glop resolve NAME ID "What changed" --by NAME          # or reply, or reopen
glop paste copied.txt                                  # save what was copied in the dashboard, for as many records as it holds
~~~

The dashboard cannot save files, so it copies what people write there as text for an agent. The text names each record, so every comment goes where it belongs.

Each comment and each reply is a file of its own, `comments/TASK/ID.json` in the folder of the tasks or `comments/ID.json` beside an asset, so several can write at once, also in different copies of the project: nobody overwrites anyone, and Git has nothing to merge. It keeps the `status` that the record, or the step whose file it is about, had when it was written. Never edit one that is there. Write another. A comment never changes a status or workflow progress. See [comment.schema.json](schema/comment.schema.json).

## Who did it

Every place that records who did something uses the same `who`: comments, reviews, results, a step's `maker`, a canceled asset and the activity log. See [who.schema.json](schema/who.schema.json).

~~~json
{"by": "level-builder", "info": {"app": "Claude Code", "ai": "Claude Opus 5.6", "effort": "High"}}
~~~

- `by` is the `id` of a user in `team.json`, or the plain name of someone who isn't on the team.
- `info` is what else is known about that one event, by the ID of a property. Each property that `calculated` in [types.json](types.json) calls `info` can be in it, and nothing else. Today these are the app an agent ran in, its AI, and its effort, which is how hard that AI was set to think, as the app calls it. One more row there is all a new one takes. The dashboard names the user, and Event info, the button at the end of the line, says the rest.
- `--info NAME=VALUE` says one of them, and can be repeated. An agent sets `GLOP_BY` and `GLOP_INFO` once for its session, as in `GLOP_INFO="app=Claude Code, effort=High"`. `--by` and `--info` win over them. When an agent does something for a person, `by` is that person and `info` still says that an agent did it. Some `glop` can find out by itself, from the environment variables a property lists as `signs`.
- What nobody said and `glop` can't find out is left out, never guessed, and nothing is refused for it. An account, a session or the name of a computer is never saved.

A user's Details show everything they did in Activity, which can be filtered by each of these. They belong to the event, so the user stays the same whatever they run in, and `team.json` says nothing about them.

## Tasks

A project has one folder of **tasks**, with a `tasks.json` in it. That file sets the statuses a task can have, in order, and any extra properties you add. Every other JSON file in the folder is one **task** or one **epic**, a larger unit of work that groups tasks. Its `type` says which. See [tasks.schema.json](schema/tasks.schema.json) and [task.schema.json](schema/task.schema.json).

~~~json
{"format": 2,
 "statuses": [
  {"id": "to-do", "name": "To do", "category": "to-do"}, {"id": "in-progress", "name": "In progress", "category": "in-progress"},
  {"id": "in-review", "name": "In review", "category": "in-progress", "hollow": true}, {"id": "done", "name": "Done", "category": "done"},
  {"id": "canceled", "name": "Canceled", "category": "canceled"}],
 "properties": [
  {"id": "milestone", "name": "Milestone", "kind": "choice", "icon": "star", "choices": [{"id": "level-2", "name": "Level 2"}, {"id": "release", "name": "Release"}]}]}
~~~

Each status says its **status category** as `category`: `to-do`, `in-progress`, `done` or `canceled`. Name statuses as you like, since everything that asks whether work is open or completed goes by that. **Open** is To do or In progress. Asset statuses and their status categories are fixed: To do is To do, Done is Done, Canceled is Canceled, and the rest are In progress, including Invalid, since it has to be fixed.

Two lists say where something stands, with the same four colors:

| Color | Asset or task: its status, a dot | Step, stage or part: its workflow progress |
|---|---|---|
| Gray | To do | To do, and in a weaker shade Waiting |
| Blue | In progress, and hollow In review | In progress, and in a weaker shade In review and Changed |
| Green | Done, and hollow Canceled | Done |
| Red | Needs changes, and hollow Invalid | Needs changes |

A task's status category gives its status the color, and its status can say `"hollow": true` in `tasks.json` to differ from another one of that color. Canceled always has a hollow dot. Red is only for what has to be fixed, which only an asset can say.

A property with `choices` shows them as pills, and its `icon` is what they and its filter have in common. A `share` property holds a number from 0 to 1 and shows as a small bar, with the percentage when you point at it. A second folder of tasks is not read, and the dashboard says where to move them. Finishing a task never approves an asset.

Every task says who asked for it in `requested_by`: the `id` of a user on the team, or a plain name for anyone else, such as an area. It can also name its `branch`, and once open, its `pull_request`.

A task can list `files`: paths starting from the folder it is in, or links to other websites. So can a comment, where the paths of one on an asset start from the asset's folder.

List the people and agents who work on a project in `PROJECT/team.json`, in the order you want to see them. See [team.schema.json](schema/team.schema.json).

~~~json
{"format": 2, "team": [
  {"id": "owner", "name": "Owner", "type": "person", "about": "Decides what gets made."},
  {"id": "level-builder", "name": "Level builder", "type": "agent", "about": "Places finished assets in the levels.", "manager": "owner"}]}
~~~

The dashboard shows each with a picture: two letters of the name on a color, in a circle for a person and a rounded square for an agent. It picks the color, or you name one in `color`.

A task's `assignee` is the `id` of one of them and says who is working on it now. Leave it out while nobody is.

### What sits under what

[types.json](types.json) lists every type of record, and which one can be the **parent** of which:

| Parent | Holds | Written in |
|---|---|---|
| Epic | Tasks | `epic` of the task, by its ID |
| Epic | Assets | `assets` of the epic, as `AREA.ASSET` |
| User | Direct reports | `manager` of the user |
| User | Epics and tasks | `assignee` of the epic or task |

Something can sit under several parents, such as an asset two epics list. Anything not in this table is shown as a problem on the record whose file says it. So is a parent that does not exist, or a loop. A task names the assets it is about in `mentions`, and they do not sit under it.

### What is worked out

Some properties are worked out automatically, never written by hand. `calculated` in [types.json](types.json) says which types of record have them and how each is worked out. After that they are properties like any other: a column, a fact in Properties, something to sort by, and, when they have a fixed list of choices, something to filter and group by.

| Property | Of | Says |
|---|---|---|
| Type | Everything | What it is, such as Epic, Task, Asset or User. For activity, what it is about |
| Status | User | Working while at least one epic or task assigned to them is in the status category In progress, Free otherwise |
| Status category | Epic, task, asset | What its status counts as: To do, In progress, Done or Canceled. It is a heading over those statuses in the Status filter and something to group by, and shows nowhere else |
| Epic | Epic, task, asset | The epic a task sits under, the epics that list an asset, or the epic itself |
| Progress | Epic, asset | How much is done: of the tasks and assets under an epic, and of the steps of an asset. Canceled work is left out, so 2 done, 1 canceled and 1 to do is 2 of 3 |
| Open work | User, epic | How many records under it are open, whatever their type: the epics and tasks assigned to a user, and the tasks and assets of an epic |
| Comments | Epic, task, asset | How many comments it has. A resolved one no longer counts |
| By | Activity | Who did it |
| App, AI, Effort | Activity | What an agent ran in and with then, and how hard that was set to think |

**Type** is what a record is, such as Epic, Task, Asset or User. **Asset type** (`asset-type` in a layout) is the sort of asset from its area's list, and **User type** (`user-type`) is Person or Agent.

## Dashboard

~~~sh
glop sync --project PROJECT    # the first time. Then open PROJECT/Dashboard.html
glop sync                      # after changing files another way
glop sync --watch              # keep it up to date while work goes on
~~~

- It opens from disk with no server, refreshes itself and keeps your place.
- A stage is dimmed while there is nothing to open in it. It opens once it has a file or a choice to make.
- An asset opens at its furthest stage with something to see in Main: a file or a live file of the whole asset, not of a part. Without one, it opens at Details.
- It finds every `asset.json` in the project, however deep, hidden folders included, and the `tasks.json`. One in a hidden folder or without a `format` belongs to another program, such as an editor, and is left alone. `dist` and other Git checkouts are skipped, whether they are clones, worktrees or submodules. A notice names those that hold assets or tasks.
- Every file says which `format` it is in. One in another format than this core reads is not shown, and a message says what to update.
- What moved and when is logged beside each asset and in the folder of the tasks, in `activity.jsonl`. Nobody writes it by hand.
- `dashboard/` in a project is made by this command. Never edit it. Git ignores it, and deleting it loses nothing.
- **Repeat** is under everything that plays, and your choice is remembered for each kind of file. Browsers leave a few milliseconds of silence when repeating a sound, which can hide a gap in the sound itself. To avoid that, the dashboard keeps a packed copy of every local sound (a little larger than the file) and plays it from memory while repeating. Sounds over 150 MB or 10 minutes are too large for that. Videos and sounds on other websites are repeated by the browser and may have that short gap.
- 3D files wait in line to load: the one you opened comes first, then those on screen, then the nearest. Pictures and videos load when they come near the screen. The dashboard makes the thumbnail of a picture when it copies the file. The browser draws the thumbnail of a 3D model the first time one is needed, and keeps it by the file's checksum. What an open page has shown it keeps too, up to 64 MB, so it is back at once.
- Nothing kept piles up. Each run removes every copy and thumbnail in `dashboard/media` that nothing on the dashboard uses, except those made in the last ten minutes. The browser keeps up to 200 MB of thumbnails for all projects together: those unused for 30 days go, and when it is full, those unused for the longest go first.

### Several skills, one dashboard

There is nothing to set up. Each skill only knows itself, and `PROJECT/dashboard/` is where they meet.

- Running any skill also updates every other one on that dashboard, each with its own copy of the core.
- An installed skill joins by itself once the project has one of its assets, if it sits in the same skills folder.
- The newest copy of the page runs the dashboard. An uninstalled skill disappears from it.
- To add a folder yourself, list it under `use` in `PROJECT/dashboard.json`, or pass `--use FOLDER` once if it is outside the project.

### Arrange it

With no setup, the Overview page comes first, with tabs for Open work (To do and In progress, grouped by status category), Completed work (Done and Canceled, once there is any, newest first and not grouped), Assets (all of them again, from every area and whatever their status, once there is one), Team (when `team.json` has users) and Activity. Then each skill brings a page, and the Tasks page has Board for open tasks, Completed once a task or epic is done or canceled, and Activity. The project's name at the top left always leads back to Overview, or to the first page if your own layout has no Overview. To arrange your own, write `PROJECT/dashboard.json`. See [layout.schema.json](schema/layout.schema.json).

~~~json
{"format": 1, "name": "My game", "pages": [
  {"id": "today", "name": "Today", "tabs": [
    {"id": "to-review", "name": "To review", "data": "sounds.assets", "filter": {"status": "in review"}, "sort": "-at"},
    {"id": "due", "name": "Due", "views": ["table"], "data": "tasks", "filter": {"status": ["in-progress", "in-review"]}, "sort": "due"},
    {"id": "release", "name": "Release", "data": "tasks", "filter": {"milestone": "release"}, "views": ["board", "table"], "group": "status"}]},
  "overview", "sounds", "tasks"]}
~~~

A page given by name, like `"tasks"` above, is one that a skill or the core supplies.

A tab shows the records of one collection, in one view at a time, with a switch to the others. It offers every view that fits: list, grid and table for any records, board too when there is something to group them by, and only the timeline for activity. Without `views`, assets start in the list and everything else in the grid. To offer fewer or start with another, name them in `views`, and the tab starts with the first.

A **board** is just a tab like Release above: it shows the tasks its `filter` matches, grouped by status, starting in the board view. In a tab that mixes records with statuses of their own, such as `work`, group by `status-category`, so the columns are always the same few. When grouped by its starting `group`, `columns` sets which columns show: `"all"` for every choice, `"used"` (the default) for only choices with records, or a list like `["to-do", "in-review"]` to always show those along with any others that have records. Columns keep the property's order, and any choice excluded by a filter is hidden, as is a status when a filter excludes its status category. Make as many as you need. A task appears on every board whose filter it matches.

What a tab shows comes about in the same four steps everywhere, also in a section of Details:

1. **Gather**: every record of its `data`, that matches its `filter`, the search and each filter the viewer picked. A record has to match by itself. Nothing is there only because something under or above it is.
2. **Group**: each record under its own value of one property, and those without a value under one heading at the end, such as No assignee.
3. **Nest**: inside each group, a record sits under its nearest parent that is there too. One whose parent is not there stands on its own.
4. **Count**: every record once.

| View | Shows | Good for |
|---|---|---|
| `list` | Records down the left side, the open one beside them | Working through them one by one |
| `grid` | Cards | Finding something by look |
| `table` | Rows with columns, sorted by a click on a column heading | Comparing many |
| `board` | Cards in columns, one for each group | Seeing where work stands |
| `timeline` | What happened, day by day, newest first | Activity, and nothing else |

`group` names the property a tab starts grouped by. The viewer can choose another, or none outside a board, and every view of the tab follows: headings in list, grid and table, and columns on a board. Filter and Group by offer the same properties: every choice property where the tab's records do not all have the same value.

`nest` says what comes under that in the list and the table, in order: any further properties, then `records` for everything `types.json` puts under a record, such as the tasks of an epic. So `"group": "priority", "nest": ["assignee", "records"]` shows each priority, then each assignee inside it, and then whatever sits under each record. The viewer can change only `group`. A value that is a record, such as a user or an epic, appears as that record's row, so an epic is never listed again under itself, and is there even with nothing under it. The number beside a value says how many records are under it. The grid and the board show only the first property.

Only the list shows the open record beside it. In the grid, table and board a click opens it in a popup, and the view stays as you left it behind it.

In the list and the table, a click on a row opens its record. Only the arrow opens or closes what is under it. Alt+click on the arrow does that for everything under the row, and Shift+Alt+click for everything in the view. A heading with no record to open, such as a status, is one button with its arrow. With the keyboard, Enter and Space work on the arrow.

`filter` fixes what a tab shows and cannot be removed by the viewer. `picked` sets the viewer's starting filters, which they can change or clear. Each maps a property to one or more choice IDs, or a choice group such as `open`, which is To do and In progress of the property `status-category`. Setting `status-category` in `picked` ticks its statuses. Several ticks in one filter mean any of them, and different filters narrow each other. The Status filter lists statuses under their status categories, and ticking a status category ticks all of its statuses. Every asset, task and user has a `status`. That of a task is one from `tasks.json`. Tasks also have `epic`, `assignee`, `requested-by`, `branch` and `pull-request`. `sort` names the property a tab starts sorted by, with `-` in front to reverse the order. The reset on Filter goes back to `picked`, and the one on Arrange to `group` and `sort`. `at` is when a record last changed, and `created` when it first showed up.

| Data | What it holds |
|---|---|
| `AREA.assets`, `AREA.validations`, `AREA.tools` | What one skill adds |
| `tasks` | Every task and epic |
| `team` | Every user |
| `work` | Every epic, task and asset together. An asset has its `area`, by its id. Areas can use different ids for the same thing, so every other choice goes by its name in lowercase, and a status by its name and status category, as in `"status": "in review/in-progress"` |
| `activity`, `AREA.activity`, `tasks.activity` | All activity across the project, for one area, or for tasks. In `activity`, an event about an asset has its `area` |

### Extend it

A skill, or any folder a project lists under `use`, can add to the dashboard. Start with data, and use code only for what data cannot say.

| File in the extension | Adds |
|---|---|
| `dashboard/layout.json` | Pages, and an `id` when there is no `area.json` |
| `dashboard/data.py` | Collections: `def collections(project, shelf)` returns `{name: collection}`. `shelf.show(folder, file)` gives the row for a file or a link to another website, written as anywhere under `files`, with a path starting from `folder`. Use it for every one you show, since a row made any other way is left out. So is a file that is neither in the project nor in an extension's own folder. `shows` lists the properties shown on cards and as table columns (all of them if omitted); empty columns stay hidden. A card is the same in a grid, on a board, in Details and when you point at the name of another record, where it only shows and hides its buttons. Give the records' own text a name in `about`, such as `"Definition"`, and a table has a column for it too |
| `dashboard/views.js` | Views and widgets |
| `dashboard/views.css` | Styles for those only. Use the names at the top of the core's `dashboard/style.css` for every size and color |

~~~js
glop.extend((add, { el }) => {
  add.widget('layers', ({ step }) => el('p', {}, step.data.layers.join(', ')))
  add.fill('step', 'layers')                       // slots: card, detail, step, validation
  add.view('mixer', ({ rows, options }) => el('div', {}, rows.map(r => el('p', {}, r.name))), { kind: 'work' })
})
~~~

Every view says which kind it is. `work` is for views you scan or work in, and uses the whole window. `read` is for views you read from top to bottom, and sits in one centered column. A view that says nothing uses the whole window. Add `fills: true` for one that is as tall as the window and scrolls inside.

Put content first and small facts last, as the built-in views do: title, words, picture or player, then the status, pills and dates at the bottom. A user's card has their open work where others have a picture. Anything of its own that Details shows goes in a section, `glop.section(title, beside, ...inside)`. A pill is `glop.pill(text, group)`, and its group gives it the color and the icon it has everywhere.

An extension's names start with its id, so a tab asks for the view above with `"views": ["sounds.mixer"]`. It cannot replace anything of the core's or another extension's, and its widgets fill slots only on its own records. If one breaks, only its own place says so.

## License

[MIT](LICENSE)
