# Making an asset

## Before you begin

1. `glop show ASSET` says what each open stage is for, when it is done, what it needs next, and which tools and validations fit. It also has the files of the approved steps before, and what their reviews and results said, with any notes for yours.
2. `glop show ASSET --stage STAGE` shows one step completely, also one that is done. For a part, add `--part PART`.
3. The guide of its extension says how to work on it.
4. Read the open comments and the last review. They say what to change first.
5. `glop assign ASSET NAME` says that you work on it.

## While you work

- Keep the files in the folder of the asset.
- `glop live ASSET FILES` shows files that you still change on the page. Nobody reviews those.
- `glop tools ID` explains a tool, and `glop tool ID` runs it.
- `glop choices asset-type` and `glop choices tags` say when to choose which. It works for any property.
- `glop add-part ASSET PART STAGES` adds a part that is made and reviewed by itself.
- `glop plan ASSET STAGE` begins an optional stage. With `--after STEP` it says what a step waits for, besides what always comes first.
- To try something different without losing what is done, use `glop fork`. It makes an asset of its own.

## Hand in

`glop hand-in ASSET FILES` hands in a step.

- Name all files of the step each time, since they take the place of those it had.
- Add working files, such as the one a model was exported from, with `--attachments`.
- Say what a reviewer has to know with `--note`.
- Say with `--file-info` where a file is from, and with which license. Never leave out that something is from somebody else.

## Record the results

`glop validation ID` explains what a validation proves. Record what you find with `glop result ASSET VALIDATION OUTCOME FINDING --revision REVISION`. `glop show` gives the revision.

- The outcome is what you saw, also when that is `fail`. Use `open` when a reviewer has to settle it.
- Write what you saw or measured, and add the file that shows it with `--evidence`.
- After you hand in again, the revision is another one, so check again.

Nobody reviews their own work. Say that it is ready, and leave the review to somebody else.
