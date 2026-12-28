# Reviewing work with stages

Only review work made by someone else.

1. Run `glopper show NAME --stage STAGE --fresh` (add `--part PART` for a part) to view the stage's goal, completion criteria, handed-in files, revision, previous hand-ins, and earlier step files without maker notes or comments. Read the extension's guide for review criteria.
2. Open the files yourself. Compare them with what the stage is for and with its references.
3. Run the same command without `--fresh` to read the maker's note, validation results, earlier reviews, and comments.
4. Review every required validation result (`glopper validation ID` shows what each proves). A result is tied to the files' fingerprint and counts whoever recorded it, so judge how it was run and open its evidence yourself instead of repeating it: would you have done it the same way, and does the evidence support the outcome?
5. Give your verdict with `glopper review NAME VERDICT FINDING --revision REVISION`, using `approved` or `needs-changes`.

- Use the revision of the files you looked at. If somebody handed in newer files meanwhile, Glopper refuses the review, so look at the new ones first.
- Approve only what you inspected yourself, including the evidence behind each required result. If you could not inspect something, say so and do not approve.
- In your review finding, confirm in your own words that each accepted result was done properly and backed by its evidence.
- If a required result was done wrong or its evidence does not support the outcome, either name the validation, explain what was wrong, and give `needs-changes`, or re-run it yourself and record your own result with `glopper result` (with `--evidence`).
- An approved step can return to In review when someone changes a tag or choice so that a required validation now applies, or when a validation passes again after a fail. Run any missing validations that `glopper show` lists, then review only the new results. Everything else approved for the same files stays approved.
- Run every required validation that has no result yet and record each result with `glopper result`. You do not have to be assigned to the step. Re-run any validation you doubt.
- With `needs-changes`, say what is wrong, where it is, and how to tell it is right. Put comments about one file on that file with `glopper comment NAME TEXT --on FILE`.
- Keep optional suggestions separate from required changes.
