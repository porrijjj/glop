# Making an asset

## Before you begin

1. Run `glopper show ASSET` to view each open stage's goal, completion criteria, next actions, and matching tools and validations, along with approved files, reviews, results, and notes from earlier steps.
2. Run `glopper show ASSET --stage STAGE` to see one step in full, even when it is done. Add `--part PART` for a part.
3. Read the extension's guide to see how to do the work.
4. Read the open comments and the last review. They tell you what to change first.
5. Run `glopper assign ASSET NAME` to assign yourself to the step.

## While you work

- `glopper live`, `glopper hand-in`, `glopper result`, `glopper assign`, and `glopper review` use the only open step. When several steps are open, pick one with `--stage STAGE` and `--part PART`.
- Keep your files in the asset's folder.
- `glopper live ASSET FILES` previews work-in-progress files on the dashboard without handing them in for review.
- `glopper tools ID` shows details for a tool, and `glopper tool ID` runs it.
- `glopper choices asset-type` and `glopper choices tags` explain when to pick each choice. This works for any property.
- `glopper add-part ASSET PART STAGES` adds a part that is made and reviewed on its own.
- `glopper plan ASSET STAGE` adds an optional stage. Use `--after STEP` to add extra dependencies beyond the default stage order.
- `glopper fork` creates a separate asset so you can try something different without losing what is done.

## Hand in

`glopper hand-in ASSET FILES` hands in a step.

- List all files for the step each time. They replace the ones it had.
- Add working files, such as the file a model was exported from, with `--attachments`.
- Tell the reviewer what they need to know with `--note`.
- Record external sources and licenses with `--file-info`. Always credit third-party material.

## Record the results

`glopper validation ID` explains what a validation proves. Record your finding with `glopper result ASSET VALIDATION OUTCOME FINDING --revision REVISION`. `glopper show` gives the revision.

- You can record results yourself or leave them to the reviewer.
- Record the outcome you saw, including `fail`. Use `open` when a reviewer has to settle it.
- Write how you ran the validation and what you saw or measured, and add a file showing it with `--evidence` so a reviewer can judge the result.
- Handing in different files creates a new revision, so results for earlier files do not count for it.

You cannot review your own work. Report that it is handed in and leave the review to someone else.
