# Project files

| Folder | What it holds |
|---|---|
| `glopper/` | Tasks, assets, team, and settings stored as text files. Commit this folder to Git. |
| Any other folder | Your asset files, placed wherever you prefer, such as `assets/props/lantern/`. |
| `AGENTS.md` | A line pointing AI agents to Glopper. Added by `glopper init`. |
| `.glopper/` | Cache files that Glopper regenerates automatically. Ignored by Git. |

Edit only the [settings](settings.md) files by hand. Everything else in `glopper/` is updated through the app or the `glopper` command.

## Branches and merges

Every record of work has its own folder, and every comment, attached file, and status change is saved in its own file. Because changes land in separate files, parallel work on two branches merges in Git without overwriting each other.

Files attached to a comment are copied to `files/COMMENT/` inside the record's folder in `glopper/`. Other work with stages keeps its attached files there too, in `made/`, while an asset's files stay in a folder of the project. Commenting on an asset never adds files to that folder, and files already there are not copied.

A file attached from outside the project stays where it is. The project saves only the name of its folder and the path from there, such as `Art:oak/color.png`. Where that folder is, each computer keeps for itself.

A merge conflict can happen in `work.json` only when both branches edit details of the same record, such as its priority. Glopper marks that record as Invalid until you resolve the conflict.
