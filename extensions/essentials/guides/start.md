# Working with Glopper

A project with a `glopper` folder stores its epics, tasks, assets, and other work there. Use the `glopper` command for all of it, and never edit their files directly. The CLI catches errors and suggests how to fix them.

Edit only the project's settings files directly: its name in `project.json`, plus `statuses.json`, `properties.json`, `pages.json`, `validations.json`, `tools.json`, and `guides.json`. Run `glopper project` afterward to list any problems.

Every file starts with a `format` number that tells Glopper how to read it. Keep it unchanged when editing existing files, and include it at the top of any new file, such as `glopper/properties.json`:

```json
{
  "format": 2,
  "properties": [{
    "id": "season", "name": "Season", "kind": "choice", "types": { "asset": "saved" },
    "choices": [{ "id": "winter", "name": "Winter", "about": "Only shown in winter." }]
  }]
}
```

## Getting started

1. Identify yourself by setting `GLOPPER_BY` to your name (or passing `--by NAME` to commands). Agents also set `GLOPPER_INFO` with event details, such as `agent-model=NAME, agent-effort=NAME`.
   Once `GLOPPER_BY` is set, every `glopper guide` (including `essentials/making`, `essentials/reviewing`, and project or other extension guides) starts with your agent's instructions, and plain `glopper guide` includes its guides. Run `glopper guide` again and follow them. Only edit an agent's instructions or guides when a person asks.
2. Run `glopper project` to view the project configuration, statuses, and properties.
3. Run `glopper find` to list the work, and `glopper show NAME` to see everything about one of them, including its open comments. Read those before you start.
   When given a `glopper://` link (such as `glopper://PROJECT/RECORD/COMMENT`), run `glopper show LINK` from any folder to view that exact record, comment, or reply. Other commands also accept it in place of the record and comment.
4. Run `glopper help COMMAND` for help on any command.

## Agent users

An agent user is mostly the guides for a role (Reviewer, Writer), not a model, harness, chat, or subagent.

- Reuse one across models, harnesses, chats, and subagents; several agents can share it.
- Read any guide with `glopper guide NAME`.
- Add another only when one would get too many or long guides.
- Every agent needs at least one guide. Give it the ones for its work, not only a start guide, with `--guides NAME` on `add user` or `set` (`glopper choices guides` lists names).
- Makers cannot review their own files; a person or separate agent reviews them under their own `GLOPPER_BY` name (no team user needed).
- Tell a person if a team agent has no guides; archive only when a person asks.

## Briefing another agent

- Give the request in the requester's own words, without your opinion or expected result.
- Say what not to open (other agents' threads, notes, or earlier attempts).
- Say which folders are off limits and what must not happen on this computer.
- Tell a reviewer what is already settled, and that they did not make the work.

## Next guides

- **Make or change an asset, or other work with stages:** `glopper guide essentials/making`
- **Review it:** `glopper guide essentials/reviewing`
- **Work on a specific type:** any project or extension guides that fit your work. The list below names them and says when to read each.

A task about anything else needs no other guide.

## Tasks

- Find your work with `glopper find --assignee me`.
- The assignee is whoever acts next. Until someone else is assigned, that is whoever added the work. Done and canceled work has no assignee.
- Assign yourself with `glopper assign` when you start, and update the status with `glopper move NAME STATUS` (adding a short note when helpful). When someone else should act next, name them in the same command with `--assignee USER`.
- When other work should finish first, set it with `glopper set NAME --blocked-by OTHER` (repeat it for several, since it replaces the list). `glopper show` lists what blocks a record and what it blocks, each with its status. Nothing stops you from starting anyway, so look there first and decide.
- Keep a task's description about what is wanted. Do not turn it into a report. Put what you did or found in a comment.
- Use `glopper add task` to track follow-up work, and specify who requested it.

## Comments

- Keep comments to a few sentences: what changed, what you decided, or what you need. Leave out what `glopper show` already says.
- When you start and before you stop, find unhandled comments and replies from others: `glopper find --tab PAGE/activity --kind comment --not by=me --not "reactions=me ✅"`. Add `--assignee me` to see only work assigned to you.
- React with 👀 when you read one, and with ✅ once you have handled it (or confirmed no action is needed): `glopper react NAME COMMENT 👀`. Remove a reaction with `glopper delete-reaction`. A reaction never answers a question.
- Attach a screenshot with `--files` when helpful. Glopper copies attached files into `files/COMMENT/` inside the record's folder in `glopper/`, unless the file is already in the asset's folder.
- Ask a question only when you need an answer to continue: `glopper comment NAME TEXT --options "👍 lgtm" --options "Needs work" --for USER` (also works on `glopper reply`). Other is always included, so do not add it as an option.
- Find questions for you with `glopper find --tab PAGE/activity --question awaiting --for me`, and answer with `glopper answer NAME COMMENT OPTION`. A question for several users stays in that list until everyone answers; your chosen option shows your name beside it.
- Commands that find, show, or change records tell you when a question you asked gets an answer or reply and how to view it, unless they fail or you pass `--json`. Close it with `glopper close-question NAME COMMENT` once you have read the answer and know what to do, without waiting for the work—the answer stays visible, and until you close it the question stays open for everyone asked. List unanswered ones with `glopper find --tab YOU/activity --question awaiting`.
- Read the reply if someone chose Other. A plain reply is not an answer: read it, and if it settles the question (or it no longer matters), close the question and move on—or ask a new one if you still need an answer.
- Resolve the comment instead if nothing else in it is open; that closes its questions too.
- Reply with `glopper reply`, and resolve a comment only after addressing it. Reopen a resolved comment with `glopper reopen` before replying.
- Edit your own comment with `glopper edit-comment`, or delete it with `glopper delete-comment`.

## Writing extensions

Run `glopper guide essentials/extending` to learn how to write an extension with your own types, validations, tools, or guides.
