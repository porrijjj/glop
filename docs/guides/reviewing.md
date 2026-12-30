# Reviewing work with stages

Only review work made by someone else. Whoever attached any of the files or links, or was the first to set the step to In review with their current contents, counts as a maker.

1. Run `glopper show NAME --stage STAGE --fresh` (add `--part PART` for a part) to view the stage's goal, completion criteria, files, revision, previous files, and earlier step files without maker notes or comments. If the project or extension has guides that apply to reviewing, read them for review criteria.
2. Read the request at the top of the description, then open the files yourself and compare them against the request, the stage's goal, and its references. Work that matches its references but misses the request needs changes.
3. Run the same command without `--fresh` to read the maker's note, validation results, earlier reviews, and comments. After a revision, look first at everything that changed (including anything removed or lost), then review every earlier finding: fixed, partly fixed, or still there.
4. Review every required validation result (`glopper validation ID` shows what each proves). You can trust a pass that a tool decided. A result is tied to the files' fingerprint and counts whoever recorded it, so judge how it was run and open its evidence yourself instead of repeating it: would you have done it the same way, and does the evidence support the outcome?
5. Set the status with `glopper move NAME STATUS NOTE --stage STAGE --revision REVISION`, using `done` or `needs-changes`.

- With `needs-changes`, the step goes back to whoever set it to In review. With `done`, name who works on the next step with `--assignee USER` when another step can start.
- Use the revision of the files you inspected. If the files have changed since then, Glopper refuses the review, so inspect the new ones first.
- Set Done only for what you inspected yourself, including the evidence behind each required result. If you could not inspect something, say so and leave the status as it is.
- Every required validation must pass before you can set Done. A failed optional validation does not stop you, so explain in your note why it is fine.
- If a tool failed a validation but the work is right, open its evidence first, then set Done with `--override "VALIDATION=REASON"`. The reason must explain why the fail is wrong or does not matter here. If the tool gave no result, inspect what the validation proves yourself and say in the reason what you found. Repeat `--override` for each validation. The tool's result stays visible beside your reason, and a later Done needs a new override.
- In your note, confirm in your own words that each result you rely on was done properly and backed by its evidence.
- If a required result was done wrong or its evidence does not support the outcome, either name the validation, explain what was wrong, and set `needs-changes`, or re-run it yourself and record your own result with `glopper result` (with `--evidence`).
- A step shows as Changed when it was Done and its files, an earlier step, or a choice its rules use have changed since. `glopper show` lists what changed. If that does not affect this step, set Done again; otherwise set `needs-changes`. `glopper show` also says when the step's own files have not changed, for example if an updated part was not joined in. It shows this during In review too.
- A result recorded after Done never reopens the step. If it shows a real problem, anyone can reopen it with `glopper move NAME in-progress NOTE --stage STAGE`, explaining what is wrong in `NOTE`. The step then goes back to whoever last set it to In review. Add `--assignee USER` only if someone else should work on it. `needs-changes` is only for a step that is In review or Changed.
- If a problem lies in a Done part or earlier stage, set the step you are reviewing to `needs-changes` first, then reopen the Done step with `glopper move NAME in-progress NOTE --stage STAGE` (add `--part PART` for a part); reopening it first puts the current step in Waiting, where `needs-changes` is refused until the reopened step is Done again.
- Run every required validation that has no result yet and record each result with `glopper result`, or run `glopper validate NAME` where a tool decides it. You do not have to be assigned to the step. Re-run any validation you doubt.
- With `needs-changes`, say what is wrong, where it is, and how to tell it is right. Put comments about one file on that file with `glopper comment NAME TEXT --on FILE`.
- Keep optional suggestions separate from required changes.
