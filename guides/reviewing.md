# Reviewing an asset

Only review work made by someone else.

1. Run `glopper show ASSET --stage STAGE --fresh` (add `--part PART` for a part) to view the stage's goal, completion criteria, handed-in files, revision, previous hand-ins, and earlier step files without maker notes or comments. Read the extension's guide for review criteria.
2. Open the files yourself. Compare them with what the stage is for and with its references.
3. Run the same command without `--fresh` to read the maker's note, validation results, earlier reviews, and comments. Do not rely solely on the maker's screenshots or results.
4. Run every required validation (`glopper validation ID` shows its details). Record your findings with `glopper result` and attach your own evidence with `--evidence`.
5. Give your verdict with `glopper review ASSET VERDICT FINDING --revision REVISION`, using `approved` or `needs-changes`.

- Use the revision of the files you looked at. If somebody handed in newer files meanwhile, glopper refuses the review, so look at the new ones first.
- Approve only what you saw yourself. If you could not inspect something, say so and do not approve.
- With `needs-changes`, say what is wrong, where it is, and how to tell it is right. Put comments about one file on that file with `glopper comment ASSET TEXT --on FILE`.
- Keep optional suggestions separate from required changes.
