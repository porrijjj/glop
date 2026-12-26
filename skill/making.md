# Making an asset

## Before you begin

1. Run `glop show ASSET` to view each open stage's goal, completion criteria, next actions, and matching tools and validations, along with approved files, reviews, results, and notes from earlier steps.
2. Run `glop show ASSET --stage STAGE` to see one step in full, even when it is done. Add `--part PART` for a part.
3. Read the extension's guide to see how to do the work.
4. Read the open comments and the last review. They tell you what to change first.
5. Run `glop assign ASSET NAME` to assign yourself to the step.

## While you work

- `glop live`, `glop hand-in`, `glop result`, `glop assign`, and `glop review` use the only open step. When several steps are open, pick one with `--stage STAGE` and `--part PART`.
- Keep your files in the asset's folder.
- `glop live ASSET FILES` previews work-in-progress files on the dashboard without handing them in for review.
- `glop tools ID` shows details for a tool, and `glop tool ID` runs it.
- `glop choices asset-type` and `glop choices tags` explain when to pick each choice. This works for any property.
- `glop add-part ASSET PART STAGES` adds a part that is made and reviewed on its own.
- `glop plan ASSET STAGE` adds an optional stage. Use `--after STEP` to add extra dependencies beyond the default stage order.
- `glop fork` creates a separate asset so you can try something different without losing what is done.

## Hand in

`glop hand-in ASSET FILES` hands in a step.

- List all files for the step each time. They replace the ones it had.
- Add working files, such as the file a model was exported from, with `--attachments`.
- Tell the reviewer what they need to know with `--note`.
- Record external sources and licenses with `--file-info`. Always credit third-party material.

## Record the results

`glop validation ID` explains what a validation proves. Record your finding with `glop result ASSET VALIDATION OUTCOME FINDING --revision REVISION`. `glop show` gives the revision.

- Record the outcome you saw, including `fail`. Use `open` when a reviewer has to settle it.
- Write what you saw or measured, and add a file showing it with `--evidence`.
- A new hand-in gets a new revision, so verify it again.

You cannot review your own work. Report that it is handed in and leave the review to someone else.
