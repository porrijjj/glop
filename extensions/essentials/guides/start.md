# Working with Glopper

A project with a `glopper` folder stores its epics, tasks, assets, and other work there. Use the `glopper` command for all of it, and never edit their files directly. The CLI catches errors and suggests how to fix them.

Edit only the project's settings files directly: its name in `project.json`, plus `statuses.json`, `properties.json`, `pages.json`, `validations.json`, `tools.json`, and `guides.json`. Run `glopper project` afterward to list any problems.

Every file starts with a `format` number that tells Glopper how to read it. Keep it unchanged when editing existing files, and include it at the top of any new file, such as `glopper/properties.json`:

```json
{
  "format": 3,
  "properties": [{
    "id": "season", "name": "Season", "kind": "choice", "types": { "work": "saved" },
    "choices": [{ "id": "winter", "name": "Winter", "about": "Only shown in winter." }]
  }]
}
```

## Getting started

1. Add `--by NAME` to every command that changes something, or set `GLOPPER_BY` once. Agents also set `GLOPPER_INFO` with event details, such as `agent-model=NAME, agent-effort=NAME`. Every `glopper guide` starts with your agent's instructions, and plain `glopper guide` includes your guides and any guides for everyone. Only edit an agent's instructions or guides when a person asks.
2. Run `glopper project` to view the project configuration, statuses, and properties.
3. Run `glopper find` to list work, and `glopper show NAME` to see everything about one record, including its open comments. Read those before you start.
   When given a `glopper://` link (such as `glopper://PROJECT/RECORD/COMMENT`), run `glopper show LINK` from any folder to view that exact record, comment, or reply. Other commands also accept it in place of the record and comment.
4. Run `glopper help COMMAND` for help on any command.

## Agent users

- Reuse a matching user across models, harnesses, chats, and subagents; give each maker its own reviewer user, and add another only when one would need too many guides.
- Read any guide directly with `glopper guide NAME`.
- Every agent needs at least one guide for its work (not only a start guide), set with `--guides NAME` on `add user` or `set` (`glopper choices guides` lists names).
- Tell a person if a team agent has no guides; archive only when a person asks.

## Briefing another agent

- Give the request in the requester's own words, without your opinion or expected result.
- Say what not to open (other agents' threads, notes, or earlier attempts).
- Say which folders are off limits and what must not happen on this computer.
- Tell a reviewer what is already settled, and that they did not make the work.

## Next guides

- **Plan and coordinate a project:** `glopper guide essentials/producing`
- **Plain tasks (code, text, general work):** `glopper guide tasks/tasks`
- **Make or change work with stages:** `glopper guide essentials/making`
- **Review work:** `glopper guide essentials/reviewing`
- **Write tools, validations, or guides:** `glopper guide essentials/tools-validations`, `glopper guide essentials/writing-guides`
- **Write an extension:** `glopper guide essentials/extending` (links to the other extension guides)
- **Other work:** any project or extension guides that fit your work (listed below with when to read each). `glopper find --type guide WORDS` searches the full text of all guides.

## Comments

- Keep comments to a few sentences: what changed, what you decided, or what you need. Leave out what `glopper show` already says.
- When you start and before you stop, find unhandled comments and replies from others: `glopper find --tab PAGE/activity --kind comment --not by=YOU --not "reactions=YOU ✅"` (`YOU` is your user's name). Add `--assignee YOU` to see only work assigned to you.
- React with 👀 when you read one, and with ✅ once you have handled it (or confirmed no action is needed): `glopper react NAME COMMENT 👀`. Remove a reaction with `glopper delete-reaction`. A reaction never answers a question.
- Attach a screenshot with `--files` when helpful. Glopper copies attached files into `files/COMMENT/` inside the record's folder in `glopper/`, unless the file is already where the record keeps its files.
- To let a person open a project file in its own program (such as a map or a 3D scene), attach it with `--files` and add `--program "NAME"`. In the app, they can start that program from your comment. Name only the program, never its path. Glopper does not copy the file, so it must stay where it is.
- To let a person start a program your project builds, such as a game, attach its `.exe` with `--files` alone. In the app, they can start it from your comment. Glopper does not copy it, so your comment always starts the newest build.
- Ask a question only when you need an answer to continue: `glopper comment NAME TEXT --options "👍 lgtm" --options "Needs work" --for USER` (also works on `glopper reply`). Other is always included, so do not add it as an option.
- After asking, do not stop: run `glopper wait` in the background and continue with other work. It exits once someone answers, asks, or replies to you, or writes a comment or note on your assigned work, printing what they said and how to keep waiting.
- Find questions for you with `glopper find --tab PAGE/activity --question awaiting --for YOU`, and answer with `glopper answer NAME COMMENT OPTION`. A question for several users stays in that list until everyone answers; your chosen option shows your name beside it.
- Commands that find, show, or change records tell you when a question you asked gets an answer or reply and how to view it, unless they fail or you pass `--json`. Close it with `glopper close-question NAME COMMENT` once you have read the answer and know what to do, without waiting for the work—the answer stays visible, and until you close it the question stays open for everyone asked. List unanswered ones with `glopper find --tab YOU/activity --question awaiting`.
- Read the reply if someone chose Other. A plain reply is not an answer: read it, and if it settles the question (or it no longer matters), close the question and move on—or ask a new one if you still need an answer.
- Resolve the comment instead if nothing else in it is open; that closes its questions too.
- Reply with `glopper reply`, and resolve a comment only after addressing it. Reopen a resolved comment with `glopper reopen` before replying.
- Edit your own comment with `glopper edit-comment`, or delete it with `glopper delete-comment`.
