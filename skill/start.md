# Working with glop

A project with a `glop` folder stores its epics, tasks, and assets there. Use the `glop` command for all of them, and never edit their files directly. The command catches mistakes and tells you what to type instead.

Edit only the project's settings files directly: its name in `project.json`, plus `statuses.json`, `properties.json`, `pages.json`, and `tags`. Run `glop project` afterward to list any mistakes.

## Start

1. Say who you are. Set `GLOP_BY` to your name, or pass `--by NAME` to each command that changes something. Agents also set `GLOP_INFO` to what else is known, as in `agent-model=NAME, agent-effort=NAME`.
2. Run `glop project` to see how the project is set up, including its statuses and properties.
3. Run `glop find` to list the work, and `glop show NAME` to see everything about one task or asset, including its open comments. Read those before you start.
4. Run `glop help COMMAND` to explain any command.

## Then read only what you need

- **Make or change an asset:** `glop guide making`
- **Review an asset:** `glop guide reviewing`
- **Work on a specific asset type:** its extension's guide. The list below names the ones on this computer.

A task about anything else needs no other guide.

## Tasks

- Put your name on a task with `glop assign` when you start, and update its status with `glop move`. Take your name off when you stop.
- Keep a task's description about what is wanted. Do not turn it into a report. Put what you did or found in a comment.
- Use `glop add task` for work that should not be forgotten, and name who asked for it.

## Comments

- Keep comments to a few sentences: what changed, what you decided, or what you need. Leave out what `glop show` already says.
- Add a picture with `--files` when there is something to see.
- Answer with `glop reply`, and resolve a comment only when what it asks for is done.
- Correct your own comment with `glop edit-comment`, or remove it with `glop delete-comment`.

## Add to glop

Run `glop guide extending` to learn how to write an extension with your own asset types, validations, tools, or guide.
