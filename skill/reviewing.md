# Reviewing an asset

Review only what somebody else made.

1. Run `glop show ASSET --stage STAGE --fresh` (add `--part PART` for a part). It shows what the stage is for, when it is done, the handed-in files, their revision, earlier hand-ins, and files from earlier steps, without what the maker and others say about them. Read the extension's guide to see how to review it.
2. Open the files yourself. Compare them with what the stage is for and with its references.
3. Run the same command without `--fresh` to read the maker's note, results, earlier reviews, and comments. The maker's pictures and results are not enough.
4. Go through every required validation. `glop validation ID` explains one. Record what you find with `glop result`, and add your own file showing it with `--evidence`.
5. Give your verdict with `glop review ASSET VERDICT FINDING --revision REVISION`, using `approved` or `needs-changes`.

- Use the revision of the files you looked at. If somebody handed in newer files meanwhile, glop refuses the review, so look at the new ones first.
- Approve only what you saw yourself. If you could not inspect something, say so and do not approve.
- With `needs-changes`, say what is wrong, where it is, and how to tell it is right. Put comments about one file on that file with `glop comment ASSET TEXT --on FILE`.
- Keep what you would like separate from what has to change.
