# Working with Glopper

A project with a `glopper` folder stores its epics, tasks, and assets there. Use the `glopper` command for all of them, and never edit their files directly. The CLI catches errors and suggests how to fix them.

Edit only the project's settings files directly: its name in `project.json`, plus `statuses.json`, `properties.json`, `pages.json`, and `tags`. Run `glopper project` afterward to list any problems.

Every file starts with a `format` number that tells Glopper how to read it. Keep it unchanged when editing existing files, and include it at the top of any new file, such as `glopper/tags/season.json`:

```json
{
  "format": 1,
  "name": "Season", "about": null, "icon": null, "several": false,
  "tags": [{ "id": "winter", "name": "Winter", "about": "Only shown in winter." }],
  "deleted": false
}
```

## Getting started

1. Identify yourself by setting `GLOPPER_BY` to your name (or passing `--by NAME` to commands). Agents also set `GLOPPER_INFO` with event details, such as `agent-model=NAME, agent-effort=NAME`.
   Once `GLOPPER_BY` is set, every `glopper guide` (including `making`, `reviewing`, and extension guides) starts with your agent's description. Run `glopper guide` again and follow the instructions at the top. Only edit a user's description when a person asks: `glopper set NAME --description TEXT`.
2. Run `glopper project` to view the project configuration, statuses, and properties.
3. Run `glopper find` to list the work, and `glopper show NAME` to see everything about one task or asset, including its open comments. Read those before you start.
4. Run `glopper help COMMAND` for help on any command.

## Agent users

An agent user represents a role with its own instructions (such as Reviewer or Writer), not an agent model, harness, chat, or subagent.

- Reuse a matching team user; several agents can share one at once.
- Keep it across agent models, harnesses, and chats (`GLOPPER_INFO` records those per event).
- Subagents use the user for their role (usually their parent's, or another like Reviewer).
- Add one only for a new role or work that must stay separate, and set its instructions with `--description TEXT`.

## Next guides

- **Make or change an asset:** `glopper guide making`
- **Review an asset:** `glopper guide reviewing`
- **Work on a specific asset type:** its extension's guide. The list below names the ones on this computer.

A task about anything else needs no other guide.

## Tasks

- Assign yourself with `glopper assign` when you start, update the status with `glopper move`, and unassign yourself when you stop.
- Keep a task's description about what is wanted. Do not turn it into a report. Put what you did or found in a comment.
- Use `glopper add task` to track follow-up work, and specify who requested it.

## Comments

- Keep comments to a few sentences: what changed, what you decided, or what you need. Leave out what `glopper show` already says.
- Attach a screenshot with `--files` when helpful.
- Add reply buttons only when you need an answer to continue, such as `glopper comment NAME TEXT --buttons "👍 lgtm" --buttons "Needs work"` (also works on `glopper reply`). People can click a button or write their own reply.
- Find answered comments with `glopper find --tab NAME/activity --response answered`, or unanswered ones with `--response awaiting` (where `NAME` is a task, asset, or your user name). Act on each answer, then resolve the comment to clear it from the list.
- Reply with `glopper reply`, and resolve a comment only after addressing it. A resolved comment takes no replies until you reopen it with `glopper reopen`.
- Edit your own comment with `glopper edit-comment`, or delete it with `glopper delete-comment`.

## Writing extensions

Run `glopper guide extending` to learn how to write an extension with your own asset types, validations, tools, or guide.
