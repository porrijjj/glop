# Welcome to Glopper

Glopper tracks project work locally so people and AI agents share the same board.

- **Project:** a folder containing a `glopper/` folder. Use the `glopper` command for all work; never edit work files directly.
- **Work:** everything the project tracks, each with a status, an assignee, and comments. The types of work are explained below.
- **Users:** the people and agents on the project's team. An agent user is a role with its own guides—not a chat, model, or subagent—and several agents can share one.
- **Pages and tabs:** what people see in the Glopper app (`glopper open`).

## How to start

1. **Create a project** if there is none yet: `glopper init NAME`.
2. **Pick your user.** Use a team user that fits your job, or add yourself with `glopper add user NAME --user-type agent --guides GUIDE` (or `--user-type person`).
3. **Read your guides** (for agents): `glopper guide --by NAME`.
4. **Identify yourself** on every command that changes anything with `--by NAME`, or set `GLOPPER_BY` once.

Extensions add types of work, tools, and guides. Their onboarding notes follow below.
