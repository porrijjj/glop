# Working with glop

A project with a `glop` folder keeps its epics, tasks and assets there. Use the `glop` command for all of them, and don't change their files yourself. The command checks each change, and says what to type instead when something is wrong.

Only the settings of the project are edited in their files: its name in `project.json`, and its `statuses.json`, `properties.json`, `pages.json` and `tags`. Run `glop project` after that, which names every mistake.

## Start

1. Say who you are. Set `GLOP_BY` to your name, or add `--by NAME` to each command that changes something.
2. `glop project` shows how the project is set up, with its statuses and properties.
3. `glop find` lists the work, and `glop show NAME` says all there is to know about one task or asset, also its open comments. Read those before you begin.
4. `glop help COMMAND` explains any command.

## Then read only what you need

- **To make or change an asset:** [making](making.md)
- **To review an asset:** [reviewing](reviewing.md)
- **For one kind of asset:** the guide of its extension. The list below names those on this computer.

A task about something else needs no other guide.

## Tasks

- Put your name on a task when you start with `glop assign`, and move it with `glop move` when its status changes. Take your name off when you stop.
- The description of a task says what is wanted. Don't turn it into a report. What you did or found is a comment.
- Add a task with `glop add task` for work that should not be forgotten, and name who asked for it.

## Comments

- Say what changed, what you decided or what you need, in a few sentences. Leave out what `glop show` says already.
- Add a picture with `--files` when there is something to see.
- Answer a comment with `glop reply`, and resolve it only when what it asks for is done.

## Add to glop

`glop guide extending` says how to write an extension, which can bring asset types, validations, tools or a guide of your own.
