# Reviewing an asset

Review only what somebody else made.

1. `glop show ASSET` says what the stage is for, when it is done, which files were handed in, their revision and the results so far. The guide of its extension says how to review it.
2. Open the files yourself, and compare them with what the stage is for and with its references. The pictures and results of the maker are not enough.
3. Check every required validation. `glop validation ID` explains one. Record what you find with `glop result`, and add a file of your own that shows it with `--evidence`.
4. Decide with `glop review ASSET VERDICT FINDING --revision REVISION`. The verdict is `approved` or `needs-changes`.

- Use the revision of the files that you looked at. When somebody handed in others meanwhile, glop refuses it, so look at the new ones first.
- Approve only what you have seen. If you could not check something, say so and don't approve.
- With `needs-changes`, say what is wrong, where, and how one can tell that it is right. Put what is about one file in a comment on it, with `glop comment ASSET TEXT --on FILE`.
- Keep what you would like apart from what has to change.
