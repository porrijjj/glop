# Project files

| Folder | What it holds |
|---|---|
| `glopper/` | Tasks, assets, team and settings as text files. Commit it to Git. |
| Any other folder | The files of your assets, wherever you like, such as `assets/props/lantern/`. |
| `AGENTS.md` | A note that points agents to Glopper. `glopper init` adds it. |
| `.glopper/` | A cache that Glopper makes again by itself. Git ignores it. |

Edit only the [settings](settings.md) yourself. Everything else in `glopper/` changes through the app or the `glopper` command.

## Branches and merges

Each task and asset has a folder of its own, and every comment, hand-in and review is a file of its own. So when two people work on two branches, Git keeps what both did.

If both change the details of the same task or asset, such as its priority, Git can report a conflict in its `task.json` or `asset.json`. Glopper shows that record as Invalid until you resolve it.
