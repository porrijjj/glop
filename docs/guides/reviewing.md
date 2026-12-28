# Reviewing work with stages

Only review work made by someone else. Whoever attached one of the files, or set the step to In review with them, counts as a maker.

1. Run `glopper show NAME --stage STAGE --fresh` (add `--part PART` for a part) to view the stage's goal, completion criteria, files, revision, previous files, and earlier step files without maker notes or comments. Read the extension's guide for review criteria.
2. Open the files yourself. Compare them with what the stage is for and with its references.
3. Run the same command without `--fresh` to read the maker's note, validation results, earlier reviews, and comments.
4. Review every required validation result (`glopper validation ID` shows what each proves). A result is tied to the files' fingerprint and counts whoever recorded it, so judge how it was run and open its evidence yourself instead of repeating it: would you have done it the same way, and does the evidence support the outcome?
5. Set the status with `glopper move NAME STATUS NOTE --stage STAGE --revision REVISION`, using `done` or `needs-changes`.

- Use the revision of the files you looked at. If the files are different by now, Glopper refuses the review, so look at the new ones first.
- Set Done only for what you inspected yourself, including the evidence behind each required result. If you could not inspect something, say so and leave the status as it is.
- Every required validation needs a result before you can set Done. A failed one that is not required does not stop you, so say in your note why it is fine.
- In your note, confirm in your own words that each accepted result was done properly and backed by its evidence.
- If a required result was done wrong or its evidence does not support the outcome, either name the validation, explain what was wrong, and set `needs-changes`, or re-run it yourself and record your own result with `glopper result` (with `--evidence`).
- A step shows as Changed when it was Done and its files, those of an earlier step, or a choice its rules ask about are different since. `glopper show` names what changed. If that makes no difference for this step, set Done again. Otherwise set `needs-changes`.
- A result that comes in after Done never reopens the step. If it shows a real problem, set `needs-changes` or ask the owner of the work.
- Run every required validation that has no result yet and record each result with `glopper result`. You do not have to be assigned to the step. Re-run any validation you doubt.
- With `needs-changes`, say what is wrong, where it is, and how to tell it is right. Put comments about one file on that file with `glopper comment NAME TEXT --on FILE`.
- Keep optional suggestions separate from required changes.
